# AI 协作检查与修正记录（`lab2-vscode-svg`）

> 每当人工检查发现并修正 AI 建议或代码中的问题时，按以下模板追加一条记录。

<!-- 模板：
### [YYYY-MM-DD] <简短标题>（记录人：<姓名>）
- **AI 原先的建议/实现**：...
- **人工检查发现的问题**：...
- **修正方案与验证结果**：...
-->

## 2026-12-15 · 成员 6 自动复核

以下是 Codex 运行和自查的结果，单独保留，不计入人工发现的 AI 错误。

**检查对象**　[入口](../src/extension.ts)、[解析器](../src/parser/SvgOutlineParser.ts)、[符号适配器](../src/outline/SvgDocumentSymbolProvider.ts) 和 [A.3 分析](analysis.md)。

**发现与处理**　首次用扩展开发窗口打开 `sample.svg` 时，VS Code 启用了 Image Preview，Outline 提示当前编辑器不提供大纲。改用文本编辑器和 XML 语言模式后出现嵌套符号。已将打开方式写入 README，未改动文件标记或解析代码。

**验证证据**　VS Code 1.149.1 的隔离窗口中，`folder.svg` 目录和 `notes.txt` 无标记，`sample.svg` 显示 `[]`。单击 `rect#start` 跳至第 4 行第 7 列。测试副本未保存时，修改 ID 出现 `rect#edited`，截断标签后大纲清空，补成合法的 `<svg><rect id="start"/></svg>` 后恢复。`npm run compile` 成功，`npm run check` 通过 10 项。

## 人工复核汇总

当前版本尚无可核实的人工纠错条目。请各成员按页首模板提供本人实际发现的问题、修正和验证证据，并附对应提交或测试。若没有此类记录，请直接说明。不得根据提交信息反推人工发现过程。
