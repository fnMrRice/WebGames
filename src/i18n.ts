const locales = ['zh-CN', 'zh-TW', 'en', 'ja'] as const;
type Locale = typeof locales[number];
type Language = Locale | 'auto';
const languages: Record<Locale, string> = {
  'zh-CN': '简体中文', 'zh-TW': '繁體中文', en: 'English', ja: '日本語'
};
const themes = ['forest', 'coast', 'dusk', 'night'] as const;
type Theme = typeof themes[number];

function detectLanguage(preferences: readonly string[]): Locale {
  for (const value of preferences) {
    const parts = value.toLowerCase().split('-');
    if (parts[0] === 'zh') {
      if (parts.includes('hans')) return 'zh-CN';
      return parts.some(p => ['hant','tw','hk','mo'].includes(p)) ? 'zh-TW' : 'zh-CN';
    }
    if (parts[0] === 'en' || parts[0] === 'ja') return parts[0];
  }
  return 'en';
}

const english = {
  brand: 'Mountain Games', home: 'Home', title: 'Classic Sudoku', category: 'Logic puzzle',
    intro: 'Place the digits 1 to 9 so each appears just once in every row, column and box.', play: 'Play now', language: 'Language', auto: 'Browser default', theme: 'Theme',
  forest: 'Pine Lake', coast: 'Azure Coast', dusk: 'Sunset', night: 'Moonlight',
  help: 'How to play', soundOn: 'Turn sound on', soundOff: 'Mute sounds',
  difficulty: 'Difficulty', easy: 'Easy', medium: 'Medium', hard: 'Hard',
  ratings: 'Puzzle ratings', time: 'Time',
  jigsaw: 'Jigsaw Sudoku', jigsawIntro: 'Follow the bold borders. Each irregular region needs all nine digits, just like each row and column.',
  jigsawRules: 'Fill each row, column and outlined region with 1–9 exactly once. Each region consists of nine edge-connected cells. Colors may repeat. Regions are numbered by their first cell in reading order.',
  jigsawScoring: 'Counts show how many naked singles, hidden singles and trial steps the solver uses in reading order. Easy needs only naked singles. Medium also needs hidden singles. Hard requires testing alternatives.',
  singlesCount: 'Single', hiddenCount: 'Hidden', trialsCount: 'Trial', region: 'Region {g}',
  seed: 'Seed', currentSeed: 'Current seed', shuffle: 'Shuffle',
  seedHelp: 'Enter a seed to match its puzzle and difficulty.',
  autoNotes: 'Auto', autoHelp: 'Auto fills all empty cells with candidates allowed by the current grid. Undo restores your previous notes in one step.',
  reset: 'Reset', restart: 'Reset puzzle', resetHelp: 'Keep this puzzle and its seed. Clear all entries, notes, time and undo history?',
  undo: 'Undo', erase: 'Erase', notes: 'Notes', hint: 'Hint', newGame: 'New game',
  pause: 'Pause', paused: 'Game paused', resume: 'Resume', close: 'Close', cancel: 'Cancel',
  start: 'Start game', confirm: 'Starting a new puzzle will replace your current progress.',
  rules: 'Fill every row, column and 3×3 box with the numbers 1–9 exactly once. Small numbers on the keypad show how many of each digit are left.',
  pencil: 'Use Notes to toggle candidates in an empty cell. Correct entries clear matching notes in the same row, column and box. Undo restores the previous step.',
  scoring: 'SE rates the hardest technique. HoDoKu sums the cost of the steps. ratepuzzle averages the guess depth over 16 runs. Zero means basic deductions suffice. Your moves never change these ratings.',
  keys: 'Arrow keys move · 1–9 enter · N notes · H hint · Z undo · Delete erase · Space pause',
  won: 'Puzzle complete!', board: 'Sudoku grid', blank: 'Empty', fixed: 'Given', left: 'left',
  at: 'Row {r}, column {c}', fill: 'Fill in {n}', clear: 'Clear mistake',
  single: 'Only candidate', hidden: 'Only position', trial: 'Elimination', error: 'Check this cell',
  singleText: 'The row, column and box exclude every digit except {n}.',
  rowText: 'In row {g}, every other empty cell is blocked by a {n} in its column or box. Only this cell can hold {n}.',
  colText: 'In column {g}, every other empty cell is blocked by a {n} in its row or box. Only this cell can hold {n}.',
  boxText: 'In box {g}, every other empty cell already has a {n} in its row or column. Put {n} here.',
  trialText: 'Trying {x} here leaves no complete solution. The only remaining candidate is {n}.',
  errorText: 'With {n} here the puzzle has no solution. Clear it before continuing.',
  storage: 'Progress can only be kept in this tab.'
};
type Messages = Record<keyof typeof english, string>;
const messages: Record<Locale, Messages> = {
  en: english,
  'zh-CN': {
    brand: '山间游戏', home: '游戏大厅', title: '经典数独', category: '逻辑推理',
    intro: '在九宫格中填入 1 至 9，让每行、每列和每宫的数字都不重复。', play: '开始游戏', language: '语言', auto: '跟随浏览器', theme: '主题',
    forest: '松林湖畔', coast: '蔚蓝海岸', dusk: '落日余晖', night: '静谧月夜',
    help: '玩法说明', soundOn: '开启音效', soundOff: '关闭音效',
    difficulty: '难度', easy: '简单', medium: '中等', hard: '困难',
    ratings: '题目难度评分', time: '用时',
    jigsaw: '异形数独', jigsawIntro: '沿着粗线找出不规则的宫。每行、每列和每个宫都要填入 1 至 9。',
    jigsawRules: '每行、每列和每个粗线围成的宫都要填入 1–9，数字不能重复。每宫有 9 个上下左右相连的格子。颜色可能重复，请以粗线为界。宫按首格从上到下、从左到右编号。',
    jigsawScoring: '三项数字是按固定顺序解题时，唯一候选数、唯一位置和反证法各自的使用次数。简单只用唯一候选数，中等还需寻找唯一位置，困难需用反证法排除候选数。',
    singlesCount: '唯一候选', hiddenCount: '唯一位置', trialsCount: '反证', region: '第 {g} 宫',
    seed: '种子 Seed', currentSeed: '当前种子', shuffle: '换一组',
    seedHelp: '输入相同种子可复现同一题，难度会自动匹配。',
    autoNotes: '一键草稿', autoHelp: '一键草稿会按当前棋盘重新标出所有空格的候选数。撤回一次即可恢复原来的草稿。',
    reset: '重置', restart: '重置本题', resetHelp: '保留题目和种子，清空已填数字、草稿、计时和撤回记录。确定重置吗？',
    undo: '撤回', erase: '擦除', notes: '草稿', hint: '提示', newGame: '新游戏',
    pause: '暂停', paused: '游戏已暂停', resume: '继续游戏', close: '关闭', cancel: '取消',
    start: '开始游戏', confirm: '开始新游戏将替换当前进度。',
    rules: '在每一行、每一列和每个 3×3 宫内填入 1–9，数字不能重复。数字键右下角的小数字表示还需填入的个数。',
    pencil: '开启草稿后，在空格里点选数字来标记或取消候选数。填对后，同一行、列、宫中的相应草稿会自动清除。撤回可恢复上一步。',
    scoring: 'SE 看解题所需的最难技巧，HoDoKu 累计各步骤的分值。ratepuzzle 取 16 次求解的平均猜测深度，0 表示基础推理即可解出。评分只与初始题目有关。',
    keys: '方向键移动 · 1–9 填数 · N 草稿 · H 提示 · Z 撤回 · Delete 擦除 · 空格暂停',
    won: '恭喜完成！', board: '数独棋盘', blank: '空格', fixed: '已知数', left: '剩余',
    at: '第 {r} 行，第 {c} 列', fill: '填入 {n}', clear: '擦除错误',
    single: '唯一候选数', hidden: '唯一位置', trial: '反证法', error: '检查这一步',
    singleText: '排除同行、同列和同宫中已有的数字后，这一格只剩下候选数 {n}。',
    rowText: '第 {g} 行的其他空格所在的列或宫内已有 {n}，所以这一行只有此处能填 {n}。',
    colText: '第 {g} 列的其他空格所在的行或宫内已有 {n}，所以这一列只有此处能填 {n}。',
    boxText: '第 {g} 宫的其他空格所在的行或列内已有 {n}，所以这一宫只有此处能填 {n}。',
    trialText: '依次试填 {x}，继续推演都会导致棋盘无解。排除后只剩下 {n}。',
    errorText: '这里填 {n} 会导致棋盘无解。先擦除这个数字，再继续推理。',
    storage: '当前只能在本标签页保留进度。'
  },
  'zh-TW': {
    brand: '山間遊戲', home: '遊戲大廳', title: '經典數獨', category: '邏輯推理',
    intro: '在九宮格中填入 1 至 9，讓每一橫列、直行和宮內的數字都不重複。', play: '開始遊戲', language: '語言', auto: '跟隨瀏覽器', theme: '主題',
    forest: '松林湖畔', coast: '蔚藍海岸', dusk: '落日餘暉', night: '靜謐月夜',
    help: '玩法說明', soundOn: '開啟音效', soundOff: '關閉音效',
    difficulty: '難度', easy: '簡單', medium: '中等', hard: '困難',
    ratings: '題目難度評分', time: '用時',
    jigsaw: '異形數獨', jigsawIntro: '沿著粗線找出不規則的宮。每一橫列、直行和宮內都要填入 1 至 9。',
    jigsawRules: '每一橫列、直行和粗線圍成的宮都要填入 1–9，數字不能重複。每宮有 9 個上下左右相連的格子。顏色可能重複，請以粗線為界。宮按首格從上到下、從左到右編號。',
    jigsawScoring: '三項數字是按固定順序解題時，唯一候選數、唯一位置和反證法的使用次數。簡單只用唯一候選數，中等還需尋找唯一位置，困難需用反證法排除候選數。',
    singlesCount: '唯一候選', hiddenCount: '唯一位置', trialsCount: '反證', region: '第 {g} 宮',
    seed: '種子 Seed', currentSeed: '目前種子', shuffle: '換一組',
    seedHelp: '輸入相同種子可重現同一題，難度會自動配對。',
    autoNotes: '一鍵草稿', autoHelp: '一鍵草稿會依目前的盤面重新標出所有空格的候選數。按一次復原即可恢復原來的草稿。',
    reset: '重設', restart: '重設本題', resetHelp: '保留題目和種子，清除已填數字、草稿、計時和復原記錄。確定重設嗎？',
    undo: '復原', erase: '擦除', notes: '草稿', hint: '提示', newGame: '新遊戲',
    pause: '暫停', paused: '遊戲已暫停', resume: '繼續遊戲', close: '關閉', cancel: '取消',
    start: '開始遊戲', confirm: '開始新遊戲將取代目前的進度。',
    rules: '在每一橫列、每一直行和每個 3×3 宮內填入 1–9，數字不能重複。數字鍵右下角的小數字表示尚需填入的個數。',
    pencil: '開啟草稿後，在空格中點選數字來標記或取消候選數。填對後會自動清除相關的草稿。按復原可回到上一步。',
    scoring: 'SE 看解題所需的最難技巧，HoDoKu 累計各步驟的分值。ratepuzzle 取 16 次求解的平均猜測深度，0 表示基礎推理即可解出。評分只與初始題目有關。',
    keys: '方向鍵移動 · 1–9 填數 · N 草稿 · H 提示 · Z 復原 · Delete 擦除 · 空白鍵暫停',
    won: '恭喜完成！', board: '數獨棋盤', blank: '空格', fixed: '已知數', left: '剩餘',
    at: '第 {r} 橫列，第 {c} 直行', fill: '填入 {n}', clear: '擦除錯誤',
    single: '唯一候選數', hidden: '唯一位置', trial: '反證法', error: '檢查這一步',
    singleText: '排除同一橫列、直行和宮中已有的數字後，這一格只剩下候選數 {n}。',
    rowText: '第 {g} 橫列的其他空格所在的直行或宮內已有 {n}，只有此處能填 {n}。',
    colText: '第 {g} 直行的其他空格所在的橫列或宮內已有 {n}，只有此處能填 {n}。',
    boxText: '第 {g} 宮的其他空格所在的橫列或直行內已有 {n}，只有此處能填 {n}。',
    trialText: '嘗試填入 {x}，繼續推演都會導致棋盤無解。排除後只剩下 {n}。',
    errorText: '這裡填 {n} 會導致棋盤無解。先擦除這個數字，再繼續推理。',
    storage: '目前只能在這個分頁保留進度。'
  },
  ja: {
    brand: '山のゲーム', home: 'ホーム', title: '数独', category: '論理パズル',
    intro: '各行、各列、各ブロックに 1 から 9 までの数字を一度ずつ入れましょう。', play: 'プレイする', language: '言語', auto: 'ブラウザに合わせる', theme: 'テーマ',
    forest: '松林の湖', coast: '青い海岸', dusk: '夕暮れ', night: '月夜',
    help: '遊び方', soundOn: '音をオン', soundOff: '音をオフ',
    difficulty: '難易度', easy: '初級', medium: '中級', hard: '上級',
    ratings: '問題の難易度評価', time: '時間',
    jigsaw: 'ジグソー数独', jigsawIntro: '太線で囲まれた不規則なブロックと各行、各列に 1 から 9 を一度ずつ入れましょう。',
    jigsawRules: '各行、各列、太線で囲まれた各ブロックに 1–9 を一度ずつ入れます。各ブロックは上下左右につながる 9 マスです。同じ色でも太線で区別し、最初のマスが現れる順に上から左から数えます。',
    jigsawScoring: '左から順に、固定の解法で使った唯一の候補、唯一の位置、背理法の回数です。初級は候補だけ、中級は位置も使い、上級では背理法も使います。',
    singlesCount: '候補', hiddenCount: '位置', trialsCount: '背理法', region: '第 {g} ブロック',
    seed: 'シード', currentSeed: '現在のシード', shuffle: '入れ替え',
    seedHelp: '同じシードを入力すると同じ問題と難易度になります。',
    autoNotes: '自動メモ', autoHelp: '自動メモは現在の盤面からすべての空きマスの候補を計算します。「戻す」を一度押せば以前のメモに戻ります。',
    reset: 'リセット', restart: '問題をリセット', resetHelp: '問題とシードを残し、入力した数字、メモ、時間、操作履歴を消去しますか？',
    undo: '戻す', erase: '消す', notes: 'メモ', hint: 'ヒント', newGame: '新しいゲーム',
    pause: '一時停止', paused: '一時停止中', resume: '再開', close: '閉じる', cancel: 'キャンセル',
    start: '開始する', confirm: '新しいゲームを始めると、現在の進行状況は失われます。',
    rules: '各行、各列、各 3×3 ブロックに 1–9 を一度ずつ入れます。キーの右下の数字は残りの個数です。',
    pencil: 'メモをオンにして候補を追加・削除します。正解すると同じ行、列、ブロックの該当するメモが消えます。「戻す」で元に戻せます。',
    scoring: 'SE は最も難しい手筋、HoDoKu は各手順の合計点、ratepuzzle は 16 回解いたときの仮定の平均深さを示します。0 は基本の推論で解けることを表します。評価はプレイ中に変化しません。',
    keys: '矢印で移動 · 1–9 入力 · N メモ · H ヒント · Z 戻す · Delete 消す · スペース 一時停止',
    won: 'クリア！', board: '数独の盤面', blank: '空きマス', fixed: '初期数字', left: '残り',
    at: '{r} 行 {c} 列', fill: '{n} を入力', clear: 'ミスを消す',
    single: '唯一の候補', hidden: '唯一の位置', trial: '背理法', error: 'このマスを確認',
    singleText: '同じ行、列、ブロックにある数字を除くと、候補は {n} だけです。',
    rowText: '{g} 行目の他の空きマスは列かブロックに {n} があるため、このマスだけに {n} が入ります。',
    colText: '{g} 列目の他の空きマスは行かブロックに {n} があるため、このマスだけに {n} が入ります。',
    boxText: '第 {g} ブロックの他の空きマスは行か列に {n} があるため、このマスだけに {n} が入ります。',
    trialText: '{x} を試すと、どの場合も解が存在しません。残る候補は {n} だけです。',
    errorText: 'ここに {n} を入れると解がなくなります。まずこの数字を消しましょう。',
    storage: 'このタブでのみ進行状況が保持されます。'
  }
};
