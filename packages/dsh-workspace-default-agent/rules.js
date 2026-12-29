import { realpathSync } from 'node:fs'
import { isAbsolute, resolve } from 'node:path'

/**
 * Resolve one filesystem path to the form used for comparisons.
 * @param {unknown} value Candidate path.
 * @returns {string | undefined} Canonical absolute path, or undefined for unusable input.
 */
export function canonicalPath(value) {
  if (typeof value !== 'string' || value === '') return undefined
  try {
    return realpathSync(value)
  } catch {
    return isAbsolute(value) ? resolve(value) : undefined
  }
}

/**
 * Drop malformed entries and duplicate rule targets. Later entries win.
 * New rules are keyed by Workspace id; path rules written by 1.0.0 remain
 * supported and are keyed by canonical path.
 * @param {unknown} input Raw `mappings` config value.
 * @returns {{ workspaceId?: string, workspacePath?: string, agentPreset: string }[]} Normalized rules.
 */
export function normalizeMappings(input) {
  if (!Array.isArray(input)) return []
  const byTarget = new Map()
  for (const entry of input) {
    if (entry === null || typeof entry !== 'object') continue
    if (typeof entry.agentPreset !== 'string') continue
    const agentPreset = entry.agentPreset.trim()
    if (agentPreset === '') continue
    const workspaceId = typeof entry.workspaceId === 'string' && entry.workspaceId.trim() !== ''
      ? entry.workspaceId
      : undefined
    const workspacePath = canonicalPath(entry.workspacePath)
    if (workspaceId === undefined && workspacePath === undefined) continue
    const key = workspaceId === undefined ? `path:${workspacePath}` : `id:${workspaceId}`
    byTarget.set(key, {
      ...(workspaceId === undefined ? {} : { workspaceId }),
      ...(workspacePath === undefined ? {} : { workspacePath }),
      agentPreset,
    })
  }
  return [...byTarget.values()]
}

/**
 * Find the Agent that should be supplied for an otherwise unspecified new
 * session in this directory.
 * @param {unknown} mappings Raw `mappings` config value.
 * @param {unknown} cwd Session working directory.
 * @returns {string | undefined} Mapped preset id, or undefined to keep DSH's normal default.
 */
export function mappedPreset(mappings, cwd) {
  const target = canonicalPath(cwd)
  if (target === undefined) return undefined
  const rule = normalizeMappings(mappings).find(candidate => candidate.workspacePath === target)
  return rule?.agentPreset
}

/**
 * Find the Agent for one Session Controller create call. A rule keyed by
 * Workspace id wins; otherwise a 1.0.0 path rule is matched against the
 * directory. Id rules are not applied to a directory-only request, because
 * 0.4 no longer groups a Session by its cwd.
 * @param {unknown} mappings Raw `mappings` config value.
 * @param {{ workspaceId?: unknown, cwd?: unknown }} request Workspace id and directory of the create call.
 * @returns {string | undefined} Mapped preset id, or undefined to keep DSH's normal default.
 */
export function mappedPresetForWorkspace(mappings, request) {
  const rules = normalizeMappings(mappings)
  const workspaceId = request?.workspaceId
  if (typeof workspaceId === 'string' && workspaceId !== '') {
    const byId = rules.find(rule => rule.workspaceId === workspaceId)
    if (byId !== undefined) return byId.agentPreset
  }
  const target = canonicalPath(request?.cwd)
  if (target === undefined) return undefined
  const legacy = rules.find(rule => rule.workspaceId === undefined && rule.workspacePath === target)
  return legacy?.agentPreset
}

/**
 * Read the directory a Workspace starts new Sessions in. DSH 0.4 moved it
 * from the Workspace record into its default environment; 0.3 records keep
 * the direct path property.
 * @param {unknown} registry Workspace registry from the Host context.
 * @param {unknown} workspace Workspace returned by `registry.get(id)`.
 * @returns {string | undefined} Main directory, or undefined when unavailable.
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
      // An unknown environment has no directory to match against.
    }
  }
  return typeof workspace.path === 'string' ? workspace.path : undefined
}
