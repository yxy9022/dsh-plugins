# dsh-plugins

DeepSeek Harness（DSH）插件集合。仓库里的每个插件都保留独立的 npm 包、版本号、测试和
`engines.dsh` 兼容范围，可以单独安装、升级和发布。

## 插件

| 插件 | 用途 | DSH 兼容范围 |
|---|---|---|
| [`dsh-workspace-default-agent`](packages/dsh-workspace-default-agent/README.md) | 按工作区为新会话选择默认 Agent，并提供设置页 | `^0.3.0-rc.1` |

## 安装

插件发布到 npm 后，可以在 DSH 的「插件」页安装对应包名，或用 CLI：

```sh
dsh plugin --profile <profile> add dsh-workspace-default-agent
```

开发和验证阶段可以在仓库根目录用本地路径安装：

```sh
dsh plugin --profile <profile> add "link:$PWD/packages/dsh-workspace-default-agent"
```

每个插件页面会说明自己的安装后入口、行为边界和已知限制。

## 开发

仓库使用 pnpm workspace，根 `package.json` 是私有的，不发布到 npm。

```sh
pnpm install
pnpm check
pnpm test
```

`pnpm check` 会在每个包中运行语法检查和单元测试。

## 新增插件

1. 在 `packages/<package-name>/` 新建独立包；包名使用 `dsh-` 前缀或自己的 npm scope。
2. 写自己的 `package.json`、`README.md`、`LICENSE`、bundle 配置和测试；需要客户端界面时，
   在包内提供 client entry 和本地化资源。
3. 让包继续带自己的 `engines.dsh`，不要复用根目录的版本声明。
4. 确认 `pnpm check` 和 `npm pack --dry-run` 都通过，再把包登记到本 README 的插件表。

插件源码之间不要直接引用相对路径；需要组合时通过普通 npm/workspace 依赖完成。

## 发布

每个包独立执行版本升级和 `npm publish`。GitHub tag 建议使用
`<package-name>@<version>`，例如 `dsh-workspace-default-agent@1.0.0`。
具体前置检查和索引发布步骤见对应包的 `PUBLISHING.md`。

## 许可证

MIT
