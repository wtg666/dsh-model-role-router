/**
 * dsh-model-role-router — browser half.
 *
 * Adds the "Model roles" entry to the sidebar panel list and a main-column
 * settings page where the user edits task type -> model rules. Rules are stored
 * in this plugin row's volatile Config (rules) and edited through the shared
 * configuration-form service; the model catalog comes from the Host settings
 * controller.
 */
window.__ModuleLoader__.load({
  id: 'dsh-model-role-router',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React

    const NS = 'model-role-router'
    const ENTRY_ID = 'model-role-router'
    const PANEL_ID = 'model-role-router'

    const zh = {
      'panel.label': '模型分工',
      'page.title': '模型分工',
      'page.subtitle': '给每类任务指定一个模型。智能体既能用 delegate_task 按任务类型主动交由绑定模型处理，也能在会话标题栏打开「模型分工」后，让插件自动改写内置 subagent 的模型。',
      'page.add': '添加规则',
      'page.save': '保存',
      'page.saving': '保存中…',
      'page.discard': '放弃修改',
      'page.retry': '重试',
      'page.loading': '正在读取配置…',
      'page.unavailable': '当前会话没有提供模型分工配置。请确认插件已启用，并刷新页面后再试。',
      'page.readOnly': '当前配置为只读，无法保存。',
      'page.unsaved': '有未保存的修改',
      'page.saved': '已保存',
      'page.conflict': '配置已在其他地方更新。请点「放弃修改」载入最新值后再编辑。',
      'page.invalid': '请补全每行的任务类型和模型，且任务类型不能重名。',
      'page.saveFailed': '保存未生效，已保留你的修改，请重试。',
      'page.catalogFailed': '模型列表加载失败，暂时无法选择新模型；已保存的规则不会丢失。',
      'page.emptyTitle': '还没有规则',
      'page.emptyBody': '点「添加规则」，给一类任务绑定一个模型。例如：任务类型填「代码审查」，模型选一个擅长安审代码的模型。',
      'page.rule': '规则 {n}',
      'page.taskType': '任务类型',
      'page.taskTypePlaceholder': '例如：代码审查',
      'page.description': '适用说明（给智能体看）',
      'page.descriptionPlaceholder': '例如：审查代码改动，找 bug 和风险',
      'page.keywords': '匹配关键词（内置 subagent 自动路由用）',
      'page.keywordsPlaceholder': '例如：代码审查, review, 审查代码',
      'page.keywordsHint': '用逗号分隔；多条规则按列表顺序，第一条命中的生效。内置 subagent 的 description、name 或 prompt 含任一关键词时按本规则改模型。仅填 * 表示兜底匹配所有任务；留空则用任务类型名匹配。',
      'page.model': '模型',
      'page.effort': '推理强度',
      'page.selectModel': '选择模型…',
      'page.loadingModels': '正在加载模型…',
      'page.modelUnavailable': '当前不可用',
      'page.modelUnavailableGroup': '已保存但当前不可用',
      'page.effortDefault': '模型默认',
      'page.remove': '删除',
      'page.restored': '已恢复上次未保存的修改；保存或点「放弃修改」结束。',
      'page.removed': '已删除规则「{name}」',
      'page.undo': '撤销',
      'page.helpTitle': '怎么用',
      'page.helpBody': '保存后，智能体会在指令里看到已配置的任务类型（当前对话和新对话都生效）。你只要说「用代码审查类型检查 xxx」，它就会调用 delegate_task，把任务交给这里绑定的模型，并把结果带回来。任务类型名要和这里保持一致；修改后从下一条指令开始生效。',
      'page.toggleHelp': '会话标题栏的「模型分工」按钮控制该会话是否自动路由：默认关；打开后，内置 subagent 的 description、name 或 prompt 命中规则关键词时，派发前会用规则绑定的模型替换调用里的模型（未命中不改）。每个会话独立，开关会记在会话记录里。',
      'toggle.off': '模型分工：关',
      'toggle.on': '模型分工：开',
      'toggle.failed': '模型分工：失败',
      'toggle.offTitle': '本会话未开启自动路由。点击开启后，内置 subagent 派发命中规则时会改用规则绑定的模型。',
      'toggle.onTitle': '本会话已开启自动路由：内置 subagent 派发命中规则时会改用规则绑定的模型。点击关闭。',
    }

    const en = {
      'panel.label': 'Model roles',
      'page.title': 'Model roles',
      'page.subtitle': 'Bind a model to each kind of task. Agents can delegate by type with delegate_task, or the Model roles switch in the conversation header can automatically reroute built-in subagent calls.',
      'page.add': 'Add rule',
      'page.save': 'Save',
      'page.saving': 'Saving…',
      'page.discard': 'Discard changes',
      'page.retry': 'Retry',
      'page.loading': 'Loading settings…',
      'page.unavailable': 'Model-role settings are not available in this session. Check that the plugin is enabled, then reload the page.',
      'page.readOnly': 'This configuration is read-only.',
      'page.unsaved': 'Unsaved changes',
      'page.saved': 'Saved',
      'page.conflict': 'Settings changed elsewhere. Discard your edits to load the latest values, then edit again.',
      'page.invalid': 'Fill in a task type and model for every row; task types must be unique.',
      'page.saveFailed': 'The save did not take effect. Your edits are kept; try again.',
      'page.catalogFailed': 'Could not load the model catalog; new models cannot be picked right now. Saved rules are kept.',
      'page.emptyTitle': 'No rules yet',
      'page.emptyBody': 'Choose "Add rule" to bind a model to a kind of task, for example task type "Code review" to a model that is good at reviewing code.',
      'page.rule': 'Rule {n}',
      'page.taskType': 'Task type',
      'page.taskTypePlaceholder': 'e.g. Code review',
      'page.description': 'When to use (shown to the agent)',
      'page.descriptionPlaceholder': 'e.g. Review code changes for bugs and risks',
      'page.keywords': 'Match keywords (automatic subagent routing)',
      'page.keywordsPlaceholder': 'e.g. code review, review, audit',
      'page.keywordsHint': 'Comma-separated. Rules are checked in list order; the first match wins. A built-in subagent call is routed by this rule when its description, name, or prompt contains any keyword. Use * by itself to match every task; leave empty to match the task type name.',
      'page.model': 'Model',
      'page.effort': 'Reasoning effort',
      'page.selectModel': 'Select a model…',
      'page.loadingModels': 'Loading models…',
      'page.modelUnavailable': 'currently unavailable',
      'page.modelUnavailableGroup': 'Saved, currently unavailable',
      'page.effortDefault': 'Model default',
      'page.remove': 'Remove',
      'page.restored': 'Restored unsaved changes from your last visit. Save them or discard them.',
      'page.removed': 'Removed rule "{name}"',
      'page.undo': 'Undo',
      'page.helpTitle': 'How it works',
      'page.helpBody': 'After saving, agents see the configured task types in their instructions (in this conversation and in new ones). Ask for "use the Code review type to check ..." and the agent calls delegate_task, sending the work to the bound model and returning its answer. Keep user-facing task-type names consistent; changes apply from the next instruction.',
      'page.toggleHelp': 'The Model roles button in the conversation header controls automatic routing for that conversation: it is off by default. When on, a built-in subagent call whose description, name, or prompt matches a rule keyword is started on the rule model instead of the route in the call (unmatched calls stay unchanged). Each conversation has its own switch, recorded in the conversation log.',
      'toggle.off': 'Model roles: off',
      'toggle.on': 'Model roles: on',
      'toggle.failed': 'Model roles: failed',
      'toggle.offTitle': 'Automatic routing is off for this conversation. Click to turn it on: matching built-in subagent calls then run on the rule model.',
      'toggle.onTitle': 'Automatic routing is on for this conversation: matching built-in subagent calls run on the rule model. Click to turn it off.',
    }

    const STYLE = [
      '.mrr-page { box-sizing: border-box; height: 100%; overflow-x: hidden; overflow-y: auto; color: var(--dsw-alias-label-primary); }',
      '.mrr-inner { box-sizing: border-box; container-type: inline-size; width: 100%; max-width: 920px; margin: 0 auto; padding: 28px clamp(24px, 4vw, 48px) 48px; display: flex; flex-direction: column; gap: 20px; }',
      '.mrr-head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 12px 24px; }',
      '.mrr-title { margin: 0; font-size: 20px; line-height: 28px; font-weight: 600; }',
      '.mrr-subtitle { margin: 6px 0 0; max-width: 640px; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-secondary); }',
      '.mrr-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }',
      '.mrr-status { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-tertiary); margin-right: 2px; }',
      '.mrr-btn { box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; height: 32px; padding: 0 14px; border: none; border-radius: var(--dsw-radius-md); background: transparent; font: inherit; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-primary); cursor: pointer; white-space: nowrap; }',
      '.mrr-btn:disabled { cursor: not-allowed; opacity: 0.4; }',
      '.mrr-btn:focus-visible { outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 2px; }',
      '.mrr-btn-primary { background: var(--dsw-alias-button-primary-fill); color: var(--dsw-alias-label-primary-foreground); }',
      '@media (hover: hover) { .mrr-btn-primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); } }',
      '.mrr-btn-ghost { color: var(--dsw-alias-label-secondary); }',
      '@media (hover: hover) { .mrr-btn-ghost:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); } }',
      '.mrr-btn-ghost:active:not(:disabled) { background: var(--dsw-alias-interactive-bg-active); }',
      '.mrr-btn-outline { box-shadow: inset 0 0 0 var(--dsh-hairline-width, 0.5px) var(--dsw-alias-border-l3); }',
      '@media (hover: hover) { .mrr-btn-outline:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); } }',
      '.mrr-btn-danger { color: var(--dsw-alias-state-error-primary); }',
      '@media (hover: hover) { .mrr-btn-danger:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover-danger); } }',
      '.mrr-btn-small { height: 28px; padding: 0 10px; font-size: 12px; border-radius: var(--dsw-radius-sm); }',
      '.mrr-banners { display: flex; flex-direction: column; gap: 8px; }',
      '.mrr-banner { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; box-sizing: border-box; padding: 10px 12px; border: 0.5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md); background: var(--dsw-alias-bg-layer-1); font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-secondary); }',
      '.mrr-banner-error { color: var(--dsw-alias-state-error-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 28%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 6%, var(--dsw-alias-bg-layer-1)); }',
      '.mrr-banner-warn { color: var(--dsw-alias-state-warn-label); border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 30%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 7%, var(--dsw-alias-bg-layer-1)); }',
      '.mrr-rules { display: flex; flex-direction: column; gap: 12px; }',
      '.mrr-rule { box-sizing: border-box; border: 0.5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-lg); background: var(--dsw-alias-bg-layer-1); padding: 12px 14px 16px; display: flex; flex-direction: column; gap: 12px; }',
      '.mrr-rule-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 24px; }',
      '.mrr-rule-title { font-size: 12px; line-height: 18px; font-weight: 600; color: var(--dsw-alias-label-tertiary); letter-spacing: 0.02em; }',
      '.mrr-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr) minmax(0, 0.8fr); gap: 12px 14px; }',
      '.mrr-field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }',
      '.mrr-field-wide { grid-column: 1 / -1; }',
      '.mrr-label { display: inline-flex; align-items: baseline; gap: 2px; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }',
      '.mrr-hint { display: block; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-tertiary); }',
      '.mrr-req { color: var(--dsw-alias-state-error-primary); }',
      '.mrr-input, .mrr-select { box-sizing: border-box; width: 100%; min-width: 0; height: 34px; padding: 0 10px; border: 0.5px solid var(--dsw-alias-border-l4); border-radius: var(--dsw-radius-md); outline: none; background: var(--dsw-alias-bg-layer-3); font: inherit; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-primary); }',
      '.mrr-input::placeholder { color: var(--dsw-alias-label-tertiary); }',
      '.mrr-input:focus, .mrr-select:focus { border-color: var(--dsw-alias-state-business-primary); box-shadow: inset 0 0 0 0.5px var(--dsw-alias-state-business-primary); }',
      '.mrr-input:focus-visible, .mrr-select:focus-visible { outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 1px; }',
      '.mrr-input[aria-invalid="true"], .mrr-select[aria-invalid="true"] { border-color: var(--dsw-alias-state-error-primary); box-shadow: none; }',
      '.mrr-select:disabled { opacity: 0.55; cursor: not-allowed; }',
      '.mrr-empty { box-sizing: border-box; border: 0.5px dashed var(--dsw-alias-border-l3); border-radius: var(--dsw-radius-lg); padding: 28px 20px; text-align: center; background: var(--dsw-alias-bg-layer-1); }',
      '.mrr-empty-title { margin: 0 0 6px; font-size: 14px; line-height: 22px; font-weight: 600; color: var(--dsw-alias-label-primary); }',
      '.mrr-empty-body { margin: 0 auto; max-width: 520px; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-secondary); }',
      '.mrr-add-row { display: flex; justify-content: flex-start; }',
      '.mrr-help { box-sizing: border-box; border-top: 0.5px solid var(--dsw-alias-border-l2); padding-top: 16px; }',
      '.mrr-help-title { margin: 0 0 6px; font-size: 13px; line-height: 20px; font-weight: 600; color: var(--dsw-alias-label-primary); }',
      '.mrr-help-body { margin: 0; font-size: 12.5px; line-height: 20px; color: var(--dsw-alias-label-secondary); }',
      '.mrr-state { padding: 24px 0; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-secondary); }',
      '.mrr-toggle { display: inline-flex; align-items: center; gap: 5px; flex: none; height: 24px; padding: 0 8px; border: none; border-radius: var(--dsw-radius-sm); background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px; line-height: 24px; white-space: nowrap; cursor: pointer; }',
      '@media (hover: hover) { .mrr-toggle:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); } }',
      '.mrr-toggle[aria-pressed="true"] { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-fill-tsp-secondary); }',
      '.mrr-toggle:focus-visible { outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 2px; }',
      '.mrr-toggle:disabled { cursor: default; opacity: 0.55; }',
      '.mrr-toggle-icon { display: inline-flex; flex: none; }',
      '.mrr-toggle[aria-pressed="true"] .mrr-toggle-icon { color: var(--dsw-alias-state-business-primary); }',
      '@container (max-width: 600px) { .mrr-toggle-label { display: none; } }',
      '@media (pointer: coarse) { .mrr-toggle { height: 28px; line-height: 28px; padding: 0 10px; } }',
      '.mrr-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }',
      '@container (max-width: 620px) { .mrr-grid { grid-template-columns: minmax(0, 1fr); } }',
      '@media (max-width: 720px) { .mrr-grid { grid-template-columns: minmax(0, 1fr); } }',
      '@media (pointer: coarse) { .mrr-input, .mrr-select { font-size: 16px; height: 40px; } .mrr-btn { height: 40px; padding: 0 16px; } .mrr-btn-small { height: 36px; padding: 0 12px; } }',
    ].join('\n')

    function asText(value) {
      return typeof value === 'string' ? value : ''
    }

    function normalizeRule(raw) {
      const source = raw !== null && typeof raw === 'object' ? raw : {}
      const effort = asText(source.reasoningEffort).trim()
      return {
        taskType: asText(source.taskType),
        description: asText(source.description),
        keywords: asText(source.keywords),
        provider: asText(source.provider),
        model: asText(source.model),
        ...(effort === '' ? {} : { reasoningEffort: effort }),
      }
    }

    function canonicalRule(rule) {
      const taskType = asText(rule.taskType).trim()
      const description = asText(rule.description).trim()
      const provider = asText(rule.provider).trim()
      const model = asText(rule.model).trim()
      const effort = asText(rule.reasoningEffort).trim()
      const keywords = asText(rule.keywords).trim()
      return {
        taskType,
        ...(description === '' ? {} : { description }),
        provider,
        model,
        ...(effort === '' ? {} : { reasoningEffort: effort }),
        ...(keywords === '' ? {} : { keywords }),
      }
    }

    function rulesSignature(rules) {
      return JSON.stringify(rules.map(canonicalRule))
    }

    function cleanRules(rules) {
      return rules.map(canonicalRule)
    }

    function rulesValid(rules) {
      const seen = new Set()
      for (const row of rules) {
        const name = asText(row.taskType).trim()
        if (name === '') return false
        const key = name.toLowerCase()
        if (seen.has(key)) return false
        seen.add(key)
        if (asText(row.provider).trim() === '' || asText(row.model).trim() === '') return false
      }
      return true
    }

    function findModel(groups, provider, model) {
      if (provider === '' || model === '') return undefined
      for (const group of groups) {
        if (group === null || typeof group !== 'object' || group.id !== provider) continue
        const models = Array.isArray(group.models) ? group.models : []
        for (const candidate of models) {
          if (candidate !== null && typeof candidate === 'object' && candidate.id === model) {
            return { group, model: candidate }
          }
        }
      }
      return undefined
    }

    function modelRouteValue(provider, model) {
      if (provider === '' || model === '') return ''
      return JSON.stringify([provider, model])
    }

    function parseModelRoute(value) {
      if (typeof value !== 'string' || value === '') return { provider: '', model: '' }
      try {
        const parsed = JSON.parse(value)
        if (Array.isArray(parsed) && parsed.length === 2
          && typeof parsed[0] === 'string' && typeof parsed[1] === 'string') {
          return { provider: parsed[0], model: parsed[1] }
        }
      } catch (error) { /* fall through */ }
      return { provider: '', model: '' }
    }

    function modelLabel(model) {
      const name = asText(model.name) || asText(model.id)
      const id = asText(model.id)
      return name === id ? name : name + ' (' + id + ')'
    }

    const DRAFT_KEY = 'dsh-model-role-router.draft.v1'

    function rowWithId(rule, id) {
      return { ...normalizeRule(rule), rowId: id }
    }

    function duplicateTypeKeys(rules) {
      const counts = new Map()
      for (const row of rules) {
        const key = asText(row.taskType).trim().toLowerCase()
        if (key === '') continue
        counts.set(key, (counts.get(key) || 0) + 1)
      }
      return new Set([...counts.entries()].filter(pair => pair[1] > 1).map(pair => pair[0]))
    }

    function readStoredDraft() {
      try {
        const raw = window.localStorage.getItem(DRAFT_KEY)
        if (typeof raw !== 'string' || raw === '') return undefined
        const parsed = JSON.parse(raw)
        if (parsed === null || typeof parsed !== 'object' || !Array.isArray(parsed.rules)) return undefined
        return {
          rules: parsed.rules.map(normalizeRule),
          baseRevision: typeof parsed.baseRevision === 'number' ? parsed.baseRevision : undefined,
        }
      } catch (error) {
        return undefined
      }
    }

    function writeStoredDraft(value) {
      try {
        if (value === undefined) window.localStorage.removeItem(DRAFT_KEY)
        else window.localStorage.setItem(DRAFT_KEY, JSON.stringify(value))
      } catch (error) { /* storage unavailable: drafts stay in this page only */ }
    }

    function useConfigSnapshot(form) {
      const [snapshot, setSnapshot] = useState(() => form.getSnapshot())
      useEffect(() => {
        setSnapshot(form.getSnapshot())
        return form.subscribe(() => setSnapshot(form.getSnapshot()))
      }, [form])
      return snapshot
    }

    function useModelCatalog(remote) {
      const [state, setState] = useState({ status: 'loading', groups: [] })
      const generationRef = useRef(0)
      const load = useCallback(() => {
        const generation = ++generationRef.current
        setState(prev => ({ status: 'loading', groups: prev.groups }))
        let request
        try {
          request = remote.models.catalog()
        } catch (error) {
          setState({ status: 'error', groups: [] })
          return
        }
        Promise.resolve(request).then(response => {
          if (generation !== generationRef.current) return
          const value = response !== null && typeof response === 'object' && response.ok === true ? response.value : undefined
          if (value !== null && typeof value === 'object' && Array.isArray(value.groups)) {
            setState({ status: 'ready', groups: value.groups })
          } else {
            setState({ status: 'error', groups: [] })
          }
        }, () => {
          if (generation === generationRef.current) setState({ status: 'error', groups: [] })
        })
      }, [remote])
      useEffect(() => {
        load()
        return () => { generationRef.current += 1 }
      }, [load])
      return { status: state.status, groups: state.groups, reload: load }
    }

    function RuleCard(props) {
      const { row, index, groups, catalogStatus, t, showInvalid, disabled, duplicateKeys, autoFocus, onUpdate, onRemove } = props
      const modelMeta = findModel(groups, row.provider, row.model)
      const efforts = modelMeta !== undefined && modelMeta.model.reasoning !== null
        && typeof modelMeta.model.reasoning === 'object' && Array.isArray(modelMeta.model.reasoning.efforts)
        ? modelMeta.model.reasoning.efforts
        : []
      const hasRoute = row.provider !== '' && row.model !== ''
      const missingRoute = hasRoute && modelMeta === undefined
      const selectedRoute = modelRouteValue(row.provider, row.model)
      const modelOptions = [
        h('option', { key: '', value: '' }, catalogStatus === 'loading' ? t('page.loadingModels') : t('page.selectModel')),
      ]
      for (const group of groups) {
        if (group === null || typeof group !== 'object') continue
        const models = Array.isArray(group.models) ? group.models : []
        const options = models.map(model => h('option', { key: group.id + '/' + model.id, value: modelRouteValue(group.id, model.id) }, modelLabel(model)))
        if (options.length > 0) modelOptions.push(h('optgroup', { key: group.id, label: asText(group.name) || asText(group.id) }, options))
      }
      if (missingRoute) {
        modelOptions.push(h('optgroup', { key: '__unavailable__', label: t('page.modelUnavailableGroup') },
          h('option', { value: selectedRoute }, row.provider + '/' + row.model + ' (' + t('page.modelUnavailable') + ')')))
      }
      const effortOptions = [h('option', { key: '', value: '' }, t('page.effortDefault'))]
      for (const effort of efforts) {
        if (effort === null || typeof effort !== 'object') continue
        effortOptions.push(h('option', { key: effort.id, value: effort.id }, asText(effort.name) || asText(effort.id)))
      }
      const storedEffortMissing = row.reasoningEffort !== undefined && !efforts.some(item => item !== null && typeof item === 'object' && item.id === row.reasoningEffort)
      if (storedEffortMissing) {
        effortOptions.push(h('option', { key: '__unavailable__', value: row.reasoningEffort }, row.reasoningEffort + ' (' + t('page.modelUnavailable') + ')'))
      }
      const effortDisabled = disabled || !hasRoute || (efforts.length === 0 && row.reasoningEffort === undefined)
      const typeKey = asText(row.taskType).trim().toLowerCase()
      const typeInvalid = showInvalid && (typeKey === '' || duplicateKeys.has(typeKey))
      const modelInvalid = showInvalid && (asText(row.provider).trim() === '' || asText(row.model).trim() === '')
      const ruleName = asText(row.taskType).trim() || t('page.rule', { n: index + 1 })

      const handleModelChange = (event) => {
        const next = parseModelRoute(event.target.value)
        const nextMeta = findModel(groups, next.provider, next.model)
        const nextEfforts = nextMeta !== undefined && nextMeta.model.reasoning !== null
          && typeof nextMeta.model.reasoning === 'object' && Array.isArray(nextMeta.model.reasoning.efforts)
          ? nextMeta.model.reasoning.efforts
          : []
        const keep = row.reasoningEffort !== undefined && nextEfforts.some(item => item !== null && typeof item === 'object' && item.id === row.reasoningEffort)
        onUpdate(index, {
          provider: next.provider,
          model: next.model,
          reasoningEffort: keep ? row.reasoningEffort : undefined,
        })
      }

      return h('div', { className: 'mrr-rule', 'data-row-id': row.rowId },
        h('div', { className: 'mrr-rule-head' },
          h('span', { className: 'mrr-rule-title' }, t('page.rule', { n: index + 1 })),
          h('button', {
            type: 'button',
            className: 'mrr-btn mrr-btn-ghost mrr-btn-danger mrr-btn-small',
            disabled: disabled,
            'aria-label': t('page.remove') + ' ' + ruleName,
            onClick: () => onRemove(index),
          }, t('page.remove'))),
        h('div', { className: 'mrr-grid' },
          h('label', { className: 'mrr-field' },
            h('span', { className: 'mrr-label' }, t('page.taskType'), h('span', { className: 'mrr-req', 'aria-hidden': 'true' }, ' *')),
            h('input', {
              className: 'mrr-input',
              type: 'text',
              value: row.taskType,
              placeholder: t('page.taskTypePlaceholder'),
              disabled: disabled,
              autoFocus: autoFocus === true,
              'aria-required': 'true',
              'aria-invalid': typeInvalid ? 'true' : undefined,
              'aria-describedby': typeInvalid ? 'mrr-invalid-banner' : undefined,
              spellCheck: false,
              autoComplete: 'off',
              onChange: event => onUpdate(index, { taskType: event.target.value }),
            })),
          h('label', { className: 'mrr-field' },
            h('span', { className: 'mrr-label' }, t('page.model'), h('span', { className: 'mrr-req', 'aria-hidden': 'true' }, ' *')),
            h('select', {
              className: 'mrr-select',
              value: selectedRoute,
              disabled: disabled || catalogStatus === 'loading',
              'aria-required': 'true',
              'aria-invalid': modelInvalid ? 'true' : undefined,
              'aria-describedby': modelInvalid ? 'mrr-invalid-banner' : undefined,
              onChange: handleModelChange,
            }, modelOptions)),
          h('label', { className: 'mrr-field' },
            h('span', { className: 'mrr-label' }, t('page.effort')),
            h('select', {
              className: 'mrr-select',
              value: row.reasoningEffort === undefined ? '' : row.reasoningEffort,
              disabled: effortDisabled,
              onChange: event => onUpdate(index, { reasoningEffort: event.target.value === '' ? undefined : event.target.value }),
            }, effortOptions)),
          h('label', { className: 'mrr-field mrr-field-wide' },
            h('span', { className: 'mrr-label' }, t('page.description')),
            h('input', {
              className: 'mrr-input',
              type: 'text',
              value: row.description,
              placeholder: t('page.descriptionPlaceholder'),
              disabled: disabled,
              spellCheck: false,
              autoComplete: 'off',
              onChange: event => onUpdate(index, { description: event.target.value }),
            }))),
          h('label', { className: 'mrr-field mrr-field-wide' },
            h('span', { className: 'mrr-label' }, t('page.keywords')),
            h('input', {
              className: 'mrr-input',
              type: 'text',
              value: asText(row.keywords),
              placeholder: t('page.keywordsPlaceholder'),
              disabled: disabled,
              spellCheck: false,
              autoComplete: 'off',
              onChange: event => onUpdate(index, { keywords: event.target.value }),
            }),
            h('span', { className: 'mrr-hint' }, t('page.keywordsHint'))))
    }

    function RouterPage(props) {
      const { form, remote, t } = props
      const snapshot = useConfigSnapshot(form)
      const catalog = useModelCatalog(remote)
      const hostRules = useMemo(() => {
        const raw = snapshot.value !== null && typeof snapshot.value === 'object' && Array.isArray(snapshot.value.rules)
          ? snapshot.value.rules
          : []
        return raw.map(normalizeRule)
      }, [snapshot.value])
      const [draft, setDraft] = useState([])
      const [initialized, setInitialized] = useState(false)
      const [editing, setEditing] = useState(false)
      const [saving, setSaving] = useState(false)
      const [failed, setFailed] = useState(false)
      const [conflicted, setConflicted] = useState(false)
      const [invalidAttempt, setInvalidAttempt] = useState(false)
      const [justSaved, setJustSaved] = useState(false)
      const [restored, setRestored] = useState(false)
      const [removed, setRemoved] = useState(null)
      const [focusRowId, setFocusRowId] = useState(null)
      const baseRevisionRef = useRef(undefined)
      const rowSeqRef = useRef(0)
      const nextRowId = useCallback(() => {
        rowSeqRef.current += 1
        return 'row-' + rowSeqRef.current
      }, [])
      const withRowIds = useCallback(rules => rules.map(rule => rowWithId(rule, nextRowId())), [nextRowId])

      const hostSignature = rulesSignature(hostRules)
      const draftSignature = rulesSignature(draft)
      const dirty = editing && draftSignature !== hostSignature
      const ready = snapshot.status === 'ready' && initialized
      const writable = snapshot.writable === true
      const invalid = invalidAttempt && !rulesValid(draft)
      const duplicateKeys = useMemo(() => duplicateTypeKeys(draft), [draft])
      const canSave = ready && writable && dirty && !saving && !conflicted

      useEffect(() => {
        if (snapshot.status !== 'ready') return
        if (!initialized) {
          const stored = readStoredDraft()
          setInitialized(true)
          if (stored !== undefined && rulesSignature(stored.rules) !== rulesSignature(hostRules)) {
            setDraft(withRowIds(stored.rules))
            setEditing(true)
            setRestored(true)
            baseRevisionRef.current = stored.baseRevision !== undefined ? stored.baseRevision : snapshot.revision
          } else {
            setDraft(withRowIds(hostRules))
            baseRevisionRef.current = snapshot.revision
          }
          return
        }
        if (!dirty) {
          if (draftSignature !== hostSignature) setDraft(withRowIds(hostRules))
          baseRevisionRef.current = snapshot.revision
          if (editing) setEditing(false)
          if (restored) setRestored(false)
          return
        }
        if (!saving && !justSaved && baseRevisionRef.current !== undefined
          && snapshot.revision !== undefined && snapshot.revision !== baseRevisionRef.current) {
          setConflicted(true)
        }
      }, [snapshot, hostRules, hostSignature, draftSignature, initialized, dirty, editing, saving, justSaved, restored, withRowIds])

      useEffect(() => {
        if (!initialized) return
        if (editing) {
          writeStoredDraft({
            rules: cleanRules(draft),
            baseRevision: typeof baseRevisionRef.current === 'number' ? baseRevisionRef.current : undefined,
          })
        } else {
          writeStoredDraft(undefined)
        }
      }, [initialized, editing, draft])

      const markEdited = useCallback(() => {
        setEditing(true)
        setJustSaved(false)
        setInvalidAttempt(false)
      }, [])

      const updateRow = useCallback((index, patch) => {
        setDraft(prev => prev.map((row, i) => i === index ? { ...row, ...patch } : row))
        markEdited()
      }, [markEdited])

      const addRow = useCallback(() => {
        const id = nextRowId()
        setDraft(prev => [...prev, { rowId: id, taskType: '', description: '', provider: '', model: '' }])
        setFocusRowId(id)
        setRemoved(null)
        markEdited()
      }, [markEdited, nextRowId])

      const removeRow = useCallback((index) => {
        const target = draft[index]
        if (target === undefined) return
        setRemoved({ row: target, index })
        setDraft(prev => prev.filter((_, i) => i !== index))
        markEdited()
      }, [draft, markEdited])

      const undoRemove = useCallback(() => {
        if (removed === null) return
        setDraft(prev => {
          const next = [...prev]
          next.splice(Math.min(removed.index, next.length), 0, removed.row)
          return next
        })
        setRemoved(null)
        markEdited()
      }, [removed, markEdited])

      const discard = useCallback(() => {
        setDraft(withRowIds(hostRules))
        setEditing(false)
        setConflicted(false)
        setFailed(false)
        setInvalidAttempt(false)
        setJustSaved(false)
        setRestored(false)
        setRemoved(null)
        setFocusRowId(null)
        baseRevisionRef.current = snapshot.revision
      }, [hostRules, snapshot.revision, withRowIds])

      const save = useCallback(() => {
        if (saving || !writable || !dirty || conflicted) return
        if (!rulesValid(draft)) {
          setInvalidAttempt(true)
          return
        }
        setInvalidAttempt(false)
        setFailed(false)
        setSaving(true)
        const rules = cleanRules(draft)
        form.mutate([{ op: 'set', path: ['rules'], value: rules }], baseRevisionRef.current).then(accepted => {
          setSaving(false)
          if (!accepted) {
            setFailed(true)
            return
          }
          baseRevisionRef.current = form.getSnapshot().revision
          setDraft(prev => prev.map(row => ({ ...row, ...canonicalRule(row) })))
          setEditing(false)
          setJustSaved(true)
          setRestored(false)
          setRemoved(null)
          setFocusRowId(null)
        }, () => {
          setSaving(false)
          setFailed(true)
        })
      }, [conflicted, dirty, draft, form, saving, writable])

      const statusText = !ready || saving ? ''
        : dirty ? t('page.unsaved')
          : (justSaved || hostRules.length > 0) ? t('page.saved') : ''

      const banners = []
      if (failed) banners.push(h('div', { key: 'failed', className: 'mrr-banner mrr-banner-error', role: 'alert' }, t('page.saveFailed')))
      if (conflicted) banners.push(h('div', { key: 'conflict', className: 'mrr-banner mrr-banner-warn', role: 'status' }, t('page.conflict')))
      if (invalid) banners.push(h('div', { key: 'invalid', id: 'mrr-invalid-banner', className: 'mrr-banner mrr-banner-error', role: 'alert' }, t('page.invalid')))
      if (restored) banners.push(h('div', { key: 'restored', className: 'mrr-banner', role: 'status' }, t('page.restored')))
      if (removed !== null) {
        const removedName = asText(removed.row.taskType).trim() || t('page.rule', { n: removed.index + 1 })
        banners.push(h('div', { key: 'removed', className: 'mrr-banner', role: 'status' },
          h('span', null, t('page.removed', { name: removedName })),
          h('button', { type: 'button', className: 'mrr-btn mrr-btn-outline mrr-btn-small', onClick: undoRemove }, t('page.undo'))))
      }
      if (ready && !writable) banners.push(h('div', { key: 'readonly', className: 'mrr-banner' }, t('page.readOnly')))
      if (catalog.status === 'error') {
        banners.push(h('div', { key: 'catalog', className: 'mrr-banner mrr-banner-warn', role: 'status' },
          h('span', null, t('page.catalogFailed')),
          h('button', { type: 'button', className: 'mrr-btn mrr-btn-outline mrr-btn-small', onClick: catalog.reload }, t('page.retry'))))
      }

      let body
      if (snapshot.status === 'unavailable') {
        body = h('div', { className: 'mrr-state', role: 'status' }, t('page.unavailable'))
      } else if (!ready) {
        body = h('div', { className: 'mrr-state', role: 'status', 'aria-busy': 'true' }, t('page.loading'))
      } else {
        body = h(React.Fragment, null,
          banners.length > 0 ? h('div', { className: 'mrr-banners' }, banners) : null,
          draft.length === 0
            ? h('div', { className: 'mrr-empty' },
              h('p', { className: 'mrr-empty-title' }, t('page.emptyTitle')),
              h('p', { className: 'mrr-empty-body' }, t('page.emptyBody')))
            : h('div', { className: 'mrr-rules' }, draft.map((row, index) => h(RuleCard, {
              key: row.rowId === undefined ? index : row.rowId,
              row,
              index,
              groups: catalog.groups,
              catalogStatus: catalog.status,
              t,
              showInvalid: invalid,
              disabled: !writable || saving,
              duplicateKeys,
              autoFocus: focusRowId !== null && row.rowId === focusRowId,
              onUpdate: updateRow,
              onRemove: removeRow,
            }))),
          h('div', { className: 'mrr-add-row' },
            h('button', {
              type: 'button',
              className: 'mrr-btn mrr-btn-outline',
              onClick: addRow,
              disabled: !writable || saving,
            }, t('page.add'))),
        h('section', { className: 'mrr-help' },
          h('h2', { className: 'mrr-help-title' }, t('page.helpTitle')),
          h('p', { className: 'mrr-help-body' }, t('page.helpBody')),
          h('p', { className: 'mrr-help-body', style: { marginTop: '6px' } }, t('page.toggleHelp'))))
      }

      return h('div', { className: 'mrr-page' },
        h('div', { className: 'mrr-inner' },
          h('header', { className: 'mrr-head' },
            h('div', null,
              h('h1', { className: 'mrr-title' }, t('page.title')),
              h('p', { className: 'mrr-subtitle' }, t('page.subtitle'))),
            h('div', { className: 'mrr-actions' },
              statusText === '' ? null : h('span', { className: 'mrr-status', role: 'status', 'aria-live': 'polite' }, statusText),
              dirty ? h('button', {
                type: 'button',
                className: 'mrr-btn mrr-btn-ghost',
                onClick: discard,
                disabled: saving,
              }, t('page.discard')) : null,
              h('button', {
                type: 'button',
                className: 'mrr-btn mrr-btn-primary',
                onClick: save,
                disabled: !canSave,
              }, saving ? t('page.saving') : t('page.save')))),
          body))
    }

    function RouterToggle(props) {
      const { sessionId, useProjection, runCommand, t } = props
      const enabled = useProjection('modelRoleRouter')
      // Desired state while the switch command is in flight; null when idle.
      const [pending, setPending] = useState(null)
      const [failure, setFailure] = useState(null)
      const timerRef = useRef(null)
      useEffect(() => () => {
        if (timerRef.current !== null) {
          window.clearTimeout(timerRef.current)
          timerRef.current = null
        }
      }, [])
      // A new projection value clears a stale failure (for example after another window toggles the switch).
      useEffect(() => {
        if (enabled !== undefined) setFailure(null)
      }, [enabled])
      // Keep the button pending until the projection reflects the requested state, with a bounded wait.
      useEffect(() => {
        if (pending === null) {
          if (timerRef.current !== null) {
            window.clearTimeout(timerRef.current)
            timerRef.current = null
          }
          return
        }
        if (enabled === pending) {
          setPending(null)
          return
        }
        if (timerRef.current === null) {
          timerRef.current = window.setTimeout(() => {
            timerRef.current = null
            setPending(null)
            setFailure(t('toggle.failed'))
          }, 2500)
        }
      }, [enabled, pending, t])
      const toggle = useCallback(() => {
        if (pending !== null || enabled === undefined) return
        const wanted = enabled !== true
        const line = '/model-role-router ' + (wanted ? 'on' : 'off')
        setPending(wanted)
        setFailure(null)
        Promise.resolve()
          .then(() => runCommand(sessionId, line))
          .then(result => {
            if (result === null || typeof result !== 'object' || result.ok !== true) {
              const error = result !== null && typeof result === 'object' ? result.error : undefined
              const detail = error !== null && typeof error === 'object'
                ? (asText(error.message) || asText(error.code))
                : ''
              setFailure(detail || t('toggle.failed'))
              setPending(null)
              return
            }
            if (result.value === undefined) {
              setFailure('unknown command: ' + line)
              setPending(null)
              return
            }
            const outcome = result.value.result
            if (outcome !== null && typeof outcome === 'object' && outcome.kind === 'error') {
              setFailure(asText(outcome.text) || t('toggle.failed'))
              setPending(null)
            }
            // On success keep `pending` until the projection reflects `wanted`;
            // the effect above releases it, or the fallback reports a failure.
          }, error => {
            setFailure(error instanceof Error ? error.message : String(error))
            setPending(null)
          })
      }, [pending, enabled, runCommand, sessionId, t])
      if (enabled === undefined) return null
      const on = enabled === true
      const label = failure === null ? t(on ? 'toggle.on' : 'toggle.off') : t('toggle.failed')
      const title = failure === null ? t(on ? 'toggle.onTitle' : 'toggle.offTitle') : failure
      const describedBy = 'mrr-toggle-error-' + sessionId
      return h(React.Fragment, null,
        h('button', {
          type: 'button',
          className: 'mrr-toggle',
          'aria-pressed': on,
          'aria-label': label,
          'aria-describedby': describedBy,
          'aria-busy': pending !== null ? 'true' : undefined,
          title,
          disabled: pending !== null,
          onClick: toggle,
        },
        h('span', { className: 'mrr-toggle-icon', 'aria-hidden': 'true' }, PanelIcon({ size: 15 })),
        h('span', { className: 'mrr-toggle-label' }, label)),
        h('span', {
          id: describedBy,
          className: 'mrr-sr',
          role: 'status',
          'aria-live': 'polite',
        }, failure === null ? '' : failure))
    }

    function PanelIcon(props) {
      const size = typeof props.size === 'number' ? props.size : 20
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 36 36',
        fill: 'none',
        'aria-hidden': 'true',
        style: { display: 'block' },
      },
      h('path', { d: 'M11 18 C 16 18 16 9 23 9', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round' }),
      h('path', { d: 'M11 18 H 23', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round' }),
      h('path', { d: 'M11 18 C 16 18 16 27 23 27', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round' }),
      h('circle', { cx: 8.6, cy: 18, r: 3.4, fill: 'currentColor' }),
      h('circle', { cx: 26, cy: 9, r: 2.9, stroke: 'currentColor', strokeWidth: 2.2 }),
      h('circle', { cx: 26, cy: 18, r: 2.9, stroke: 'currentColor', strokeWidth: 2.2 }),
      h('circle', { cx: 26, cy: 27, r: 2.9, stroke: 'currentColor', strokeWidth: 2.2 }))
    }

    return {
      inject: ['slots', 'locale', 'configForms', 'remote', 'remote.models', 'remote.commands'],
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'model-role-router: dictionaries')
        // The stylesheet must outlive the settings page: the header switch renders without it ever mounting.
        ctx.effect(() => {
          const style = document.createElement('style')
          style.setAttribute('data-dsh-plugin', 'dsh-model-role-router')
          style.textContent = STYLE
          document.head.appendChild(style)
          return () => { style.remove() }
        }, 'model-role-router: styles')
        // The per-conversation switch in the session header; default off, backed by the /model-role-router command.
        ctx.effect(() => ctx.slots.inject('conversation.session.header.actions', () => ctx.slots.register({
          name: 'conversation.session.header.actions',
          id: 'model-role-router',
          order: 0,
          locale: NS,
          inject: () => ({
            runCommand: (sessionId, line) => ctx.remote.commands.execute(sessionId, line, []),
            tFallback: t,
          }),
        }, function RouterToggleWithLocale(props) {
          const translate = typeof props.t === 'function' ? props.t : props.tFallback
          return h(RouterToggle, {
            sessionId: props.sessionId,
            useProjection: props.useProjection,
            runCommand: props.runCommand,
            t: translate,
          })
        })), 'model-role-router: session routing toggle')
        const form = ctx.configForms.get(ENTRY_ID)
        ctx.effect(() => ctx.configForms.whileServed([ENTRY_ID], () => {
          const disposeSidebar = ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
            name: 'sidebar.panellist',
            id: PANEL_ID,
            order: 20,
            label: () => t('panel.label'),
            locale: NS,
          }, PanelIcon))
          const disposeMain = ctx.slots.inject('main', () => ctx.slots.register({
            name: 'main',
            key: PANEL_ID,
            locale: NS,
            inject: () => ({ form, remote: ctx.remote, tFallback: t }),
          }, function RouterPageWithLocale(props) {
            const translate = typeof props.t === 'function' ? props.t : props.tFallback
            return h(RouterPage, { form: props.form, remote: props.remote, t: translate })
          }))
          return () => {
            try { if (typeof disposeSidebar === 'function') disposeSidebar() } catch (error) { /* ignore */ }
            try { if (typeof disposeMain === 'function') disposeMain() } catch (error) { /* ignore */ }
          }
        }), 'model-role-router: sidebar entry and page')
      },
    }
  },
})
