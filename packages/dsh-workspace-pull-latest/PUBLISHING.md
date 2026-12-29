# 发布说明

本目录是可直接打包发布的 DSH bundle，当前 npm 包名是 `dsh-workspace-pull-latest`。

## 发布前

- 确认 [package.json](package.json) 的版本号、`license`、`engines.dsh`，并确认 npm 上的包名可用。
- 保持 [cordis.patch.yml](cordis.patch.yml) 只有插件的 Loader 行，不需要配置。
- 运行：

  ```sh
  npm test
  npm pack --dry-run
  ```

  检查 tarball 文件列表只有运行时文件、本地化文件、图标、README、LICENSE、发布说明和详情文档。

## 发布到 npm

```sh
npm login
npm publish
```

这是未加 scope 的包，发布后为公开包。如果以后改用自己 scope 的包名，需要同时修改
`package.json` 的 `name`、`client.js` 的模块 id、`cordis.patch.yml` 中 Loader 行的
`name`，以及 `market/index.json` 中的包名和 `homepage`、`repository.directory`，并用
`npm publish --access public` 发布。

## 加入 DSH「发现」页

[`market/index.json`](../../market/index.json) 已登记这个插件的展示信息和版本要求。首次发布后，
把其中 `publishTimestamp` 改成实际发布时刻的 Unix 秒，并核对 npm 上的版本号与 `engines.dsh`：

```sh
npm view dsh-workspace-pull-latest version time engines --json
```

以后发布新版本时，同步更新 `market/index.json` 中对应插件的 `version`、
`publishTimestamp` 和 `engines.dsh`。索引自身有缓存，已有索引源的用户可能要等缓存刷新后才能看到新版本。
