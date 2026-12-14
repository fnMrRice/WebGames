# 山间游戏

双击 `index.html` 打开游戏大厅。也可以通过 `index.html#sudoku` 进入数独，或通过 `index.html#mines` 进入扫雷。静态部署时保留 `index.html`、根目录下的样式文件和 `dist/game.js` 的相对路径。运行游戏无需依赖服务器、Java 或外部网络。

语言默认按浏览器偏好依次匹配简体中文、繁體中文、英语、日语，无匹配时使用英语。语言和主题可在顶部切换。点击顶部喇叭或按 M 可静音或恢复音效，所有游戏共用这一设置。游戏进度和设置保存在当前浏览器的本地存储里。浏览器限制本地文件存储时，跨会话保存可能不可用。

## 经典数独

- 点击难度或「新游戏」，可以比较三个档位各一道题的 SE、HoDoKu 和 ratepuzzle 评分。选中某行即可开局，「换一组」可重新抽题。
- 在种子框中输入数字或文字，会自动选中对应题目和难度。点击棋盘旁的评分可查看、选择并复制当前种子。
- 在同一版题库中，相同种子会得到相同的初始棋盘、答案和评分。编号 `S-001` 到 `S-480` 逐一对应题库中的题目。其他文字会去除首尾空白、做 Unicode NFC 规范化，再通过 FNV-1a 映射到题库。不同种子可能对应同一题。重建或重排题库会改变对应关系。
- 「重置」经确认后从当前题的初始状态开始，保留种子和评分，清除填写、草稿、计时和撤回历史。
- 点选格子后用数字键填数。数字旁的小字是该数字还需填入的个数。
- 开启草稿后可在空格中切换多个候选数。正确填入会清除同行、同列、同宫的对应草稿。撤回会连同受影响的草稿一起还原。
- 「一键草稿」根据当前已填数字重新计算所有空格的候选数，覆盖已有草稿。一次撤回即可恢复整盘原有标记。若有填错的数字，可先用提示定位并修正。
- 提示会优先检查错误，接着寻找唯一候选数或唯一位置。必要时逐一排除无解分支。可以只读解释，也可以直接应用建议。
- 方向键移动，数字键填入，N 切换草稿，H 查看提示，Z 或 Ctrl+Z 撤回，Delete 或 Backspace 擦除。棋盘聚焦时按空格暂停。

### 题目评分

题库包含 480 道经唯一解校验的题。三项数值在制题时分别计算，点按评分区域可查看完整数值。游戏过程中分数固定。

| 指标 | 计算方法 |
| --- | --- |
| [Sudoku Explainer](https://github.com/1to9only/SudokuExplainer) | 取 serate 输出的 ER，即解题时最难步骤的评级 |
| [HoDoKu](https://github.com/starxmaker/Hodoku) | 用 hodoku-core-js 的 TeaVM 版本累计各解题步骤的分值 |
| [ratepuzzle](https://www.npmjs.com/package/sudoku) | 用 sudoku 0.0.4 求解 16 次，取最终猜测栈深度的平均值。0 表示基础推理即可完成。重复采样可能得到不同数值 |

三个选题档位是本项目的筛选规则。先筛出 SE ≥ 4.0 或 HoDoKu ≥ 800 的困难题，其余题目中 SE ≥ 1.5 或 HoDoKu ≥ 300 的归为中等，剩下为简单。当前有 212 道简单题、204 道中等题、64 道困难题。

## 无猜扫雷

10×10 棋盘有 16 颗雷。第一次翻开任意一格都会展开一片空白。数字表示周围八格中的雷数，翻开全部 84 个安全格即可获胜。

- **普通模式**固定雷的位置。即使暂时无法推断某格是否安全，只要没踩到雷就能继续。
- **专家模式**从第二次翻格起，只要有一种符合全部已知数字和总雷数的排法能让目标格有雷，该格就会变成雷并立即结束本局。插旗只作标记，不作为推理依据。
- 点击翻格，右键或切换到「插旗」来标记和撤旗。数字周围的旗数与数字相等时，点击数字会翻开其余邻格。专家模式会按连开前的线索检查每一个目标格。
- 棋盘聚焦时，用方向键移动，Enter 执行当前操作，F 切换旗标。

两种模式都在首次翻格时生成棋盘。程序会从该位置模拟推理，只接受能逐步推完的布局。中途可能有多种布雷方式符合当前线索，但总有可以确定安全的下一步。若误将安全格插旗，需先撤旗才能翻开它。

## 开发

使用 Node.js 22.13+ 和 npm。项目在 Node.js 26 上验证。TypeScript 开启 strict、noUncheckedIndexedAccess 和 exactOptionalPropertyTypes。

```sh
npm ci
npm run check
npm test
npm run build
```

`npm test` 会先编译，然后运行全部测试。数独测试逐格验证整套题的推理，并用独立求解器核对答案。扫雷测试覆盖所有首点，并穷举一个 3×4 角落的 495 种四雷布局来校验专家判定。提交源文件改动时一并更新 `dist/game.js`，便于直接离线打开。

### 添加游戏

1. 在 `index.html` 添加带唯一 id 和 hidden 属性的 main 元素。选择不与其他游戏冲突的控件 id，样式限定在该游戏内。
2. 实现 `src/shell.ts` 中的 Game 接口。入口 id 与 main 元素一致。提供本地化标题、分类、简介、预览、续局状态、渲染、离开和帮助处理。游戏隐藏时跳过键盘输入和计时，使用独立的版本化存档键。
3. 在 `tsconfig.json` 的 files 中把新文件放到 `src/main.ts` 前，再将实例加入 `src/main.ts` 的 games 列表。列表顺序就是大厅顺序，网址片段自动对应 id。
4. 添加测试，运行类型检查和测试。检查大厅、直接链接、语言切换与返回续局。

### 可选的数独题库重建

普通编译直接使用已提交的 `src/bank.ts`。仅在需要换一批题时运行 `npm run bank`，它会替换题库，旧存档对应的题目可能失效。

重建需 JDK 及 Sudoku Explainer 的 serate 类。当前使用 [Sudoku Explainer 源码版本 b1f9ed4](https://github.com/1to9only/SudokuExplainer/tree/b1f9ed4dd28dc3a7ad51975d4a8b9dd1d74d6a0e)。在 Windows 下将源码解压至 `.cache/SudokuExplainer-main`，将 json-simple 1.1.1 和 FlatLaf 3.5.4 分别放在 `.cache/json.jar`、`.cache/flatlaf.jar`，再执行以下 PowerShell 命令。

```powershell
Push-Location .cache/SudokuExplainer-main
javac -encoding windows-1252 -cp ".;../json.jar;../flatlaf.jar" diuf/sudoku/test/serate.java
Pop-Location
npm run bank
npm test
```

若已有编好的 serate，可通过环境变量 `SE_CLASSPATH` 指向它及其依赖。其他系统使用对应平台的 Java 类路径分隔符。脚本会将每个评分与原始棋盘逐一核对，并比较内置求解器、sudoku 和 HoDoKu 给出的答案。
