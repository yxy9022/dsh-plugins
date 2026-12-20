# 发布说明

本目录是可直接打包发布的 DSH bundle。当前 npm 包名是 `dsh-workspace-default-agent`；
2026-12-20 检查时 npm 注册表上尚无同名包，发布前请再用 `npm view dsh-workspace-default-agent` 确认。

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

当前 DSH `0.3.0-rc.4` 没有内置的官方插件索引。可以启用实验性的**自定义插件索引**，
把下面的 `index.json` 和图标放到任意 HTTPS 静态主机，再在插件页的「发现」中添加索引 URL。
示例索引中的 `publishTimestamp` 要替换为发布时刻的 Unix 秒；每个版本也可以从
`npm view dsh-workspace-default-agent version time --json` 核对：

```json
{
  "format": 1,
  "title": { "en": "Workspace defaults", "zh": "工作区默认 Agent" },
  "plugins": [
    {
      "name": "dsh-workspace-default-agent",
      "title": { "en": "Workspace default agents", "zh": "工作区默认 Agent" },
      "versions": [
        {
          "version": "1.0.0",
          "publishTimestamp": 1797737376,
          "source": { "type": "npm" },
          "engines": { "dsh": "^0.3.0-rc.1" }
        }
      ]
    }
  ]
}
```

索引格式和发布流程以 DSH 自带用户文档里的「插件索引」为准。索引本身是第三方内容，
DSH 不验证索引导航字段；安装时会再次读取已发布 npm 包的 manifest。
