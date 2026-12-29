# 维护者说明

用户使用说明见 [README](README.md)、[工作区默认 Agent 使用说明](packages/dsh-workspace-default-agent/README.md) 和 [工作区拉取最新使用说明](packages/dsh-workspace-pull-latest/README.md)。

## 环境与检查

- Node.js 22 或更高版本；CI 使用 Node.js 24。
- pnpm 10.33，仓库是 pnpm workspace。

```sh
pnpm install
pnpm check
pnpm test
```

`pnpm check` 会在每个包中运行语法检查和单元测试。发布前在对应包目录运行 `npm pack --dry-run`。

## 仓库结构

```text
packages/<npm-package-name>/   独立 npm 包
market/index.json              DSH「发现」页使用的插件索引
.github/workflows/ci.yml       仓库检查
```

根 `package.json` 是私有的。每个插件保留自己的 `package.json`、版本、LICENSE、`engines.dsh` 和 README。

## 新增插件

1. 在 `packages/<package-name>/` 新建独立包；包名使用 `dsh-` 前缀或自己的 npm scope。
2. 写自己的 `package.json`、`README.md`、`LICENSE`、bundle 配置和测试；需要客户端界面时，在包内提供 client entry 和本地化资源。
3. 让包继续带自己的 `engines.dsh`，不要复用根目录的版本声明。
4. 确认 `pnpm check` 和 `npm pack --dry-run` 都通过，再把包登记到根 README 的插件表和 `market/index.json`。

插件源码之间不要直接引用相对路径；需要组合时通过普通 npm/workspace 依赖完成。

## 发布

- npm 包各自独立发版。
- GitHub tag 建议使用 `<package-name>@<version>`，例如 `dsh-workspace-default-agent@1.0.0`。
- 发布步骤见对应包的 [工作区默认 Agent PUBLISHING.md](packages/dsh-workspace-default-agent/PUBLISHING.md) 或 [工作区拉取最新 PUBLISHING.md](packages/dsh-workspace-pull-latest/PUBLISHING.md)。

发布新版本后，要同步更新 `market/index.json` 中的版本、`publishTimestamp` 和 `engines.dsh`。索引可以通过 Git 源读取，不需要 GitHub Pages。更新后的索引用 DSH 自带的 `@deepseek-ai/dsh-plugin-market-index` 解析器验证。

## 工作区默认 Agent

### 实现与边界

Host 插件只包装 `sessionController.create`，并且仅在该调用的 `agentPreset` 为 `undefined` 时补上规则值；随后的解析、校验、挂载仍由 DSH 完成。

`@deepseek-ai/schemastery` 按运行中的 DSH 安装解析：先尝试普通模块解析，再从 `DSH_INSTALL_DIR`、CLI 入口及其 `node_modules/.bin` 符号链接的真实目标、Desktop 资源目录加载。

工作目录按下面的顺序确定：

1. 传了 `workspaceId`：DSH 0.4 读取工作区默认环境的主目录，即 `workspaceRegistry.environments.mainDirectory(workspace.defaultEnvironmentId)`；DSH 0.3 读取 `workspace.path`。
2. 未传 `workspaceId`：使用请求里的 `cwd`。
3. 两者都没有：使用 DSH Session Controller 的默认目录，即 Host 进程的当前目录。

规则匹配顺序：

1. 请求传了 `workspaceId` 时，先找同一 `workspaceId` 的规则。
2. 没有匹配的 id 规则时，再用目录匹配 1.0.0 格式的 `workspacePath` 规则；传了 `workspaceId` 时用该工作区默认环境的主目录比较。
3. 仅传 `cwd` 的新会话不会套用按工作区 id 保存的规则，因为 DSH 0.4 中目录不再决定会话归属。

比较路径时会解析符号链接和相对路径，解析失败时退回绝对路径。配置里同一个规则目标（工作区 id 或路径）出现多次时，后面的条目生效；格式不完整的条目会被忽略。设置界面不会创建重复规则。

设置界面为新规则保存工作区 id；1.0.0 保存的路径规则仍会显示，修改 Agent 后保持原格式。规则通过 DSH 的设置服务保存在当前 profile 的 `cordis.patch.yml` 中，entry id 为 `workspace-default-agent`：

```yaml
config:
  mappings:
    - workspaceId: <workspace-id>
      agentPreset: standard
    - workspacePath: /absolute/legacy/workspace/path   # 1.0.0 格式，仍兼容
      agentPreset: chat
```

`mappings` 是 volatile 字段，设置页面写入后下一次新建会话就会读取新值，无需重启。

### 文件

| 文件 | 作用 |
|---|---|
| `index.js` | Host 插件：校验配置、包装 `sessionController.create`、解析工作区默认目录、注册设置命名空间 |
| `rules.js` | 路径规范化、规则去重和匹配（含工作区 id 与 1.0.0 路径规则） |
| `client.js` | 设置页：工作区规则列表、添加和修改、Agent 列表与默认提示；新规则按工作区 id 保存 |
| `cordis.patch.yml` | bundle 的 Loader 行和空的默认规则 |
| `locale/en.json`、`locale/zh.json` | 插件管理器里的标题和描述 |
| `icon.svg` | 插件图标 |
| `LICENSE` | MIT 许可证 |
| `PUBLISHING.md` | npm 发布和自定义插件索引说明 |
| `test/rules.test.mjs` | 路径匹配和异常配置的单元测试 |

### 兼容性验证

`1.0.0`（`engines.dsh: ^0.3.0-rc.1`）于 2026-12-20 在 macOS 上用隔离的临时 `DSH_HOME` 和 web profile 逐版本验证。每个旧版本都用它自己的 `dsh plugin ... add` 安装 bundle、启动独立 Web 服务；测试没有读写用户的正式 profile。

| DSH 版本 | 安装并激活 | 设置页 | 规则保存（settings RPC） | 新会话默认 Agent |
|---|---|---|---|---|
| 0.3.0-rc.1 | 通过 | 通过 | 通过 | 通过 |
| 0.3.0-rc.2 | 通过 | 通过 | 通过 | 通过 |
| 0.3.0-rc.3 | 通过 | 通过 | 通过 | 通过 |
| 0.3.0-rc.4 | 通过（Desktop） | 通过 | 通过 | 通过 |

- 旧版本的设置页从插件详情的「配置 工作区默认 Agent」打开后，规则路径和当前 Agent 选择都能显示。
- 在三个旧版本中，映射工作区的 `session/create` 返回配置的 `chat`；未映射工作区返回全局默认 `standard`。调用 `settings/describe` / `settings/mutate` 修改 `mappings` 后，下一次 `session/create` 立即返回新值 `minimal`。
- 0.3.0-rc.4 的 Desktop 上另外实测了设置页添加/移除规则、新会话 Agent 标签和 session header，以及插件标题、描述、图标和 README 详情页。

`1.1.0`（`engines.dsh: ^0.3.0-rc.1 || ^0.4.0-rc.1`）于 2026-12-29 在 macOS 上用隔离的临时 `DSH_HOME` 和 web profile 在 DSH 0.3.0-rc.1、0.3.0-rc.5、0.4.0-rc.1 上验证：

| DSH 版本 | 安装并激活 | 设置页 | 规则保存（settings RPC / 设置页） | 新会话默认 Agent |
|---|---|---|---|---|
| 0.3.0-rc.1 | 通过（link 安装） | 通过（显示） | 通过（settings RPC） | 通过 |
| 0.3.0-rc.5 | 通过（link 安装） | 通过（显示、添加、修改、移除） | 通过（settings RPC / 设置页） | 通过 |
| 0.4.0-rc.1 | 通过（link 安装） | 通过（显示、添加、修改、移除） | 通过 | 通过 |

- 在 0.3.0-rc.1 和 0.3.0-rc.5 中验证 `workspace.path` 回退、id 规则和仅传 `cwd` 不套用 id 规则；设置页可显示规则，0.3.0-rc.5 还验证了添加、修改和移除。
- 在 0.4.0-rc.1 中实测两个主目录相同的工作区可分别使用不同默认 Agent；请求传 `workspaceId` 时 id 规则优先，仅传 `cwd` 时不套用 id 规则。
- 1.0.0 格式的 `workspacePath` 规则在 0.3.x 和 0.4.0-rc.1 中继续生效；`settings/describe`、`settings/mutate` 与设置页均可读取和更新。

`1.1.0` 的 `engines.dsh` 为 `^0.3.0-rc.1 || ^0.4.0-rc.1`，覆盖 DSH 0.3.0-rc.1 到 0.3.x，以及 0.4.0-rc.1 到 0.4.x（不含 0.5.0）。

## 工作区拉取最新

### 实现与边界

Host 插件只注册一个需要已认证 owner 的同源接口 `POST /workspace-pull-latest/pull`，`auth` 为 `required`，并再次检查 `peer.principal.kind === 'owner'`、Origin 与 Host 一致、媒体类型为 `application/json`，请求体上限 4 KiB。前端只提交工作区 id，Host 从 `workspaceRegistry` 读取工作区并解析默认环境的主目录，不接受前端传入的路径。

Git 操作在 `pull.js` 中完成，不经过 shell：

1. 解析工作区主目录并确认目录存在。
2. 用 `rev-parse --is-inside-work-tree` 确认位于 Git 工作区。
3. 用 `symbolic-ref --quiet --short HEAD` 确认当前分支；分离 HEAD 时返回 `detached-head`。
4. 用 `rev-parse --abbrev-ref --symbolic-full-name @{upstream}` 确认上游；没有上游时返回 `no-upstream`。
5. 执行 `pull --ff-only --no-rebase`，比较操作前后的 `HEAD`，返回 `updated` 或 `up-to-date`。

`--ff-only --no-rebase` 保证拉取不会创建合并提交，也不会因为用户的 `pull.rebase` 配置而自动变基。本地修改不会被暂存、覆盖或丢弃；分叉或冲突时返回 `git-failed`，本地分支保持不变。Git 进程的标准输入被忽略，并设置 `GIT_TERMINAL_PROMPT=0`、`GCM_INTERACTIVE=never`、`SSH_ASKPASS_REQUIRE=never`，认证必须能够非交互完成。默认超时为 120 秒；POSIX 上为 Git 建立独立进程组，超时或卸载插件时一并终止其子进程。失败输出会去掉终端控制序列、掩码 URL 中的凭据，并截断为 600 个字符。

同一个仓库目录（`realpath` 后）同一时间只允许一个拉取请求，重复请求返回 `busy`。插件卸载会中止所有进行中的 Git 进程。错误码到 HTTP 状态的映射为：`workspace-not-found` → 404；`busy`、`not-git`、`detached-head`、`no-upstream`、`git-failed`、`git-unavailable`、`workspace-unavailable`、`timeout` → 409；`aborted`、`internal` → 503。

Client 用官方 `contextMenus.register` 注册 `workspace` 目标（`id: workspace.pullLatest`、`order: 150`），因此工作区右键菜单和省略号菜单都会显示「拉取最新」。它排在「编辑工作区」（100）之后、「归档所有会话」（250）和「删除」（300）之前，并通过键为 `workspacePullLatest.pull` 的 `contextMenu.icon` 单元格提供图标。操作进行中时，同一工作区的菜单项会禁用并显示「正在拉取…」。结果通过 `contextMenus.notify` 提示：开始拉取、已拉取（带分支与更新前后短提交号）、已是最新，或对应的本地化失败原因（中英文）。

这条菜单链路由 DSH 0.4 的 `ui-workspace` 声明、`ui-context-menu` 渲染，0.4 没有工作区菜单插槽可用，因此本包只声明兼容 `^0.4.0-rc.1`。Client 的 `dsh.client.inject` 声明依赖 `dsh-client-ui-context-menu`、`dsh-client-locale` 和 `dsh-client-ui-slots`；图标只用 `React.createElement` 绘制，不导入 Harness Client 模块。

### 文件

| 文件 | 作用 |
|---|---|
| `index.js` | Host 插件：注册带认证的拉取路由，校验请求并映射状态码 |
| `pull.js` | 工作区主目录解析、Git 子进程、超时/中止、并发串行和错误分类 |
| `client.js` | 工作区上下文菜单项、图标、i18n 文案、进行中状态和结果提示 |
| `cordis.patch.yml` | bundle 的 Loader 行，无默认配置 |
| `locale/en.json`、`locale/zh.json` | 插件管理器标题、描述和详情文档路径 |
| `docs/DETAIL.md` | 插件详情页使用行为与限制说明 |
| `icon.svg` | 插件图标 |
| `README.md` | 用户安装、使用和限制说明 |
| `LICENSE` | MIT 许可证 |
| `PUBLISHING.md` | npm 发布和自定义插件索引说明 |
| `test/pull.test.mjs` | 真实本地 Git 仓库的拉取、快进拒绝、并发和超时测试 |
| `test/route.test.mjs` | 路由的认证、同源、媒体类型、大小限制和错误映射测试 |
| `test/client.test.mjs` | 客户端菜单注册、请求、提示、禁用状态和中英文文案测试 |

### 验证

`pnpm --dir packages/dsh-workspace-pull-latest check` 包含语法检查和 `test/*.test.mjs`。测试使用临时本地裸仓库、两个克隆和临时目录，不访问真实远端，也不改动个人 Git 配置；没有 Git 的机器无法运行这些集成测试。

实现依据运行中的 DSH `0.4.0-rc.1` 公共接口：`workspace` 菜单目标由 `ui-workspace` 声明，`contextMenu.icon` 和 `contextMenu.content` 插槽存在；正式界面还需要安装本包后复核。
