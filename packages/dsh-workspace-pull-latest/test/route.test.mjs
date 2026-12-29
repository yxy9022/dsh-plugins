import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { createPullRoute } from '../index.js'

test('pull route validates caller, method, origin, media type, and body', async (t) => {
  const calls = []
  const route = createPullRoute({
    async pull(workspaceId) {
      calls.push(workspaceId)
      return {
        ok: true,
        status: 'updated',
        branch: 'main',
        before: '1111111111111111111111111111111111111111',
        after: '2222222222222222222222222222222222222222',
      }
    },
  })
  assert.equal(route.kind, 'exact')
  assert.equal(route.auth, 'required')
  assert.equal(route.path, '/workspace-pull-latest/pull')

  let peer = { principal: { kind: 'owner' } }
  const server = http.createServer((request, response) => {
    void route.handler(request, response, peer)
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise((resolve) => server.close(resolve)))
  const address = server.address()
  assert.ok(typeof address === 'object' && address !== null)
  const base = `http://127.0.0.1:${address.port}`

  let response = await fetch(base)
  assert.equal(response.status, 405)
  assert.equal(response.headers.get('allow'), 'POST')
  assert.equal(response.headers.get('cache-control'), 'no-store')

  peer = undefined
  response = await fetch(base, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ workspaceId: 'ws-1' }),
  })
  assert.equal(response.status, 403)
  assert.deepEqual(await response.json(), { ok: false, code: 'forbidden' })

  peer = { principal: { kind: 'owner' } }
  response = await fetch(base, {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: JSON.stringify({ workspaceId: 'ws-1' }),
  })
  assert.equal(response.status, 415)

  response = await fetch(base, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'http://not-this-host.example' },
    body: JSON.stringify({ workspaceId: 'ws-1' }),
  })
  assert.equal(response.status, 403)
  assert.deepEqual(await response.json(), { ok: false, code: 'origin' })

  for (const body of ['not-json', '{}', '{"workspaceId":""}', '{"workspaceId":42}']) {
    response = await fetch(base, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    })
    assert.equal(response.status, 400)
    assert.deepEqual(await response.json(), { ok: false, code: 'bad-request' })
  }

  response = await fetch(base, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ workspaceId: 'x'.repeat(5_000) }),
  })
  assert.equal(response.status, 413)
  assert.deepEqual(await response.json(), { ok: false, code: 'payload-too-large' })

  response = await fetch(base, {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ workspaceId: 'ws-1' }),
  })
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const body = await response.json()
  assert.equal(body.ok, true)
  assert.equal(body.status, 'updated')
  assert.deepEqual(calls, ['ws-1'])
})

test('pull route maps executor failures to JSON statuses', async (t) => {
  let outcome = { ok: false, code: 'workspace-not-found' }
  const route = createPullRoute({ pull: async () => outcome })
  const server = http.createServer((request, response) => {
    void route.handler(request, response, { principal: { kind: 'owner' } })
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise((resolve) => server.close(resolve)))
  const address = server.address()
  assert.ok(typeof address === 'object' && address !== null)
  const url = `http://127.0.0.1:${address.port}`
  const post = () => fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ workspaceId: 'ws-1' }),
  })

  let response = await post()
  assert.equal(response.status, 404)
  assert.deepEqual(await response.json(), outcome)

  outcome = { ok: false, code: 'git-failed', detail: 'fatal: diverged' }
  response = await post()
  assert.equal(response.status, 409)
  assert.deepEqual(await response.json(), outcome)

  outcome = { ok: false, code: 'internal' }
  response = await post()
  assert.equal(response.status, 503)
})
