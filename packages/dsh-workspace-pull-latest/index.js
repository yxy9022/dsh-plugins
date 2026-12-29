/**
 * Owner-only Host route that fast-forwards a Workspace's current Git branch.
 *
 * The browser sends only a registered Workspace id. The Host resolves its main
 * folder, runs Git without a shell, and returns a structured outcome for the
 * Workspace menu action to present.
 */
import { WorkspacePuller } from './pull.js'

export const inject = ['workspaceRegistry']

const ROUTE_PATH = '/workspace-pull-latest/pull'
const MAX_BODY_BYTES = 4 * 1024

/** @param {import('node:http').ServerResponse} response */
function sendJson(response, status, payload) {
  response.statusCode = status
  response.setHeader('content-type', 'application/json; charset=utf-8')
  response.setHeader('cache-control', 'no-store')
  response.end(JSON.stringify(payload))
}

/** @param {import('node:http').ServerResponse} response */
function sendMethodNotAllowed(response) {
  response.statusCode = 405
  response.setHeader('allow', 'POST')
  response.setHeader('cache-control', 'no-store')
  response.end()
}

/** A present Origin must match the request Host. @param {import('node:http').IncomingMessage} request */
function sameOrigin(request) {
  const origin = request.headers.origin
  if (origin === undefined || origin === '') return true
  try {
    return request.headers.host !== undefined && new URL(origin).host === request.headers.host
  } catch {
    return false
  }
}

/**
 * Read a small JSON body and drain oversized input so the refusal is readable.
 * @param {import('node:http').IncomingMessage} request
 * @returns {Promise<string | null>} UTF-8 body, or null above the size ceiling.
 */
async function readBoundedBody(request) {
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.byteLength
    if (size > MAX_BODY_BYTES) {
      request.resume()
      return null
    }
    chunks.push(chunk)
  }
  return Buffer.concat(chunks, size).toString('utf8')
}

/** @param {unknown} value */
function validWorkspaceId(value) {
  return typeof value === 'string' && value !== '' && value.length <= 512
}

/** @param {{ ok: boolean, code?: string }} result */
function statusFor(result) {
  if (result.ok) return 200
  switch (result.code) {
    case 'workspace-not-found':
      return 404
    case 'busy':
    case 'not-git':
    case 'detached-head':
    case 'no-upstream':
    case 'git-failed':
    case 'git-unavailable':
    case 'workspace-unavailable':
    case 'timeout':
      return 409
    case 'aborted':
    case 'internal':
      return 503
    default:
      return 500
  }
}

/**
 * Build the route definition from a pull executor.
 * @param {{ pull(workspaceId: string): Promise<Record<string, unknown>> }} puller
 */
export function createPullRoute(puller) {
  return {
    kind: 'exact',
    path: ROUTE_PATH,
    auth: 'required',
    handler: async (request, response, peer) => {
      if (peer?.principal?.kind !== 'owner') {
        sendJson(response, 403, { ok: false, code: 'forbidden' })
        return
      }
      if (request.method !== 'POST') {
        sendMethodNotAllowed(response)
        return
      }
      if (!sameOrigin(request)) {
        sendJson(response, 403, { ok: false, code: 'origin' })
        return
      }
      const mediaType = String(request.headers['content-type']).split(';', 1)[0]?.trim().toLowerCase()
      if (mediaType !== 'application/json') {
        sendJson(response, 415, { ok: false, code: 'unsupported-media-type' })
        return
      }

      let text
      try {
        text = await readBoundedBody(request)
      } catch {
        sendJson(response, 400, { ok: false, code: 'bad-request' })
        return
      }
      if (text === null) {
        sendJson(response, 413, { ok: false, code: 'payload-too-large' })
        return
      }

      let workspaceId
      try {
        workspaceId = JSON.parse(text)?.workspaceId
      } catch {
        workspaceId = undefined
      }
      if (!validWorkspaceId(workspaceId)) {
        sendJson(response, 400, { ok: false, code: 'bad-request' })
        return
      }

      let result
      try {
        result = await puller.pull(workspaceId)
      } catch {
        result = { ok: false, code: 'internal' }
      }
      sendJson(response, statusFor(result), result)
    },
  }
}

/** @param {import('@deepseek-ai/cordis').Context} ctx */
export function apply(ctx) {
  const puller = new WorkspacePuller({ registry: ctx.workspaceRegistry })
  ctx.effect(() => () => puller.dispose(), 'workspace-pull-latest: running pulls')
  ctx.inject(['webServer'], (scope) => {
    scope.effect(
      () => scope.webServer.register(createPullRoute(puller)),
      `workspace-pull-latest: POST ${ROUTE_PATH}`,
    )
  })
}
