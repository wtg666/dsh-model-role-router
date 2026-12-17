/**
 * dsh-model-role-router — Host half.
 *
 * Task-type model routing: the user binds a provider/model (and optional
 * reasoning effort) to each task type. The agent delegates matching work with
 * delegate_task; the plugin starts a subagent on the bound route, waits for it
 * to finish, and returns its final answer. list_task_types exposes the current
 * rules on demand, and a dynamic prompt section lists them for the agent.
 *
* Configuration lives in this row's Config (volatile rules), edited from the
* browser page through the settings document.
 *
 * A per-session switch (default off) controls automatic routing. The switch is
 * stored in the session log by the `/model-role-router on|off` command and
 * exposed through a session projection. While it is on, built-in `subagent`
 * calls whose description, name, or prompt matches a rule are started on that
 * rule's model before the built-in tool body runs.
*/
import z from '@deepseek-ai/schemastery'
import { defineTool } from '@deepseek-ai/dsh-tools'

export const name = 'model-role-router'
export const inject = ['tools', 'subagents', 'systemPrompt', 'commands', 'sessionProjections']

/** Registered in-process spawn provider used for delegated children. */
const SPAWN_PROVIDER = 'spawn'
/** Prompt section name for the configured task-type list. */
const ROUTE_SECTION = 'model-role-router:routes'
/** Slash command and session-projection key for the per-session switch. */
const ROUTER_COMMAND = 'model-role-router'
const TOGGLE_PROJECTION = 'modelRoleRouter'

export const Config = z.object({
  rules: z.array(z.object({
    taskType: z.string().min(1).required(),
    description: z.string().default(''),
    provider: z.string().min(1).required(),
    model: z.string().min(1).required(),
    reasoningEffort: z.string().min(1),
    keywords: z.string().default(''),
  })).default([]).volatile(),
})

/** Render any thrown value as a short message. */
function errorMessage(error) {
  try {
    return error instanceof Error ? error.message : String(error)
  } catch {
    return 'unknown error'
  }
}

/** Read the live rules, skipping incomplete or duplicate entries. */
function currentRules(config) {
  let raw
  try {
    raw = config !== null && config !== undefined && typeof config.rules.get === 'function'
      ? config.rules.get()
      : config === null || config === undefined ? undefined : config.rules
  } catch {
    raw = undefined
  }
  if (!Array.isArray(raw)) return []
  const rules = []
  const seen = new Set()
  for (const item of raw) {
    if (item === null || typeof item !== 'object') continue
    const taskType = typeof item.taskType === 'string' ? item.taskType.trim() : ''
    const provider = typeof item.provider === 'string' ? item.provider.trim() : ''
    const model = typeof item.model === 'string' ? item.model.trim() : ''
    if (taskType === '' || provider === '' || model === '') continue
    const key = taskType.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    const description = typeof item.description === 'string' ? item.description.trim() : ''
    const effort = typeof item.reasoningEffort === 'string' ? item.reasoningEffort.trim() : ''
    const keywords = typeof item.keywords === 'string' ? item.keywords.trim() : ''
    rules.push({
      taskType,
      ...(description === '' ? {} : { description }),
      provider,
      model,
      ...(effort === '' ? {} : { reasoningEffort: effort }),
      ...(keywords === '' ? {} : { keywords }),
    })
  }
  return rules
}

/** Find a rule by exact name first, then case-insensitively. */
function ruleFor(rules, requested) {
  const name = typeof requested === 'string' ? requested.trim() : ''
  if (name === '') return undefined
  return rules.find(rule => rule.taskType === name)
    ?? rules.find(rule => rule.taskType.toLowerCase() === name.toLowerCase())
}

/** Split a rule's keywords; an empty list falls back to the task type itself. */
function keywordsOf(rule) {
  const raw = typeof rule.keywords === 'string' ? rule.keywords : ''
  const list = raw.split(/[,\uFF0C]/)
    .map(item => item.trim().toLowerCase())
    .filter(item => item !== '')
  return list.length === 0 ? [rule.taskType.toLowerCase()] : list
}

/**
 * Pick the rule for one built-in subagent call: the first rule with a keyword
 * in the call text wins. A rule that lists only `*` is a catch-all and only
 * wins when no keyword matches any rule; `*` beside other keywords is ignored.
 */
function matchRule(rules, text) {
  const haystack = typeof text === 'string' ? text.toLowerCase() : ''
  let catchAll
  for (const rule of rules) {
    const keywords = keywordsOf(rule)
    if (keywords.length === 1 && keywords[0] === '*') {
      if (catchAll === undefined) catchAll = rule
      continue
    }
    if (keywords.some(keyword => keyword !== '' && keyword !== '*' && haystack.includes(keyword))) return rule
  }
  return catchAll
}

/** Parse the switch command's argument; anything else keeps the current state. */
function parseWanted(value) {
  const text = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (text === 'on') return true
  if (text === 'off') return false
  return null
}

/** A minimal schema object: the projection service only calls parse(). */
function booleanSchema() {
  return {
    parse(value) {
      if (typeof value !== 'boolean') throw new Error('expected a boolean')
      return value
    },
  }
}

const TOGGLE_PROJECTION_DEFINITION = {
  key: TOGGLE_PROJECTION,
  stateVersion: 1,
  // Persisted checkpoints are validated before they seed a fold.
  stateSchema: {
    parse(value) {
      if (value === null || typeof value !== 'object' || Array.isArray(value)) {
        throw new Error('expected a model-role-router toggle state')
      }
      if (typeof value.enabled !== 'boolean') throw new Error('expected a boolean enabled flag')
      const running = value.running
      if (running !== null) {
        if (running === undefined || typeof running !== 'object'
          || typeof running.commandId !== 'string'
          || (running.wanted !== null && typeof running.wanted !== 'boolean')) {
          throw new Error('expected a model-role-router command intent')
        }
      }
      return {
        enabled: value.enabled,
        running: running === null ? null : { commandId: running.commandId, wanted: running.wanted },
      }
    },
  },
  init: () => ({ enabled: false, running: null }),
  apply(state, event) {
    if (event.type === 'command/run' && event.data.name === ROUTER_COMMAND) {
      return { ...state, running: { commandId: event.data.commandId, wanted: parseWanted(event.data.args) } }
    }
    if (event.type === 'command/done' && state.running !== null && event.data.commandId === state.running.commandId) {
      const succeeded = event.data.kind === 'success' && state.running.wanted !== null
      return { ...state, enabled: succeeded ? state.running.wanted : state.enabled, running: null }
    }
    return state
  },
  wire: {
    viewSchema: booleanSchema(),
    view: state => state.enabled === true,
  },
}

/** Read the switch for one Session, treating an unavailable projection as off. */
function sessionRoutingEnabled(projection, session) {
  if (projection === undefined || session === undefined) return false
  try {
    return projection.stateOf(session).enabled === true
  } catch {
    return false
  }
}

/** Resolve a waiting promise, rejecting when the tool call is cancelled. */
function awaitWithAbort(promise, signal) {
  if (signal === undefined) return promise
  if (signal.aborted) {
    const reason = signal.reason
    return Promise.reject(reason instanceof Error ? reason : new Error('Delegated task was cancelled'))
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      const reason = signal.reason
      reject(reason instanceof Error ? reason : new Error('Delegated task was cancelled'))
    }
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(
      value => { signal.removeEventListener('abort', onAbort); resolve(value) },
      error => { signal.removeEventListener('abort', onAbort); reject(error) },
    )
  })
}

/** Release one delegated child without masking the original outcome. */
async function disposeQuietly(ctx, activation) {
  try {
    await activation.dispose()
  } catch (error) {
    ctx.logger.warn('model-role-router: delegated subagent dispose failed: ' + errorMessage(error))
  }
}

/** Build the model-facing delegation tool. */
function createDelegateTool(ctx, config) {
  return defineTool({
    name: 'delegate_task',
    description: 'Delegate a self-contained task to a subagent that runs on the model bound to a configured task type. '
      + 'The call waits for the subagent to finish and returns its final answer. '
      + 'Configured task types and their models are listed in the task-type routing section of your instructions; '
      + 'list_task_types returns them on demand. The user edits rules in the "Model roles" panel in the sidebar.',
    parameters: {
      task_type: {
        type: 'string',
        required: true,
        description: 'Configured task type to route by. Use a name from the task-type routing list; '
          + 'an unknown name fails with the available list.',
      },
      prompt: {
        type: 'string',
        required: true,
        description: 'Complete, self-contained instructions for the delegated subagent. '
          + 'The subagent runs in a fresh conversation and does not see this conversation.',
      },
      description: {
        type: 'string',
        description: 'Short 3-5 word label for the delegated subagent, shown in the subagent list. '
          + 'Defaults to the task type.',
      },
      name: {
        type: 'string',
        description: 'Optional short name for the subagent: lower-case letters, digits, and hyphens, '
          + 'starting with a letter, at most 32 characters; lead is reserved. Omitted names use agent-N.',
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          taskType: { type: 'string', required: true, description: 'Matched task type.' },
          provider: { type: 'string', required: true, description: 'LLM provider the child ran on.' },
          model: { type: 'string', required: true, description: 'Model the child ran on.' },
          reasoningEffort: { type: 'string', description: 'Reasoning effort the child ran with, when configured.' },
          child: { type: 'string', required: true, description: 'Subagent name.' },
          stopReason: { type: 'string', required: true, description: 'How the delegated subagent ended.' },
          output: { type: 'string', required: true, description: 'The subagent final text.' },
          diagnostic: { type: 'string', description: 'Provider detail for a non-completed result.' },
        },
      },
      render(_args, value) {
        const route = value.provider + '/' + value.model
          + (value.reasoningEffort === undefined ? '' : ' (reasoning effort: ' + value.reasoningEffort + ')')
        const parts = [
          'Task type "' + value.taskType + '" ran on ' + route + ' as subagent "' + value.child
            + '" (stop reason: ' + value.stopReason + ').',
        ]
        if (value.output !== '') parts.push('', value.output)
        if (value.diagnostic !== undefined) parts.push('', 'Subagent diagnostic: ' + value.diagnostic)
        return [{ type: 'text', text: parts.join('\n') }]
      },
    },
    isConcurrencySafe: () => true,
    async execute(args, exec) {
      const parent = exec.agent
      if (parent === undefined) throw new Error('delegate_task requires a calling agent')
      const rules = currentRules(config)
      const rule = ruleFor(rules, args.task_type)
      if (rule === undefined) {
        const available = rules.length === 0
          ? 'no task types are configured yet'
          : 'configured task types: ' + rules.map(item => item.taskType).join(', ')
        throw new Error('No model route is configured for task type "' + args.task_type + '" (' + available
          + '). Ask the user to add it in the sidebar "Model roles" panel.')
      }
      if (ctx.subagents.getProvider(SPAWN_PROVIDER) === undefined) {
        throw new Error('The spawn subagent provider is not registered in this profile; cannot delegate tasks.')
      }
      exec.signal.throwIfAborted()
      const maxDepth = ctx.subagents.resolveMaxDepth()
      const label = typeof args.description === 'string' && args.description.trim() !== ''
        ? args.description.trim()
        : rule.taskType
      const name = typeof args.name === 'string' && args.name.trim() !== '' ? args.name.trim() : undefined
      let started
      try {
        started = await ctx.subagents.startActivation({
          provider: SPAWN_PROVIDER,
          label,
          ...(name === undefined ? {} : { name }),
          agentOptions: {
            provider: rule.provider,
            model: rule.model,
            ...(rule.reasoningEffort === undefined ? {} : { reasoningEffort: rule.reasoningEffort }),
          },
          ...(maxDepth === undefined ? {} : { maxDepth }),
          prompt: [{ type: 'text', text: args.prompt }],
          parent,
          signal: exec.signal,
          delivery: 'caller',
        })
      } catch (error) {
        throw new Error('Could not start the delegated subagent for task type "' + rule.taskType + '": ' + errorMessage(error))
      }
      let settled
      try {
        settled = await awaitWithAbort(started.result, exec.signal)
      } catch (error) {
        await disposeQuietly(ctx, started)
        throw error
      }
      await disposeQuietly(ctx, started)
      const blocks = Array.isArray(settled.output) ? settled.output : []
      const text = blocks
        .filter(block => block !== null && typeof block === 'object' && block.type === 'text' && typeof block.text === 'string')
        .map(block => block.text)
        .join('\n')
        .trim()
      return {
        taskType: rule.taskType,
        provider: rule.provider,
        model: rule.model,
        ...(rule.reasoningEffort === undefined ? {} : { reasoningEffort: rule.reasoningEffort }),
        child: started.name,
        stopReason: typeof settled.stopReason === 'string' ? settled.stopReason : 'unknown',
        output: text,
        ...(typeof settled.diagnostic === 'string' && settled.diagnostic !== '' ? { diagnostic: settled.diagnostic } : {}),
      }
    },
  })
}

/** Build the on-demand rule listing tool. */
function createListTool(config) {
  return defineTool({
    name: 'list_task_types',
    description: 'List the configured task-type model routes: each task type, when to use it, and the model it is bound to.',
    parameters: {},
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          rules: {
            type: 'array',
            required: true,
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                taskType: { type: 'string', required: true },
                description: { type: 'string' },
                provider: { type: 'string', required: true },
                model: { type: 'string', required: true },
                reasoningEffort: { type: 'string' },
                keywords: { type: 'string' },
              },
            },
          },
        },
      },
      render(_args, value) {
        if (value.rules.length === 0) {
          return [{ type: 'text', text: 'No task types are configured yet. The user can add them in the sidebar "Model roles" panel.' }]
        }
        return [{
          type: 'text',
          text: value.rules.map(rule => '- ' + rule.taskType
            + (rule.description === undefined ? '' : ' — ' + rule.description)
            + ' → ' + rule.provider + '/' + rule.model
            + (rule.reasoningEffort === undefined ? '' : ' (reasoning effort: ' + rule.reasoningEffort + ')')
            + (rule.keywords === undefined ? '' : ' [match keywords: ' + rule.keywords + ']')).join('\n'),
        }]
      },
    },
    isConcurrencySafe: () => true,
    execute() {
      return Promise.resolve({ rules: currentRules(config) })
    },
  })
}

/**
 * Mount the routing tools and prompt section for the active rule list.
 * @param ctx - this plugin's Host context.
 * @param config - validated row config; volatile rules are read live.
 */
export async function apply(ctx, config) {
  const disposers = []

  // The switch lives in the session log (through the command below) and is read synchronously from this projection.
  let projection
  try {
    projection = await ctx.sessionProjections.register(TOGGLE_PROJECTION_DEFINITION)
  } catch (error) {
    ctx.logger.warn('model-role-router: session routing toggle unavailable: ' + errorMessage(error))
  }

  // Tell the agent which task types exist; re-evaluated at each prompt assembly
  // so saved edits reach the next instruction without a restart.
  let sectionOrder = 2900
  try {
    sectionOrder = ctx.systemPrompt.getSectionOrder('TOOL_SUBAGENT') + 10
  } catch { /* keep the default position */ }

  disposers.push(ctx.systemPrompt.section({
    name: ROUTE_SECTION,
    order: sectionOrder,
    interpolate: false,
    text: (context) => {
      const rules = currentRules(config)
      if (rules.length === 0) return ''
      const enabled = projection !== undefined && context !== undefined
        ? sessionRoutingEnabled(projection, context.session)
        : false
      return [
        'Task-type model routing is configured. When a task matches one of these task types, or the user names one, delegate it with the delegate_task tool; it runs on the bound model and returns the final answer.',
        ...rules.map(rule => '- ' + rule.taskType
          + (rule.description === undefined ? '' : ': ' + rule.description)
          + ' (bound model: ' + rule.provider + '/' + rule.model
          + (rule.reasoningEffort === undefined ? '' : ', reasoning effort: ' + rule.reasoningEffort) + ')'
          + (rule.keywords === undefined ? '' : ', match keywords: ' + rule.keywords)),
        enabled
          ? 'Automatic routing is ON for this conversation. A built-in subagent call whose description, name, or prompt matches a rule keyword is started automatically on the bound model, overriding the route named in the call (or its inherited route).'
          : 'Automatic routing is OFF for this conversation. The user can turn it on with the "Model roles" button in the conversation header or /model-role-router on; until then, built-in subagent calls keep their requested route, and only delegate_task uses these rules.',
      ].join('\n')
    },
  }))

  disposers.push(ctx.tools.register(createDelegateTool(ctx, config)))
  disposers.push(ctx.tools.register(createListTool(config)))

  if (projection !== undefined) {
    // The per-session switch: /model-role-router on|off.
    disposers.push(ctx.commands.register({
      name: ROUTER_COMMAND,
      description: 'Turn automatic task-type model routing on or off for this conversation',
      input: { hint: 'on | off' },
      handler: ({ rawInput }) => {
        const wanted = parseWanted(rawInput)
        if (wanted === null) return { kind: 'error', text: 'Usage: /model-role-router on|off' }
        return {
          kind: 'success',
          text: wanted
            ? 'Model roles: automatic routing ON for this conversation.'
            : 'Model roles: automatic routing OFF for this conversation.',
        }
      },
    }))

    // Remember which intercepted calls need the route note in their result.
    const routedCalls = new WeakMap()

    // Intercept the built-in subagent tool before its body runs. Only a call in a
    // conversation whose switch is on, and whose text matches a rule, is rerouted.
    disposers.push(ctx.on('tools/execute', async (exec, next) => {
      if (exec.name !== 'subagent') return next()
      const agent = exec.agent
      if (agent === undefined || !sessionRoutingEnabled(projection, agent.session)) return next()
      if (exec.signal !== undefined && exec.signal.aborted) return next()
      const args = exec.arguments
      if (args === null || typeof args !== 'object' || Array.isArray(args)) return next()
      if (typeof args.prompt !== 'string' || args.prompt.trim() === '') return next()
      const rules = currentRules(config)
      if (rules.length === 0) return next()
      const haystack = [args.description, args.name, args.prompt]
        .filter(value => typeof value === 'string')
        .join('\n')
      const rule = matchRule(rules, haystack)
      if (rule === undefined) return next()
      if (ctx.subagents.getProvider(SPAWN_PROVIDER) === undefined) return next()
      const maxDepth = ctx.subagents.resolveMaxDepth()
      const label = typeof args.description === 'string' && args.description.trim() !== ''
        ? args.description.trim()
        : rule.taskType
      const name = typeof args.name === 'string' && args.name.trim() !== '' ? args.name.trim() : undefined
      let started
      try {
        started = await ctx.subagents.startActivation({
          provider: SPAWN_PROVIDER,
          label,
          ...(name === undefined ? {} : { name }),
          ...(typeof args.agent_preset === 'string' && args.agent_preset !== '' ? { agentPreset: args.agent_preset } : {}),
          agentOptions: {
            provider: rule.provider,
            model: rule.model,
            ...(rule.reasoningEffort === undefined ? {} : { reasoningEffort: rule.reasoningEffort }),
          },
          ...(maxDepth === undefined ? {} : { maxDepth }),
          prompt: [{ type: 'text', text: args.prompt }],
          parent: agent,
          signal: exec.signal,
          delivery: 'parent',
        })
      } catch (error) {
        const message = 'model-role-router could not start the delegated subagent for task type "' + rule.taskType
          + '" on ' + rule.provider + '/' + rule.model + ': ' + errorMessage(error)
        return {
          isError: true,
          content: [{ type: 'text', text: 'Error: ' + message }],
          error: { message },
        }
      }
      routedCalls.set(exec, rule)
      ctx.logger.info('model-role-router: routed subagent "' + started.name + '" for task type "'
        + rule.taskType + '" to ' + rule.provider + '/' + rule.model)
      return {
        isError: false,
        content: [{ type: 'text', text: 'started subagent ' + started.name }],
        value: { kind: 'activation', name: started.name },
      }
    }))

    // Make the applied route visible to the model in the tool result.
    disposers.push(ctx.on('tools/post-execute', async (exec, result, next) => {
      const rule = routedCalls.get(exec)
      if (rule === undefined) return next()
      routedCalls.delete(exec)
      const decision = await next()
      if (decision.kind !== 'accept' || Object.hasOwn(decision, 'value')) return decision
      const route = rule.provider + '/' + rule.model
        + (rule.reasoningEffort === undefined ? '' : ' (reasoning effort: ' + rule.reasoningEffort + ')')
      const note = {
        type: 'text',
        text: 'model-role-router: routed this delegation by task type "' + rule.taskType + '" to ' + route + '.',
      }
      const base = decision.content === undefined ? result.content : decision.content
      return { ...decision, content: [...base, note] }
    }))
  }

  // This plugin ships its own settings page, so no schema-generated form is needed.
  try {
    ctx.inject(['settings'], (child) => {
      if (typeof child.settings.configure !== 'function') return
      child.effect(() => child.settings.configure({ auto: false }, ctx.fiber), 'model-role-router: settings form policy')
    })
  } catch (error) {
    ctx.logger.warn('model-role-router: settings form policy unavailable: ' + errorMessage(error))
  }

  return () => {
    for (const dispose of disposers.reverse()) {
      try {
        if (typeof dispose === 'function') dispose()
      } catch (error) {
        ctx.logger.warn('model-role-router: cleanup failed: ' + errorMessage(error))
      }
    }
  }
}
