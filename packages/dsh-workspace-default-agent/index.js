/**
 * Default Agent selection for new sessions in selected Workspaces.
 *
 * DSH resolves an omitted Agent preset globally. This Host half fills one in
 * only when the Session Controller create call names no preset, then leaves
 * DSH's own create path to resolve, validate, and mount that Agent.
 */
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { realpathSync } from 'node:fs'
import { mappedPresetForWorkspace, workspaceMainDirectory } from './rules.js'

export const inject = ['sessionController', 'workspaceRegistry']

async function loadSchemastery() {
  try {
    return (await import('@deepseek-ai/schemastery')).default
  } catch (importError) {
    // A bundle linked into a profile does not sit under DSH's node_modules.
    // Resolve the schema library from the running installation instead. The
    // Host process does not necessarily carry the CLI's DSH_INSTALL_DIR, so
    // also try the installed DSH entry files and Desktop's resources root.
    const bases = []
    if (process.env.DSH_INSTALL_DIR) bases.push(join(process.env.DSH_INSTALL_DIR, 'package.json'))
    // npm CLI installs resolve the launcher through node_modules/.bin. That
    // entry has no .js suffix and may be a symlink, so use the script path
    // itself and its real target as resolution anchors.
    const script = process.argv[1]
    if (typeof script === 'string' && script !== '') {
      bases.push(script)
      try {
        bases.push(realpathSync(script))
      } catch {
        // Keep the launcher path even when it cannot be resolved.
      }
    }
    for (const argument of process.argv.slice(2)) {
      if (typeof argument === 'string' && /\.[cm]?js$/.test(argument)) bases.push(argument)
    }
    if (typeof process.resourcesPath === 'string') {
      bases.push(join(process.resourcesPath, 'app.asar', 'dsh', 'package.json'))
    }
    for (const base of bases) {
      try {
        const fromInstallation = createRequire(base)
        const modulePath = fromInstallation.resolve('@deepseek-ai/schemastery')
        return (await import(pathToFileURL(modulePath).href)).default
      } catch {
        // Try the next installation anchor.
      }
    }
    throw importError
  }
}

const z = await loadSchemastery()

export const Config = z.object({
  mappings: z.array(z.object({
    // DSH 0.4 rules name the Workspace. workspacePath keeps 1.0.0 rules working.
    workspaceId: z.string(),
    workspacePath: z.string(),
    agentPreset: z.string().required(),
  })).default([]).volatile(),
})

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {{ mappings: { get(): unknown } }} config
 */
export function apply(ctx, config) {
  ctx.inject(['settings'], (scope) => {
    scope.effect(() => scope.settings.configure({ auto: false }, ctx.fiber))
  })

  const service = ctx.sessionController
  // Cordis service access returns a tracing proxy; the method belongs to the
  // wrapped instance. The previous implementation in this profile established
  // this symbol; keep a fallback for a plain service object.
  const raw = service[Symbol.for('cordis.original')] ?? service
  const original = raw.create
  const hadOwn = Object.hasOwn(raw, 'create')
  const previous = hadOwn ? Object.getOwnPropertyDescriptor(raw, 'create') : undefined

  const readMappings = () => {
    const field = config?.mappings
    return typeof field?.get === 'function' ? field.get() : field
  }

  let active = true
  async function create(request) {
    if (active && request?.agentPreset === undefined) {
      let cwd
      if (request?.workspaceId !== undefined) {
        cwd = workspaceMainDirectory(
          ctx.workspaceRegistry,
          ctx.workspaceRegistry.get(request.workspaceId),
        )
      } else {
        cwd = request?.cwd ?? process.cwd()
      }
      const preset = mappedPresetForWorkspace(readMappings(), {
        workspaceId: request?.workspaceId,
        cwd,
      })
      if (preset !== undefined) request = { ...request, agentPreset: preset }
    }
    return Reflect.apply(original, this, [request])
  }

  raw.create = create
  ctx.effect(() => () => {
    // Another plugin may wrap this method after us. Leave its wrapper in
    // place, but make this layer a pass-through so unloading really disables
    // the rules even when the other wrapper keeps calling it.
    active = false
    if (raw.create !== create) return
    if (previous !== undefined) Object.defineProperty(raw, 'create', previous)
    else delete raw.create
  }, 'workspace-default-agent: sessionController.create delegate')
}
