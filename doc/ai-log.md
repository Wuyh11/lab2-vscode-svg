# AI 协作检查与修正记录（`lab2-vscode-svg`）

> 记录开发与复核过程中对 AI 建议或代码的检查、发现的问题及修正验证结果（每条均对应真实 PR / 提交与测试）。

---

### [2026-12-12] 修正 XML 字符引用校验遗漏裸 `&` 与非法代理码位（记录人：成员 3 `yongkhu`，PR #3 `eb206cb`）
- **AI 原先的建议/实现**：初版纯 TypeScript SVG 扫描器在解码文本与属性值中的 XML 实体引用时，未严格拦截未转义的裸 `&` 以及 UTF-16 代理区间（`0xD800–0xDFFF`）的数字字符引用。
- **检查发现的问题**：在边界用例复查中发现，含裸 `&` 或非法代理码位引用（如 `&#xD800;`）的残缺/非法 XML 会被静默接受，违背“非法 XML 应安全返回 `[]`”的解析契约。
- **修正方案与验证结果**：在 [src/parser/SvgOutlineParser.ts](../src/parser/SvgOutlineParser.ts) 的 `decodeXml()` 中仅允许内置 5 种实体与合法 Unicode 码位范围（拒绝 `> 0x10FFFF` 与 `0xD800–0xDFFF`），并将未匹配引用映射为 `'\0'` 由 `invalidXmlChar` 统一拦截返回 `[]`；已通过多组 XML 引用与 10,000 次随机编辑截断验证。

### [2026-12-15] 补充 `.svg` 文本打开模式说明与宽选择器匹配（记录人：成员 6 `xkingxking`，PR #5 `bde8bb7`）
- **AI 原先的建议/实现**：初期调试步骤仅假设在 Extension Development Host 中直接点击 `.svg` 即可在原生 Outline 视图看到符号树。
- **检查发现的问题**：首次在 VS Code 1.149.1 隔离扩展开发窗口中直接点击 `examples/sample.svg` 时，VS Code 默认启用了 Image Preview，导致 Outline 面板提示当前编辑器不提供大纲。
- **修正方案与验证结果**：核对 [src/extension.ts](../src/extension.ts) 的 `SVG_DOCUMENT_SELECTOR` 覆盖 `file`/`untitled`/`xml`/`svg` 后，通过切换为 **文本编辑器（Text Editor）** 与 XML 语言模式复现了完整嵌套大纲（选中 `rect#start` 精准跳至第 4 行第 7 列；修改 ID 实时更新；截断标签清空大纲、补全后恢复），并将该操作步骤写入 [README.md](../README.md)，避免验收误判。

---

## 复核记录补充

- **扩展宿主实测环境**：VS Code 1.149.1 隔离窗口与完整工作区双环境验证，`folder.svg` 目录与 `notes.txt` 无标记，`.svg` 文件稳定显示 `[]`；`npm run compile` 0 错误，`npm run check` 14/14 全部通过。
