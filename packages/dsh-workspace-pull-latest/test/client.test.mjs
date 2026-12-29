import test from 'node:test'
import assert from 'node:assert/strict'

let definition
globalThis.window = {
  __ModuleLoader__: {
    load(value) {
      definition = value
    },
  },
}
await import('../client.js')
delete globalThis.window

const fakeReact = {
  createElement(type, props, ...children) {
    return { type, props, children }
  },
}
const moduleExports = definition.factory((name) => {
  if (name === 'react') return fakeReact
  throw new Error(`unexpected require: ${name}`)
})

function createHarness() {
  let currentLocale = 'zh'
  const dictionaries = new Map()
  const notices = []
  const disposers = []
  let contribution
  let icon
  const ctx = {
    effect(callback) {
      const dispose = callback()
      if (typeof dispose === 'function') disposers.push(dispose)
    },
    locale: {
      register(namespace, values) {
        dictionaries.set(namespace, values)
        return () => {}
      },
      bind(namespace) {
        return (key, params) => {
          const values = dictionaries.get(namespace)
          let value = values?.[currentLocale]?.[key] ?? values?.en?.[key]
          if (typeof value !== 'string') value = key
          return value.replace(/\{(\w+)\}/g, (_match, name) => params?.[name] ?? '')
        }
      },
    },
    contextMenus: {
      register(value) {
        contribution = value
        return () => {}
      },
      notify(text, success = false) {
        notices.push({ text, success })
      },
    },
    slots: {
      inject(name, callback) {
        if (name !== 'contextMenu.icon') throw new Error(`unexpected slot: ${name}`)
        const dispose = callback()
        if (typeof dispose === 'function') disposers.push(dispose)
      },
      register(options, component) {
        icon = { options, component }
        return () => {}
      },
    },
  }
  return {
    ctx,
    notices,
    get contribution() { return contribution },
    get icon() { return icon },
    setLocale(value) { currentLocale = value },
    dispose() {
      for (const disposer of disposers) disposer()
      disposers.length = 0
    },
  }
}

function resolveAction(harness, workspaceId = 'ws-1', displayTitle = '测试工作区') {
  const actions = harness.contribution.resolve(
    { workspaceId, path: '/tmp/example', displayTitle },
    new AbortController().signal,
  )
  assert.equal(actions.length, 1)
  return actions[0]
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

test('client registers the workspace menu action and its icon', () => {
  assert.equal(definition.id, 'dsh-workspace-pull-latest')
  assert.deepEqual(moduleExports.inject, ['contextMenus', 'locale', 'slots'])
  const harness = createHarness()
  moduleExports.apply(harness.ctx)
  assert.equal(harness.contribution.id, 'workspace.pullLatest')
  assert.equal(harness.contribution.target, 'workspace')
  assert.equal(harness.contribution.order, 150)

  const action = resolveAction(harness)
  assert.equal(action.label, '拉取最新')
  assert.equal(action.disabled, false)
  assert.equal(action.icon.key, 'workspacePullLatest.pull')
  assert.equal(harness.icon.options.name, 'contextMenu.icon')
  assert.equal(harness.icon.options.key, 'workspacePullLatest.pull')
  const rendered = harness.icon.component()
  assert.equal(rendered.type, 'svg')
  assert.equal(rendered.props.width, 16)
  assert.equal(rendered.children.length, 2)

  harness.setLocale('en')
  assert.equal(resolveAction(harness).label, 'Pull latest')
  harness.dispose()
})

test('client posts the Workspace id and reports a fast-forward update', async (t) => {
  const originalFetch = globalThis.fetch
  t.after(() => { globalThis.fetch = originalFetch })
  const harness = createHarness()
  moduleExports.apply(harness.ctx)
  let request
  globalThis.fetch = async (url, init) => {
    request = { url, init }
    return jsonResponse({
      ok: true,
      status: 'updated',
      branch: 'main',
      before: '1111111111111111111111111111111111111111',
      after: '2222222222222222222222222222222222222222',
    })
  }

  await resolveAction(harness).run()
  assert.equal(request.url, '/workspace-pull-latest/pull')
  assert.equal(request.init.method, 'POST')
  assert.equal(request.init.credentials, 'same-origin')
  assert.equal(request.init.headers['content-type'], 'application/json')
  assert.deepEqual(JSON.parse(request.init.body), { workspaceId: 'ws-1' })
  assert.deepEqual(harness.notices, [
    { text: '正在为「测试工作区」拉取最新代码…', success: false },
    { text: '已拉取 main：11111111 → 22222222', success: true },
  ])
  harness.dispose()
})

test('client reports up-to-date and localized failure messages', async (t) => {
  const originalFetch = globalThis.fetch
  t.after(() => { globalThis.fetch = originalFetch })
  const harness = createHarness()
  moduleExports.apply(harness.ctx)
  let response = {
    ok: true,
    status: 'up-to-date',
    branch: 'main',
    before: '1111111111111111111111111111111111111111',
    after: '1111111111111111111111111111111111111111',
  }
  globalThis.fetch = async () => jsonResponse(response)
  await resolveAction(harness).run()
  assert.equal(harness.notices.at(-1).text, 'main 已是最新')
  assert.equal(harness.notices.at(-1).success, true)

  response = { ok: false, code: 'busy' }
  await resolveAction(harness).run()
  assert.deepEqual(harness.notices.at(-1), { text: '这个工作区正在拉取中，请稍候。', success: false })

  response = { ok: false, code: 'git-failed', detail: 'fatal: Not possible to fast-forward' }
  await resolveAction(harness).run()
  assert.deepEqual(harness.notices.at(-1), {
    text: '拉取失败：fatal: Not possible to fast-forward',
    success: false,
  })

  harness.setLocale('en')
  response = { ok: false, code: 'no-upstream' }
  await resolveAction(harness).run()
  assert.deepEqual(harness.notices.at(-1), {
    text: 'This branch has no upstream branch. Set one before pulling.',
    success: false,
  })

  globalThis.fetch = async () => { throw new Error('offline') }
  await resolveAction(harness).run()
  assert.deepEqual(harness.notices.at(-1), {
    text: "Couldn't reach DSH to pull the latest changes.",
    success: false,
  })

  globalThis.fetch = async () => jsonResponse({ ok: true })
  await resolveAction(harness).run()
  assert.deepEqual(harness.notices.at(-1), {
    text: 'DSH returned an unexpected response. Try again.',
    success: false,
  })
  harness.dispose()
})

test('client disables the action while the same Workspace is pulling', async (t) => {
  const originalFetch = globalThis.fetch
  t.after(() => { globalThis.fetch = originalFetch })
  const harness = createHarness()
  moduleExports.apply(harness.ctx)
  let settleFetch
  globalThis.fetch = () => new Promise((resolve) => { settleFetch = resolve })

  const running = resolveAction(harness).run()
  const during = resolveAction(harness)
  assert.equal(during.disabled, true)
  assert.equal(during.label, '正在拉取…')
  assert.equal(harness.notices[0].text, '正在为「测试工作区」拉取最新代码…')

  settleFetch(jsonResponse({
    ok: true,
    status: 'up-to-date',
    branch: 'main',
    before: '1111111111111111111111111111111111111111',
    after: '1111111111111111111111111111111111111111',
  }))
  await running
  assert.equal(resolveAction(harness).disabled, false)
  assert.equal(harness.notices.at(-1).text, 'main 已是最新')
  harness.dispose()
})
