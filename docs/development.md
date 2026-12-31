# WebGames 开发指南

简体中文 · [English](development.en.md) · [项目首页](../README.md)

按[首次构建说明](../README.md#开发)安装依赖后，直接打开根目录的 `index.html`。修改 TypeScript、SVG 或分包清单后，运行 `npm run build` 再刷新。只改 CSS 时直接刷新即可。以下命令都在仓库根目录执行，PowerShell 限制 `npm.ps1` 时可改用 `npm.cmd`。

## 选择验证范围

| 要检查的内容 | 命令 | 说明 |
| --- | --- | --- |
| TypeScript | `npm run check` | 生成 SVG 源文件并检查主程序和两套题库工具，`dist/` 保持原样 |
| 完整回归 | `npm test` | 先执行 `npm run build`，再运行 `node --test tests/*.test.cjs` |
| 大厅、路由和分包 | `node --test tests/catalog.test.cjs tests/shell.test.cjs tests/hint-bundles.test.cjs` | 用构建后的脚本检查目录、导航、资源加载、取消及提示依赖 |
| 画布和文字推理 | `node --test tests/puzzle-start.test.cjs tests/puzzle-ui.test.cjs tests/deduction-ui.test.cjs` | 检查开局、操作、存档、计时和绘制 |
| 单个玩法 | `node --test tests/fifteen.test.cjs` | 从 `dist/test/engines.js` 载入十五数码引擎 |
| 生成器的备用题面 | `node --test tests/generator-fallbacks.test.cjs` | 用固定种子把重试预算设为零，复测确定性、唯一解和参考答案 |
| 扩大种子覆盖面 | `node tools/check-generators.mjs` | 单独运行耗时较长的抽样 |
| 魔方性能 | `npm run bench:cube -- 20` | 分开记录 Worker 加载、求解和客户端回放校验，包含首次耗时及热运行 P50、P95 |
| 静态打包工具 | `node --test tests/stage-pages.test.cjs` | 使用临时目录检查产物和失败时的数据保护，无需 Rust |

直接运行单测和抽样脚本会读取上一次构建的文件。源码变更后，先重新构建。提交前运行 `npm run check` 和 `npm test`。

[扩展抽样](../tools/check-generators.mjs)与[日常生成器测试](../tests/generator-fallbacks.test.cjs)共用[验收条件](../tests/generator-cases.cjs)。对 24 款游戏的三个难度分别跑 `CASE0` 到 `CASE9`，星辰战困难扩展到 `CASE99`，共 810 个常规样本。另跑 72 个零预算样本，其中 01 填数没有重试分支，三个难度仅作对照。每题最多搜索两个解，节点上限为 100,000。通过条件包括搜索未截断、恰好一个解、参考答案能通关且错误数为零。若有失败，脚本会汇总玩法、难度和种子，并以非零状态退出。

## 一次游戏切换

以 `index.html#fifteen?seed=FIF42&difficulty=easy` 为例。

1. `index.html` 加载 `dist/core.js`。[main.ts](../src/main.ts) 调用 `launch(createCatalog())`。[app-core.ts](../src/app-core.ts) 解析开局参数，[shell.ts](../src/shell.ts) 根据[目录](../src/catalog.ts)选择视图和分包。
2. [资源加载器](../src/asset-loader.ts)并行加载所需样式，再按顺序加载 `puzzle-core.js`、`puzzles-kit.js` 和 `fifteen.js`。并发请求共享加载任务。脚本通过 `registerBundle` 注册工厂，路由仍有效时才执行工厂。切换地址会中止上一个路由的 `AbortSignal`，过期结果不会激活游戏。
3. [十五数码界面](../src/fifteen-ui.ts)调用 `PuzzleCore.initialBoard` 选择题面。显式难度、种子或 `fresh=1` 表示新开局，未指定难度时可以沿用存档难度。普通入口尝试恢复存档，无可用题面时生成默认题。使用 `Game` 类的同步玩法可复用 `PuzzleCore.openGame`。
4. 工厂把首次使用的参数原样传给 `puzzleShell.register(controller, opts)`。首次 `launch` 用对象身份识别已生成的棋盘，复制参数对象会导致重复生成。后续再次打开带参数的链接仍会重新开局。`render()` 显示棋盘，`leave()` 清理临时状态并保存尚未写入的用时。
5. 返回大厅时清理开局参数，保留分类和无关查询参数。资源加载失败时可从大厅重试。验证续局请使用不带开局参数的链接，例如 `index.html#fifteen`。

### 分包边界

- 30 款画布游戏共用 `#puzzleView`、`puzzle-controls.css` 和 `puzzles.css`。`puzzle-core.js` 提供生成调度、基础算法和提示导航。`puzzles-kit.js` 提供通用推理算法、画布翻译和控制器外壳。玩法专用的 `*-hints.ts` 随游戏引擎及界面分发。
- 证词推理、骑士与无赖、斑马逻辑表和字母算式依次加载 `puzzle-core.js`、`deduction-shell.js` 和各自分包。样式由 `puzzle-controls.css`、`deduction.css` 和各自的样式表组成。[文字推理外壳](../src/deduction-shell.ts)共用开局、设置表单和计时逻辑。
- 新增玩法时同步更新 [tsconfig.json](../tsconfig.json)、[分包清单](../tools/bundles.mjs)和[目录](../src/catalog.ts)。浏览器按顺序执行经典脚本，支持 `file://`。构建工具逐文件转译，跨文件调用命名空间成员要写出命名空间，例如 `GridHints.neighbors`。

### Worker 与取消

[连块填数](../src/filling-ui.ts)、[数墙](../src/islands-ui.ts)和[铁轨连线](../src/tracks-ui.ts)在首次构造和局内新开题时都调用 `PuzzleGeneration.run`。[构建脚本](../tools/build-bundles.mjs)通过 `generatorModules` 保留基础算法和各生成器的模块工厂。[生成调度器](../src/puzzle-generation.ts)用工厂源码构造 Blob Worker，无需从本地文件地址再次请求脚本。Worker 接收难度与种子，返回题面，主线程再应用玩家进度。生成逻辑只能依赖 Worker 内可用的数据和代码。

传入当前任务的 `AbortSignal`。切换路由或取消局内生成时终止 Worker，应用题面前再检查取消状态。没有 Worker 或可用模块工厂的环境会同步生成，Node 测试可直接覆盖这条路径。

[魔方求解客户端](../src/cube-client.ts)单独管理预热、求解和取消。同步 WASM 搜索进行中时，取消会终止 Worker。回放阶段每批最多验证 512 步，批次之间允许处理输入和取消，空闲 Worker 可以复用。

### 修改画布控制器

[画布外壳](../src/puzzle-shell.ts)通过 `getInfo()` 读取进度、难度、胜负和撤回状态。指针、数字键和方向键处理器返回同一组 `PuzzleInput` 值。

| 返回值 | 控制器行为 | 外壳行为 |
| --- | --- | --- |
| `'none'` | 无变化 | 跳过绘制和保存 |
| `'select'` | 改变选格或悬停位置 | 请求重绘，沿用校验结果 |
| `'preview'` | 展示尚未提交的拖动 | 使校验缓存失效并请求重绘 |
| `'move'` | 完成一步 | 清理提示、保存一次、刷新统计和撤回按钮、检查胜负 |

将棋盘校验封装在 `puzzleShell.boardStatus` 中，让进度、续局判断和绘制复用结果。拖动时保留原值，松手后把有效变化合成一步，取消或失去指针捕获时回滚。多格标记与划线可参考 [StrokeHistory](../src/puzzle-core.ts) 和[马赛克控制器](../src/mosaic-ui.ts)。处理器内无需另行写盘。

同一帧内的绘制请求会合并，棋盘静置时停止排帧。尺寸和主题变化分别更新布局与颜色。闪烁提示用 `pulse` 申请后续帧，静态高亮用 `highlight` 在到期时再画一次。画布计时用 `performance.now()` 累计可继续对局的有效时间，按秒刷新显示。暂停、弹窗、页面隐藏或生成新题时停止计时。文字推理游戏使用 `Deduction.createClock`，按相同的可见性原则独立计时。

### 续局与存档

[存储函数](../src/app-core.ts)给键名添加 `mountain.` 前缀。未加载玩法时，大厅读取存档的顶层 `resumable === true`。已加载时调用游戏实例的 `resumable()`。完整存档仍由游戏负责校验。

- 画布控制器提供 `storageKey`、`snapshot()` 和 `resumable()`，外壳统一写入棋盘、`elapsed` 和 `resumable`。给定数属于初始盘面，玩家草稿算作进度。测试覆盖初始、仅草稿、进行中、通关、撤回和重置，并比较刷新前后的大厅入口。
- 大型扫雷棋盘的配置和续局标记保存在本地存储，快照位于 IndexedDB 的 `mountain.games` 数据库。浏览器禁止存储或空间不足时，快照可能无法跨会话恢复。
- 魔方分别保存初始和当前局面、总步数及有限撤回历史。修改阶数或层数时核对 `cubeVariants` 和 `Twisty.getPuzzle`。两层 SQ-1 使用 `mountain.sq2.v1`，两层 SQ-2 使用 `mountain.sq2_2.v1`。

## 构建产物

| 路径 | 来源与用途 |
| --- | --- |
| `src/svg-assets.ts` | `tools/build-svg.mjs` 内联 `static/svg/icons/` 和 `static/svg/previews/` 下的原始 SVG |
| `dist/game.js` | TypeScript 按 `tsconfig.json` 顺序生成的完整脚本 |
| `dist/core.js`、`dist/games/*.js` | 按分包清单生成的浏览器入口和按需加载脚本 |
| `dist/test/engines.js`、`dist/test/settings.js` | 从相同转译结果组装的 VM 测试入口，便于单独加载引擎和设置 |
| `dist/games/cube-worker.js` | 内联 [Rust 求解器](../wasm/cube/README.md)编译的 WASM 和固定模型表 |
| `dist/vendor/three.min.js` | Three.js 子集，可用 `npm run vendor` 单独重建 |

缺少 TNoodle 源码时执行 `git submodule update --init --recursive`。缺少 Rust 编译目标时执行 `rustup target add wasm32-unknown-unknown`。普通构建无需 Java，[更新数独测试样本](../README.md#数独测试样本)另有工具要求。

## 打包与验证

```sh
npm run check
npm test
node tools/stage-pages.mjs pages-dist
```

[打包脚本](../tools/stage-pages.mjs)把入口 HTML、当前分包、第三方脚本、CSS、许可文本及 `version.json` 组装到临时目录，完成后替换输出目录。`dist/test/` 和 `dist/game.js` 不随站点发布。脚本给入口资源 URL 添加版本参数，运行时加载器使用同一版本请求分包。目标目录含额外文件时脚本会停止，请检查内容并选择新的空目录。上传或压缩整个输出目录，保留相对路径。

[Pages](../.github/workflows/deploy-pages.yml) 在推送到 `main` 时运行，也可手动触发。[Release](../.github/workflows/release.yml) 手动触发。两者都先检查类型并执行全套测试，再复用这次构建产物打包。默认版本含包版本、提交和时间，Release 用 `APP_VERSION` 指定标签，输出目录为 `release-dist`。

建议在独立浏览器配置中检查以下场景，避免覆盖日常存档。

1. 断网打开 `pages-dist/index.html`，进入连块填数和魔方，验证生成与求解。生成较慢的题时立即返回大厅，确认旧结果不会切回游戏。
2. 打开 `index.html?game=sudoku&cat=numbers&src=test`，从设置返回大厅，确认保留分类和 `src=test`。
3. 从大厅进入十五数码，按空格暂停，确认方向键无效。恢复后滑动一次，刷新并撤回。切换后台，确认返回后时间没有跳增。
4. 在扫雷中仅插一面旗后返回大厅并刷新，确认仍可继续。
