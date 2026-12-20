# 维护者说明

用户使用说明见 [README](README.md) 和插件的 [使用说明](packages/dsh-workspace-default-agent/README.md)。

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
- 发布步骤见对应包的 [PUBLISHING.md](packages/dsh-workspace-default-agent/PUBLISHING.md)。

发布新版本后，要同步更新 `market/index.json` 中的版本、`publishTimestamp` 和 `engines.dsh`。索引可以通过 Git 源读取，不需要 GitHub Pages。更新后的索引用 DSH 自带的 `@deepseek-ai/dsh-plugin-market-index` 解析器验证。

## 工作区默认 Agent

### 实现与边界

Host 插件只包装 `sessionController.create`，并且仅在该调用的 `agentPreset` 为 `undefined` 时补上规则值；随后的解析、校验、挂载仍由 DSH 完成。

工作目录按下面的顺序确定：

1. 传了 `workspaceId`：读取工作区注册表中的路径。
2. 未传 `workspaceId`：使用请求里的 `cwd`。
3. 两者都没有：使用 DSH Session Controller 的默认目录，即 Host 进程的当前目录。

比较路径时会解析符号链接和相对路径，解析失败时退回绝对路径。配置里同一个路径出现多次时，后面的条目生效；格式不完整的条目会被忽略。设置界面不会创建重复规则。

规则只覆盖通过 Session Controller 新建普通会话的入口。直接调用 `agents.create` 的其他链路（例如子 Agent）不受影响。规则通过 DSH 的设置服务保存在当前 profile 的 `cordis.patch.yml` 中，entry id 为 `workspace-default-agent`：

```yaml
config:
  mappings:
    - workspacePath: /absolute/workspace/path
      agentPreset: standard
```

`mappings` 是 volatile 字段，设置页面写入后下一次新建会话就会读取新值，无需重启。

### 文件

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

### 兼容性验证

2026-12-20 在 macOS 上用隔离的临时 `DSH_HOME` 和 web profile 逐版本验证。每个旧版本都用它自己的 `dsh plugin ... add` 安装 bundle、启动独立 Web 服务；测试没有读写用户的正式 profile。

| DSH 版本 | 安装并激活 | 设置页 | 规则保存（settings RPC） | 新会话默认 Agent |
|---|---|---|---|---|
| 0.3.0-rc.1 | 通过 | 通过 | 通过 | 通过 |
| 0.3.0-rc.2 | 通过 | 通过 | 通过 | 通过 |
| 0.3.0-rc.3 | 通过 | 通过 | 通过 | 通过 |
| 0.3.0-rc.4 | 通过（Desktop） | 通过 | 通过 | 通过 |

- 旧版本的设置页从插件详情的「配置 工作区默认 Agent」打开后，规则路径和当前 Agent 选择都能显示。
- 在三个旧版本中，映射工作区的 `session/create` 返回配置的 `chat`；未映射工作区返回全局默认 `standard`。调用 `settings/describe` / `settings/mutate` 修改 `mappings` 后，下一次 `session/create` 立即返回新值 `minimal`。
- 0.3.0-rc.4 的 Desktop 上另外实测了设置页添加/移除规则、新会话 Agent 标签和 session header，以及插件标题、描述、图标和 README 详情页。

`engines.dsh` 为 `^0.3.0-rc.1`，覆盖 DSH 0.3.0-rc.1 到 0.3.x（不含 0.4.0）。`^0.3.0-rc.1` 范围内的其他 0.3.x 版本没有逐个运行，0.4.0 及以上不在声明范围内。
