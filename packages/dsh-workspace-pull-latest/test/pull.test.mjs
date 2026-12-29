import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { WorkspacePuller, runGit, sanitizeDetail } from '../pull.js'

process.env.GIT_CONFIG_NOSYSTEM = '1'
process.env.GIT_CONFIG_GLOBAL = process.platform === 'win32' ? 'NUL' : '/dev/null'
process.env.GIT_TERMINAL_PROMPT = '0'

function git(cwd, args) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8', env: process.env })
  if (result.error !== undefined) throw result.error
  if (result.status !== 0) {
    throw new Error(`git ${args.join(' ')} failed (${result.status}): ${result.stderr || result.stdout}`)
  }
  return result.stdout.trim()
}

function configureRepository(directory) {
  git(directory, ['config', 'user.name', 'DSH Plugin Test'])
  git(directory, ['config', 'user.email', 'dsh-plugin-test@example.invalid'])
}

async function makeRepository(t) {
  const root = await mkdtemp(join(tmpdir(), 'dsh-workspace-pull-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  git(root, ['init', '--bare', '--initial-branch=main', 'remote.git'])
  const local = join(root, 'local')
  const peer = join(root, 'peer')
  git(root, ['clone', 'remote.git', 'local'])
  configureRepository(local)
  await writeFile(join(local, 'update.txt'), 'initial\n')
  git(local, ['add', 'update.txt'])
  git(local, ['commit', '-m', 'initial'])
  git(local, ['push', '-u', 'origin', 'main'])
  git(root, ['clone', 'remote.git', 'peer'])
  configureRepository(peer)
  return { root, local, peer }
}

async function pushFromPeer(repository, filename, contents) {
  await writeFile(join(repository.peer, filename), contents)
  git(repository.peer, ['add', filename])
  git(repository.peer, ['commit', '-m', `update ${filename}`])
  git(repository.peer, ['push'])
}

function registryFor(entries) {
  return {
    get(id) {
      return entries.has(id)
        ? { workspaceId: id, defaultEnvironmentId: `env:${id}` }
        : undefined
    },
    environments: {
      mainDirectory(environmentId) {
        return entries.get(String(environmentId).replace(/^env:/, ''))
      },
    },
  }
}

test('fast-forwards from the configured upstream, then reports up to date', async (t) => {
  const repository = await makeRepository(t)
  await pushFromPeer(repository, 'update.txt', 'latest\n')
  const peerHead = git(repository.peer, ['rev-parse', 'HEAD'])
  const before = git(repository.local, ['rev-parse', 'HEAD'])
  const puller = new WorkspacePuller({
    registry: registryFor(new Map([['ws', repository.local]])),
    timeoutMs: 20_000,
  })

  const result = await puller.pull('ws')
  assert.equal(result.ok, true)
  assert.equal(result.status, 'updated')
  assert.equal(result.branch, 'main')
  assert.equal(result.before, before)
  assert.equal(result.after, peerHead)
  assert.equal(git(repository.local, ['rev-parse', 'HEAD']), peerHead)
  assert.equal(await readFile(join(repository.local, 'update.txt'), 'utf8'), 'latest\n')

  const again = await puller.pull('ws')
  assert.deepEqual(again, {
    ok: true,
    status: 'up-to-date',
    branch: 'main',
    before: peerHead,
    after: peerHead,
  })
})

test('keeps fast-forward semantics when the user configures pull.rebase', async (t) => {
  const repository = await makeRepository(t)
  git(repository.local, ['config', 'pull.rebase', 'true'])
  await pushFromPeer(repository, 'update.txt', 'next\n')
  const peerHead = git(repository.peer, ['rev-parse', 'HEAD'])
  const puller = new WorkspacePuller({
    registry: registryFor(new Map([['ws', repository.local]])),
    timeoutMs: 20_000,
  })

  const result = await puller.pull('ws')
  assert.equal(result.ok, true)
  assert.equal(result.status, 'updated')
  assert.equal(result.after, peerHead)
  assert.equal(git(repository.local, ['rev-parse', 'HEAD']), peerHead)
})

test('classifies missing, unavailable, and non-Git Workspaces', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-workspace-pull-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const plain = join(root, 'plain')
  const removed = join(root, 'removed')
  await mkdir(plain)
  await mkdir(removed)
  await rm(removed, { recursive: true })
  const puller = new WorkspacePuller({
    registry: registryFor(new Map([['plain', plain], ['removed', removed], ['empty', '']])),
  })

  assert.deepEqual(await puller.pull('missing'), { ok: false, code: 'workspace-not-found' })
  assert.deepEqual(await puller.pull('removed'), { ok: false, code: 'workspace-unavailable' })
  assert.deepEqual(await puller.pull('empty'), { ok: false, code: 'workspace-unavailable' })
  const notGit = await puller.pull('plain')
  assert.equal(notGit.ok, false)
  assert.equal(notGit.code, 'not-git')
})

test('reports a detached HEAD', async (t) => {
  const repository = await makeRepository(t)
  git(repository.local, ['checkout', '--detach'])
  const head = git(repository.local, ['rev-parse', 'HEAD'])
  const puller = new WorkspacePuller({
    registry: registryFor(new Map([['ws', repository.local]])),
  })

  assert.deepEqual(await puller.pull('ws'), { ok: false, code: 'detached-head' })
  assert.equal(git(repository.local, ['rev-parse', 'HEAD']), head)
})

test('reports a branch without an upstream', async (t) => {
  const repository = await makeRepository(t)
  git(repository.local, ['switch', '-c', 'topic'])
  const puller = new WorkspacePuller({
    registry: registryFor(new Map([['ws', repository.local]])),
  })

  assert.deepEqual(await puller.pull('ws'), { ok: false, code: 'no-upstream' })
})

test('refuses a diverged branch without changing or merging it', async (t) => {
  const repository = await makeRepository(t)
  await writeFile(join(repository.local, 'local.txt'), 'local\n')
  git(repository.local, ['add', 'local.txt'])
  git(repository.local, ['commit', '-m', 'local work'])
  const localHead = git(repository.local, ['rev-parse', 'HEAD'])
  await pushFromPeer(repository, 'remote.txt', 'remote\n')

  const puller = new WorkspacePuller({
    registry: registryFor(new Map([['ws', repository.local]])),
  })
  const result = await puller.pull('ws')

  assert.equal(result.ok, false)
  assert.equal(result.code, 'git-failed')
  assert.equal(typeof result.detail, 'string')
  assert.ok(result.detail.length > 0)
  assert.equal(git(repository.local, ['rev-parse', 'HEAD']), localHead)
  assert.equal(git(repository.local, ['rev-list', '--count', '--min-parents=2', 'HEAD']), '0')
})

test('leaves conflicting local changes untouched', async (t) => {
  const repository = await makeRepository(t)
  await writeFile(join(repository.local, 'update.txt'), 'local edit\n')
  const head = git(repository.local, ['rev-parse', 'HEAD'])
  await pushFromPeer(repository, 'update.txt', 'remote edit\n')

  const puller = new WorkspacePuller({
    registry: registryFor(new Map([['ws', repository.local]])),
  })
  const result = await puller.pull('ws')

  assert.equal(result.ok, false)
  assert.equal(result.code, 'git-failed')
  assert.equal(git(repository.local, ['rev-parse', 'HEAD']), head)
  assert.equal(await readFile(join(repository.local, 'update.txt'), 'utf8'), 'local edit\n')
})

test('serializes concurrent pulls for the same repository directory', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-workspace-pull-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  let release
  let markStarted
  const started = new Promise((resolve) => { markStarted = resolve })
  const gate = new Promise((resolve) => { release = resolve })
  let calls = 0
  const run = async () => {
    calls += 1
    markStarted()
    await gate
    return { exitCode: null, stdout: '', stderr: '', timedOut: true, aborted: false }
  }
  const puller = new WorkspacePuller({
    registry: registryFor(new Map([['ws', directory]])),
    run,
  })

  const first = puller.pull('ws')
  await started
  assert.deepEqual(await puller.pull('ws'), { ok: false, code: 'busy' })
  release()
  assert.deepEqual(await first, { ok: false, code: 'timeout' })
  assert.equal(calls, 1)
  puller.dispose()
})

test('runGit enforces its deadline and rejects an already aborted signal', { skip: process.platform === 'win32' }, async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-workspace-pull-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  git(directory, ['init', '--initial-branch=main'])

  const controller = new AbortController()
  controller.abort()
  const aborted = await runGit(['status'], { cwd: directory, signal: controller.signal })
  assert.equal(aborted.aborted, true)
  assert.equal(aborted.exitCode, null)

  const startedAt = Date.now()
  const timedOut = await runGit(
    ['-c', 'alias.wait=!sleep 5', 'wait'],
    { cwd: directory, timeoutMs: 150 },
  )
  assert.equal(timedOut.timedOut, true)
  assert.ok(Date.now() - startedAt < 4_000, 'the timed-out process group should close promptly')
})

test('sanitizeDetail removes terminal controls and URL credentials', () => {
  const detail = sanitizeDetail('\u001b[31mfatal: https://user:secret@example.com/repo.git\u001b[0m\n  failed')
  assert.equal(detail, 'fatal: https://***@example.com/repo.git failed')
  assert.equal(sanitizeDetail('x'.repeat(1_000)).length, 600)
  assert.equal(sanitizeDetail(undefined), '')
})
