# WebGames 开发指南

从[中文版首页](../README.md#开发)完成首次构建后，直接打开项目根目录的 `index.html`。修改 TypeScript 或 SVG 后要重新构建。修改 CSS 后可以直接刷新页面。

## 选择验证范围

所有命令均在仓库根目录执行。PowerShell 若限制运行 `npm.ps1`，可将命令里的 `npm` 换成 `npm.cmd`。

| 工作内容 | 命令 | 验证范围 |
| --- | --- | --- |
| 只改 TypeScript 类型或工具 | `npm run check` | 生成 SVG 源文件，检查主程序和两套题库工具，不更新 `dist/` |
| 刷新浏览器可运行的版本 | `npm run build` | 编译 WASM 和 TypeScript，生成全部运行时依赖及分包 |
| 魔方性能测试 | `npm run bench:cube -- 20` | 测试构建后的 Worker，分别报告加载、首次求解、热运行 P50 和 P95，每份解法独立回放 |
| 检查大厅和游戏切换 | `node --test tests/catalog.test.cjs tests/shell.test.cjs` | 使用上一次构建的真实脚本，在 Node 的 VM 中模拟存储、导航和资源加载 |
| 检查某个玩法 | `node --test tests/fifteen.test.cjs` | 用上一次的 `dist/game.js` 验证十五数码的棋盘逻辑 |
| 只改发布工具 | `node --test tests/stage-pages.test.cjs` | 用临时目录验证产物和失败时的数据保护，无需 Rust |
| 提交前检查 | `npm run check` 后执行 `npm test` | 重建项目，再执行全部 `tests/*.test.cjs` |

单测直接读取磁盘上的 JavaScript。如果修改了源码后测试结果没变，先确认运行过 `npm run build`。只运行 `npm run check` 会让测试继续读到旧版脚本。

## 一次游戏切换

以 `index.html#fifteen?seed=FIF42&difficulty=easy` 为例。

1. `index.html` 载入 `dist/core.js`。[main.ts](../src/main.ts) 调用 `launch(createCatalog())`，启动大厅。
2. [shell.ts](../src/shell.ts) 解析 URL。[catalog.ts](../src/catalog.ts) 的 `fifteen` 条目指定通用画布 `#puzzleView`、样式和脚本。路由器先加载样式，再依次加载 `puzzles-kit.js` 和 `fifteen.js`。
3. [fifteen-ui.ts](../src/fifteen-ui.ts) 通过 `registerBundle` 提供游戏工厂。工厂把控制器交给 [puzzle-shell.ts](../src/puzzle-shell.ts)，由它连接画布、计时、键盘与撤销按钮。生成与滑动规则在 [fifteen.ts](../src/fifteen.ts)。
4. 仅当用户仍停留在该地址时，路由器才显示已加载的游戏。多个入口可以共享一个分包，例如经典数独和异形数独共用 `sudoku.js`。加载失败后返回大厅，可以再次点击同一张卡片。
5. 离开游戏时调用 `leave()`。返回大厅会清理开局参数，保留当前分类及无关的站点查询参数。带种子、公式或 `fresh=1` 的直达链接可以开启新一局，测试时请使用独立的浏览器配置。

### 修改控制器

- `getInfo()` 负责提供界面所需的进度、难度、完成状态和可撤销状态。绘制函数只需要读取棋盘。
- 画布控制器的 `onArrow` 返回 `true` 时只移动选格并重绘，返回 `false` 时无变化。若像十五数码一样改变了棋盘，返回 `'move'`，共享外壳会保存、刷新步数与按钮，并在通关时播放提示音。
- 游戏脚本可能在页面中长期驻留。切换玩法时应停止计时和动画，并清理拖动等临时状态。共享事件只绑定一次。

### 续局与存档

`read` 和 `save` 在键名前加 `mountain.`。大厅首次绘制时只读取轻量信息，游戏加载后则调用实例的 `resumable()`。新增存档字段应兼容旧数据，恢复时仍要由游戏检查完整棋盘。

- 蜂巢扫雷、数织、十五数码和解开缠结会把 `resumable` 布尔值写入存档外层。这样大厅无需重新生成题目就能区分初始提示、已操作和已完成的棋盘。旧存档继续按各自的数据格式判断。
- 普通扫雷使用 `game.open` 和 `game.flags`。大棋盘把配置与进度标记保存在本地存储，快照放在 IndexedDB 的 `mountain.games` 数据库。浏览器禁止存储或空间不足时，快照可能无法跨会话恢复。
- 魔方的大厅入口和实际适配器 ID 可能不同。修改层数或阶数时应同步检查 `cubeVariants` 和 `Twisty.getPuzzle`。两层 SQ-1 使用历史键 `mountain.sq2.v1`，两层 SQ-2 使用 `mountain.sq2_2.v1`。

## 构建产物

| 路径 | 来源与用途 |
| --- | --- |
| `src/svg-assets.ts` | `tools/build-svg.mjs` 将 `static/svg/icons/` 和 `static/svg/previews/` 内联到源码。修改原始 SVG 即可 |
| `dist/game.js` | TypeScript 按 `tsconfig.json` 顺序生成的完整脚本，供测试读取 |
| `dist/core.js`、`dist/games/*.js` | [分包清单](../tools/bundles.mjs) 指定源码顺序，[构建脚本](../tools/build-bundles.mjs) 逐文件转译并组合成浏览器经典脚本 |
| `dist/games/cube-worker.js` | 内联 [Rust 魔方求解器](../wasm/cube/README.md)编译的 WASM 和固定模型表。构建和内联共用 [WASM 路径配置](../tools/cube-paths.mjs) |
| `dist/vendor/` | `tools/build-vendor.mjs` 生成 Three.js 子集。可通过 `npm run vendor` 单独重建 |

项目支持直接打开本地文件。增加游戏时，确保 `tsconfig.json` 的全量编译和 `tools/bundles.mjs` 的独立转译都能运行。跨文件引用 TypeScript 命名空间成员时显式写出命名空间，避免完整包可用而浏览器分包缺少变量。

## 打包与验证

```sh
npm run build
node tools/stage-pages.mjs pages-dist
```

[打包脚本](../tools/stage-pages.mjs) 将入口 HTML、当前分包、第三方脚本、CSS、项目和子模块的许可文本以及 `version.json` 组装在临时目录。完成后替换输出目录。参数也可以是 `release-dist` 或一个新的空目录。已有目录含额外文件时，先检查其中的内容并改用新的输出路径。

静态部署时把输出目录里的文件一起上传，保留相对路径。脚本为资源 URL 加上版本参数，运行时按同一版本加载游戏。默认版本含包版本、提交和时间，发布工作流用 `APP_VERSION` 指定标签。

发布前建议用独立的浏览器配置完成以下检查。

1. 断网后打开 `pages-dist/index.html`，从大厅进入数独和魔方，确认能看到棋盘。
2. 打开 `index.html?game=sudoku&cat=numbers&src=test`，从设置返回大厅。检查分类和 `src=test` 仍在，且可以打开其他游戏。
3. 进入十五数码，按空格暂停，确认方向键不会移动棋盘。恢复后滑动一次，刷新并撤销。
4. 进入扫雷，仅插一面旗后返回大厅并刷新，确认该卡片仍可继续。

若源码构建报缺少 TNoodle 源码，执行 `git submodule update --init --recursive`。若 Rust 报缺少目标，执行 `rustup target add wasm32-unknown-unknown`。普通构建无需 Java，只有[重新生成数独测试样本](../README.md#数独测试样本)才涉及额外工具。
