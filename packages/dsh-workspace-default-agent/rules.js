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
 * Drop malformed entries and duplicate Workspace paths. Later entries win,
 * which is the same precedence the Host uses when two rules name one path.
 * @param {unknown} input Raw `mappings` config value.
 * @returns {{ workspacePath: string, agentPreset: string }[]} Normalized rules.
 */
export function normalizeMappings(input) {
  if (!Array.isArray(input)) return []
  const byPath = new Map()
  for (const entry of input) {
    if (entry === null || typeof entry !== 'object') continue
    const workspacePath = canonicalPath(entry.workspacePath)
    if (workspacePath === undefined || typeof entry.agentPreset !== 'string') continue
    const agentPreset = entry.agentPreset.trim()
    if (agentPreset === '') continue
    byPath.set(workspacePath, { workspacePath, agentPreset })
  }
  return [...byPath.values()]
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
