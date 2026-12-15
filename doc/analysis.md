# A.3　从文件标记到源码导航

打开 [sample.svg](../examples/sample.svg)，同一份文件给出两类信息。Explorer 只需知道它是不是本地 SVG 文件。Outline 则必须读取编辑器内尚未保存的文本，知道第 4 行的矩形属于哪个分组、点击时应跳到哪一列。两条路径只共享注册入口。

## 1　谁调用谁，谁释放资源

[package.json](../package.json) 声明 `onStartupFinished` 与 `./dist/extension.js`。VS Code 启动完成后调用 [activate](../src/extension.ts)。`resolveDefaultProviders()` 分别加载并检查两个 Provider，`createVscodeHost()` 封装宿主 API，`registerSvgExtension()` 注册可用的实例。某个模块缺失时可跳过该项，另一个仍能注册。调试时应分别验证两项功能。

| 时机 | VS Code 负责 | 扩展负责 |
|---|---|---|
| 注册 | 提供 `window.registerFileDecorationProvider` 和 `languages.registerDocumentSymbolProvider`，返回可释放的注册句柄 | 传入 Provider。符号服务还传入 `SVG_DOCUMENT_SELECTOR` 和显示名 `SVG Outline` |
| Explorer 请求装饰 | 选择要显示的 URI，合并装饰并绘制文件列表 | [provideFileDecoration](../src/decoration/SvgFileDecorationProvider.ts) 先检查 `file` scheme 和[后缀](../src/decoration/svgBadgeRules.ts)，再用 `workspace.fs.stat` 校验文件类型。普通文件返回 `{ badge: '[]', tooltip: 'SVG file' }` 的前提是后缀为 .svg。目录、失效路径和非 SVG 返回 `undefined` |
| 打开或编辑文档 | 匹配选择器，调度符号查询，渲染原生 Outline 并处理点击跳转 | [provideDocumentSymbols](../src/outline/SvgDocumentSymbolProvider.ts) 取 `document.getText()`，调用 [SvgOutlineParser.parse](../src/parser/SvgOutlineParser.ts)，递归执行 `toSymbol`。解析前后检查取消，异常时返回空数组 |
| 停用 | 释放 `context.subscriptions` 中的对象 | 注册后立即保存句柄，Provider 自身若实现 `dispose` 也加入回收列表。`deactivate()` 无需重复注销 |

控制反转体现在调用时机由宿主掌握。扩展声明“我能回答什么”，不自行轮询目录或监听每次键入来绘制面板。文件标记只查询元数据，不写文件。大纲的匹配范围更宽，包含本地或未命名的 `**/*.svg`、相同路径模式的 XML 文档，以及语言为 `svg` 的文档。两项功能的匹配条件各自独立。

## 2　装饰的视觉效果与对象适配

### 文件标记与经典 Decorator

经典 Decorator 持有实现同一 Component 接口的对象。客户端可以用包装对象替代原对象，调用先经过包装层，再转发给被包装者，多个包装层也能嵌套。

这里的 `SvgFileDecorationProvider` 实现的是查询接口。它接收 URI，构造时保存的是可替换的 `fileCheck` 函数。它没有持有 Explorer 文件节点，没有实现文件节点接口，也不会转发打开或重命名操作。二者都能为已有对象增加可见效果，但这里组合效果的是宿主渲染层。即便卸载扩展，文件名仍是 `sample.svg`。

### 大纲为什么是 Adapter

在这条路径中，目标接口是 `vscode.DocumentSymbolProvider`，被适配的是纯 TypeScript 解析器返回的 [SvgOutlineNode](../src/parser/SvgOutlineTypes.ts)。`SvgDocumentSymbolProvider` 负责转换数据结构、坐标和符号类别。解析器不依赖 `vscode`，可以直接在 Node 中测试。

| 内部表示 | 适配处理 | Outline 中的作用 |
|---|---|---|
| `tagName`、可选 `id` | 解析时生成 `label`，用 [symbolKindFor](../src/outline/symbolKindMap.ts) 将 `svg/g/text` 分别映射为 Module、Namespace、String | 显示 `g#node-start` 和无 ID 的 `text`，矩形使用 Object |
| `range` 和 `selectionRange` | `validatedRange` 对负数取零并调用 `document.validateRange`。起始标签与元素范围求交，无交集则退到元素起点 | 完整范围描述包含关系，选择范围定位起始标签 |
| `children` | 递归映射到 `DocumentSymbol.children` | 保持源码顺序和嵌套关系 |

**用样例验证。** 第 3 行的 `<g id="node-start">` 由第 6 行的 `</g>` 闭合。按从零开始、右端不含的坐标，完整范围是 `(2,4)–(5,8)`，选择范围是 `(2,4)–(2,23)`。其子节点 `rect#start` 是自闭合标签，两个范围相同。`text` 的完整范围还包括“开始”和结束标签。

扫描器按 UTF-16 码元记录列并把 CRLF 视作一次换行。`readElement` 读取开始标签后压栈，闭合时 `finish` 将节点交给父节点，自闭合标签直接完成。截断引号或缺少闭合标签时这一次解析返回 `[]`。补齐后从当前缓冲区重新构树，避免沿用过期跳转位置。

## 3　Phase 1 哪些代码能复用

对照 [CLI 的 final 基线](https://github.com/Wuyh11/lab2-cli-plugin/tree/final/src)。CLI 需要能保存、修改和撤销的领域对象。编辑器导航需要忠实于每次输入的文本快照。下面四个模块的差别直接影响点击定位。

| 基线模块 | 可沿用的部分 | 直接复用的后果与本次处理 |
|---|---|---|
| [SvgCodec](https://github.com/Wuyh11/lab2-cli-plugin/blob/final/src/infrastructure/SvgCodec.ts) | 识别元素、区分子元素与文本、按文档顺序处理孩子 | `decode` 拒绝 XML 解析错误，`decodeShape` 为无名元素分配 ID，再经 `ShapeFactory.empty` 构造支持的类型。转换后的领域对象没有首尾源码坐标。大纲使用独立扫描器，允许 `defs`、`path` 等标签，缺 ID 就只显示标签名 |
| [Shape](https://github.com/Wuyh11/lab2-cli-plugin/blob/final/src/domain/Shape.ts) | 叶子与容器统一暴露 `children` 的组合结构 | 普通图形要求合法 ID，还有几何、属性校验和变换语义。用它描述第 5 行的无名文本会引入合成 ID。`SvgOutlineNode` 用可选 ID、只读孩子和两组坐标表达导航所需信息 |
| [SvgDocument](https://github.com/Wuyh11/lab2-cli-plugin/blob/final/src/domain/SvgDocument.ts) | `flatten/subtree` 的前序遍历思路 | 画布、唯一 ID、查找、重排和克隆服务于编辑事务。只读大纲保留层级，不依赖 ID 唯一性，也不需要另维护一份可修改文档 |
| [DocumentFormatter](https://github.com/Wuyh11/lab2-cli-plugin/blob/final/src/application/DocumentFormatter.ts) | `branches` 按顺序递归处理兄弟和子节点 | `summary` 与 `branches` 拼接带属性和树枝字符的终端字符串，无法表达可点击范围。这里把递归结果交给 `DocumentSymbol.children`，由宿主绘制层级 |

一个可复查的反例是 `<svg><text>开始</text></svg>`。CLI 为后续 `set` 操作生成 `text1`，大纲必须显示 `text`。若用户正在输入 `<svg><text`，大纲暂时为空就可以；若把同样的残缺文本当作可保存文档读入，则应报告错误。两种用途对同一输入的正确行为不同。
