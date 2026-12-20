import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { canonicalPath, mappedPreset, normalizeMappings } from '../rules.js'

function tempRoot(t) {
  const root = mkdtempSync(join(tmpdir(), 'wda-rules-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  return root
}

test('keeps DSH default behavior for an unmapped Workspace', (t) => {
  const root = tempRoot(t)
  const mapped = join(root, 'mapped')
  const other = join(root, 'other')
  mkdirSync(mapped)
  mkdirSync(other)

  assert.equal(mappedPreset([{ workspacePath: mapped, agentPreset: 'standard' }], other), undefined)
})

test('uses the mapped Agent for a matching Workspace and trims its id', (t) => {
  const root = tempRoot(t)

  assert.equal(
    mappedPreset([{ workspacePath: root, agentPreset: '  custom-preset  ' }], root),
    'custom-preset',
  )
})

test('later duplicate rules win, matching the settings UI', (t) => {
  const root = tempRoot(t)

  assert.equal(mappedPreset([
    { workspacePath: root, agentPreset: 'standard' },
    { workspacePath: root, agentPreset: 'chat' },
  ], root), 'chat')
  assert.equal(normalizeMappings([
    { workspacePath: root, agentPreset: 'standard' },
    { workspacePath: root, agentPreset: 'chat' },
  ]).length, 1)
})

test('compares Workspace paths canonically across symbolic links', (t) => {
  const root = tempRoot(t)
  const real = join(root, 'real')
  const alias = join(root, 'alias')
  mkdirSync(real)
  symlinkSync(real, alias)

  assert.equal(canonicalPath(alias), canonicalPath(real))
  assert.equal(
    mappedPreset([{ workspacePath: real, agentPreset: 'standard' }], alias),
    'standard',
  )
})

test('drops malformed rules instead of breaking every new session', () => {
  assert.deepEqual(normalizeMappings(null), [])
  assert.deepEqual(normalizeMappings([
    null,
    { workspacePath: 'relative/path', agentPreset: 'standard' },
    { workspacePath: '/tmp/example', agentPreset: '   ' },
    { workspacePath: '/tmp/example' },
  ]), [])
  assert.equal(mappedPreset([{ workspacePath: '/tmp/example', agentPreset: 'standard' }], ''), undefined)
})
