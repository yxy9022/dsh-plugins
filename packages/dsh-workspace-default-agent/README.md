# 工作区默认 Agent

为指定工作区的新会话设置默认 Agent preset，并提供设置界面管理规则。

源码仓库：[dsh-plugins](https://github.com/yxy9022/dsh-plugins)。

- 工作区有规则：新建会话且调用方没有指定 Agent 时，使用规则里的 Agent。
- 工作区没有规则：完全沿用 DSH 当前默认 Agent。
- 调用方明确指定 Agent（例如创造模式或用户在会话中手动选择）：按调用方的选择执行，规则不覆盖。
- 已有会话：不受影响。

## 安装

bundle 的 npm 包名是 `dsh-workspace-default-agent`，当前 `1.0.0` 已发布。可在 DSH 的
**插件** 页通过添加插件安装它；也可以安装本目录的本地副本。启用后在
**设置 → 工作区默认 Agent** 管理规则。

DSH `0.3.0-rc.4` 没有内置的官方插件索引。通过自定义插件索引分发的方法见 [PUBLISHING.md](PUBLISHING.md)。

本 bundle 默认不带规则（`mappings: []`）。安装后，在添加规则之前，所有新会话都沿用 DSH 默认 Agent。

## 使用

1. 打开 **设置 → 工作区默认 Agent**。
2. 在 **添加工作区规则** 中选择工作区并明确选择 Agent，然后点击 **添加规则**。
3. 在已有规则行中直接改选 Agent，或点击 **移除** 删除规则。更改会立即保存。

页面顶部显示当前的 **DSH 默认** Agent。没有配置规则的工作区会使用它，所以在 DSH 的 Agent 预设设置里改默认后，这里无需维护。

如果规则里的 Agent 已不存在或当前不可用，设置页会标出它，且不会允许把它新添加到规则里。此时新建会话会由 DSH 报告该 preset 的错误，直到把规则改成可用 Agent 或移除规则。

设置页遵循 DSH 的 **显示代码工作视图** 偏好：关闭时，内置 PTC 和极简模式不出现在可选 Agent 中；如果已有规则指向它们，会提示先在通用设置中开启该开关，不会自动改写规则。

## 行为与边界

Host 插件只包装 `sessionController.create`，并仅在该调用的 `agentPreset` 为 `undefined` 时补上规则值；随后的解析、校验、挂载仍由 DSH 自己完成。

工作目录按下面的顺序确定：

1. 传了 `workspaceId`：读取工作区注册表中的路径。
2. 未传 `workspaceId`：使用请求里的 `cwd`。
3. 两者都没有：使用 DSH Session Controller 的默认目录，即 Host 进程的当前目录。

比较路径时会解析符号链接和相对路径，解析失败时退回绝对路径。配置里同一个路径出现多次时，后面的条目生效；格式不完整的条目会被忽略。设置界面不会创建重复规则。

规则只覆盖通过 Session Controller 新建普通会话的入口。直接调用 `agents.create` 的其他链路（例如子 Agent）不受影响。关闭插件后所有规则失效，所有新会话恢复 DSH 默认逻辑。

规则通过 DSH 的设置服务保存在当前 profile 的 `cordis.patch.yml` 中，entry id 为 `workspace-default-agent`，字段如下：

```yaml
config:
  mappings:
    - workspacePath: /absolute/workspace/path
      agentPreset: standard
```

`mappings` 是 volatile 字段，设置页面写入后下一次新建会话就会读取新值，无需重启。规则和工作区路径只保存在当前 DSH profile 中，插件不会把它们发送给外部服务。

## 文件

| 文件 | 作用 |
|---|---|
| `index.js` | Host 插件：校验配置、包装 `sessionController.create`、注册设置命名空间 |
| `rules.js` | 路径规范化、规则去重和匹配 |
| `client.js` | 设置页：工作区规则列表、添加和修改、Agent 列表与默认提示 |
| `cordis.patch.yml` | bundle 的 Loader 行和空的默认规则 |
| `locale/en.json`、`locale/zh.json` | 插件管理器里的标题和描述 |
| `icon.svg` | 插件图标 |
| `LICENSE` | MIT 许可证 |
| `PUBLISHING.md` | npm 发布和自定义插件索引说明 |
| `test/rules.test.mjs` | 路径匹配和异常配置的单元测试 |

## 开发

```sh
npm test
node --check index.js && node --check rules.js && node --check client.js
```

`engines.dsh` 为 `^0.3.0-rc.1`，覆盖 DSH 0.3.0-rc.1 到 0.3.x（不含 0.4.0）。

## 验证

2026-12-20 在 macOS 上用隔离的临时 `DSH_HOME` 和 web profile 逐版本验证。每个旧版本都用它自己的
`dsh plugin ... add` 安装 bundle、启动独立 Web 服务；测试没有读写用户的正式 profile。

| DSH 版本 | 安装并激活 | 设置页 | 规则保存（settings RPC） | 新会话默认 Agent |
|---|---|---|---|---|
| 0.3.0-rc.1 | 通过 | 通过 | 通过 | 通过 |
| 0.3.0-rc.2 | 通过 | 通过 | 通过 | 通过 |
| 0.3.0-rc.3 | 通过 | 通过 | 通过 | 通过 |
| 0.3.0-rc.4 | 通过（Desktop） | 通过 | 通过 | 通过 |

- 旧版本的设置页从插件详情的「配置 工作区默认 Agent」打开后，规则路径和当前 Agent 选择都能显示。
- 在三个旧版本中，映射工作区的 `session/create` 返回配置的 `chat`；未映射工作区返回全局默认
  `standard`。调用 `settings/describe` / `settings/mutate` 修改 `mappings` 后，下一次
  `session/create` 立即返回新值 `minimal`。
- 0.3.0-rc.4 的 Desktop 上另外实测了设置页添加/移除规则、新会话 Agent 标签和 session header，
  以及插件标题、描述、图标和 README 详情页。

`^0.3.0-rc.1` 范围内的其他 0.3.x 版本没有逐个运行；0.4.0 及以上不在声明范围内。
