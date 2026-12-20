# 工作区默认 Agent

为不同的工作区设置新会话默认使用的 Agent。例如，让「文档」工作区默认使用标准模式，让「视频制作」工作区默认使用另一个 Agent。

## 安装

在 DSH 的「插件」页添加包名 `dsh-workspace-default-agent`，也可以在「发现」页搜索「工作区默认 Agent」安装。
如果「发现」页还没有这个插件，请先在[仓库首页](https://github.com/yxy9022/dsh-plugins#安装)添加索引源。

支持 DSH 0.3.0-rc.1 到 0.3.x（不含 0.4.0）。安装后默认没有规则，新会话沿用 DSH 当前默认 Agent。

## 使用

1. 打开 **设置 → 工作区默认 Agent**。
2. 在 **添加工作区规则** 中选择工作区和 Agent，点击 **添加规则**。
3. 已有规则可以直接改选 Agent，或点击 **移除**。修改会立即保存，无需重启。

页面顶部会显示当前的 **DSH 默认** Agent。没有设置规则的工作区会使用它。

## 生效规则

- 工作区有规则，且新建会话时没有明确指定 Agent：使用规则里的 Agent。
- 工作区没有规则：使用 DSH 当前默认 Agent。
- 新建会话时明确选择了 Agent（例如创造模式或在会话里手动选择）：以你的选择为准。
- 已有会话不受影响；关闭插件后不再应用规则。

## 注意

- 如果规则里的 Agent 已不存在或不可用，设置页会标出；该工作区的新会话会报错，直到改选可用 Agent 或移除规则。
- 关闭 DSH 的 **显示代码工作视图** 时，PTC 和极简模式不会出现在可选 Agent 中；已有规则指向它们时，需要先在通用设置里开启该开关。
- 规则只保存在当前 DSH profile 中，插件不会把规则或工作区路径发送给外部服务。

源码与问题反馈：[dsh-plugins](https://github.com/yxy9022/dsh-plugins)。维护说明见 [CONTRIBUTING.md](https://github.com/yxy9022/dsh-plugins/blob/main/CONTRIBUTING.md)。
