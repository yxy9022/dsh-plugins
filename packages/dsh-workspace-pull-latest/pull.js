/**
 * Git fast-forward semantics for a Workspace's main folder.
 *
 * The Host resolves the directory from its registry; the Client never supplies
 * a filesystem path. Pulling uses the branch's configured upstream and never
 * creates a merge commit or stashes local work.
 */
import { spawn } from 'node:child_process'
import { realpathSync, statSync } from 'node:fs'

const DEFAULT_TIMEOUT_MS = 120_000
const MAX_CAPTURE_CHARS = 64 * 1024
const MAX_DETAIL_CHARS = 600

/** @param {string} code @param {string} [detail] */
function failure(code, detail) {
  return detail === undefined || detail === ''
    ? { ok: false, code }
    : { ok: false, code, detail }
}

/**
 * Read the directory a Workspace starts new Sessions in. DSH 0.4 stores it in
 * the Workspace's default environment; the direct path remains a fallback.
 * @param {any} registry Workspace registry from the Host context.
 * @param {any} workspace Workspace returned by `registry.get(id)`.
 * @returns {string | undefined}
 */
export function workspaceMainDirectory(registry, workspace) {
  if (workspace === null || typeof workspace !== 'object') return undefined
  const environments = registry?.environments
  if (workspace.defaultEnvironmentId !== undefined
    && environments !== null && typeof environments === 'object'
    && typeof environments.mainDirectory === 'function') {
    try {
      return environments.mainDirectory(workspace.defaultEnvironmentId)
    } catch {
      // An unknown environment has no directory to pull into.
    }
  }
  return typeof workspace.path === 'string' ? workspace.path : undefined
}

/**
 * Keep Git output useful in a toast without credentials or terminal control
 * sequences.
 * @param {unknown} value Raw Git output.
 * @returns {string}
 */
export function sanitizeDetail(value) {
  if (typeof value !== 'string') return ''
  return value
    .replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/([a-z][a-z0-9+.-]*:\/\/)[^\s/@]+@/gi, '$1***@')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_DETAIL_CHARS)
}

/**
 * Run Git with piped output, a deadline, and no interactive prompts.
 * @param {string[]} args
 * @param {{ cwd: string, timeoutMs?: number, signal?: AbortSignal, env?: Record<string, string> }} options
 */
export function runGit(args, options) {
  const { cwd, timeoutMs = DEFAULT_TIMEOUT_MS, signal, env } = options
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve({ exitCode: null, stdout: '', stderr: '', timedOut: false, aborted: true })
      return
    }

    let child
    try {
      child = spawn('git', args, {
        cwd,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
        // On POSIX, give Git its own process group so a timeout or unload also
        // terminates credential helpers and transport children that hold pipes.
        detached: process.platform !== 'win32',
        env: {
          ...process.env,
          GIT_TERMINAL_PROMPT: '0',
          GCM_INTERACTIVE: 'never',
          SSH_ASKPASS_REQUIRE: 'never',
          ...env,
        },
      })
    } catch (error) {
      resolve({
        exitCode: null,
        stdout: '',
        stderr: '',
        timedOut: false,
        aborted: false,
        errorCode: typeof error?.code === 'string' ? error.code : 'SPAWN',
      })
      return
    }

    let stdout = ''
    let stderr = ''
    let timedOut = false
    let aborted = false
    let settled = false
    let timer
    let killTimer

    const cleanup = () => {
      clearTimeout(timer)
      clearTimeout(killTimer)
      signal?.removeEventListener('abort', onAbort)
    }
    const finish = (result) => {
      if (settled) return
      settled = true
      cleanup()
      resolve(result)
    }
    const terminate = () => {
      const signalGroup = (signal) => {
        if (process.platform === 'win32' || typeof child.pid !== 'number') {
          try {
            child.kill(signal)
          } catch {
            // The process already exited.
          }
          return
        }
        try {
          process.kill(-child.pid, signal)
        } catch {
          try {
            child.kill(signal)
          } catch {
            // The process already exited.
          }
        }
      }
      signalGroup('SIGTERM')
      killTimer = setTimeout(() => {
        signalGroup('SIGKILL')
      }, 2_000)
      killTimer.unref?.()
    }
    const onAbort = () => {
      if (settled) return
      aborted = true
      terminate()
    }

    signal?.addEventListener('abort', onAbort, { once: true })
    child.stdout.on('data', (chunk) => {
      stdout = (stdout + chunk.toString('utf8')).slice(-MAX_CAPTURE_CHARS)
    })
    child.stderr.on('data', (chunk) => {
      stderr = (stderr + chunk.toString('utf8')).slice(-MAX_CAPTURE_CHARS)
    })
    child.on('error', (error) => {
      finish({
        exitCode: null,
        stdout,
        stderr,
        timedOut,
        aborted,
        errorCode: typeof error?.code === 'string' ? error.code : 'SPAWN',
      })
    })
    child.on('close', (code) => {
      finish({ exitCode: code, stdout, stderr, timedOut, aborted })
    })
    timer = setTimeout(() => {
      if (settled) return
      timedOut = true
      terminate()
    }, timeoutMs)
  })
}

/**
 * Serialize pulls by repository directory and classify Git failures.
 */
export class WorkspacePuller {
  /**
   * @param {{ registry: any, run?: typeof runGit, timeoutMs?: number }} options
   */
  constructor({ registry, run = runGit, timeoutMs = DEFAULT_TIMEOUT_MS }) {
    this.registry = registry
    this.run = run
    this.timeoutMs = timeoutMs
    this.active = new Map()
    this.controllers = new Set()
  }

  /** Stop Git children when the plugin unloads. */
  dispose() {
    for (const controller of this.controllers) controller.abort()
    this.controllers.clear()
  }

  /**
   * @param {string} workspaceId
   * @returns {Promise<Record<string, unknown>>}
   */
  async pull(workspaceId) {
    let workspace
    try {
      workspace = typeof this.registry?.get === 'function'
        ? this.registry.get(workspaceId)
        : undefined
    } catch {
      workspace = undefined
    }
    if (workspace === undefined || workspace === null) return failure('workspace-not-found')

    const directory = workspaceMainDirectory(this.registry, workspace)
    if (typeof directory !== 'string' || directory === '') return failure('workspace-unavailable')

    let cwd
    try {
      cwd = realpathSync(directory)
      if (!statSync(cwd).isDirectory()) return failure('workspace-unavailable')
    } catch {
      return failure('workspace-unavailable')
    }

    if (this.active.has(cwd)) return failure('busy')
    const controller = new AbortController()
    this.active.set(cwd, controller)
    this.controllers.add(controller)
    try {
      return await this.pullAt(cwd, controller.signal)
    } finally {
      this.controllers.delete(controller)
      this.active.delete(cwd)
    }
  }

  async git(args, cwd, signal) {
    try {
      return await this.run(args, { cwd, timeoutMs: this.timeoutMs, signal })
    } catch {
      return { exitCode: null, stdout: '', stderr: '', timedOut: false, aborted: signal.aborted, errorCode: 'SPAWN' }
    }
  }

  transportFailure(result) {
    if (result.timedOut) return failure('timeout')
    if (result.aborted) return failure('aborted')
    if (result.errorCode !== undefined) {
      return failure('git-unavailable', result.errorCode === 'ENOENT' ? undefined : sanitizeDetail(result.stderr))
    }
    return undefined
  }

  async pullAt(cwd, signal) {
    const inside = await this.git(['rev-parse', '--is-inside-work-tree'], cwd, signal)
    const insideFailure = this.transportFailure(inside)
    if (insideFailure !== undefined) return insideFailure
    if (inside.exitCode !== 0 || inside.stdout.trim() !== 'true') {
      return failure('not-git', sanitizeDetail(inside.stderr || inside.stdout))
    }

    const branchResult = await this.git(['symbolic-ref', '--quiet', '--short', 'HEAD'], cwd, signal)
    const branchFailure = this.transportFailure(branchResult)
    if (branchFailure !== undefined) return branchFailure
    const branch = branchResult.stdout.trim()
    if (branchResult.exitCode !== 0 || branch === '') return failure('detached-head')

    const upstream = await this.git(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}'], cwd, signal)
    const upstreamFailure = this.transportFailure(upstream)
    if (upstreamFailure !== undefined) return upstreamFailure
    if (upstream.exitCode !== 0) return failure('no-upstream')

    const beforeResult = await this.git(['rev-parse', 'HEAD'], cwd, signal)
    const beforeFailure = this.transportFailure(beforeResult)
    if (beforeFailure !== undefined) return beforeFailure
    const before = beforeResult.stdout.trim()
    if (beforeResult.exitCode !== 0 || before === '') {
      return failure('git-failed', sanitizeDetail(beforeResult.stderr || beforeResult.stdout))
    }

    const pulled = await this.git(['pull', '--ff-only', '--no-rebase'], cwd, signal)
    const pullFailure = this.transportFailure(pulled)
    if (pullFailure !== undefined) return pullFailure
    if (pulled.exitCode !== 0) {
      return failure('git-failed', sanitizeDetail(pulled.stderr || pulled.stdout))
    }

    const afterResult = await this.git(['rev-parse', 'HEAD'], cwd, signal)
    const afterFailure = this.transportFailure(afterResult)
    if (afterFailure !== undefined) return afterFailure
    const after = afterResult.stdout.trim()
    if (afterResult.exitCode !== 0 || after === '') {
      return failure('git-failed', sanitizeDetail(afterResult.stderr || afterResult.stdout))
    }

    return {
      ok: true,
      status: before === after ? 'up-to-date' : 'updated',
      branch,
      before,
      after,
    }
  }
}
