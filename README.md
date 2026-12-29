# dsh-plugins

DeepSeek Harness（DSH）插件集合。每个插件都可以单独安装、按需启用。

## 插件

| 插件 | 用途 | DSH 兼容 |
|---|---|---|
| [工作区默认 Agent](packages/dsh-workspace-default-agent/README.md) | 按工作区设置新会话的默认 Agent | 0.3.0-rc.1 ～ 0.3.x、0.4.0-rc.1 ～ 0.4.x（1.1.0） |
| [工作区拉取最新](packages/dsh-workspace-pull-latest/README.md) | 在工作区操作菜单中快进拉取当前分支的最新代码 | 0.4.0-rc.1 ～ 0.4.x（1.0.0） |

## 安装

### 从「发现」页搜索安装

1. 在 DSH 的插件页启用实验性的 **自定义插件索引**。
2. 打开 **插件 → 发现 → 添加索引源**，填入：

   ```text
   git+https://github.com/yxy9022/dsh-plugins.git?path=market%2Findex.json&ref=main
   ```

3. 搜索插件名称（例如「工作区默认 Agent」或「工作区拉取最新」），然后安装。

### 按包名安装

在 DSH 的「插件」页添加包名，或在终端执行为所需插件安装：

```sh
dsh plugin --profile <profile> add dsh-workspace-default-agent
dsh plugin --profile <profile> add dsh-workspace-pull-latest
```

安装后按插件页里的说明使用即可。

## 反馈

- [问题反馈](https://github.com/yxy9022/dsh-plugins/issues)
- [维护者说明](CONTRIBUTING.md)
- [MIT License](LICENSE)
