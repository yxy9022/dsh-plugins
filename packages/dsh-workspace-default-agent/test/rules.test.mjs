import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  canonicalPath, mappedPreset, mappedPresetForWorkspace, normalizeMappings, workspaceMainDirectory,
} from '../rules.js'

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
    {},
    { workspaceId: '  ', agentPreset: 'standard' },
    { workspacePath: 'relative/path', agentPreset: 'standard' },
    { workspacePath: '/tmp/example', agentPreset: '   ' },
    { workspacePath: '/tmp/example' },
  ]), [])
  assert.equal(mappedPreset([{ workspacePath: '/tmp/example', agentPreset: 'standard' }], ''), undefined)
})

test('uses an id rule for a Workspace without depending on its directory', () => {
  assert.equal(
    mappedPresetForWorkspace([
      { workspaceId: 'workspace-a', workspacePath: '/stale/path', agentPreset: 'standard' },
    ], { workspaceId: 'workspace-a', cwd: '/current/path' }),
    'standard',
  )
  assert.equal(
    mappedPresetForWorkspace([{ workspaceId: 'workspace-a', agentPreset: 'standard' }], { workspaceId: 'workspace-b' }),
    undefined,
  )
})

test('keeps 1.0.0 path rules working, including for a Workspace created by id', (t) => {
  const root = tempRoot(t)
  const rules = [{ workspacePath: root, agentPreset: 'chat' }]

  assert.equal(mappedPresetForWorkspace(rules, { workspaceId: 'workspace-a', cwd: root }), 'chat')
  assert.equal(mappedPresetForWorkspace(rules, { cwd: root }), 'chat')
})

test('does not apply id rules to a directory-only request', (t) => {
  const root = tempRoot(t)
  const rules = [{ workspaceId: 'workspace-a', workspacePath: root, agentPreset: 'chat' }]

  assert.equal(mappedPresetForWorkspace(rules, { cwd: root }), undefined)
})

test('an id rule wins over a legacy path rule for the same Workspace', (t) => {
  const root = tempRoot(t)
  const rules = [
    { workspacePath: root, agentPreset: 'standard' },
    { workspaceId: 'workspace-a', agentPreset: 'chat' },
  ]

  assert.equal(mappedPresetForWorkspace(rules, { workspaceId: 'workspace-a', cwd: root }), 'chat')
  assert.equal(mappedPresetForWorkspace(rules, { workspaceId: 'workspace-b', cwd: root }), 'standard')
})

test('keeps id and legacy path rules as separate targets', (t) => {
  const root = tempRoot(t)
  const normalized = normalizeMappings([
    { workspacePath: root, agentPreset: 'standard' },
    { workspaceId: 'workspace-a', agentPreset: 'chat' },
    { workspaceId: 'workspace-a', agentPreset: 'minimal' },
  ])

  assert.equal(normalized.length, 2)
  assert.equal(mappedPresetForWorkspace(normalized, { workspaceId: 'workspace-a', cwd: root }), 'minimal')
})

test('reads the main directory from the default environment in 0.4 and the path in 0.3', () => {
  const registry = {
    environments: {
      mainDirectory(id) {
        if (id !== 'env-a') throw new Error('unknown environment')
        return '/workspace-a'
      },
    },
  }

  assert.equal(workspaceMainDirectory(registry, {
    id: 'workspace-a', defaultEnvironmentId: 'env-a', path: '/stale',
  }), '/workspace-a')
  assert.equal(workspaceMainDirectory(registry, { id: 'workspace-a', path: '/workspace-old' }), '/workspace-old')
  assert.equal(workspaceMainDirectory(registry, { id: 'workspace-a', defaultEnvironmentId: 'missing' }), undefined)
  assert.equal(workspaceMainDirectory(registry, undefined), undefined)
})
