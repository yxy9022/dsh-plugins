window.__ModuleLoader__.load({
  id: 'dsh-workspace-default-agent',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const {
      useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore,
    } = React

    const NS = 'workspaceDefaultAgent'
    const ENTRY_ID = 'workspace-default-agent'

    const en = {
      nav: 'Workspace default agents',
      intro: 'Choose the Agent that new sessions in a Workspace use by default. Workspaces without a rule keep the DSH default.',
      defaultTitle: 'DSH default',
      defaultDescription: 'Used by Workspaces without a rule, and whenever no mapping matches.',
      currentDefault: 'Current DSH default: {name}',
      loadingAgents: 'Loading Agents…',
      defaultUnavailable: 'The current DSH default is unavailable.',
      noDefaultAgent: 'No DSH default Agent is configured.',
      agentsUnavailable: 'Agents are not available yet.',
      agentsError: 'Agents could not be loaded: {message}',
      agentNeedsCodingView: 'This Agent requires Show coding view in General settings.',
      needsCodingViewShort: 'needs coding view',
      builtinStandardName: 'Standard mode',
      builtinChatName: 'Chat mode',
      builtinPtcName: 'PTC mode',
      builtinMinimalName: 'Minimal mode',
      builtinCordisName: 'Creator mode',
      retry: 'Retry',
      rulesTitle: 'Workspace rules',
      loadingSettings: 'Loading settings…',
      settingsUnavailable: "These settings aren't available. Check that the plugin is enabled, then reopen this page.",
      readOnly: "This browser can't change these settings.",
      empty: 'No Workspace rules yet. Every new session follows the DSH default Agent.',
      unregisteredWorkspace: 'Unregistered Workspace',
      missingWorkspace: 'This Workspace is no longer registered.',
      agentUnavailable: 'This Agent is unavailable: {reason}',
      missingAgent: 'Agent not found: {id}',
      changeFor: 'Default Agent for {workspace}',
      remove: 'Remove',
      removeFor: 'Remove the default Agent for {workspace}',
      defaultTag: 'DSH default',
      addTitle: 'Add a Workspace rule',
      workspaceLabel: 'Workspace',
      agentLabel: 'Agent',
      chooseWorkspace: 'Choose a Workspace',
      chooseAgent: 'Choose an Agent',
      add: 'Add rule',
      loadingWorkspaces: 'Loading Workspaces…',
      workspacesError: 'Workspaces could not be loaded.',
      addNoWorkspaces: 'No Workspaces are registered yet.',
      addNoUnmapped: 'Every Workspace already has a rule.',
      addNoAgents: 'No available Agent can be chosen.',
      saveError: "Couldn't save the change. The list was refreshed from the Host; try again.",
      saved: 'Saved.',
      footnote: "A rule applies only when a new session doesn't specify an Agent. Picking an Agent in a session, including Creator mode, still overrides it. Existing sessions don't change.",
    }

    const zh = {
      nav: '工作区默认 Agent',
      intro: '为指定工作区的新会话选择默认 Agent。未配置规则的工作区继续使用 DSH 默认。',
      defaultTitle: 'DSH 默认',
      defaultDescription: '未配置规则的工作区，以及没有匹配规则的新会话会使用它。',
      currentDefault: '当前 DSH 默认：{name}',
      loadingAgents: '正在读取 Agent 列表…',
      defaultUnavailable: '暂时无法读取 DSH 当前默认。',
      noDefaultAgent: 'DSH 当前没有配置默认 Agent。',
      agentsUnavailable: 'Agent 列表暂不可用。',
      agentsError: '未能读取 Agent 列表：{message}',
      agentNeedsCodingView: '这个 Agent 需要先在通用设置中开启「显示代码工作视图」。',
      needsCodingViewShort: '需开启代码工作视图',
      builtinStandardName: '标准模式',
      builtinChatName: '聊天模式',
      builtinPtcName: 'PTC 模式',
      builtinMinimalName: '极简模式',
      builtinCordisName: '创造模式',
      retry: '重试',
      rulesTitle: '工作区规则',
      loadingSettings: '正在读取设置…',
      settingsUnavailable: '当前无法读取这些设置。请确认插件已启用，然后重新打开此页。',
      readOnly: '当前浏览器不能修改这些设置。',
      empty: '还没有工作区规则。所有新会话都沿用 DSH 默认 Agent。',
      unregisteredWorkspace: '未注册的工作区',
      missingWorkspace: '这个工作区已不在工作区列表中。',
      agentUnavailable: '这个 Agent 当前不可用：{reason}',
      missingAgent: '未找到 Agent：{id}',
      changeFor: '{workspace} 的默认 Agent',
      remove: '移除',
      removeFor: '移除 {workspace} 的默认 Agent',
      defaultTag: 'DSH 默认',
      addTitle: '添加工作区规则',
      workspaceLabel: '工作区',
      agentLabel: 'Agent',
      chooseWorkspace: '选择工作区',
      chooseAgent: '选择 Agent',
      add: '添加规则',
      loadingWorkspaces: '正在读取工作区…',
      workspacesError: '未能读取工作区列表。',
      addNoWorkspaces: '还没有已注册的工作区。',
      addNoUnmapped: '每个工作区都已配置规则。',
      addNoAgents: '没有可选的 Agent。',
      saveError: '未能保存更改。列表已从 Host 刷新，请重试。',
      saved: '已保存。',
      footnote: '规则只在新会话没有明确指定 Agent 时生效。在会话中手动选择 Agent（包括创造模式）仍然优先；已有会话不受影响。',
    }

    const CSS = `
.wda-section { display: flex; flex-direction: column; gap: 24px; width: 100%; min-width: 0; max-width: 720px; padding: 8px 0; color: var(--dsw-alias-label-primary); font-size: 14px; line-height: 20px; }
.wda-header { display: flex; flex-direction: column; gap: 4px; }
.wda-title { margin: 0; font-size: 16px; line-height: 24px; font-weight: 500; }
.wda-title:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.wda-intro { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 14px; line-height: 22px; }
.wda-hint, .wda-foot { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 20px; }
.wda-foot { font-size: 12px; line-height: 18px; }
.wda-default { display: flex; flex-direction: column; gap: 4px; padding: 14px 16px; border: 0.5px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-2); }
.wda-defaultTitle { font-size: 13px; line-height: 20px; font-weight: 600; }
.wda-defaultDesc { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.wda-defaultName { margin-top: 2px; font-size: 13px; line-height: 20px; }
.wda-groupHeader { display: flex; flex-direction: column; gap: 2px; }
.wda-groupTitle, .wda-addTitle { margin: 0; font-size: 13px; line-height: 20px; font-weight: 600; }
.wda-list { list-style: none; margin: 0; padding: 0; overflow: hidden; border: 0.5px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-1); }
.wda-row { display: flex; align-items: center; flex-wrap: wrap; gap: 12px 16px; padding: 14px 16px; border-bottom: 0.5px solid var(--dsw-alias-border-l1); }
.wda-row:last-child { border-bottom: 0; }
.wda-rowInfo { display: flex; flex-direction: column; gap: 3px; flex: 1 1 220px; min-width: 0; }
.wda-rowTitle { font-size: 14px; line-height: 20px; font-weight: 600; overflow-wrap: anywhere; }
.wda-path { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; overflow-wrap: anywhere; }
.wda-rowControl { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; flex: 0 1 330px; min-width: 0; }
.wda-rowControl .wda-warning { flex-basis: 100%; }
.wda-warning { margin: 0; padding-left: 6px; border-left: 2px solid var(--dsw-alias-state-warn-primary); color: var(--dsw-alias-label-primary); font-size: 12px; line-height: 18px; overflow-wrap: anywhere; }
.wda-select { box-sizing: border-box; min-width: 0; flex: 1 1 190px; height: 32px; padding: 0 8px; border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 8px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; line-height: 18px; }
.wda-select:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.wda-select:disabled { opacity: 0.55; cursor: default; }
.wda-button { appearance: none; box-sizing: border-box; height: 32px; padding: 0 12px; border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 8px; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; line-height: 18px; white-space: nowrap; cursor: pointer; }
.wda-button:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.wda-button:disabled { opacity: 0.45; cursor: default; }
@media (hover: hover) { .wda-button:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); } }
.wda-buttonPrimary { border-color: var(--dsw-alias-brand-primary); color: var(--dsw-alias-brand-primary); }
.wda-remove { color: var(--dsw-alias-label-secondary); }
@media (hover: hover) { .wda-remove:hover:not(:disabled) { border-color: var(--dsw-alias-state-error-primary); background: transparent; } }
.wda-add { display: flex; flex-direction: column; gap: 10px; padding: 14px 16px; border: 1px dashed var(--dsw-alias-border-l2); border-radius: 12px; background: transparent; }
.wda-addControls { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.wda-addControls .wda-select { flex: 1 1 200px; }
.wda-empty { margin: 0; padding: 18px 16px; border: 1px dashed var(--dsw-alias-border-l1); border-radius: 12px; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 20px; text-align: center; }
.wda-error { margin: 0; padding: 6px 10px; border-left: 3px solid var(--dsw-alias-state-error-primary); border-radius: 6px; background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); color: var(--dsw-alias-label-primary); font-size: 12px; line-height: 18px; overflow-wrap: anywhere; }
.wda-success { margin: 0; padding: 6px 10px; border-left: 3px solid var(--dsw-alias-state-success-primary); border-radius: 6px; background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 10%, transparent); color: var(--dsw-alias-label-primary); font-size: 12px; line-height: 18px; overflow-wrap: anywhere; }
.wda-loadError { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
@media (max-width: 560px) { .wda-rowControl { flex-basis: 100%; } .wda-addControls .wda-select { flex-basis: 100%; } }
`

    function messageOf(error) {
      return error instanceof Error ? error.message : String(error)
    }

    function readMappings(value) {
      const raw = value !== null && typeof value === 'object' && Array.isArray(value.mappings)
        ? value.mappings
        : []
      const byTarget = new Map()
      for (const entry of raw) {
        if (entry === null || typeof entry !== 'object') continue
        if (typeof entry.agentPreset !== 'string' || entry.agentPreset.trim() === '') continue
        const workspaceId = typeof entry.workspaceId === 'string' && entry.workspaceId.trim() !== ''
          ? entry.workspaceId
          : undefined
        const workspacePath = typeof entry.workspacePath === 'string' && entry.workspacePath !== ''
          ? entry.workspacePath
          : undefined
        if (workspaceId === undefined && workspacePath === undefined) continue
        // Keep the Host's last-entry-wins precedence for repeated targets.
        byTarget.set(workspaceId === undefined ? 'path:' + workspacePath : 'id:' + workspaceId, {
          ...(workspaceId === undefined ? {} : { workspaceId }),
          ...(workspacePath === undefined ? {} : { workspacePath }),
          agentPreset: entry.agentPreset.trim(),
        })
      }
      return [...byTarget.values()]
    }

    function ruleKey(mapping) {
      return mapping.workspaceId === undefined ? 'path:' + mapping.workspacePath : 'id:' + mapping.workspaceId
    }

    function sameRule(left, right) {
      return left.workspaceId === right.workspaceId && left.workspacePath === right.workspacePath
    }

    function ruleMatchesWorkspace(mapping, workspace) {
      if (mapping.workspaceId !== undefined) return mapping.workspaceId === workspace.workspaceId
      return mapping.workspacePath === workspace.path
    }

    function workspaceForRule(mapping, workspaces) {
      if (mapping.workspaceId !== undefined) {
        return workspaces.find(workspace => workspace.workspaceId === mapping.workspaceId)
      }
      return workspaces.find(workspace => workspace.path === mapping.workspacePath)
    }

    // Shipped presets publish no name; their localized copy lives in the
    // Agent preset settings dictionary. Keep a local fallback for surfaces
    // where that dictionary is not composed.
    const BUILT_IN_NAME_KEYS = {
      standard: 'presetStandardName',
      chat: 'presetChatName',
      ptc: 'presetPtcName',
      minimal: 'presetMinimalName',
      cordis: 'presetCordisName',
    }
    const BUILT_IN_FALLBACK_KEYS = {
      standard: 'builtinStandardName',
      chat: 'builtinChatName',
      ptc: 'builtinPtcName',
      minimal: 'builtinMinimalName',
      cordis: 'builtinCordisName',
    }

    function agentText(row, t, markDefault, presetT) {
      let name = row.name
      if (name === undefined) {
        const localeKey = BUILT_IN_NAME_KEYS[row.id]
        const translated = localeKey === undefined || presetT === undefined ? undefined : presetT(localeKey)
        name = translated !== undefined && translated !== localeKey
          ? translated
          : (BUILT_IN_FALLBACK_KEYS[row.id] === undefined ? row.id : t(BUILT_IN_FALLBACK_KEYS[row.id]))
      }
      const label = name && name !== row.id ? name + ' (' + row.id + ')' : (name || row.id)
      return markDefault && row.isDefault ? label + ' · ' + t('defaultTag') : label
    }

    function requiresCodingView(row) {
      return row.name === undefined && (row.id === 'ptc' || row.id === 'minimal')
    }

    function WorkspaceDefaultAgentSection({ t, form, workspaces, loadPresets, presetT, developerTools }) {
      const formState = useSyncExternalStore(
        useCallback(listener => form.subscribe(listener), [form]),
        useCallback(() => form.getSnapshot(), [form]),
      )
      const workspaceState = useSyncExternalStore(
        useCallback(listener => workspaces.subscribe(listener), [workspaces]),
        useCallback(() => workspaces.getSnapshot(), [workspaces]),
      )
      const codingView = useSyncExternalStore(
        useCallback(listener => developerTools.subscribe(listener), [developerTools]),
        useCallback(() => developerTools.getSnapshot(), [developerTools]),
      )

      const [roster, setRoster] = useState({ status: 'loading', rows: [], error: null })
      const [saving, setSaving] = useState(false)
      const [pendingMappings, setPendingMappings] = useState(null)
      const pendingMappingsRef = useRef(null)
      const writeSeqRef = useRef(0)
      const writeQueueRef = useRef(Promise.resolve())
      const writeFailedRef = useRef(false)
      const pendingAddSeqsRef = useRef(new Set())
      const [error, setError] = useState('')
      const [notice, setNotice] = useState('')
      const [draftWorkspace, setDraftWorkspace] = useState('')
      const [draftAgent, setDraftAgent] = useState('')
      const [focusAfterChange, setFocusAfterChange] = useState(null)
      const rowSelectRefs = useRef(new Map())
      const addWorkspaceRef = useRef(null)
      const headingRef = useRef(null)

      const refreshAgents = useCallback(() => {
        setRoster(current => ({ ...current, status: 'loading', error: null }))
        Promise.resolve()
          .then(() => loadPresets())
          .then(
            rows => setRoster({ status: 'ready', rows, error: null }),
            reason => setRoster({ status: 'error', rows: [], error: messageOf(reason) }),
          )
      }, [loadPresets])

      useEffect(() => {
        refreshAgents()
      }, [refreshAgents])

      const serverMappings = useMemo(
        () => readMappings(formState.status === 'ready' ? formState.value : undefined),
        [formState.status, formState.value],
      )
      // Show an accepted edit at once. The Host remains the source of truth
      // once the queued write settles.
      const mappings = pendingMappings === null ? serverMappings : pendingMappings
      const workspaceItems = workspaceState.items
      const unmappedWorkSpaces = useMemo(
        () => workspaceItems.filter(workspace => !mappings.some(mapping => ruleMatchesWorkspace(mapping, workspace))),
        [workspaceItems, mappings],
      )
      const rosterById = useMemo(
        () => new Map(roster.rows.map(row => [row.id, row])),
        [roster.rows],
      )
      const usableAgents = useMemo(
        () => roster.rows.filter(row => row.broken === undefined && (codingView || !requiresCodingView(row))),
        [roster.rows, codingView],
      )
      const defaultAgent = roster.rows.find(row => row.isDefault)
      const workspacePhaseReady = workspaceState.phase === 'ready'
      const canEdit = formState.status === 'ready' && formState.writable

      const unmappedIds = useMemo(
        () => new Set(unmappedWorkSpaces.map(workspace => workspace.workspaceId)),
        [unmappedWorkSpaces],
      )
      const usableAgentIds = useMemo(
        () => new Set(usableAgents.map(row => row.id)),
        [usableAgents],
      )

      // Clear an invalid draft instead of auto-picking another target. A
      // successful add must not leave Enter ready to add a second rule.
      useEffect(() => {
        if (draftWorkspace !== '' && !unmappedIds.has(draftWorkspace)) setDraftWorkspace('')
      }, [draftWorkspace, unmappedIds])
      useEffect(() => {
        if (draftAgent !== '' && !usableAgentIds.has(draftAgent)) setDraftAgent('')
      }, [draftAgent, usableAgentIds])

      useEffect(() => {
        if (focusAfterChange === null) return
        const rowIndex = Math.min(focusAfterChange, mappings.length - 1)
        const candidates = [rowIndex >= 0 ? rowSelectRefs.current.get(rowIndex) : undefined]
        candidates.push(addWorkspaceRef.current, headingRef.current)
        const target = candidates.find(element => element !== undefined && element !== null && !element.disabled)
        target?.focus()
        setFocusAfterChange(null)
      }, [focusAfterChange, mappings.length])

      function currentMappings() {
        return pendingMappingsRef.current ?? readMappings(formState.value)
      }

      function queueMappings(nextMappings, focusIndex = null, isAdd = false) {
        if (!canEdit) return
        pendingMappingsRef.current = nextMappings
        setPendingMappings(nextMappings)
        if (focusIndex !== null) setFocusAfterChange(focusIndex)
        setSaving(true)
        setError('')
        setNotice('')
        const seq = ++writeSeqRef.current
        if (isAdd) pendingAddSeqsRef.current.add(seq)
        writeQueueRef.current = writeQueueRef.current.then(async () => {
          try {
            // If an earlier write failed, drop the edits built on top of it
            // and let the latest queued item restore the Host snapshot.
            if (writeFailedRef.current) return
            try {
              const accepted = await form.mutate([
                { op: 'set', path: ['mappings'], value: nextMappings },
              ])
              if (!accepted) {
                writeFailedRef.current = true
                setError(t('saveError'))
                return
              }
              if (isAdd) pendingAddSeqsRef.current.delete(seq)
              if (seq === writeSeqRef.current) setNotice(t('saved'))
            } catch (reason) {
              writeFailedRef.current = true
              setError(messageOf(reason))
            }
          } finally {
            if (seq === writeSeqRef.current) {
              const failed = writeFailedRef.current
              const rolledBackAdd = failed && pendingAddSeqsRef.current.size > 0
              writeFailedRef.current = false
              pendingAddSeqsRef.current.clear()
              pendingMappingsRef.current = null
              setPendingMappings(null)
              setSaving(false)
              if (rolledBackAdd) setFocusAfterChange(-1)
            }
          }
        })
      }

      function changeMapping(mapping, agentPreset) {
        if (!canEdit) return
        const current = currentMappings()
        const next = current.map(candidate => sameRule(candidate, mapping)
          ? { ...candidate, agentPreset }
          : candidate)
        if (next.every((candidate, index) => candidate.agentPreset === current[index]?.agentPreset)) return
        queueMappings(next)
      }

      function removeMapping(mapping) {
        if (!canEdit) return
        const current = currentMappings()
        const index = current.findIndex(candidate => sameRule(candidate, mapping))
        if (index < 0) return
        queueMappings(
          current.filter(candidate => !sameRule(candidate, mapping)),
          index,
        )
      }

      function addMapping() {
        if (!canEdit || !draftWorkspace || !draftAgent) return
        const current = currentMappings()
        if (current.some(mapping => mapping.workspaceId === draftWorkspace)) return
        if (!unmappedIds.has(draftWorkspace) || !usableAgentIds.has(draftAgent)) return
        queueMappings([
          ...current,
          { workspaceId: draftWorkspace, agentPreset: draftAgent },
        ], current.length, true)
        setDraftWorkspace('')
        setDraftAgent('')
      }

      let defaultLine
      if (roster.status === 'loading') defaultLine = t('loadingAgents')
      else if (roster.status === 'error') defaultLine = t('defaultUnavailable')
      else if (defaultAgent !== undefined) defaultLine = t('currentDefault', { name: agentText(defaultAgent, t, false, presetT) })
      else defaultLine = t('noDefaultAgent')

      let addMessage = null
      let showAddControls = false
      if (workspaceState.phase !== 'ready' && workspaceItems.length === 0) {
        addMessage = workspaceState.state === 'error' ? t('workspacesError') : t('loadingWorkspaces')
      } else if (workspaceItems.length === 0) {
        addMessage = t('addNoWorkspaces')
      } else if (unmappedWorkSpaces.length === 0) {
        addMessage = t('addNoUnmapped')
      } else if (roster.status === 'loading') {
        addMessage = t('loadingAgents')
      } else if (roster.status === 'error') {
        addMessage = t('agentsUnavailable')
      } else if (usableAgents.length === 0) {
        addMessage = t('addNoAgents')
      } else {
        showAddControls = true
      }

      function renderMapping(mapping, index) {
        const workspace = workspaceForRule(mapping, workspaceItems)
        const workspaceName = workspace?.title || t('unregisteredWorkspace')
        const workspacePath = workspace?.path ?? mapping.workspacePath ?? mapping.workspaceId
        const accessibleWorkspace = workspace === undefined
          ? workspacePath
          : workspaceName + ' — ' + workspacePath
        const currentRow = rosterById.get(mapping.agentPreset)
        const currentNeedsCodingView = currentRow !== undefined && !codingView && requiresCodingView(currentRow)
        const options = []
        if (roster.status === 'ready') {
          for (const row of roster.rows) {
            if (!codingView && requiresCodingView(row)) continue
            options.push(h('option', {
              key: row.id,
              value: row.id,
              disabled: row.broken !== undefined,
            }, agentText(row, t, true, presetT)))
          }
          if (currentNeedsCodingView) {
            options.push(h('option', {
              key: 'coding-view:' + mapping.agentPreset,
              value: mapping.agentPreset,
              disabled: true,
            }, agentText(currentRow, t, false, presetT) + ' · ' + t('needsCodingViewShort')))
          } else if (currentRow === undefined) {
            options.push(h('option', {
              key: 'missing:' + mapping.agentPreset,
              value: mapping.agentPreset,
              disabled: true,
            }, t('missingAgent', { id: mapping.agentPreset })))
          }
        } else {
          // Keep the native select showing the persisted id until the roster arrives.
          options.push(h('option', { key: 'current:' + mapping.agentPreset, value: mapping.agentPreset }, mapping.agentPreset))
        }

        let warning = null
        if (roster.status === 'ready') {
          if (currentRow === undefined) {
            warning = t('missingAgent', { id: mapping.agentPreset })
          } else {
            const warnings = []
            if (currentNeedsCodingView) warnings.push(t('agentNeedsCodingView'))
            if (currentRow.broken !== undefined) warnings.push(t('agentUnavailable', { reason: currentRow.broken }))
            if (warnings.length > 0) warning = warnings.join(' ')
          }
        }

        return h('li', { key: ruleKey(mapping), className: 'wda-row' },
          h('div', { className: 'wda-rowInfo' },
            h('div', { className: 'wda-rowTitle' }, workspaceName),
            h('div', { className: 'wda-path' }, workspacePath),
            workspacePhaseReady && workspace === undefined
              ? h('p', { className: 'wda-warning' }, t('missingWorkspace'))
              : null,
          ),
          h('div', { className: 'wda-rowControl' },
            h('select', {
              className: 'wda-select',
              ref: element => {
                if (element === null) rowSelectRefs.current.delete(index)
                else rowSelectRefs.current.set(index, element)
              },
              value: mapping.agentPreset,
              'aria-label': t('changeFor', { workspace: accessibleWorkspace }),
              disabled: !canEdit || roster.status !== 'ready',
              onChange: event => changeMapping(mapping, event.target.value),
            }, options),
            h('button', {
              type: 'button',
              className: 'wda-button wda-remove',
              'aria-label': t('removeFor', { workspace: accessibleWorkspace }),
              disabled: !canEdit,
              onClick: () => removeMapping(mapping),
            }, t('remove')),
            warning === null ? null : h('p', { className: 'wda-warning' }, warning),
          ),
        )
      }

      return h('section', {
        className: 'wda-section',
        'aria-busy': saving ? 'true' : undefined,
      },
      h('style', null, CSS),
      h('div', { className: 'wda-header' },
        h('h2', { className: 'wda-title', ref: headingRef, tabIndex: -1 }, t('nav')),
        h('p', { className: 'wda-intro' }, t('intro')),
      ),
      h('div', { className: 'wda-default' },
        h('div', { className: 'wda-defaultTitle' }, t('defaultTitle')),
        h('div', { className: 'wda-defaultDesc' }, t('defaultDescription')),
        h('div', { className: 'wda-defaultName' }, defaultLine),
      ),
      formState.status === 'ready' && !formState.writable
        ? h('p', { className: 'wda-hint' }, t('readOnly'))
        : null,
      workspaceState.state === 'error'
        ? h('p', { className: 'wda-error', role: 'alert' }, t('workspacesError'))
        : null,
      error === '' ? null : h('p', { className: 'wda-error', role: 'alert' }, error),
      notice === '' ? null : h('p', { className: 'wda-success', role: 'status', 'aria-live': 'polite' }, notice),
      roster.status === 'error'
        ? h('div', { className: 'wda-loadError', role: 'alert' },
          h('span', { className: 'wda-error' }, t('agentsError', { message: roster.error || '' })),
          h('button', { type: 'button', className: 'wda-button', onClick: refreshAgents }, t('retry')),
        )
        : null,
      h('div', { className: 'wda-groupHeader' },
        h('h3', { className: 'wda-groupTitle' }, t('rulesTitle')),
      ),
      formState.status === 'loading'
        ? h('p', { className: 'wda-hint' }, t('loadingSettings'))
        : formState.status === 'unavailable'
          ? h('p', { className: 'wda-error', role: 'alert' }, t('settingsUnavailable'))
          : mappings.length === 0
            ? h('p', { className: 'wda-empty' }, t('empty'))
            : h('ul', { className: 'wda-list' }, mappings.map((mapping, index) => renderMapping(mapping, index))),
      formState.status === 'ready'
        ? h('div', { className: 'wda-add' },
          h('h3', { className: 'wda-addTitle' }, t('addTitle')),
          showAddControls
            ? h('div', { className: 'wda-addControls' },
              h('select', {
                className: 'wda-select',
                ref: addWorkspaceRef,
                value: draftWorkspace,
                'aria-label': t('workspaceLabel'),
                disabled: !canEdit,
                onChange: event => setDraftWorkspace(event.target.value),
              },
              h('option', { value: '', disabled: true }, t('chooseWorkspace')),
              unmappedWorkSpaces.map(workspace => h('option', {
                key: workspace.workspaceId,
                value: workspace.workspaceId,
              }, workspace.title + ' — ' + workspace.path)),
              ),
              h('select', {
                className: 'wda-select',
                value: draftAgent,
                'aria-label': t('agentLabel'),
                disabled: !canEdit,
                onChange: event => setDraftAgent(event.target.value),
              },
              h('option', { value: '', disabled: true }, t('chooseAgent')),
              usableAgents.map(row => h('option', {
                key: row.id,
                value: row.id,
              }, agentText(row, t, true, presetT))),
              ),
              h('button', {
                type: 'button',
                className: 'wda-button wda-buttonPrimary',
                disabled: !canEdit
                  || !draftWorkspace
                  || !draftAgent
                  || !unmappedIds.has(draftWorkspace)
                  || !usableAgentIds.has(draftAgent),
                onClick: addMapping,
              }, t('add')),
            )
            : h('p', { className: 'wda-hint' }, addMessage || t('agentsUnavailable')),
        )
        : null,
      h('p', { className: 'wda-foot' }, t('footnote')),
      )
    }

    return {
      inject: [
        'slots', 'locale', 'remote', 'remote.agentPresets', 'configForms', 'workspaces',
      ],
      apply(ctx) {
        ctx.effect(
          () => ctx.locale.register(NS, { en, zh }),
          'workspace-default-agent: locale dictionaries',
        )

        const form = ctx.configForms.get(ENTRY_ID)
        const workspaceList = ctx.workspaces.list
        const developerTools = ctx.configForms.developerTools.enabled
        const presetT = ctx.locale.bind('settings.agentPreset')
        const loadPresets = async () => {
          const result = await ctx.remote.agentPresets.list()
          if (!result.ok) throw new Error(result.error.message)
          return result.value.presets
        }

        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: ENTRY_ID,
          order: 25,
          label: () => ctx.locale.bind(NS)('nav'),
          locale: NS,
          inject: () => ({ form, workspaces: workspaceList, loadPresets, presetT, developerTools }),
        }, WorkspaceDefaultAgentSection))
      },
    }
  },
})
