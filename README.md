# Lab2 Part 1：VSCode SVG 插件（`lab2-vscode-svg`）

仓库地址：https://github.com/Wuyh11/lab2-vscode-svg

**[A.3 架构与模式分析](doc/analysis.md) · [示例源码](examples/sample.svg) · [AI 协作记录](doc/ai-log.md)**

## 运行与验收

使用 VS Code 1.85 及以上、Node.js 20.6 及以上和 npm。在仓库根目录运行以下命令。

```sh
npm ci
npm run check
npm run compile
```

用 VS Code 打开仓库根目录，按 F5 选择 **Run Extension**。[调试配置](.vscode/launch.json) 先编译扩展，再在新开的 Extension Development Host 中打开 `examples/`。如只看到图片，右键 `sample.svg`，选择 **打开方式 → 文本编辑器**，或从命令面板执行 **Reopen Editor With… → Text Editor**。可将右下角语言设为 XML。

### 文件标记

下图来自隔离的扩展开发窗口。把样例复制到测试目录，另建 `notes.txt` 和名为 `folder.svg` 的目录，可核对右侧的 `[]` 只出现在 SVG 文件旁。若看不到标记，请检查设置 `explorer.decorations.badges`。

![真实 Explorer 截图，只有 sample.svg 显示方括号](doc/images/member6-badge.png)

### 原生大纲与源码定位

展开 Explorer 底部的 **Outline**，沿 `svg → g#flowchart → g#node-start` 单击 `rect#start`，光标应落在第 4 行第 7 列。下一行无 ID 的文本显示为 `text`。在副本中把 `start` 改成 `edited`，不保存即可观察更新。暂时删去结束标签时大纲可清空，补全后恢复。

![VS Code 扩展开发窗口，Outline 选中 rect#start，编辑器定位到第 4 行](doc/images/member6-outline.png)

---

> **团队协作说明**：本仓库面向 6 人使用 AI Agent 并行开发。每个人在启动 Agent 前，请先确保 Agent 阅读了 [AGENTS.md](./AGENTS.md) 和下方属于自己的**任务卡**，严格遵守“文件边界 + 接口契约 + 验收命令”，避免多人并行产生冲突。

---

## 一、项目目标与整体架构

以**插件开发者**视角实现一个可在 VSCode 中真实运行的扩展，完成两项功能与一份分析报告：
1. **A.1 SVG 文件标记**：Explorer 中 `.svg` 文件右侧显示 `[]`（仅 UI 装饰，不改文件名/内容，非 `.svg` 与目录不显示）。
2. **A.2 SVG 大纲**：原生 Outline 视图显示 SVG 元素嵌套层级（有 `id` 显示 `标签名#id`，无 `id` 显示 `标签名`），点击跳转源码、编辑实时更新、残缺 XML 容错不崩溃。
3. **A.3 分析与演示**：安装启动文档、示例 SVG、两项运行截图，以及 3 项架构/设计模式分析。

### 模块依赖与解耦设计

```text
VSCode Host
   │
   ├── FileDecorationProvider  ──▶ src/decoration/SvgFileDecorationProvider.ts (成员 2)
   │
   └── DocumentSymbolProvider  ──▶ src/outline/SvgDocumentSymbolProvider.ts   (成员 4)
                                           │
                                           ▼ (纯 TS，无 vscode 依赖，可直接 Node 单测)
                                   src/parser/SvgOutlineParser.ts             (成员 3)
   ▲
   └── src/extension.ts (成员 1：注册与 Disposable 生命周期管理)
```

---

## 二、共享接口契约（6 个 Agent 必须统一遵守）

> 成员 3 与成员 4 必须严格遵守以下数据结构，确保无需互相等待即可并行编码：

```ts
// 建议定义在 src/parser/SvgOutlineTypes.ts（由成员 3 提供）
export interface SourcePosition {
  readonly line: number;      // 0-based 行号（直接对应 vscode.Position）
  readonly character: number; // 0-based 列号
}

export interface SourceRange {
  readonly start: SourcePosition;
  readonly end: SourcePosition;
}

export interface SvgOutlineNode {
  readonly tagName: string;          // 如 "svg" | "g" | "rect" | "text"
  readonly id?: string;              // 存在非空 id 属性时填充
  readonly label: string;            // 有 id 时 `${tagName}#${id}`，否则 `${tagName}`
  readonly range: SourceRange;       // 整个元素（含子节点与闭合标签）的范围
  readonly selectionRange: SourceRange; // 起始标签范围（点击大纲高亮定位位置，必须包含在 range 内）
  readonly children: readonly SvgOutlineNode[];
}
```

---

## 三、开发顺序与依赖关系

- **第 1 批（可立刻同时并行）**：成员 2（文件标记）、成员 3（SVG 纯解析器）、成员 1（脚手架与入口注册）
- **第 2 批（成员 3 合并接口后即可联调，也可先按上方契约并行写）**：成员 4（Outline Provider）、成员 5（单元测试与示例）
- **第 3 批（联调验证后收尾）**：成员 6（A.3 分析文档 + 汇总截图与 `doc/ai-log.md`）

---

## 四、6 人详细任务卡（Agent-Ready Specs）

### 成员 1：扩展脚手架、入口注册与打包调试
- **允许创建/修改的文件**：`package.json`、`tsconfig.json`、`src/extension.ts`、`.vscode/launch.json`（如需 F5 调试配置）
- **禁止修改**：`src/decoration/*`、`src/parser/*`、`src/outline/*`
- **具体要做什么**：
  1. 在 `src/extension.ts` 实现 `activate(context: vscode.ExtensionContext)` 和 `deactivate()`。
  2. 注册成员 2 的 `SvgFileDecorationProvider`（`vscode.window.registerFileDecorationProvider`）和成员 4 的 `SvgDocumentSymbolProvider`（`vscode.languages.registerDocumentSymbolProvider`，需同时匹配 `{ scheme: 'file', pattern: '**/*.svg' }` 和 `{ language: 'xml', pattern: '**/*.svg' }` 等，确保 VSCode 把 `.svg` 识别为 XML 或纯文本时都能触发 Outline）。
  3. 所有注册结果必须推入 `context.subscriptions` 确保卸载时清理。
  4. 完善 `package.json` 中的 `activationEvents`（如 `onStartupFinished`），配置 F5 启动 Extension Development Host 调试流程，并写明安装/启动步骤。
- **验收标准**：`npm run compile` 0 错误；按 F5 启动扩展宿主后，两个 Provider 正常激活且无报错。
- **给 Agent 的启动指令**：
  > 请先阅读 `AGENTS.md` 和 `README.md`，新建独立分支完成成员 1 的任务：实现 `src/extension.ts` 的激活注册和调试配置，注意保留扩展点注入位点不要越界改动其他成员目录。

---

### 成员 2：A.1 SVG 文件标记（`FileDecorationProvider`）
- **允许创建/修改的文件**：`src/decoration/SvgFileDecorationProvider.ts`、`src/decoration/svgBadgeRules.ts`、`tests/decoration.test.ts`
- **具体要做什么**：
  1. 将纯判断逻辑抽离到 `svgBadgeRules.ts`（如 `isSvgFilePath(fsPath: string, isDirectory?: boolean): boolean`），不区分大小写识别 `.svg` 后缀，严格排除目录（如名为 `foo.svg/` 的目录）和 `.svg.bak`、`.txt` 等非 SVG 文件。
  2. 实现 `SvgFileDecorationProvider implements vscode.FileDecorationProvider`：
     - `provideFileDecoration(uri: vscode.Uri)`：仅当 `uri.scheme === 'file'`、不是目录且以 `.svg` 结尾时返回 `{ badge: '[]', tooltip: 'SVG file' }`，其余返回 `undefined`。
     - 注意验证 VSCode `FileDecoration.badge` 长度限制（最多 2 个字符，`[]` 正好 2 个字符完全合法）。
     - 严禁修改任何文件名或文件内容。
  3. 编写 `tests/decoration.test.ts` 覆盖：`example.svg`、`UPPER.SVG`、`notes.txt`、`example.svg.bak`、以 `.svg` 结尾的目录路径。
- **验收标准**：`npm run check` 全部通过；在 VSCode Explorer 中 `.svg` 文件右侧显示 `[]`，普通文件和目录无标记。
- **给 Agent 的启动指令**：
  > 请先阅读 `AGENTS.md` 和 `README.md`，新建独立分支完成成员 2 的任务：实现 `src/decoration/SvgFileDecorationProvider.ts` 和纯函数规则及单测 `tests/decoration.test.ts`，不要改动其他成员的目录。

---

### 成员 3：A.2 SVG 纯解析器与残缺 XML 容错
- **允许创建/修改的文件**：`src/parser/SvgOutlineTypes.ts`、`src/parser/SvgOutlineParser.ts`
- **禁止引入**：严禁在 `src/parser/` 中 `import * as vscode from 'vscode'`（必须纯 Node 可测）。
- **具体要做什么**：
  1. 按第二节共享契约定义 `SvgOutlineTypes.ts`。
  2. 实现 `SvgOutlineParser.parse(text: string): SvgOutlineNode[]`：
     - 解析 SVG/XML 元素层级（支持根 `<svg>`、多层嵌套 `<g>`、自闭合标签 `<rect ... />`、成对标签 `<text ...>内容</text>`、注释 `<!-- ... -->`、XML 声明 `<?xml ... ?>`、多行属性）。
     - 提取元素的精确 `range`（起止行列，0-based）与 `selectionRange`（起始标签范围，保证 `selectionRange` 严格位于 `range` 内，避免 VSCode 报错拒绝渲染大纲）。
     - `label` 规则：有非空 `id` 属性时为 `${tagName}#${id}`；无 `id` 时为 `${tagName}`。
     - **残缺 XML 容错（必考）**：遇到未闭合标签、截断属性、空文件、非法字符时，**绝不抛未捕获异常**，安全返回 `[]`（或合法部分）即可。
- **验收标准**：纯 TypeScript 编译通过，支持嵌套分组、无 id 元素、多行标签和各种半截残缺 XML 输入不崩溃。
- **给 Agent 的启动指令**：
  > 请先阅读 `AGENTS.md` 和 `README.md` 第二节共享契约，新建独立分支完成成员 3 的任务：实现无 `vscode` 依赖的 `src/parser/SvgOutlineTypes.ts` 和 `src/parser/SvgOutlineParser.ts`，务必保证 `selectionRange` 严格在 `range` 内且残缺 XML 返回 `[]` 不抛异常。

---

### 成员 4：A.2 `DocumentSymbolProvider` 与源码定位
- **依赖**：依赖成员 3 的 `SvgOutlineTypes.ts` / `SvgOutlineParser.ts`（可先按第二节契约并行编写）
- **允许创建/修改的文件**：`src/outline/SvgDocumentSymbolProvider.ts`、`src/outline/symbolKindMap.ts`
- **具体要做什么**：
  1. 实现 `SvgDocumentSymbolProvider implements vscode.DocumentSymbolProvider`。
  2. 在 `provideDocumentSymbols(document: vscode.TextDocument)` 中调用 `SvgOutlineParser.parse(document.getText())`，将 `SvgOutlineNode` 递归映射为 `vscode.DocumentSymbol`。
  3. 合理映射 `SymbolKind`（例如 `svg` → `Module`/`File`，`g` → `Namespace`/`Struct`，`rect`/`circle`/`ellipse`/`line` → `Object`/`Interface`，`text` → `String`）。
  4. 对 `range` 和 `selectionRange` 做防御性边界裁剪（确保行列不超过文档实际行数，且 `range.contains(selectionRange)`），并用 `try/catch` 兜底，异常时返回 `[]`。
  5. 验证编辑 SVG 内容时，VSCode 原生 Outline 自动触发 `provideDocumentSymbols` 刷新，点击任意节点光标准确跳到对应源码行。
- **验收标准**：`npm run compile` 通过；在 VSCode 中打开 `examples/sample.svg` 可见完整层级树，点击 `rect#start` 精准跳到第 4 行，编辑删掉半个标签时大纲清空但不报错，补全后立刻恢复。
- **给 Agent 的启动指令**：
  > 请先阅读 `AGENTS.md` 和 `README.md`，新建独立分支完成成员 4 的任务：实现 `src/outline/SvgDocumentSymbolProvider.ts`，将 `SvgOutlineParser` 输出映射为 `vscode.DocumentSymbol` 并做 range 合法性防御。

---

### 成员 5：单元测试、示例 SVG 与运行截图
- **依赖**：成员 2、3、4 合并后补齐完整测试与截图（可先针对 `SvgOutlineParser` 编写测试）
- **允许创建/修改的文件**：`tests/parser.test.ts`、`tests/outline.test.ts`、`examples/*.svg`、`doc/images/*.png`（或 `.jpg`）
- **具体要做什么**：
  1. 在 `tests/parser.test.ts` 编写覆盖 4 大必测场景的单元测试：
     - **嵌套分组**（`svg > g#flowchart > g#node-start > rect#start`）；
     - **无 `id` 元素**（显示 `text` 而非 `text#undefined`）；
     - **编辑更新**（模拟文本先后两次修改，验证新节点出现/id 变更后大纲树同步变化）；
     - **不完整 XML**（未闭合 `<rect id="a"`、缺失闭合 `</g>`、空字符串、纯乱码，验证均不抛错且返回合法数组）。
  2. 准备至少 2 个演示用 `.svg`（含嵌套与无 id 元素，及一个测试目录含非 `.svg` 文件如 `notes.txt` 和子目录）。
  3. 在 VSCode Extension Development Host 中截取两张清晰真实截图放入 `doc/images/`：
     - `vscode-svg-badge.png`：Explorer 中 `.svg` 显示 `[]`，普通文件和目录无标记；
     - `vscode-svg-outline.png`：左侧 Outline 展示嵌套层级，选中某节点定位到右侧源码行。
- **验收标准**：`npm run check` 全绿，4 大场景均有明确断言，两张截图清晰可读。
- **给 Agent 的启动指令**：
  > 请先阅读 `AGENTS.md` 和 `README.md`，新建独立分支完成成员 5 的任务：补全 `tests/parser.test.ts` 覆盖嵌套分组、无 id、编辑更新和不完整 XML，并运行 `npm run check` 验证通过。

---

### 成员 6：A.3 架构与模式分析文档 + 总装交付
- **允许创建/修改的文件**：`doc/analysis.md`、`README.md`（补充最终安装启动与运行截图展示）、`doc/ai-log.md`
- **具体要做什么**：
  1. 撰写 `doc/analysis.md`，逐条严谨回答作业 A.3 的三个分析问题（须结合本仓库真实类名、接口名和调用链）：
     - **问题 1（控制反转与注册回调）**：VSCode 宿主与插件各自的职责边界；`activate(context)` 向 VSCode 注册 Provider、由 VSCode 在 Explorer 渲染 / 文档编辑时反向回调 `provideFileDecoration` / `provideDocumentSymbols`、以及 `context.subscriptions` 管理销毁的完整流程。
     - **问题 2（Decorator / Adapter 模式辨析）**：结合接口与对象组合分析 `FileDecorationProvider` 与经典 **Decorator 模式**的异同（经典 Decorator 持有被装饰对象并实现同一接口透明包装；VSCode 的 `FileDecorationProvider` 是宿主提供的策略/元数据提供者，返回附加 `FileDecoration` 描述，由宿主渲染层统一合成），以及 `SvgDocumentSymbolProvider` 将内部 `SvgOutlineNode` 适配为 `vscode.DocumentSymbol` 时体现的 **Adapter 模式**。
     - **问题 3（Phase 1 代码复用评估）**：对照 `lab1_Phase1_SVG` 的 `SvgCodec.ts`、`Shape.ts`、`SvgDocument.ts`、`DocumentFormatter.ts`，逐模块分析哪些可复用、哪些无法直接复用及原因（关键点：Phase 1 的 `SvgCodec` 面向完整合法 SVG 且会丢弃源码行列号/对未知元素报错或自动补 id，而 Outline 需要**精确源码行列范围 + 残缺 XML 容错 + 保留原始无 id 展示**）。
  2. 将成员 5 的截图嵌入文档，核对启动步骤可复现，汇总全员 `doc/ai-log.md`。
- **验收标准**：文档覆盖 A.3 全部 3 项分析，图文齐全，无空洞套话。
- **给 Agent 的启动指令**：
  > 请先阅读 `AGENTS.md`、`README.md` 以及本仓库 `src/` 下的实际实现，新建独立分支完成成员 6 的任务：撰写 `doc/analysis.md` 逐项回答 A.3 的三个问题，须引用真实文件名与类/接口名。

---

## 五、安装、启动调试与协作规范

安装、编译、F5 调试及两项功能截图见[运行与验收](#运行与验收)。

- 所有人必须先阅读 [AGENTS.md](./AGENTS.md)（Claude Code 自动读取 [CLAUDE.md](./CLAUDE.md)）。
- 人工发现并修正 AI 错误时，必须记录到 [doc/ai-log.md](./doc/ai-log.md)。
