const mineText = {
  'zh-CN': {
    title: '经典扫雷', intro: '从数字推断地雷的位置，翻开所有安全格。',
    hint: '提示', unflag: '撤下错误旗子',
    hintFirst: '首次翻开时才会布雷，起点和相邻格都会避开地雷。可以任选一格开始。',
    hintStalled: '从可见数字、总雷数和相邻区域的包含关系暂时推不出下一步。旗子只是标记，不能单独证明某格有雷。',
    hintAt: '第 {r} 行第 {c} 列',
    hintMine: '{at} 的数字是 {n}，周围恰好还盖着 {n} 格。要凑够雷数，这些格子必须全是雷。',
    hintSafe: '{at} 周围的 {hidden} 个未翻格中需要 {n} 颗雷，已有 {n} 格被证实是雷，其余 {left} 格都安全。',
    hintSubset: '{outer} 的 {b} 个未翻邻格包含 {inner} 的全部 {a} 个未翻邻格。相减后，多出的 {extra} 格共有 {math} 颗雷。',
    hintTotal: '逐一找出周围未翻格数等于数字的线索，合并并去重后，已确认全盘的 {n} 颗雷。其余格子都安全。',
    hintIsMine: '所以 {at} 一定有雷，可以插旗。',
    hintIsSafe: '所以 {at} 可以安全翻开。',
    hintWrongFlag: '所以 {at} 是安全格，应先撤旗。',
    normal: '普通', expert: '专家', dig: '翻开', flag: '插旗', flags: '剩余旗数', progress: '已翻开',
    mine: '地雷', closed: '未翻开', marked: '已插旗', wrong: '标错了',
    ready: '任选一格开始', playing: '寻找安全格', win: '成功排雷！', loss: '踩到雷了', guess: '猜格触雷',
    normalRule: '首点安全。数字表示周围八格的雷数，右键或切换到插旗来标记地雷。',
    expertRule: '在不超过 32×32 的棋盘上，首点安全。之后只能翻开确定安全的格子，猜格会直接变雷。插旗不算推理依据。',
    result: '已翻开所有安全格。', exploded: '红色格子是踩到的雷，叉号表示插错的旗。',
    changed: '根据当时的数字和总雷数，这一格可能有雷。专家模式已将它变为雷。',
    sizes: ['小', '中', '大', '特大', '巨无霸'], size: '棋盘大小', setup: '棋盘与难度', zoom: '放大棋盘', fit: '显示全盘',
    restart: '快速重开', customSize: '自定义大小（5–1000）',
    seedHelp: '输入相同种子（搭配相同尺寸和难度）将自动从固定起手格开局，复现完全一致的棋盘。',
    largeNote: '超过 32×32（最大 1000×1000）采用随机布雷，可能需要猜测。两种模式均按固定雷区判定。',
    settings: '扫雷设置', modeTitle: '游戏模式',
    tapAction: '点击行为', tapHelp: '当前模式：左键{l}，右键{r}',
    animations: '动画效果', animHelp: '翻开、插旗、踩雷与通关时播放过渡动画。',
    rating: '棋盘指标', density: '雷密度', mines: '{n} 颗雷',
    benchmark: '3BV 是不用插旗和连开时，理论上翻开所有安全格的最少点击数。每片相连的空白区计 1 次，无法随空白区展开的数字格各计 1 次。首点后显示原始棋盘的数值。',
    scale: '简单、中等、困难的雷密度约为 12%、16%、20%。3BV 反映操作量，推理难度还取决于数字间的关系。',
    gameplayTitle: '玩法', controlsTitle: '按键操作',
    rules: '首点安全。数字表示相邻八格中的雷数，尺寸不超过 32×32 时都能靠推理翻开全部安全格，无需猜测。数字旁的旗数与数字相等时，点击数字可连开其余邻格。',
    controls: '鼠标左键翻开、右键插旗（可在设置中修改点击行为或交换左右键）；按住左键或右键拖动可平移棋盘并自动取消点击。点击已翻开的数字可连开邻格或高亮周围未展开格。滚轮缩放棋盘，移动端支持双指捏合缩放，双击放大、三击缩小。',
    keyControls: 'WASD 或方向键移动棋盘视图/格子，E 放大、Q 缩小，回车操作，H 查看推理，F 插旗，M 静音。',
    modes: '在不超过 32×32 的棋盘上，普通模式按原雷区判定。专家模式首点后，只要存在符合已知数字和总雷数的排法能让目标格有雷，翻开它就会触雷。插旗只是标记，连开也遵守同一规则。'
  },
  'zh-TW': {
    title: '經典踩地雷', intro: '從數字推斷地雷的位置，翻開所有安全格。',
    hint: '提示', unflag: '移除錯誤旗子',
    hintFirst: '首次翻開時才會布雷，起點和相鄰格都會避開地雷。可以任選一格開始。',
    hintStalled: '從可見數字、地雷總數和相鄰區域的包含關係暫時推不出下一步。旗子只是標記，不能單獨證明某格有雷。',
    hintAt: '第 {r} 行第 {c} 列',
    hintMine: '{at} 的數字是 {n}，周圍恰好還蓋著 {n} 格。要湊夠地雷數，這些格子必須全是地雷。',
    hintSafe: '{at} 周圍的 {hidden} 個未翻格中需要 {n} 顆地雷，已有 {n} 格被證實是地雷，其餘 {left} 格都安全。',
    hintSubset: '{outer} 的 {b} 個未翻鄰格包含 {inner} 的全部 {a} 個未翻鄰格。相減後，多出的 {extra} 格共有 {math} 顆地雷。',
    hintTotal: '逐一找出周圍未翻格數等於數字的線索，合併並去重後，已確認全盤的 {n} 顆地雷。其餘格子都安全。',
    hintIsMine: '所以 {at} 一定有地雷，可以插旗。',
    hintIsSafe: '所以 {at} 可以安全翻開。',
    hintWrongFlag: '所以 {at} 是安全格，應先撤旗。',
    normal: '普通', expert: '專家', dig: '翻開', flag: '插旗', flags: '剩餘旗數', progress: '已翻開',
    mine: '地雷', closed: '未翻開', marked: '已插旗', wrong: '標錯了',
    ready: '任選一格開始', playing: '尋找安全格', win: '成功排雷！', loss: '踩到地雷了', guess: '猜格觸雷',
    normalRule: '首格安全。數字代表周圍八格的地雷數，按右鍵或切換到插旗來標記地雷。',
    expertRule: '在不超過 32×32 的棋盤上，首格安全。之後只能翻開確定安全的格子，猜格會直接變成地雷。插旗不算推理依據。',
    result: '已翻開所有安全格。', exploded: '紅色格子是踩到的地雷，叉號代表插錯的旗。',
    changed: '根據當時的數字和地雷總數，這一格可能有雷。專家模式已將它變成地雷。',
    sizes: ['小', '中', '大', '特大', '巨無霸'], size: '棋盤大小', setup: '棋盤與難度', zoom: '放大棋盤', fit: '顯示全盤',
    restart: '快速重開', customSize: '自訂大小（5–1000）',
    seedHelp: '輸入相同種子（搭配相同尺寸與難度）將自動從固定起手格開局，重現完全一致的棋盤。',
    largeNote: '超過 32×32（最大 1000×1000）採用隨機布雷，可能需要猜測。兩種模式均按固定雷區判定。',
    settings: '踩地雷設定', modeTitle: '遊戲模式',
    tapAction: '點擊行為', tapHelp: '目前模式：左鍵{l}，右鍵{r}',
    animations: '動畫效果', animHelp: '翻開、插旗、踩雷與通關時播放過渡動畫。',
    rating: '棋盤指標', density: '地雷密度', mines: '{n} 顆地雷',
    benchmark: '3BV 是不用插旗和連開時，理論上翻開所有安全格的最少點擊數。每片相連的空白區計 1 次，無法隨空白區展開的數字格各計 1 次。首格翻開後顯示原始棋盤的數值。',
    scale: '簡單、中等、困難的地雷密度約為 12%、16%、20%。3BV 反映操作量，推理難度還取決於數字間的關係。',
    gameplayTitle: '玩法', controlsTitle: '按鍵操作',
    rules: '首格安全。數字代表相鄰八格中的地雷數，尺寸不超過 32×32 時都能靠推理翻開全部安全格，無需猜測。數字旁的旗數與數字相等時，點擊數字可連開其餘鄰格。',
    controls: '滑鼠左鍵翻開、右鍵插旗（可在設定中修改點擊行為或交換左右鍵）；按住左鍵或右鍵拖動可平移棋盤並自動取消點擊。點擊已翻開的數字可連開鄰格或高亮周圍未展開格。滾輪縮放棋盤，行動裝置支援雙指捏合縮放，雙擊放大、三擊縮小。',
    keyControls: 'WASD 或方向鍵移動棋盤視圖/格子，E 放大、Q 縮小，Enter 操作，H 查看推理，F 插旗，M 靜音。',
    modes: '在不超過 32×32 的棋盤上，普通模式按原雷區判定。專家模式首格後，只要存在符合已知數字與地雷總數的排法能讓目標格有雷，翻開它就會觸雷。插旗只是標記，連開也遵守同一規則。'
  },
  en: {
    title: 'Classic Minesweeper', intro: 'Read the numbers and uncover every safe tile.',
    hint: 'Hint', unflag: 'Remove incorrect flag',
    hintFirst: 'Mines are placed after your first click, avoiding that tile and its neighbors. Start anywhere.',
    hintStalled: 'The visible numbers, total mine count and nearby subsets do not give another move with these rules. A flag alone cannot prove a mine.',
    hintAt: 'row {r}, column {c}',
    hintMine: 'At {at}, the clue is {n} and exactly {n} neighbors are covered. Every one must be a mine.',
    hintSafe: 'At {at}, {hidden} neighbors are covered. All {n} required mines are accounted for, leaving {left} safe.',
    hintSubset: 'The {b} covered neighbors of {outer} include all {a} covered neighbors of {inner}. The extra {extra} tiles must contain {math} mines.',
    hintTotal: 'Collect tiles around clues that have exactly as many covered neighbors as required mines. Counting each tile once proves all {n} mines, so the rest are safe.',
    hintIsMine: 'Flag {at} as a mine.',
    hintIsSafe: 'It is safe to reveal {at}.',
    hintWrongFlag: 'The tile at {at} is safe. Remove its flag first.',
    normal: 'Normal', expert: 'Expert', dig: 'Reveal', flag: 'Flag', flags: 'Flags left', progress: 'Revealed',
    mine: 'Mine', closed: 'Covered', marked: 'Flagged', wrong: 'Wrong flag',
    ready: 'Start on any tile', playing: 'Find safe tiles', win: 'Board cleared!', loss: 'You hit a mine', guess: 'A guess hit a mine',
    normalRule: 'Your first move is safe. Numbers count adjacent mines. Right-click or use Flag to mark a tile.',
    expertRule: 'On boards up to 32×32, your first move is safe. After that, guesses turn into mines. Flags alone cannot prove a tile safe.',
    result: 'You uncovered every safe tile.', exploded: 'Red marks the mine you hit. Crosses show incorrect flags.',
    changed: 'The clues and mine total allowed a mine here, so Expert mode placed one on this tile.',
    sizes: ['Small', 'Medium', 'Large', 'XL', 'Giant'], size: 'Board size', setup: 'Board & difficulty', zoom: 'Zoom in', fit: 'Fit board',
    restart: 'Quick restart', customSize: 'Custom size (5–1000)',
    seedHelp: 'Entering a seed (with the same size and difficulty) automatically opens the fixed starting tile to reproduce the exact same board.',
    largeNote: 'Larger boards (up to 1000×1000) use random placement and may require guesses. Above 32×32 both modes use a fixed layout.',
    settings: 'Minesweeper settings', modeTitle: 'Game mode',
    tapAction: 'Click / tap action', tapHelp: 'Current mode: left-click {l}, right-click {r}',
    animations: 'Animations', animHelp: 'Play animations when revealing tiles, flagging, hitting a mine, or winning.',
    rating: 'Board stats', density: 'Mine density', mines: '{n} mines',
    benchmark: '3BV is the minimum number of clicks to clear a board without flags or chords. Count each connected opening once, then add each number no opening reveals. The value refers to the original layout and appears after the first move.',
    scale: 'Easy, Medium and Hard have about 12%, 16% and 20% mines. 3BV measures the work of clearing tiles. The reasoning needed depends on how clues interact.',
    gameplayTitle: 'Gameplay', controlsTitle: 'Controls',
    rules: 'Your first move is safe. Each number counts mines in the eight surrounding tiles, and every board up to 32×32 can be solved without guessing. Click a number with enough flags around it to reveal its remaining neighbors.',
    controls: 'Left-click to reveal, right-click to flag (customizable in Settings). Drag with either mouse button to pan the board and cancel the click. Clicking a revealed number chords or highlights covered neighbors. Scroll wheel zooms; pinch to zoom on touch screens, double-tap to zoom in and triple-tap to zoom out.',
    keyControls: 'WASD or arrow keys pan the board / move focus, E zooms in, Q zooms out, Enter acts, H explains a move, F flags, M mutes.',
    modes: 'On boards up to 32×32, Normal keeps the original layout. In Expert, after the first move, any tile that could contain a mine given the visible numbers and mine total will become one when you reveal it. Flags are only notes. The same rule applies to groups of tiles.'
  },
  ja: {
    title: 'マインスイーパー', intro: '数字を頼りに地雷の位置を推理し、安全なマスをすべて開こう。',
    hint: 'ヒント', unflag: '誤った旗を外す',
    hintFirst: '地雷は最初に開いたマスとその周囲を避けて配置されます。どのマスからでも始められます。',
    hintStalled: '見えている数字と地雷の総数、隣接範囲の包含関係からは次の手を確定できません。旗だけでは地雷の証明になりません。',
    hintAt: '{r} 行 {c} 列',
    hintMine: '{at} の数字は {n} で、周囲の未開放マスはちょうど {n} 個です。すべて地雷でなければ足りません。',
    hintSafe: '{at} の周囲の未開放マスは {hidden} 個です。必要な地雷 {n} 個はすべて確定したため、残る {left} マスは安全です。',
    hintSubset: '{outer} の周囲の未開放 {b} マスに、{inner} の周囲の未開放 {a} マスがすべて含まれます。差の {extra} マスには {math} 個の地雷があります。',
    hintTotal: '数字と周囲の未開放マス数が同じ場所を調べ、重複を除くと全 {n} 個の地雷が確定しました。ほかは安全です。',
    hintIsMine: 'したがって {at} は地雷です。旗を立てましょう。',
    hintIsSafe: 'したがって {at} は安全に開けます。',
    hintWrongFlag: '{at} は安全です。先に旗を外しましょう。',
    normal: '通常', expert: '上級', dig: '開く', flag: '旗', flags: '残りの旗', progress: '開いたマス',
    mine: '地雷', closed: '未開封', marked: '旗あり', wrong: '旗の間違い',
    ready: '好きなマスから開始', playing: '安全なマスを探そう', win: 'クリア！', loss: '地雷を踏みました', guess: '推測で地雷を踏みました',
    normalRule: '最初のマスは安全です。数字は周囲の地雷の数です。右クリックか旗ボタンで印を付けます。',
    expertRule: '32×32 以下では、最初のマスは安全です。その後、安全と断定できないマスを開くと地雷に変わります。旗だけでは証明できません。',
    result: '安全なマスをすべて開きました。', exploded: '赤は踏んだ地雷、× は間違った旗です。',
    changed: '数字と地雷の総数からこのマスに地雷がある可能性が残っていたため、地雷に変わりました。',
    sizes: ['小', '中', '大', '特大', '超特大'], size: '盤面サイズ', setup: '盤面と難易度', zoom: '拡大する', fit: '全体を表示',
    restart: 'すぐやり直す', customSize: 'カスタムサイズ（5–1000）',
    seedHelp: '同じシード（同じサイズ・難易度）を入力すると固定の開始マスを自動で開き、全く同じ盤面を再現します。',
    largeNote: '32×32 を超える盤面（最大 1000×1000）はランダム配置で、推測が必要な場合があります。どちらのモードでも地雷の位置は固定です。',
    settings: 'マインスイーパー設定', modeTitle: 'ゲームモード',
    tapAction: 'クリック・タップ操作', tapHelp: '現在のモード：左クリックで{l}、右クリックで{r}',
    animations: 'アニメーション', animHelp: 'マスを開く・旗を立てる・地雷を踏む・クリア時にアニメーションを再生します。',
    rating: '盤面の指標', density: '地雷の密度', mines: '地雷 {n} 個',
    benchmark: '3BV は旗や一括開きを使わずに全ての安全なマスを開くための理論上の最少クリック数です。つながった空白の領域を 1 回ずつ数え、自動で開かない数字のマスを加算します。最初の一手の後に元の盤面の値を表示します。',
    scale: '初級・中級・上級の地雷密度は約 12%、16%、20% です。3BV は操作量の目安で、推理の難しさは数字の組み合わせによって変わります。',
    gameplayTitle: '遊び方', controlsTitle: '操作方法',
    rules: '最初のマスは安全です。数字は周囲 8 マスの地雷の数で、32×32 以下の盤面は推理だけでクリアできます。周囲の旗の数が数字と一致したら、数字をクリックして残りの隣接マスを開けます。',
    controls: '左クリックで開き、右クリックで旗を立てます（設定で変更可能）。左または右ボタンでドラッグすると盤面を移動しクリックをキャンセルします。開いた数字をクリックすると周囲の未開封マスを強調表示・連開します。ホイールで拡大・縮小、モバイルはピンチのほか、ダブルタップで拡大、トリプルタップで縮小できます。',
    keyControls: 'WASD または矢印キーで移動、E で拡大、Q で縮小、Enter で操作、H でヒント、F で旗、M で消音します。',
    modes: '32×32 以下では、通常モードでは地雷の位置は固定です。上級では最初の一手の後、数字と地雷の総数から地雷の可能性が残るマスを開くと地雷になります。旗はメモです。まとめて開く場合も同じルールです。'
  }
};

function explainMineHint(hint: Mines.Hint, side: number, flagged: boolean, locale: Locale): string[] {
  const h = mineText[locale];
  const format = (tpl: string, data: Record<string, string | number>) =>
    tpl.replace(/\{(\w+)\}/g, (_, key: string) => String(data[key]));
  const at = (i: number) => format(h.hintAt, { r: 1 + Math.floor(i / side), c: i % side + 1 });
  const reason = hint.reason;
  const lines: string[] = [];
  if (reason.kind === 'subset') {
    const { inner, outer } = reason;
    const a = inner.hidden.length, b = outer.hidden.length;
    const math = `${outer.count} − ${inner.count} = ${outer.count - inner.count}`;
    lines.push(format(h.hintSubset, { outer: at(outer.index), inner: at(inner.index), a, b, extra: b - a, math }));
  } else if (reason.kind === 'total') {
    lines.push(format(h.hintTotal, { n: reason.proven }));
  } else {
    for (const source of reason.confirmed) {
      lines.push(format(h.hintMine, { at: at(source.index), n: source.count }));
    }
    const { index, hidden, count } = reason.clue;
    lines.push(format(hint.mine ? h.hintMine : h.hintSafe, {
      at: at(index), n: count, hidden: hidden.length, left: hidden.length - count,
    }));
  }
  lines.push(format(hint.mine ? h.hintIsMine : flagged ? h.hintWrongFlag : h.hintIsSafe, { at: at(hint.target) }));
  return lines;
}
