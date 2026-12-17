# 模型分工 / Model roles

给每类任务指定一个模型，有两种用法：

1. **主动路由**：智能体遇到对应类型的任务时，调用 `delegate_task` 把子任务交给绑定的模型执行并返回结果。
2. **自动改写（硬拦截）**：在会话标题栏打开「模型分工」开关后，内置 `subagent` 的派发在真正启动前按规则匹配关键词并改用规则绑定的模型；**默认关闭，每个会话独立**。

## 使用

1. 在侧栏点「模型分工」，点「添加规则」。
2. 填写任务类型（例如「代码审查」）、给智能体看的适用说明、匹配关键词，选择模型和可选的推理强度，然后点「保存」。
3. 在会话标题栏找到「模型分工：关/开」按钮，点击切换本会话的自动路由开关；默认关。也可以在对话里输入 `/model-role-router on` 或 `/model-role-router off`。
4. 没保存的规则修改会暂存在本机页面里：切走或刷新后回到「模型分工」会提示「已恢复上次未保存的修改」；删除规则后可点「撤销」。
5. 对话里说「用代码审查类型检查 xxx」，智能体会调用 `delegate_task`，子智能体在绑定的模型上运行，结果回到对话。
6. 也可以让智能体调用 `list_task_types` 查看当前规则；系统提示会列出已保存的任务类型并说明本会话的自动路由是开还是关。

## 匹配关键词

- 用逗号（中英文逗号均可）分隔，大小写不敏感；匹配范围是内置 `subagent` 调用的 `description`、`name` 和 `prompt`。
- 按规则列表顺序匹配，第一条命中的规则生效。
- 仅填 `*` 表示兜底：没有其他规则的关键词命中时使用它；多条兜底取第一条。与其它关键词混填时，`*` 不参与匹配。
- 关键词留空时，用该规则的任务类型名作为关键词。
- 未命中任何规则时，`subagent` 调用保持原样（不拦截）。
- 修改规则或关键词后，下一次派发即生效。

## 说明与限制

- 任务类型由用户定义；`delegate_task` 由智能体主动选择，不会自动切换当前对话的模型。
- 自动路由只针对内置 `subagent`（spawn）派发：命中规则时会覆盖调用里写的 `provider`/`model`，并由插件直接通过 `startActivation` 启动子代理；不会经过「Plugins → Subagent」的允许列表（规则由你在「模型分工」页面授权）。
- 不会拦截 `subagent_fork`（fork 不支持指定模型）、`workflow` 或 `delegate_task`；`delegate_task` 不受会话开关影响。
- 开关状态通过 `/model-role-router` 命令写入会话日志（`command/run`、`command/done`），由会话投影派生；刷新、恢复会话后保留。按钮点击也会在会话里留下一条命令记录。
- `delegate_task` 会等待子智能体完成，一次工具调用返回其最终答复；自动路由的 `subagent` 与内置行为一致：立即返回子代理名字，完成后通知父会话。
- 规则保存在当前 DSH 配置中（插件行 `model-role-router` 的 `rules` 字段），只在本机生效。
- 子智能体的并发数、递归深度沿用 Subagent 设置（默认最多 8 个并行、深度 1）。
- 已经开始的子智能体保持启动时的模型。

## Model roles (English)

Open **Model roles** in the sidebar and bind each task type to a provider/model (and optional reasoning effort, plus comma-separated match keywords). Agents can delegate by type with `delegate_task`, and each conversation has a **Model roles** switch in its header (default off). While that switch is on, a built-in `subagent` call whose description, name, or prompt contains a keyword from a rule is started on the rule model before the built-in tool body runs; unmatched calls stay unchanged. Keywords are matched in rule order, `*` is a catch-all, and an empty keyword list falls back to the task type name. The switch is recorded in the conversation log via `/model-role-router on|off` and survives reloads. Only the built-in `subagent` (spawn) tool is intercepted; `subagent_fork`, `workflow`, and `delegate_task` are not affected by the switch. Rules are stored in this profile on this machine.
