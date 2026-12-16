# Lab2 Part 1：VSCode SVG 插件（`lab2-vscode-svg`）

仓库地址：https://github.com/Wuyh11/lab2-vscode-svg

**[A.3 架构与模式分析](doc/analysis.md) · [示例 SVG](examples/sample.svg) · [AI 协作记录](doc/ai-log.md)**

---

## 一、功能概览

本扩展面向 VS Code 1.85+，实现了 Lab2 第一部分要求的全部两项功能与分析文档：

1. **A.1 SVG 文件标记（`FileDecorationProvider`）**：在 Explorer 中为 `.svg` 文件右侧显示 `[]` 标记；仅作界面装饰，不修改文件名或文件内容，严格排除非 `.svg` 文件与目录（包括名为 `folder.svg` 的目录）。
2. **A.2 SVG 原生大纲（`DocumentSymbolProvider`）**：在 VS Code 原生 Outline 视图展示 SVG 元素嵌套层级（有 `id` 显示 `标签名#id`，无 `id` 仅显示 `标签名`）；点击节点精准跳转源码行；编辑内容实时刷新；XML 不完整时安全清空大纲而不崩溃。
3. **A.3 架构与模式分析**：详见 [doc/analysis.md](doc/analysis.md)（包含宿主/插件职责与控制反转回调、Decorator 与 Adapter 模式辨析，以及对 Phase 1 `final` 基线的逐模块复用评估）。

---

## 二、运行与验收

环境要求：VS Code >= 1.85、Node.js >= 20.6、npm。

```sh
npm ci
npm run compile
npm run check
```

用 VS Code 打开仓库根目录，按 **F5** 选择 **Run Extension**。[调试配置](.vscode/launch.json) 会先自动执行 `npm: compile`，随后在新的 Extension Development Host 窗口中打开 `examples/` 目录。

> 若点击 `.svg` 默认进入 Image Preview，请右键文件选择 **打开方式 → 文本编辑器**（或命令面板执行 **Reopen Editor With… → Text Editor**），并将右下角语言模式设为 XML，即可在左侧 **Outline** 视图看到完整嵌套大纲。

### 1. 文件标记实测截图

隔离测试目录中并存 `folder.svg` 目录、`notes.txt` 普通文件与 `sample.svg`，右侧 `[]` 仅出现在 `.svg` 文件旁（如未见标记请检查设置 `explorer.decorations.badges`）：

![Explorer 隔离验证截图：只有 sample.svg 显示 []](doc/images/member6-badge.png)

在完整工作区中，多个 `.svg` 文件均正确展示 `[]`，而目录及 `.gitignore`、`AGENTS.md`、`package.json` 等非 SVG 文件不加标记：

![工作区 Explorer 与大纲验证截图](doc/images/vscode-svg-badge.png)

### 2. 原生大纲与源码定位实测截图

展开左侧 **Outline**，沿 `svg → g#flowchart → g#node-start` 点击 `rect#start`，光标准确落在第 4 行第 7 列；无 `id` 的 `<text>` 元素显示为 `text`。在副本中修改 `id` 可实时刷新，暂时删去闭合标签时大纲安全清空、补全后立即恢复：

![sample.svg Outline 选中 rect#start 定位到第 4 行](doc/images/member6-outline.png)

![flowchart.svg 多分组嵌套 Outline 与源码定位](doc/images/vscode-svg-outline.png)

---

## 三、架构与项目结构

```text
VSCode Host
   │
   ├── FileDecorationProvider  ──▶ src/decoration/SvgFileDecorationProvider.ts
   │                                       └── src/decoration/svgBadgeRules.ts
   │
   └── DocumentSymbolProvider  ──▶ src/outline/SvgDocumentSymbolProvider.ts
                                           ├── src/outline/symbolKindMap.ts
                                           └── src/parser/SvgOutlineParser.ts (纯 TS，无 vscode 依赖)
                                                   └── src/parser/SvgOutlineTypes.ts
   ▲
   └── src/extension.ts (activate / deactivate，注册句柄与 Disposable 统一由 context.subscriptions 回收)
```

| 目录 / 文件 | 职责说明 |
|---|---|
| [src/extension.ts](src/extension.ts) | 扩展激活/注销入口、`SVG_DOCUMENT_SELECTOR` 匹配定义与 Provider 注册 |
| [src/decoration/](src/decoration/) | A.1 文件标记规则与 `SvgFileDecorationProvider` |
| [src/parser/](src/parser/) | A.2 纯 TypeScript SVG 扫描解析器（0-based UTF-16 行列范围与残缺 XML 容错） |
| [src/outline/](src/outline/) | A.2 `SvgDocumentSymbolProvider` 适配器与 `SymbolKind` 映射 |
| [tests/](tests/) | 14 项自动化单元测试：`extension.test.ts`（4）、`decoration.test.ts`（6）、`parser.test.ts`（4，覆盖嵌套分组、无 id、编辑更新、残缺 XML） |
| [examples/](examples/) | 3 份示例 SVG：[sample.svg](examples/sample.svg)、[flowchart.svg](examples/flowchart.svg)、[labels.svg](examples/labels.svg) |
| [doc/](doc/) | [A.3 分析文档](doc/analysis.md)、[AI 协作记录](doc/ai-log.md) 及真实运行截图 |

---

## 四、团队分工与提交记录

| 成员 | GitHub | 主责模块 | 对应 PR |
|---|---|---|---|
| **成员 1** | `Wuyh11` | 扩展激活入口、Provider 注册、`F5` 调试配置与启动测试 | [#1](https://github.com/Wuyh11/lab2-vscode-svg/pull/1) |
| **成员 2** | `chqu2643` | A.1 `SvgFileDecorationProvider`、`svgBadgeRules` 与 6 项单测 | [#2](https://github.com/Wuyh11/lab2-vscode-svg/pull/2) |
| **成员 3** | `yongkhu` | A.2 `SvgOutlineTypes` 与纯 TS `SvgOutlineParser`（含残缺 XML 容错） | [#3](https://github.com/Wuyh11/lab2-vscode-svg/pull/3) |
| **成员 4** | `kswyf4126` | A.2 `SvgDocumentSymbolProvider` 与 `symbolKindMap` | [#4](https://github.com/Wuyh11/lab2-vscode-svg/pull/4) |
| **成员 5** | `bug123654` | 4 大场景解析单测、示例 SVG（`flowchart.svg`/`labels.svg`）与运行截图 | [#6](https://github.com/Wuyh11/lab2-vscode-svg/pull/6) |
| **成员 6** | `xkingxking` | A.3 架构/模式/复用分析文档、隔离窗口实测截图与 `ai-log` 整理 | [#5](https://github.com/Wuyh11/lab2-vscode-svg/pull/5) |

协作规范见 [AGENTS.md](./AGENTS.md)（Claude Code 通过 [CLAUDE.md](./CLAUDE.md) 自动加载）。
