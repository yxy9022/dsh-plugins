# dsh-plugins

DeepSeek Harness（DSH）插件集合。每个插件都可以单独安装、按需启用。

## 插件

| 插件 | 用途 | DSH 兼容 |
|---|---|---|
| [工作区默认 Agent](packages/dsh-workspace-default-agent/README.md) | 按工作区设置新会话的默认 Agent | 0.4.0-rc.1 ～ 0.4.x（1.1.0） |

仍在使用 DSH 0.3.x 的请安装 `dsh-workspace-default-agent@1.0.0`。

## 安装

### 从「发现」页搜索安装

1. 在 DSH 的插件页启用实验性的 **自定义插件索引**。
2. 打开 **插件 → 发现 → 添加索引源**，填入：

   ```text
   git+https://github.com/yxy9022/dsh-plugins.git?path=market%2Findex.json&ref=main
   ```

3. 搜索「工作区默认 Agent」，然后安装。

### 按包名安装

在 DSH 的「插件」页添加 `dsh-workspace-default-agent`，或在终端执行：

```sh
dsh plugin --profile <profile> add dsh-workspace-default-agent
```

安装后按插件页里的说明配置即可。

## 反馈

- [问题反馈](https://github.com/yxy9022/dsh-plugins/issues)
- [维护者说明](CONTRIBUTING.md)
- [MIT License](LICENSE)
