# 发布说明

本目录是可直接打包发布的 DSH bundle。当前 npm 包名是 `dsh-workspace-default-agent`；
`1.0.0` 已于 2026-12-20 发布到 npm，`1.1.0` 已于 2026-12-29 发布并同时支持 DSH 0.3.x 与 0.4.x。发布新版本前先用
`npm view dsh-workspace-default-agent version` 确认当前线上版本。

## 发布前

- 确认 [package.json](package.json) 的版本号、`license`、`engines.dsh`；当前包名为未占用命名，不依赖 npm scope。
- 保持 [cordis.patch.yml](cordis.patch.yml) 的 `mappings` 为空数组；不要提交个人工作区路径。
- 如果已有仓库，可在 `package.json` 补上 `repository`、`homepage`；它们是可选字段。
- 运行：

  ```sh
  npm test
  npm pack --dry-run
  ```

  检查 tarball 文件列表只有运行时文件、本地化文件、图标、README、LICENSE 和本说明。

## 发布到 npm

```sh
npm login
npm publish
```

这是未加 scope 的包，发布后为公开包。如果以后改用自己 scope 的包名，需要同时修改
`package.json` 的 `name`、`client.js` 的模块 id 和 `cordis.patch.yml` 中 loader 行的
`name`，并用 `npm publish --access public` 发布。

## 加入 DSH「发现」页

当前 DSH `0.4.0-rc.1` 没有内置的官方插件索引。集合仓库里的
[`market/index.json`](../../market/index.json) 是索引文件，DSH 用户启用实验性的
**自定义插件索引**后，在 **插件 → 发现 → 添加索引源** 填入：

```text
git+https://github.com/yxy9022/dsh-plugins.git?path=market%2Findex.json&ref=main
```

即可搜索并安装。索引格式和发布流程以 DSH 自带用户文档里的「插件索引」为准。

发布新 npm 版本后，要同步更新 `market/index.json` 中对应插件的 `version`、
`publishTimestamp`（发布时刻的 Unix 秒）和 `engines.dsh`，再从
`npm view dsh-workspace-default-agent version time --json` 核对。索引自身有缓存，
已有索引源的用户可能要等缓存刷新后才能看到新版本。
