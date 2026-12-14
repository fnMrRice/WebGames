const mineText = {
  'zh-CN': {
    title: '无猜扫雷', intro: '从数字推断雷的位置，翻开所有安全格。每一局都能靠推理通关。',
    normal: '普通', expert: '专家', dig: '翻开', flag: '插旗', flags: '剩余旗数', progress: '已翻开',
    mine: '地雷', closed: '未翻开', marked: '已插旗', wrong: '标错了',
    ready: '任选一格开始', playing: '寻找安全格', win: '成功排雷！', loss: '踩到雷了', guess: '猜格触雷',
    normalRule: '首点安全。数字表示周围八格的雷数，右键或切换到插旗来标记地雷。',
    expertRule: '首点安全。之后只能翻开确定安全的格子，猜格会直接变雷。插旗不算推理依据。',
    result: '已翻开所有安全格。', exploded: '红色格子是踩到的雷，叉号表示插错的旗。',
    changed: '根据当时的数字和总雷数，这一格可能有雷。专家模式已将它变为雷。',
    rules: '10×10 棋盘共 16 颗雷。数字表示相邻八格中的雷数。每局都能靠推理翻开全部安全格，无需猜测。',
    controls: '点击翻开，右键或切换到插旗来标记或撤旗。数字旁的旗数与数字相等时，点击数字可翻开其余邻格。方向键移动，回车操作，F 插旗。',
    modes: '普通模式按原雷区判定。专家模式首点后，只要存在符合已知数字和总雷数的排法能让目标格有雷，翻开它就会触雷。插旗只是标记，连开也遵守同一规则。'
  },
  'zh-TW': {
    title: '無猜踩地雷', intro: '從數字推斷地雷的位置，翻開所有安全格。每一局都能靠推理過關。',
    normal: '普通', expert: '專家', dig: '翻開', flag: '插旗', flags: '剩餘旗數', progress: '已翻開',
    mine: '地雷', closed: '未翻開', marked: '已插旗', wrong: '標錯了',
    ready: '任選一格開始', playing: '尋找安全格', win: '成功排雷！', loss: '踩到地雷了', guess: '猜格觸雷',
    normalRule: '首格安全。數字代表周圍八格的地雷數，按右鍵或切換到插旗來標記地雷。',
    expertRule: '首格安全。之後只能翻開確定安全的格子，猜格會直接變成地雷。插旗不算推理依據。',
    result: '已翻開所有安全格。', exploded: '紅色格子是踩到的地雷，叉號代表插錯的旗。',
    changed: '根據當時的數字和地雷總數，這一格可能有雷。專家模式已將它變成地雷。',
    rules: '10×10 棋盤共有 16 顆地雷。數字代表相鄰八格中的地雷數。每局都能靠推理翻開全部安全格，無需猜測。',
    controls: '點擊翻開，按右鍵或切換到插旗來標記或撤旗。數字旁的旗數與數字相等時，點擊數字可翻開其餘鄰格。方向鍵移動，Enter 操作，F 插旗。',
    modes: '普通模式按原雷區判定。專家模式首格後，只要存在符合已知數字與地雷總數的排法能讓目標格有雷，翻開它就會觸雷。插旗只是標記，連開也遵守同一規則。'
  },
  en: {
    title: 'Minesweeper', intro: 'Read the numbers and uncover every safe tile. Every board can be solved without guessing.',
    normal: 'Normal', expert: 'Expert', dig: 'Reveal', flag: 'Flag', flags: 'Flags left', progress: 'Revealed',
    mine: 'Mine', closed: 'Covered', marked: 'Flagged', wrong: 'Wrong flag',
    ready: 'Start on any tile', playing: 'Find safe tiles', win: 'Board cleared!', loss: 'You hit a mine', guess: 'A guess hit a mine',
    normalRule: 'Your first move is safe. Numbers count adjacent mines. Right-click or use Flag to mark a tile.',
    expertRule: 'Your first move is safe. After that, guesses turn into mines. Flags alone cannot prove a tile safe.',
    result: 'You uncovered every safe tile.', exploded: 'Red marks the mine you hit. Crosses show incorrect flags.',
    changed: 'The clues and mine total allowed a mine here, so Expert mode placed one on this tile.',
    rules: 'The 10×10 board hides 16 mines. Each number counts mines in the eight surrounding tiles. You can uncover every safe tile without guessing.',
    controls: 'Click to reveal. Right-click or use Flag to toggle a flag. Click a number with enough flags around it to reveal its remaining neighbors. Use arrows to move, Enter to act and F to flag.',
    modes: 'Normal keeps the original layout. In Expert, after the first move, any tile that could contain a mine given the visible numbers and mine total will become one when you reveal it. Flags are only notes. The same rule applies to groups of tiles.'
  },
  ja: {
    title: 'マインスイーパー', intro: '数字を頼りに地雷の位置を推理し、安全なマスをすべて開こう。どの盤面も運に頼らず解けます。',
    normal: '通常', expert: '上級', dig: '開く', flag: '旗', flags: '残りの旗', progress: '開いたマス',
    mine: '地雷', closed: '未開封', marked: '旗あり', wrong: '旗の間違い',
    ready: '好きなマスから開始', playing: '安全なマスを探そう', win: 'クリア！', loss: '地雷を踏みました', guess: '推測で地雷を踏みました',
    normalRule: '最初のマスは安全です。数字は周囲の地雷の数です。右クリックか旗ボタンで印を付けます。',
    expertRule: '最初のマスは安全です。その後、安全と断定できないマスを開くと地雷に変わります。旗だけでは証明できません。',
    result: '安全なマスをすべて開きました。', exploded: '赤は踏んだ地雷、× は間違った旗です。',
    changed: '数字と地雷の総数からこのマスに地雷がある可能性が残っていたため、地雷に変わりました。',
    rules: '10×10 の盤面に地雷が 16 個あります。数字は周囲 8 マスの地雷の数です。どの盤面も推理だけでクリアできます。',
    controls: 'クリックで開き、右クリックか旗ボタンで旗を付け外しします。周囲の旗の数が数字と一致したら、数字をクリックして残りの隣接マスを開けます。矢印キーで移動、Enter で操作、F で旗を切り替えます。',
    modes: '通常モードでは地雷の位置は固定です。上級では最初の一手の後、数字と地雷の総数から地雷の可能性が残るマスを開くと地雷になります。旗はメモです。まとめて開く場合も同じルールです。'
  }
};
