window.__ModuleLoader__.load({
  id: 'dsh-workspace-pull-latest',
  factory(require) {
    const React = require('react')

    const NS = 'workspacePullLatest'
    const ENDPOINT = '/workspace-pull-latest/pull'
    const ICON_KEY = 'workspacePullLatest.pull'

    const en = {
      'menu.pull': 'Pull latest',
      'menu.pulling': 'Pulling latest…',
      'notice.progress': 'Pulling the latest changes for “{workspace}”…',
      'notice.updated': 'Pulled {branch}: {before} → {after}',
      'notice.upToDate': '{branch} is already up to date',
      'error.unauthorized': "This connection can't pull changes for Workspaces.",
      'error.network': "Couldn't reach DSH to pull the latest changes.",
      'error.response': 'DSH returned an unexpected response. Try again.',
      'error.notGit': "This Workspace isn't in a Git repository.",
      'error.workspaceNotFound': 'This Workspace no longer exists. Refresh and try again.',
      'error.workspaceUnavailable': "The Workspace's main folder is unavailable.",
      'error.detachedHead': 'HEAD is detached. Switch to a branch before pulling.',
      'error.noUpstream': 'This branch has no upstream branch. Set one before pulling.',
      'error.busy': 'A pull is already running for this Workspace.',
      'error.timeout': 'The pull timed out. Check your network or Git authentication and try again.',
      'error.gitUnavailable': "Git isn't available on this machine.",
      'error.gitFailed': 'Pull failed: {detail}',
      'error.aborted': 'The pull was cancelled.',
      'error.unknown': 'unknown error',
      'error.fallback': 'Pull failed: {detail}',
    }

    const zh = {
      'menu.pull': '拉取最新',
      'menu.pulling': '正在拉取…',
      'notice.progress': '正在为「{workspace}」拉取最新代码…',
      'notice.updated': '已拉取 {branch}：{before} → {after}',
      'notice.upToDate': '{branch} 已是最新',
      'error.unauthorized': '当前连接无法为工作区拉取代码。',
      'error.network': '无法连接 DSH 拉取最新代码，请重试。',
      'error.response': 'DSH 返回了无法识别的结果，请重试。',
      'error.notGit': '这个工作区不在 Git 仓库中。',
      'error.workspaceNotFound': '这个工作区已不存在，请刷新后重试。',
      'error.workspaceUnavailable': '工作区的主目录当前不可用。',
      'error.detachedHead': '当前处于分离 HEAD 状态，请先切换到分支再拉取。',
      'error.noUpstream': '当前分支还没有设置上游分支，请先设置后再拉取。',
      'error.busy': '这个工作区正在拉取中，请稍候。',
      'error.timeout': '拉取超时，请检查网络或 Git 认证后重试。',
      'error.gitUnavailable': '这台机器上找不到可用的 Git。',
      'error.gitFailed': '拉取失败：{detail}',
      'error.aborted': '拉取已取消。',
      'error.unknown': '未知错误',
      'error.fallback': '拉取失败：{detail}',
    }

    const CODE_KEYS = {
      'workspace-not-found': 'error.workspaceNotFound',
      'workspace-unavailable': 'error.workspaceUnavailable',
      'not-git': 'error.notGit',
      'detached-head': 'error.detachedHead',
      'no-upstream': 'error.noUpstream',
      busy: 'error.busy',
      timeout: 'error.timeout',
      'git-unavailable': 'error.gitUnavailable',
      aborted: 'error.aborted',
      unauthorized: 'error.unauthorized',
      forbidden: 'error.unauthorized',
      origin: 'error.unauthorized',
      network: 'error.network',
      response: 'error.response',
    }

    function PullIcon() {
      return React.createElement(
        'svg',
        {
          width: 16,
          height: 16,
          viewBox: '0 0 16 16',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.4,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': true,
        },
        React.createElement('path', { d: 'M8 2.25v7.5m0 0-2.75-2.75M8 9.75l2.75-2.75' }),
        React.createElement('path', { d: 'M2.75 10.5v2c0 .41.34.75.75.75h9c.41 0 .75-.34.75-.75v-2' }),
      )
    }

    function shortRevision(value) {
      return typeof value === 'string' ? value.slice(0, 8) : ''
    }

    function errorText(t, code, detail) {
      if (code === 'git-failed') {
        return t('error.gitFailed', { detail: detail || t('error.unknown') })
      }
      const key = typeof code === 'string' ? CODE_KEYS[code] : undefined
      if (key !== undefined) return t(key)
      return t('error.fallback', {
        detail: detail || (typeof code === 'string' && code !== '' ? code : t('error.unknown')),
      })
    }

    async function requestPull(workspaceId) {
      let response
      try {
        response = await fetch(ENDPOINT, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ workspaceId }),
        })
      } catch {
        return { ok: false, code: 'network' }
      }
      let body
      try {
        body = await response.json()
      } catch {
        body = null
      }
      if (body === null || typeof body !== 'object' || typeof body.ok !== 'boolean') {
        return { ok: false, code: 'response' }
      }
      return body
    }

    return {
      inject: ['contextMenus', 'locale', 'slots'],
      apply(ctx) {
        ctx.effect(
          () => ctx.locale.register(NS, { en, zh }),
          'workspace-pull-latest: locale dictionaries',
        )

        const inFlight = new Set()
        const pullLatest = async (target) => {
          const { workspaceId } = target
          if (inFlight.has(workspaceId)) return
          inFlight.add(workspaceId)
          ctx.contextMenus.notify(
            ctx.locale.bind(NS)('notice.progress', { workspace: target.displayTitle }),
          )
          try {
            const result = await requestPull(workspaceId)
            const t = ctx.locale.bind(NS)
            if (result.ok === true) {
              const validBranch = typeof result.branch === 'string' && result.branch !== ''
              const validStatus = result.status === 'updated' || result.status === 'up-to-date'
              const validRevisions = result.status !== 'updated'
                || (typeof result.before === 'string' && result.before !== ''
                  && typeof result.after === 'string' && result.after !== '')
              if (!validBranch || !validStatus || !validRevisions) {
                ctx.contextMenus.notify(t('error.response'), false)
                return
              }
              if (result.status === 'updated') {
                ctx.contextMenus.notify(t('notice.updated', {
                  branch: result.branch,
                  before: shortRevision(result.before),
                  after: shortRevision(result.after),
                }), true)
              } else {
                ctx.contextMenus.notify(t('notice.upToDate', { branch: result.branch }), true)
              }
              return
            }
            ctx.contextMenus.notify(errorText(t, result.code, result.detail), false)
          } catch {
            ctx.contextMenus.notify(ctx.locale.bind(NS)('error.fallback', {
              detail: ctx.locale.bind(NS)('error.unknown'),
            }), false)
          } finally {
            inFlight.delete(workspaceId)
          }
        }

        ctx.effect(() => ctx.contextMenus.register({
          id: 'workspace.pullLatest',
          target: 'workspace',
          order: 150,
          resolve(target) {
            const t = ctx.locale.bind(NS)
            const pulling = inFlight.has(target.workspaceId)
            return [{
              id: 'pull',
              label: t(pulling ? 'menu.pulling' : 'menu.pull'),
              disabled: pulling,
              icon: { key: ICON_KEY },
              run: () => pullLatest(target),
            }]
          },
        }), 'workspace-pull-latest: workspace menu action')

        ctx.slots.inject('contextMenu.icon', () => ctx.slots.register({
          name: 'contextMenu.icon',
          key: ICON_KEY,
        }, PullIcon))
      },
    }
  },
})
