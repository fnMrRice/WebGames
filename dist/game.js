"use strict";
function isObject(x) {
    return typeof x === 'object' && x !== null;
}
const locales = ['zh-CN', 'zh-TW', 'en', 'ja'];
const languages = {
    'zh-CN': '简体中文', 'zh-TW': '繁體中文', en: 'English', ja: '日本語'
};
function detectLanguage(preferences) {
    for (const value of preferences) {
        const parts = value.toLowerCase().split('-');
        if (parts[0] === 'zh') {
            if (parts.includes('hans'))
                return 'zh-CN';
            return parts.some(p => ['hant', 'tw', 'hk', 'mo'].includes(p)) ? 'zh-TW' : 'zh-CN';
        }
        if (parts[0] === 'en' || parts[0] === 'ja')
            return parts[0];
    }
    return 'en';
}
const english = {
    brand: 'Logic Games', home: 'Home', title: 'Classic Sudoku', category: 'Logic puzzle',
    intro: 'Place the digits 1 to 9 so each appears just once in every row, column and box.', play: 'Play now', language: 'Language', auto: 'Browser default', theme: 'Theme',
    appearance: 'Appearance', modeAuto: 'System', modeLight: 'Light', modeDark: 'Dark', modeCustom: 'Custom',
    defaultColor: 'Default color', lightDefault: 'Light palette', darkDefault: 'Dark palette', customColor: 'Custom',
    customBg: 'Background', customSurface: 'Surface', customInk: 'Text', customAccent: 'Accent',
    customSelected: 'Highlight', customGrid: 'Grid lines', resetColors: 'Reset',
    sage: 'Sage', teal: 'Teal', ocean: 'Ocean', indigo: 'Indigo', rose: 'Rose', amber: 'Amber', slate: 'Slate',
    help: 'How to play', settings: 'Settings', soundOn: 'Turn sound on', soundOff: 'Mute sounds',
    vibration: 'Vibration', on: 'On', off: 'Off',
    difficulty: 'Difficulty', easy: 'Easy', medium: 'Medium', hard: 'Hard',
    records: 'Records', standings: 'Best times', clearWin: 'Clear', aidedWin: 'Assisted',
    recordSettings: 'Record settings', autoAssist: 'Count Auto notes as assistance',
    assistRule: 'Viewing a hint always counts as assistance. Manual notes are free. Changes apply to future uses in both Sudoku games. Undo preserves the assistance flag.',
    keepBest: 'Fastest times per board', saveRecords: 'Save settings',
    limitHelp: 'Choose 1–100. Lowering the limit permanently removes slower times from every board. Totals stay unchanged.',
    completed: '{n} wins', noWins: 'No wins in this category yet.', finishedOn: 'Date', rank: 'Rank',
    ratings: 'Puzzle ratings', time: 'Time',
    jigsaw: 'Jigsaw Sudoku', jigsawIntro: 'Follow the bold borders. Each irregular region needs all nine digits, just like each row and column.',
    jigsawRules: 'Fill each row, column and outlined region with 1–9 exactly once. Each region consists of nine edge-connected cells. Colors may repeat. Regions are numbered by their first cell in reading order.',
    jigsawScoring: 'Ratings use a fixed solver. Easy uses naked singles, Medium also uses hidden singles, and Hard adds trial steps. These counts stay fixed even if interactive hints find other methods.',
    singlesCount: 'Single', hiddenCount: 'Hidden', trialsCount: 'Trial', region: 'Region {g}',
    seed: 'Seed', currentSeed: 'Current seed', shuffle: 'Shuffle',
    seedHelp: 'Enter a seed to match its puzzle and difficulty.',
    autoNotes: 'Auto', autoHelp: 'Auto fills all empty cells with candidates allowed by the current grid. Undo restores your previous notes in one step.',
    reset: 'Reset', restart: 'Reset puzzle', resetHelp: 'Keep this puzzle and its seed. Clear all entries, notes, time and undo history?',
    undo: 'Undo', erase: 'Erase', notes: 'Notes', hint: 'Hint', newGame: 'New game',
    cellColor: 'Cell color', clearCellColor: 'Clear cell color', clearAllColors: 'Clear all',
    colorAmber: 'Yellow', colorBlue: 'Blue', colorPink: 'Pink', colorGreen: 'Green', colorPurple: 'Purple', colorOrange: 'Orange',
    pause: 'Pause', paused: 'Game paused', resume: 'Resume', close: 'Close', cancel: 'Cancel',
    start: 'Start game', confirm: 'Starting a new puzzle will replace your current progress.',
    rules: 'Fill every row, column and 3×3 box with the numbers 1–9 exactly once. Small numbers on the keypad show how many of each digit are left.',
    pencil: 'Use Notes to toggle candidates in an empty cell. Correct entries clear matching notes in the same row, column and box. Undo restores the previous step.',
    scoring: 'SE rates the hardest technique. HoDoKu sums the cost of the steps. ratepuzzle averages the guess depth over 16 runs. Zero means basic deductions suffice. Your moves never change these ratings.',
    keys: 'Arrow keys move · 1–9 enter · N notes · H hint · Z undo · Delete erase · Space pause',
    won: 'Puzzle complete!', board: 'Sudoku grid', blank: 'Empty', fixed: 'Given', left: 'left',
    at: 'Row {r}, column {c}', fill: 'Fill in {n}', clear: 'Clear mistake',
    single: 'Only candidate', hidden: 'Only position', trial: 'Elimination', error: 'Check this cell',
    singleText: 'Only {n} remains among the candidates for this cell.',
    rowText: 'In row {g}, only this cell still has {n} as a candidate.',
    colText: 'In column {g}, only this cell still has {n} as a candidate.',
    boxText: 'In region {g}, only this cell still has {n} as a candidate.',
    trialText: 'Trying {x} here leaves no complete solution. The only remaining candidate is {n}.',
    errorText: 'With {n} here the puzzle has no solution. Clear it before continuing.',
    storage: 'Progress can only be kept in this tab.',
    updateReady: 'A new version is available.',
    updateNow: 'Refresh',
    catAll: 'All', catNumbers: 'Numbers', catMines: 'Mines & Clues', catShading: 'Shading & Placement', catLoops: 'Loops & Paths',
    prevPage: 'Previous', nextPage: 'Next', pageOf: 'Page {p} / {n}',
    loadingGame: 'Loading game…', loadFailed: 'Failed to load game. Please refresh and try again.'
};
const messages = {
    en: english,
    'zh-CN': {
        brand: '逻辑游戏', home: '游戏大厅', title: '经典数独', category: '逻辑推理',
        intro: '在九宫格中填入 1 至 9，让每行、每列和每宫的数字都不重复。', play: '开始游戏', language: '语言', auto: '跟随浏览器', theme: '主题',
        appearance: '外观模式', modeAuto: '跟随系统', modeLight: '浅色', modeDark: '深色', modeCustom: '自定义',
        defaultColor: '默认颜色', lightDefault: '浅色默认色', darkDefault: '深色默认色', customColor: '自定义',
        customBg: '页面背景', customSurface: '面板表面', customInk: '文字颜色', customAccent: '强调色',
        customSelected: '选中高亮', customGrid: '棋盘线条', resetColors: '恢复默认',
        sage: '松绿', teal: '青碧', ocean: '海蓝', indigo: '靛紫', rose: '玫瑰', amber: '琥珀', slate: '石墨',
        help: '玩法说明', settings: '设置', soundOn: '开启音效', soundOff: '关闭音效',
        vibration: '震动模式', on: '已开启', off: '已关闭',
        difficulty: '难度', easy: '简单', medium: '中等', hard: '困难',
        records: '记录', standings: '通关记录', clearWin: 'Clear 通关', aidedWin: '辅助通关',
        recordSettings: '记录设置', autoAssist: '一键草稿计为辅助',
        assistRule: '查看提示一定计为辅助，手写草稿不计。设置对两种数独之后的一键草稿操作生效。撤回不会清除辅助标记。',
        keepBest: '每榜保留最快局数', saveRecords: '保存设置',
        limitHelp: '可填 1–100。调小后，各榜超出名额的记录将永久移除，累计通关次数不变。',
        completed: '累计通关 {n} 局', noWins: '这个分组还没有通关记录。', finishedOn: '完成日期', rank: '名次',
        ratings: '题目难度评分', time: '用时',
        jigsaw: '异形数独', jigsawIntro: '沿着粗线找出不规则的宫。每行、每列和每个宫都要填入 1 至 9。',
        jigsawRules: '每行、每列和每个粗线围成的宫都要填入 1–9，数字不能重复。每宫有 9 个上下左右相连的格子。颜色可能重复，请以粗线为界。宫按首格从上到下、从左到右编号。',
        jigsawScoring: '评分按固定顺序统计唯一候选数、唯一位置和反证的次数。评分时，简单只用唯一候选数，中等还用唯一位置，困难会用反证。游戏中的提示可用其他技巧，评分保持不变。',
        singlesCount: '唯一候选', hiddenCount: '唯一位置', trialsCount: '反证', region: '第 {g} 宫',
        seed: '种子 Seed', currentSeed: '当前种子', shuffle: '换一组',
        seedHelp: '输入相同种子可复现同一题，难度会自动匹配。',
        autoNotes: '一键草稿', autoHelp: '一键草稿会按当前棋盘重新标出所有空格的候选数。撤回一次即可恢复原来的草稿。',
        reset: '重置', restart: '重置本题', resetHelp: '保留题目和种子，清空已填数字、草稿、计时和撤回记录。确定重置吗？',
        undo: '撤回', erase: '擦除', notes: '草稿', hint: '提示', newGame: '新游戏',
        cellColor: '单元格填色', clearCellColor: '清除当前格颜色', clearAllColors: '清空颜色',
        colorAmber: '黄色', colorBlue: '蓝色', colorPink: '粉色', colorGreen: '绿色', colorPurple: '紫色', colorOrange: '橙色',
        pause: '暂停', paused: '游戏已暂停', resume: '继续游戏', close: '关闭', cancel: '取消',
        start: '开始游戏', confirm: '开始新游戏将替换当前进度。',
        rules: '在每一行、每一列和每个 3×3 宫内填入 1–9，数字不能重复。数字键右下角的小数字表示还需填入的个数。',
        pencil: '开启草稿后，在空格里点选数字来标记或取消候选数。填对后，同一行、列、宫中的相应草稿会自动清除。撤回可恢复上一步。',
        scoring: 'SE 看解题所需的最难技巧，HoDoKu 累计各步骤的分值。ratepuzzle 取 16 次求解的平均猜测深度，0 表示基础推理即可解出。评分只与初始题目有关。',
        keys: '方向键移动 · 1–9 填数 · N 草稿 · H 提示 · Z 撤回 · Delete 擦除 · 空格暂停',
        won: '恭喜完成！', board: '数独棋盘', blank: '空格', fixed: '已知数', left: '剩余',
        at: '第 {r} 行，第 {c} 列', fill: '填入 {n}', clear: '擦除错误',
        single: '唯一候选数', hidden: '唯一位置', trial: '反证法', error: '检查这一步',
        singleText: '这一格只剩下候选数 {n}。',
        rowText: '第 {g} 行只有这一格还保留候选数 {n}。',
        colText: '第 {g} 列只有这一格还保留候选数 {n}。',
        boxText: '第 {g} 宫只有这一格还保留候选数 {n}。',
        trialText: '依次试填 {x}，继续推演都会导致棋盘无解。排除后只剩下 {n}。',
        errorText: '这里填 {n} 会导致棋盘无解。先擦除这个数字，再继续推理。',
        storage: '当前只能在本标签页保留进度。',
        updateReady: '发现新版本，刷新即可更新。',
        updateNow: '立即刷新',
        catAll: '全部', catNumbers: '填数推理', catMines: '扫雷计数', catShading: '涂黑与放置', catLoops: '连线与回路',
        prevPage: '上一页', nextPage: '下一页', pageOf: '第 {p} / {n} 页',
        loadingGame: '正在加载游戏…', loadFailed: '游戏加载失败，请刷新重试。'
    },
    'zh-TW': {
        brand: '邏輯遊戲', home: '遊戲大廳', title: '經典數獨', category: '邏輯推理',
        intro: '在九宮格中填入 1 至 9，讓每一橫列、直行和宮內的數字都不重複。', play: '開始遊戲', language: '語言', auto: '跟隨瀏覽器', theme: '主題',
        appearance: '外觀模式', modeAuto: '跟隨系統', modeLight: '淺色', modeDark: '深色', modeCustom: '自訂',
        defaultColor: '預設顏色', lightDefault: '淺色預設色', darkDefault: '深色預設色', customColor: '自訂',
        customBg: '頁面背景', customSurface: '面板表面', customInk: '文字顏色', customAccent: '強調色',
        customSelected: '選取高亮', customGrid: '棋盤線條', resetColors: '重設預設',
        sage: '松綠', teal: '青碧', ocean: '海藍', indigo: '靛紫', rose: '玫瑰', amber: '琥珀', slate: '石墨',
        help: '玩法說明', settings: '設定', soundOn: '開啟音效', soundOff: '關閉音效',
        vibration: '震動模式', on: '已開啟', off: '已關閉',
        difficulty: '難度', easy: '簡單', medium: '中等', hard: '困難',
        records: '紀錄', standings: '通關紀錄', clearWin: 'Clear 通關', aidedWin: '輔助通關',
        recordSettings: '紀錄設定', autoAssist: '一鍵草稿計為輔助',
        assistRule: '查看提示一定計為輔助，手寫草稿不計。設定適用於兩種數獨之後的一鍵草稿操作。復原不會清除輔助標記。',
        keepBest: '每榜保留最快局數', saveRecords: '儲存設定',
        limitHelp: '可填 1–100。調小後，各榜超出名額的紀錄會永久移除，累計通關次數不變。',
        completed: '累計通關 {n} 局', noWins: '這個分組還沒有通關紀錄。', finishedOn: '完成日期', rank: '名次',
        ratings: '題目難度評分', time: '用時',
        jigsaw: '異形數獨', jigsawIntro: '沿著粗線找出不規則的宮。每一橫列、直行和宮內都要填入 1 至 9。',
        jigsawRules: '每一橫列、直行和粗線圍成的宮都要填入 1–9，數字不能重複。每宮有 9 個上下左右相連的格子。顏色可能重複，請以粗線為界。宮按首格從上到下、從左到右編號。',
        jigsawScoring: '評分按固定順序統計唯一候選數、唯一位置和反證的次數。評分時，簡單只用唯一候選數，中等還用唯一位置，困難會用反證。遊戲中的提示可用其他技巧，評分保持不變。',
        singlesCount: '唯一候選', hiddenCount: '唯一位置', trialsCount: '反證', region: '第 {g} 宮',
        seed: '種子 Seed', currentSeed: '目前種子', shuffle: '換一組',
        seedHelp: '輸入相同種子可重現同一題，難度會自動配對。',
        autoNotes: '一鍵草稿', autoHelp: '一鍵草稿會依目前的盤面重新標出所有空格的候選數。按一次復原即可恢復原來的草稿。',
        reset: '重設', restart: '重設本題', resetHelp: '保留題目和種子，清除已填數字、草稿、計時和復原記錄。確定重設嗎？',
        undo: '復原', erase: '擦除', notes: '草稿', hint: '提示', newGame: '新遊戲',
        cellColor: '儲存格填色', clearCellColor: '清除目前格顏色', clearAllColors: '清空顏色',
        colorAmber: '黃色', colorBlue: '藍色', colorPink: '粉色', colorGreen: '綠色', colorPurple: '紫色', colorOrange: '橙色',
        pause: '暫停', paused: '遊戲已暫停', resume: '繼續遊戲', close: '關閉', cancel: '取消',
        start: '開始遊戲', confirm: '開始新遊戲將取代目前的進度。',
        rules: '在每一橫列、每一直行和每個 3×3 宮內填入 1–9，數字不能重複。數字鍵右下角的小數字表示尚需填入的個數。',
        pencil: '開啟草稿後，在空格中點選數字來標記或取消候選數。填對後會自動清除相關的草稿。按復原可回到上一步。',
        scoring: 'SE 看解題所需的最難技巧，HoDoKu 累計各步驟的分值。ratepuzzle 取 16 次求解的平均猜測深度，0 表示基礎推理即可解出。評分只與初始題目有關。',
        keys: '方向鍵移動 · 1–9 填數 · N 草稿 · H 提示 · Z 復原 · Delete 擦除 · 空白鍵暫停',
        won: '恭喜完成！', board: '數獨棋盤', blank: '空格', fixed: '已知數', left: '剩餘',
        at: '第 {r} 橫列，第 {c} 直行', fill: '填入 {n}', clear: '擦除錯誤',
        single: '唯一候選數', hidden: '唯一位置', trial: '反證法', error: '檢查這一步',
        singleText: '這一格只剩下候選數 {n}。',
        rowText: '第 {g} 橫列只有這一格還保留候選數 {n}。',
        colText: '第 {g} 直行只有這一格還保留候選數 {n}。',
        boxText: '第 {g} 宮只有這一格還保留候選數 {n}。',
        trialText: '嘗試填入 {x}，繼續推演都會導致棋盤無解。排除後只剩下 {n}。',
        errorText: '這裡填 {n} 會導致棋盤無解。先擦除這個數字，再繼續推理。',
        storage: '目前只能在這個分頁保留進度。',
        updateReady: '發現新版本，重新整理即可更新。',
        updateNow: '立即重新整理',
        catAll: '全部', catNumbers: '填數推理', catMines: '掃雷計數', catShading: '塗黑與放置', catLoops: '連線與迴路',
        prevPage: '上一頁', nextPage: '下一頁', pageOf: '第 {p} / {n} 頁',
        loadingGame: '正在載入遊戲…', loadFailed: '遊戲載入失敗，請重新整理重試。'
    },
    ja: {
        brand: 'ロジックゲーム', home: 'ホーム', title: '数独', category: '論理パズル',
        intro: '各行、各列、各ブロックに 1 から 9 までの数字を一度ずつ入れましょう。', play: 'プレイする', language: '言語', auto: 'ブラウザに合わせる', theme: 'テーマ',
        appearance: '外観モード', modeAuto: 'システム', modeLight: 'ライト', modeDark: 'ダーク', modeCustom: 'カスタム',
        defaultColor: 'デフォルト色', lightDefault: 'ライトの配色', darkDefault: 'ダークの配色', customColor: 'カスタム',
        customBg: '背景', customSurface: 'パネル', customInk: '文字', customAccent: 'アクセント',
        customSelected: '選択ハイライト', customGrid: 'グリッド線', resetColors: 'リセット',
        sage: 'セージ', teal: 'ティール', ocean: 'オーシャン', indigo: 'インディゴ', rose: 'ローズ', amber: 'アンバー', slate: 'スレート',
        help: '遊び方', settings: '設定', soundOn: '音をオン', soundOff: '音をオフ',
        vibration: 'バイブレーション', on: 'オン', off: 'オフ',
        difficulty: '難易度', easy: '初級', medium: '中級', hard: '上級',
        records: '記録', standings: 'クリア記録', clearWin: 'クリア', aidedWin: 'アシストあり',
        recordSettings: '記録設定', autoAssist: '自動メモをアシストに含める',
        assistRule: 'ヒントの表示はアシストに含み、手動メモは含みません。設定は両方の数独で次の自動メモから有効です。操作を戻してもアシストの判定は残ります。',
        keepBest: '各部門の保存件数', saveRecords: '設定を保存',
        limitHelp: '1～100 件。件数を減らすと各部門で上限を超えた遅い記録が削除されます。累計回数は変わりません。',
        completed: '累計 {n} 回クリア', noWins: 'この部門の記録はまだありません。', finishedOn: '日付', rank: '順位',
        ratings: '問題の難易度評価', time: '時間',
        jigsaw: 'ジグソー数独', jigsawIntro: '太線で囲まれた不規則なブロックと各行、各列に 1 から 9 を一度ずつ入れましょう。',
        jigsawRules: '各行、各列、太線で囲まれた各ブロックに 1–9 を一度ずつ入れます。各ブロックは上下左右につながる 9 マスです。同じ色でも太線で区別し、最初のマスが現れる順に上から左から数えます。',
        jigsawScoring: '固定の手順で唯一の候補、唯一の位置、背理法の回数を数えます。初級は候補だけ、中級は位置も使い、上級では背理法も使います。ヒントで他の解き方を使っても評価は変わりません。',
        singlesCount: '候補', hiddenCount: '位置', trialsCount: '背理法', region: '第 {g} ブロック',
        seed: 'シード', currentSeed: '現在のシード', shuffle: '入れ替え',
        seedHelp: '同じシードを入力すると同じ問題と難易度になります。',
        autoNotes: '自動メモ', autoHelp: '自動メモは現在の盤面からすべての空きマスの候補を計算します。「戻す」を一度押せば以前のメモに戻ります。',
        reset: 'リセット', restart: '問題をリセット', resetHelp: '問題とシードを残し、入力した数字、メモ、時間、操作履歴を消去しますか？',
        undo: '戻す', erase: '消す', notes: 'メモ', hint: 'ヒント', newGame: '新しいゲーム',
        cellColor: 'マスの色分け', clearCellColor: 'このマスの色を消す', clearAllColors: '全消去',
        colorAmber: '黄', colorBlue: '青', colorPink: 'ピンク', colorGreen: '緑', colorPurple: '紫', colorOrange: 'オレンジ',
        pause: '一時停止', paused: '一時停止中', resume: '再開', close: '閉じる', cancel: 'キャンセル',
        start: '開始する', confirm: '新しいゲームを始めると、現在の進行状況は失われます。',
        rules: '各行、各列、各 3×3 ブロックに 1–9 を一度ずつ入れます。キーの右下の数字は残りの個数です。',
        pencil: 'メモをオンにして候補を追加・削除します。正解すると同じ行、列、ブロックの該当するメモが消えます。「戻す」で元に戻せます。',
        scoring: 'SE は最も難しい手筋、HoDoKu は各手順の合計点、ratepuzzle は 16 回解いたときの仮定の平均深さを示します。0 は基本の推論で解けることを表します。評価はプレイ中に変化しません。',
        keys: '矢印で移動 · 1–9 入力 · N メモ · H ヒント · Z 戻す · Delete 消す · スペース 一時停止',
        won: 'クリア！', board: '数独の盤面', blank: '空きマス', fixed: '初期数字', left: '残り',
        at: '{r} 行 {c} 列', fill: '{n} を入力', clear: 'ミスを消す',
        single: '唯一の候補', hidden: '唯一の位置', trial: '背理法', error: 'このマスを確認',
        singleText: 'このマスの候補は {n} だけです。',
        rowText: '{g} 行目で候補に {n} が残るのはここだけです。',
        colText: '{g} 列目で候補に {n} が残るのはここだけです。',
        boxText: '第 {g} ブロックで候補に {n} が残るのはここだけです。',
        trialText: '{x} を試すと、どの場合も解が存在しません。残る候補は {n} だけです。',
        errorText: 'ここに {n} を入れると解がなくなります。まずこの数字を消しましょう。',
        storage: 'このタブでのみ進行状況が保持されます。',
        updateReady: '新しいバージョンがあります。',
        updateNow: '更新する',
        catAll: 'すべて', catNumbers: '数字推理', catMines: '地雷・数え', catShading: '塗り・配置', catLoops: '線・ループ',
        prevPage: '前へ', nextPage: '次へ', pageOf: '{p} / {n} ページ',
        loadingGame: 'ゲームを読み込み中…', loadFailed: 'ゲームの読み込みに失敗しました。再読み込みしてください。'
    }
};
const themeModes = ['auto', 'light', 'dark', 'custom'];
const paletteIds = ['sage', 'teal', 'ocean', 'indigo', 'rose', 'amber', 'slate'];
const paletteHex = {
    sage: '#18765f',
    teal: '#0e7c86',
    ocean: '#2563eb',
    indigo: '#6d4aff',
    rose: '#c94662',
    amber: '#b86416',
    slate: '#475569',
};
const customColorKeys = ['bg', 'surface', 'ink', 'accent', 'selected', 'grid'];
const defaultCustomColors = {
    bg: '#f4f6f8',
    surface: '#ffffff',
    ink: '#1e293b',
    accent: '#2563eb',
    selected: '#bfdbfe',
    grid: '#334155',
};
const defaultTheme = {
    mode: 'auto',
    light: 'sage',
    dark: 'ocean',
    custom: { ...defaultCustomColors },
};
function isHexColor(value) {
    return /^#[0-9a-f]{6}$/i.test(value);
}
function isPaletteId(value) {
    return paletteIds.includes(value);
}
function normalizeThemeColor(value, fallback) {
    if (typeof value !== 'string')
        return fallback;
    const trimmed = value.trim().toLowerCase();
    if (isPaletteId(trimmed))
        return trimmed;
    if (isHexColor(trimmed))
        return trimmed;
    return fallback;
}
function resolveColorHex(color) {
    return isPaletteId(color) ? paletteHex[color] : isHexColor(color) ? color.toLowerCase() : paletteHex.sage;
}
function parseCustomColors(raw) {
    const result = { ...defaultCustomColors };
    if (!isObject(raw))
        return result;
    for (const key of customColorKeys) {
        const value = raw[key];
        if (typeof value === 'string' && isHexColor(value.trim())) {
            result[key] = value.trim().toLowerCase();
        }
    }
    return result;
}
function parseThemePrefs(raw) {
    if (!isObject(raw))
        return { ...defaultTheme, custom: { ...defaultCustomColors } };
    const hasNew = 'mode' in raw || 'light' in raw || 'dark' in raw || 'custom' in raw;
    if (hasNew) {
        const mode = themeModes.find(m => m === raw.mode) ?? defaultTheme.mode;
        return {
            mode,
            light: normalizeThemeColor(raw.light, defaultTheme.light),
            dark: normalizeThemeColor(raw.dark, defaultTheme.dark),
            custom: parseCustomColors(raw.custom),
        };
    }
    const custom = { ...defaultCustomColors };
    switch (raw.theme) {
        case 'coast': return { mode: 'auto', light: 'ocean', dark: 'ocean', custom };
        case 'dusk': return { mode: 'auto', light: 'rose', dark: 'rose', custom };
        case 'night': return { mode: 'dark', light: defaultTheme.light, dark: 'ocean', custom };
        default: return { ...defaultTheme, custom };
    }
}
function resolveThemeMode(mode, systemDark, custom) {
    if (mode === 'custom')
        return custom && luminance(custom.surface) < 0.28 ? 'dark' : 'light';
    return mode === 'auto' ? (systemDark ? 'dark' : 'light') : mode;
}
function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r, g, b) {
    const byte = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    return '#' + byte(r) + byte(g) + byte(b);
}
function rgbToHsl(r, g, b) {
    const rn = r / 255, gn = g / 255, bn = b / 255;
    const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
    const l = (max + min) / 2;
    if (max === min)
        return { h: 0, s: 0, l };
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h = 0;
    if (max === rn)
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn)
        h = (bn - rn) / d + 2;
    else
        h = (rn - gn) / d + 4;
    return { h: h * 60, s, l };
}
function hslToRgb(h, s, l) {
    const hn = ((h % 360) + 360) % 360;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (hn < 60)
        [r, g, b] = [c, x, 0];
    else if (hn < 120)
        [r, g, b] = [x, c, 0];
    else if (hn < 180)
        [r, g, b] = [0, c, x];
    else if (hn < 240)
        [r, g, b] = [0, x, c];
    else if (hn < 300)
        [r, g, b] = [x, 0, c];
    else
        [r, g, b] = [c, 0, x];
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}
function hslHex(h, s, l) {
    const [r, g, b] = hslToRgb(h, Math.max(0, Math.min(1, s)), Math.max(0, Math.min(1, l)));
    return rgbToHex(r, g, b);
}
function luminance(hex) {
    const [r, g, b] = hexToRgb(hex).map(v => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrastRatio(a, b) {
    const la = luminance(a), lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
function tuneLightness(h, s, startL, against, minRatio, step) {
    let l = startL;
    let hex = hslHex(h, s, l);
    for (let i = 0; i < 40 && contrastRatio(hex, against) < minRatio; i++) {
        l = Math.max(0.08, Math.min(0.94, l + step));
        hex = hslHex(h, s, l);
    }
    return hex;
}
function paletteTokens(color, mode) {
    const baseHex = resolveColorHex(color);
    const { h, s } = rgbToHsl(...hexToRgb(baseHex));
    const neutral = s < 0.08;
    const tintS = neutral ? 0.04 : Math.min(s, 0.75);
    if (mode === 'light') {
        const bg = hslHex(h, neutral ? 0.03 : Math.min(s * 0.35, 0.20), 0.96);
        const surface = '#ffffff';
        const accentS = neutral ? 0.08 : Math.max(0.32, Math.min(s, 0.78));
        const accent = tuneLightness(h, accentS, 0.38, surface, 4.8, -0.02);
        const deep = tuneLightness(h, accentS, 0.34, '#ffffff', 5.0, -0.02);
        const entry = tuneLightness(h, neutral ? 0.12 : Math.max(0.45, Math.min(s, 0.85)), 0.37, surface, 4.8, -0.02);
        return {
            '--bg': bg,
            '--surface': surface,
            '--border': hslHex(h, neutral ? 0.04 : Math.min(tintS * 0.32, 0.18), 0.88),
            '--ink': hslHex(h, neutral ? 0.06 : Math.min(tintS * 0.40, 0.26), 0.15),
            '--muted': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.25, 0.17), 0.42),
            '--accent': accent,
            '--deep': deep,
            '--entry': entry,
            '--wash': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.58, 0.42), 0.935),
            '--key': hslHex(h, neutral ? 0.04 : Math.min(tintS * 0.42, 0.30), 0.955),
            '--match': hslHex(h, neutral ? 0.06 : Math.min(tintS * 0.70, 0.52), 0.865),
            '--selected': hslHex(h, neutral ? 0.08 : Math.min(tintS * 0.78, 0.62), 0.785),
            '--grid': hslHex(h, neutral ? 0.06 : Math.min(tintS * 0.35, 0.24), 0.29),
            '--line': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.26, 0.19), 0.78),
            '--red': '#d14343',
            '--pink': '#fde8e8',
        };
    }
    const bg = hslHex(h, neutral ? 0.04 : Math.min(tintS * 0.32, 0.20), 0.095);
    const surface = hslHex(h, neutral ? 0.04 : Math.min(tintS * 0.30, 0.19), 0.14);
    const accentS = neutral ? 0.10 : Math.max(0.45, Math.min(s, 0.80));
    const accent = tuneLightness(h, accentS, 0.72, surface, 5.2, 0.02);
    const deep = tuneLightness(h, neutral ? 0.10 : Math.max(0.42, Math.min(s, 0.72)), 0.40, '#ffffff', 4.6, -0.02);
    const entry = tuneLightness(h, neutral ? 0.12 : Math.max(0.55, Math.min(s, 0.88)), 0.75, surface, 5.5, 0.02);
    return {
        '--bg': bg,
        '--surface': surface,
        '--border': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.28, 0.18), 0.23),
        '--ink': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.25, 0.16), 0.93),
        '--muted': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.22, 0.16), 0.67),
        '--accent': accent,
        '--deep': deep,
        '--entry': entry,
        '--wash': hslHex(h, neutral ? 0.06 : Math.min(tintS * 0.36, 0.24), 0.20),
        '--key': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.32, 0.22), 0.205),
        '--match': hslHex(h, neutral ? 0.08 : Math.min(tintS * 0.48, 0.34), 0.285),
        '--selected': hslHex(h, neutral ? 0.10 : Math.min(tintS * 0.58, 0.42), 0.355),
        '--grid': hslHex(h, neutral ? 0.06 : Math.min(tintS * 0.32, 0.24), 0.62),
        '--line': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.26, 0.19), 0.30),
        '--red': '#ff8b8b',
        '--pink': '#4a252c',
    };
}
function mixHex(a, b, weightB) {
    const [ar, ag, ab] = hexToRgb(a);
    const [br, bg, bb] = hexToRgb(b);
    const w = Math.max(0, Math.min(1, weightB));
    return rgbToHex(ar + (br - ar) * w, ag + (bg - ag) * w, ab + (bb - ab) * w);
}
function customTokens(custom) {
    const isDark = luminance(custom.surface) < 0.28;
    const { h, s, l } = rgbToHsl(...hexToRgb(custom.accent));
    const deep = contrastRatio(custom.accent, '#ffffff') >= 4.2
        ? custom.accent
        : tuneLightness(h, Math.max(s, 0.2), Math.min(l, 0.42), '#ffffff', 4.5, -0.02);
    const bgSurfaceClose = contrastRatio(custom.bg, custom.surface) < 1.08;
    const key = bgSurfaceClose
        ? mixHex(custom.surface, custom.ink, isDark ? 0.08 : 0.05)
        : mixHex(custom.bg, custom.surface, isDark ? 0.35 : 0.45);
    return {
        '--bg': custom.bg,
        '--surface': custom.surface,
        '--border': mixHex(custom.grid, custom.surface, isDark ? 0.72 : 0.80),
        '--ink': custom.ink,
        '--muted': mixHex(custom.ink, custom.surface, 0.38),
        '--accent': custom.accent,
        '--deep': deep,
        '--entry': custom.accent,
        '--wash': mixHex(custom.selected, custom.surface, 0.66),
        '--key': key,
        '--match': mixHex(custom.selected, custom.surface, 0.34),
        '--selected': custom.selected,
        '--grid': custom.grid,
        '--line': mixHex(custom.grid, custom.surface, isDark ? 0.58 : 0.65),
        '--red': isDark ? '#ff8b8b' : '#d14343',
        '--pink': isDark ? '#4a252c' : '#fde8e8',
    };
}
function applyTheme(prefs, systemDark) {
    const mode = resolveThemeMode(prefs.mode, systemDark, prefs.custom);
    const tokens = prefs.mode === 'custom'
        ? customTokens(prefs.custom)
        : paletteTokens(prefs[mode], mode);
    document.body.dataset.mode = mode;
    document.documentElement.style.colorScheme = mode;
    for (const [key, value] of Object.entries(tokens)) {
        document.body.style.setProperty(key, value);
    }
    return mode;
}
const GAME_CATEGORIES = ['all', 'numbers', 'mines', 'shading', 'loops'];
const LOBBY_PAGE_SIZE = 6;
function filterCatalog(entries, category) {
    return category === 'all' ? entries : entries.filter(e => e.category === category);
}
function paginateCatalog(items, page, pageSize = LOBBY_PAGE_SIZE) {
    const totalItems = items.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const safePage = Math.max(1, Math.min(totalPages, Math.floor(page)));
    const start = (safePage - 1) * pageSize;
    return {
        items: items.slice(start, start + pageSize),
        page: safePage,
        totalPages,
        totalItems,
    };
}
function hasSavedProgress(key, check) {
    try {
        const text = localStorage.getItem('mountain.' + key);
        if (!text)
            return false;
        const raw = JSON.parse(text);
        return isObject(raw) && check(raw);
    }
    catch {
        return false;
    }
}
function catalogSvgPreview(inner) {
    const wrap = document.createElement('div');
    wrap.className = 'pz-preview-wrap';
    wrap.innerHTML = `<svg viewBox="0 0 120 120" class="pz-preview" aria-hidden="true">${inner}</svg>`;
    return wrap;
}
function createCatalog() {
    const sudokuResumable = (key) => () => hasSavedProgress(key, raw => raw.started === true && raw.won !== true);
    const puzzleResumable = (key, arrayKey) => () => hasSavedProgress(key, raw => {
        const g = raw.game;
        if (!isObject(g))
            return false;
        const arr = g[arrayKey];
        return Array.isArray(arr) && arr.some(v => typeof v === 'number' && v !== 0);
    });
    return [
        {
            id: 'sudoku',
            view: 'sudoku',
            category: 'numbers',
            bundle: 'sudoku',
            scripts: ['dist/games/sudoku.js'],
            styles: [],
            titles: { 'zh-CN': '经典数独', 'zh-TW': '經典數獨', en: 'Classic Sudoku', ja: '数独' },
            resumable: sudokuResumable('sudoku.v1'),
            preview: () => catalogSvgPreview(`
        <rect x="8" y="8" width="104" height="104" rx="10" fill="var(--surface)" stroke="var(--grid)" stroke-width="2.4"/>
        <path d="M42.7 8v104M77.3 8v104M8 42.7h104M8 77.3h104" stroke="var(--grid)" stroke-width="2"/>
        <path d="M25.3 8v104M60 8v104M94.7 8v104M8 25.3h104M8 60h104M8 94.7h104" stroke="var(--line)" stroke-width="0.9"/>
        <rect x="42.7" y="42.7" width="17.3" height="17.3" fill="var(--selected)"/>
        <g font-family="system-ui,sans-serif" font-size="11" font-weight="700" text-anchor="middle" fill="var(--ink)">
          <text x="16.7" y="20">5</text><text x="34" y="20">3</text><text x="68.7" y="20">7</text>
          <text x="16.7" y="37">6</text><text x="51.3" y="37">1</text><text x="68.7" y="37">9</text>
          <text x="34" y="55">9</text><text x="51.3" y="55" fill="var(--accent)">5</text><text x="103" y="55">6</text>
          <text x="16.7" y="72">8</text><text x="68.7" y="72">6</text><text x="103" y="72">3</text>
          <text x="51.3" y="90">8</text><text x="86" y="90">2</text><text x="103" y="106">9</text>
        </g>
      `),
        },
        {
            id: 'jigsaw',
            view: 'sudoku',
            category: 'numbers',
            bundle: 'sudoku',
            scripts: ['dist/games/sudoku.js'],
            styles: [],
            titles: { 'zh-CN': '异形数独', 'zh-TW': '異形數獨', en: 'Jigsaw Sudoku', ja: 'ジグソー数独' },
            resumable: sudokuResumable('jigsaw.v1'),
            preview: () => catalogSvgPreview(`
        <rect x="8" y="8" width="104" height="104" rx="10" fill="var(--surface)" stroke="var(--grid)" stroke-width="2.4"/>
        <path d="M8 8h52v26H34v26H8z" fill="var(--wash)"/>
        <path d="M60 8h52v52H86V34H60z" fill="var(--match)" opacity="0.6"/>
        <path d="M8 60h52v52H8z" fill="var(--match)" opacity="0.45"/>
        <path d="M60 60h52v52H60z" fill="var(--wash)" opacity="0.8"/>
        <path d="M60 8v26H34v26H8 M60 34h26v26h26 M60 60v52" fill="none" stroke="var(--grid)" stroke-width="2.4"/>
        <g font-family="system-ui,sans-serif" font-size="13" font-weight="700" text-anchor="middle" fill="var(--ink)">
          <text x="21" y="26">4</text><text x="47" y="26">7</text><text x="98" y="26">2</text>
          <text x="73" y="52" fill="var(--accent)">9</text><text x="21" y="78">1</text>
          <text x="47" y="102">8</text><text x="98" y="102">5</text>
        </g>
      `),
        },
        {
            id: 'mines',
            view: 'mines',
            category: 'mines',
            bundle: 'mines',
            scripts: ['dist/games/mines.js'],
            styles: ['mines.css'],
            titles: { 'zh-CN': '无猜扫雷', 'zh-TW': '無猜掃雷', en: 'Minesweeper', ja: 'マインスイーパー' },
            resumable: () => hasSavedProgress('mines.v1', raw => raw.state === 'playing'),
            preview: () => catalogSvgPreview(`
        <rect x="8" y="8" width="104" height="104" rx="10" fill="var(--surface)" stroke="var(--line)" stroke-width="2"/>
        <rect x="10" y="10" width="25" height="25" fill="var(--key)"/><rect x="35" y="10" width="25" height="25" fill="var(--key)"/>
        <rect x="10" y="35" width="25" height="25" fill="var(--key)"/><rect x="85" y="85" width="25" height="25" fill="var(--key)"/>
        <path d="M35 10v100M60 10v100M85 10v100M10 35h100M10 60h100M10 85h100" stroke="var(--line)" stroke-width="1.2"/>
        <path d="M22 16v13M22 16l9 3.5-9 3.5z" fill="#f76145" stroke="#d84934" stroke-width="1.4"/>
        <g font-family="system-ui,sans-serif" font-size="14" font-weight="800" text-anchor="middle">
          <text x="72.5" y="27" fill="#2563eb">1</text>
          <text x="47.5" y="52" fill="#16a34a">2</text>
          <text x="72.5" y="52" fill="#2563eb">1</text>
          <text x="47.5" y="77" fill="#dc2626">3</text>
          <text x="72.5" y="77" fill="#16a34a">2</text>
        </g>
        <circle cx="97.5" cy="97.5" r="6" fill="var(--ink)"/>
      `),
        },
        {
            id: 'hexcells',
            view: 'hexcells',
            category: 'mines',
            bundle: 'hexcells',
            scripts: ['dist/games/hexcells.js'],
            styles: ['hexcells.css'],
            titles: { 'zh-CN': '蜂巢扫雷', 'zh-TW': '蜂巢掃雷', en: 'Hexcells', ja: 'ヘックスセルズ' },
            resumable: () => hasSavedProgress('hexcells.v1', raw => {
                const g = raw.game;
                return isObject(g) && Array.isArray(g.revealed) && g.revealed.length > 0 && g.won !== true;
            }),
            preview: () => {
                const R = 19, r = 17.4, s3 = Math.sqrt(3);
                const poly = (cx, cy, rad) => Array.from({ length: 6 }, (_, i) => {
                    const a = (Math.PI / 3) * i;
                    return (cx + rad * Math.cos(a)).toFixed(1) + ',' + (cy + rad * Math.sin(a)).toFixed(1);
                }).join(' ');
                const cells = [
                    { q: 0, r: 0, fill: '#34434b', stroke: '#243036', text: '{3}' },
                    { q: 0, r: -1, fill: '#f0a524', stroke: '#c78110' },
                    { q: 1, r: -1, fill: '#189ee6', stroke: '#0d7bb8' },
                    { q: 1, r: 0, fill: '#189ee6', stroke: '#0d7bb8', text: '2', flower: true },
                    { q: 0, r: 1, fill: '#189ee6', stroke: '#0d7bb8' },
                    { q: -1, r: 1, fill: '#f0a524', stroke: '#c78110' },
                    { q: -1, r: 0, fill: '#34434b', stroke: '#243036', text: '1' },
                ];
                const parts = cells.map(c => {
                    const cx = 60 + R * 1.5 * c.q;
                    const cy = 60 + R * s3 * (c.r + c.q / 2);
                    let out = `<polygon points="${poly(cx, cy, r)}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.8" stroke-linejoin="round"/>`;
                    if (c.flower) {
                        out += `<polygon points="${poly(cx, cy, r - 3.6)}" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="1.2" stroke-dasharray="2.5 2"/>`;
                    }
                    if (c.text) {
                        const fs = c.text.length > 1 ? 10.5 : 12;
                        out += `<text x="${cx.toFixed(1)}" y="${(cy + 0.5).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="${fs}" font-weight="700" fill="#ffffff" font-family="system-ui,sans-serif">${c.text}</text>`;
                    }
                    return out;
                });
                return catalogSvgPreview(parts.join(''));
            },
        },
        {
            id: 'nonogram',
            view: 'nonogram',
            category: 'shading',
            bundle: 'nonogram',
            scripts: ['dist/games/nonogram.js'],
            styles: ['nonogram.css'],
            titles: { 'zh-CN': '黑白数织', 'zh-TW': '黑白數織', en: 'Nonogram', ja: 'ノノグラム' },
            resumable: () => hasSavedProgress('nonogram.mono.v1', raw => {
                const g = raw.game;
                return isObject(g) && Array.isArray(g.cells) && g.cells.some(c => c !== 0);
            }),
            preview: () => catalogSvgPreview(`
        <rect x="26" y="26" width="84" height="84" rx="8" fill="var(--surface)" stroke="var(--line)" stroke-width="2"/>
        <g fill="var(--ink)">
          <rect x="44" y="30" width="14" height="14" rx="2"/><rect x="76" y="30" width="14" height="14" rx="2"/>
          <rect x="30" y="46" width="14" height="14" rx="2"/><rect x="44" y="46" width="14" height="14" rx="2"/><rect x="60" y="46" width="14" height="14" rx="2"/><rect x="76" y="46" width="14" height="14" rx="2"/><rect x="92" y="46" width="14" height="14" rx="2"/>
          <rect x="30" y="62" width="14" height="14" rx="2"/><rect x="44" y="62" width="14" height="14" rx="2"/><rect x="60" y="62" width="14" height="14" rx="2"/><rect x="76" y="62" width="14" height="14" rx="2"/><rect x="92" y="62" width="14" height="14" rx="2"/>
          <rect x="44" y="78" width="14" height="14" rx="2"/><rect x="60" y="78" width="14" height="14" rx="2"/><rect x="76" y="78" width="14" height="14" rx="2"/>
          <rect x="60" y="94" width="14" height="14" rx="2"/>
        </g>
        <g font-size="10" font-weight="700" fill="var(--muted)" text-anchor="middle" font-family="system-ui,sans-serif">
          <text x="51" y="20">3</text><text x="67" y="20">4</text><text x="83" y="20">3</text>
          <text x="16" y="56">5</text><text x="16" y="72">5</text><text x="16" y="88">3</text>
        </g>
      `),
        },
        {
            id: 'nonogram-color',
            view: 'nonogram',
            category: 'shading',
            bundle: 'nonogram',
            scripts: ['dist/games/nonogram.js'],
            styles: ['nonogram.css'],
            titles: { 'zh-CN': '彩色数织', 'zh-TW': '彩色數織', en: 'Color Nonogram', ja: 'カラーノノグラム' },
            resumable: () => hasSavedProgress('nonogram.color.v1', raw => {
                const g = raw.game;
                return isObject(g) && Array.isArray(g.cells) && g.cells.some(c => c !== 0);
            }),
            preview: () => catalogSvgPreview(`
        <rect x="26" y="26" width="84" height="84" rx="8" fill="var(--surface)" stroke="var(--line)" stroke-width="2"/>
        <rect x="44" y="30" width="14" height="14" rx="2" fill="#e5484d"/><rect x="76" y="30" width="14" height="14" rx="2" fill="#e5484d"/>
        <rect x="30" y="46" width="76" height="14" rx="2" fill="#e5484d"/>
        <rect x="30" y="62" width="76" height="14" rx="2" fill="#f5c418"/>
        <rect x="44" y="78" width="46" height="14" rx="2" fill="#2b7de9"/>
        <rect x="60" y="94" width="14" height="14" rx="2" fill="#8e4ec6"/>
        <g font-size="10" font-weight="700" text-anchor="middle" font-family="system-ui,sans-serif">
          <text x="16" y="56" fill="#e5484d">5</text><text x="16" y="72" fill="#d99b00">5</text><text x="16" y="88" fill="#2b7de9">3</text>
        </g>
      `),
        },
        {
            id: 'lightup',
            view: 'puzzleView',
            category: 'shading',
            bundle: 'lightup',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/lightup.js'],
            styles: ['puzzles.css'],
            titles: { 'zh-CN': '点灯', 'zh-TW': '點燈', en: 'Light Up', ja: 'ライトアップ' },
            resumable: puzzleResumable('puzzle.lightup.v1', 'marks'),
            preview: () => catalogSvgPreview(`
        <rect x="0" y="0" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
        <rect x="30" y="0" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
        <rect x="60" y="0" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
        <rect x="90" y="0" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
        <rect x="0" y="30" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
        <rect x="0" y="60" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
        <rect x="60" y="60" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
        <rect x="90" y="60" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
        <rect x="30" y="30" width="30" height="30" fill="#25323d"/>
        <rect x="90" y="90" width="30" height="30" fill="#25323d"/>
        <text x="45" y="51" text-anchor="middle" font-size="18" font-weight="700" fill="#f8fafc">2</text>
        <text x="105" y="111" text-anchor="middle" font-size="18" font-weight="700" fill="#f8fafc">1</text>
        <circle cx="15" cy="15" r="8.5" fill="#f5b82e" stroke="#b45309" stroke-width="1.6"/>
        <circle cx="75" cy="75" r="8.5" fill="#f5b82e" stroke="#b45309" stroke-width="1.6"/>
        <path d="M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120" stroke="var(--line)" stroke-width="1.4"/>
      `),
        },
        {
            id: 'tents',
            view: 'puzzleView',
            category: 'shading',
            bundle: 'tents',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/tents.js'],
            styles: ['puzzles.css'],
            titles: { 'zh-CN': '帐篷与树', 'zh-TW': '帳篷與樹', en: 'Tents', ja: 'テントと木' },
            resumable: puzzleResumable('puzzle.tents.v1', 'marks'),
            preview: () => catalogSvgPreview(`
        <text x="43" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">1</text>
        <text x="69" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">0</text>
        <text x="95" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">1</text>
        <text x="19" y="45" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">1</text>
        <text x="19" y="71" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">0</text>
        <text x="19" y="97" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">1</text>
        <rect x="30" y="28" width="78" height="78" rx="6" fill="var(--surface)" stroke="var(--line)" stroke-width="2"/>
        <rect x="30" y="54" width="26" height="26" fill="rgba(46,139,87,0.16)"/>
        <rect x="56" y="28" width="26" height="26" fill="rgba(46,139,87,0.16)"/>
        <path d="M56 28v78M82 28v78M30 54h78M30 80h78" stroke="var(--line)" stroke-width="1.2"/>
        <polygon points="43,33 52,49 34,49" fill="#e06d3b"/>
        <polygon points="69,59 78,74 60,74" fill="#2e8b57"/>
        <polygon points="95,85 104,101 86,101" fill="#e06d3b"/>
        <polygon points="69,85 78,100 60,100" fill="#2e8b57"/>
      `),
        },
        {
            id: 'loopy',
            view: 'puzzleView',
            category: 'loops',
            bundle: 'loopy',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/loopy.js'],
            styles: ['puzzles.css'],
            titles: { 'zh-CN': '数回', 'zh-TW': '數回', en: 'Loopy', ja: 'ルーピー' },
            resumable: puzzleResumable('puzzle.loopy.v1', 'edges'),
            preview: () => catalogSvgPreview(`
        <path d="M20 20h80v80H20z M46.7 20v80 M73.3 20v80 M20 46.7h80 M20 73.3h80" stroke="var(--line)" stroke-width="1.2" stroke-dasharray="2 3" fill="none"/>
        <path d="M20 20 L73.3 20 L73.3 46.7 L100 46.7 L100 100 L46.7 100 L46.7 73.3 L20 73.3 Z" fill="none" stroke="var(--accent)" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>
        <text x="33.3" y="39" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">2</text>
        <text x="60" y="39" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">2</text>
        <text x="86.7" y="66" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">2</text>
        <text x="60" y="92" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">2</text>
        <text x="86.7" y="39" text-anchor="middle" font-size="15" font-weight="700" fill="var(--muted)">1</text>
        <g fill="var(--ink)">
          <circle cx="20" cy="20" r="3"/><circle cx="46.7" cy="20" r="3"/><circle cx="73.3" cy="20" r="3"/><circle cx="100" cy="20" r="3"/>
          <circle cx="20" cy="46.7" r="3"/><circle cx="46.7" cy="46.7" r="3"/><circle cx="73.3" cy="46.7" r="3"/><circle cx="100" cy="46.7" r="3"/>
          <circle cx="20" cy="73.3" r="3"/><circle cx="46.7" cy="73.3" r="3"/><circle cx="73.3" cy="73.3" r="3"/><circle cx="100" cy="73.3" r="3"/>
          <circle cx="20" cy="100" r="3"/><circle cx="46.7" cy="100" r="3"/><circle cx="73.3" cy="100" r="3"/><circle cx="100" cy="100" r="3"/>
        </g>
      `),
        },
        {
            id: 'bridges',
            view: 'puzzleView',
            category: 'loops',
            bundle: 'bridges',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/bridges.js'],
            styles: ['puzzles.css'],
            titles: { 'zh-CN': '数桥', 'zh-TW': '數橋', en: 'Bridges', ja: 'ブリッジ' },
            resumable: puzzleResumable('puzzle.bridges.v1', 'bridges'),
            preview: () => catalogSvgPreview(`
        <line x1="28" y1="28" x2="92" y2="28" stroke="var(--accent)" stroke-width="2.8"/>
        <line x1="28" y1="35" x2="92" y2="35" stroke="var(--accent)" stroke-width="2.8"/>
        <line x1="28" y1="31.5" x2="28" y2="88.5" stroke="var(--accent)" stroke-width="3.2"/>
        <line x1="92" y1="31.5" x2="92" y2="88.5" stroke="var(--accent)" stroke-width="3.2"/>
        <line x1="28" y1="88.5" x2="92" y2="88.5" stroke="var(--accent)" stroke-width="3.2"/>
        <circle cx="28" cy="31.5" r="14.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.4"/>
        <circle cx="92" cy="31.5" r="14.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.4"/>
        <circle cx="28" cy="88.5" r="14.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.4"/>
        <circle cx="92" cy="88.5" r="14.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.4"/>
        <text x="28" y="37" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">3</text>
        <text x="92" y="37" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">3</text>
        <text x="28" y="94" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">2</text>
        <text x="92" y="94" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">2</text>
      `),
        },
        {
            id: 'towers',
            view: 'puzzleView',
            category: 'numbers',
            bundle: 'towers',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/towers.js'],
            styles: ['puzzles.css'],
            titles: { 'zh-CN': '摩天大楼', 'zh-TW': '摩天大樓', en: 'Towers', ja: 'ビルディング' },
            resumable: puzzleResumable('puzzle.towers.v1', 'values'),
            preview: () => catalogSvgPreview(`
        <g font-size="11" font-weight="700" text-anchor="middle" fill="var(--muted)" font-family="system-ui,sans-serif">
          <text x="40" y="18">2</text><text x="60" y="18">1</text><text x="80" y="18">3</text>
          <text x="18" y="44">2</text><text x="18" y="64">3</text><text x="18" y="84">1</text>
          <text x="102" y="44">2</text><text x="102" y="84">2</text>
        </g>
        <rect x="28" y="26" width="64" height="64" rx="5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2"/>
        <path d="M49.3 26v64M70.7 26v64M28 47.3h64M28 68.7h64" stroke="var(--line)" stroke-width="1.2"/>
        <g font-size="15" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
          <text x="38.7" y="42">2</text><text x="60" y="42" fill="var(--accent)">3</text><text x="81.3" y="42">1</text>
          <text x="38.7" y="63">1</text><text x="60" y="63">2</text><text x="81.3" y="63">3</text>
          <text x="38.7" y="85">3</text><text x="60" y="85">1</text><text x="81.3" y="85">2</text>
        </g>
      `),
        },
        {
            id: 'unequal',
            view: 'puzzleView',
            category: 'numbers',
            bundle: 'unequal',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/unequal.js'],
            styles: ['puzzles.css'],
            titles: { 'zh-CN': '不等号', 'zh-TW': '不等號', en: 'Unequal', ja: '不等号パズル' },
            resumable: puzzleResumable('puzzle.unequal.v1', 'values'),
            preview: () => catalogSvgPreview(`
        <g fill="var(--surface)" stroke="var(--line)" stroke-width="1.8">
          <rect x="12" y="12" width="26" height="26" rx="5"/><rect x="47" y="12" width="26" height="26" rx="5"/><rect x="82" y="12" width="26" height="26" rx="5"/>
          <rect x="12" y="47" width="26" height="26" rx="5"/><rect x="47" y="47" width="26" height="26" rx="5"/><rect x="82" y="47" width="26" height="26" rx="5"/>
          <rect x="12" y="82" width="26" height="26" rx="5"/><rect x="47" y="82" width="26" height="26" rx="5"/><rect x="82" y="82" width="26" height="26" rx="5"/>
        </g>
        <g fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M40 21l4 4-4 4"/><path d="M79 21l-4 4 4 4"/><path d="M21 41l4 4 4-4"/><path d="M56 79l4-4 4 4"/>
        </g>
        <g font-size="14" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
          <text x="25" y="30">3</text><text x="60" y="30" fill="var(--accent)">1</text><text x="95" y="30">2</text>
          <text x="60" y="65">3</text><text x="95" y="100">1</text>
        </g>
      `),
        },
        {
            id: 'calcudoku',
            view: 'puzzleView',
            category: 'numbers',
            bundle: 'calcudoku',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/calcudoku.js'],
            styles: ['puzzles.css'],
            titles: { 'zh-CN': '算术数独', 'zh-TW': '算術數獨', en: 'Calcudoku', ja: '計算数独' },
            resumable: puzzleResumable('puzzle.calcudoku.v1', 'values'),
            preview: () => catalogSvgPreview(`
        <rect x="0" y="0" width="80" height="40" fill="var(--wash)" opacity="0.5"/>
        <rect x="80" y="0" width="40" height="80" fill="var(--match)" opacity="0.45"/>
        <rect x="0" y="40" width="40" height="80" fill="var(--match)" opacity="0.45"/>
        <rect x="40" y="80" width="80" height="40" fill="var(--wash)" opacity="0.5"/>
        <path d="M40 0v120M80 0v120M0 40h120M0 80h120" stroke="var(--line)" stroke-width="1"/>
        <path d="M80 0v80H40V40H0 M40 40v80 M40 80h80" fill="none" stroke="var(--ink)" stroke-width="2.8"/>
        <g font-size="11" font-weight="700" fill="var(--accent)" font-family="system-ui,sans-serif">
          <text x="6" y="14">5+</text><text x="86" y="14">6×</text><text x="6" y="54">1−</text><text x="46" y="54">2</text><text x="46" y="94">3+</text>
        </g>
        <g font-size="17" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
          <text x="20" y="32">2</text><text x="60" y="32">3</text><text x="100" y="32">1</text>
          <text x="60" y="72">2</text>
        </g>
      `),
        },
        {
            id: 'unruly',
            view: 'puzzleView',
            category: 'numbers',
            bundle: 'unruly',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/unruly.js'],
            styles: ['puzzles.css'],
            titles: { 'zh-CN': '01 填数', 'zh-TW': '01 填數', en: 'Unruly', ja: '01 パズル' },
            resumable: puzzleResumable('puzzle.unruly.v1', 'tiles'),
            preview: () => catalogSvgPreview(`
        <rect x="4" y="4" width="26" height="26" rx="5" fill="#25323d"/><rect x="34" y="4" width="26" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/>
        <rect x="64" y="4" width="26" height="26" rx="5" fill="#25323d"/><rect x="94" y="4" width="22" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/>
        <rect x="4" y="34" width="26" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/><rect x="34" y="34" width="26" height="26" rx="5" fill="#25323d"/>
        <rect x="64" y="34" width="26" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/><rect x="94" y="34" width="22" height="26" rx="5" fill="#25323d"/>
        <rect x="4" y="64" width="26" height="26" rx="5" fill="#25323d"/><rect x="34" y="64" width="26" height="26" rx="5" fill="#25323d"/>
        <rect x="64" y="64" width="26" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/><rect x="94" y="64" width="22" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/>
        <rect x="4" y="94" width="26" height="22" rx="5" fill="#f3efe4" stroke="var(--line)"/><rect x="34" y="94" width="26" height="22" rx="5" fill="#f3efe4" stroke="var(--line)"/>
        <rect x="64" y="94" width="26" height="22" rx="5" fill="#25323d"/><rect x="94" y="94" width="22" height="22" rx="5" fill="#25323d"/>
        <circle cx="17" cy="17" r="3" fill="rgba(255,255,255,0.65)"/><circle cx="47" cy="47" r="3" fill="rgba(255,255,255,0.65)"/>
        <circle cx="77" cy="47" r="3" fill="rgba(37,50,61,0.5)"/>
      `),
        },
    ];
}
function adjacentCells(i) {
    const neighbors = [];
    if (i >= 9)
        neighbors.push(i - 9);
    if (i < 72)
        neighbors.push(i + 9);
    if (i % 9)
        neighbors.push(i - 1);
    if (i % 9 !== 8)
        neighbors.push(i + 1);
    return neighbors;
}
function connectedRegion(cells) {
    if (cells.length !== 9)
        return false;
    const pending = new Set(cells);
    const stack = [cells[0]];
    while (stack.length) {
        const i = stack.pop();
        if (pending.delete(i))
            stack.push(...adjacentCells(i));
    }
    return pending.size === 0;
}
// Each digit in a region map is the zero-based region of one row-major cell.
function createSudoku(regions) {
    const indices = Array.from({ length: 81 }, (_, i) => i);
    const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const row = (i) => Math.floor(i / 9);
    const col = (i) => i % 9;
    if (regions !== undefined && !/^[0-8]{81}$/.test(regions))
        throw new Error('Invalid region map');
    const box = regions === undefined
        ? (i) => Math.floor(row(i) / 3) * 3 + Math.floor(col(i) / 3)
        : (i) => Number(regions[i]);
    const units = [row, col, box].flatMap(fn => digits.map(n => indices.filter(i => fn(i) === n - 1)));
    if (!units.slice(18).every(connectedRegion))
        throw new Error('Expected nine connected regions of nine cells');
    const groups = indices.map(i => [row(i), 9 + col(i), 18 + box(i)]);
    const peers = indices.map(i => [...new Set(groups[i].flatMap(g => units[g]))].filter(j => i !== j));
    const bits = Array.from({ length: 1024 }, (_, mask) => digits.filter(n => mask & (1 << n)));
    function shuffle(list) {
        for (let i = list.length - 1; i > 0; --i) {
            const j = Math.floor(Math.random() * (i + 1));
            [list[i], list[j]] = [list[j], list[i]];
        }
        return list;
    }
    // Stop at two solutions for uniqueness checks, or one for generation/proofs.
    function search(values, limit = 2, random = false, maxVisits = Infinity) {
        const grid = values.slice(), used = Array(27).fill(0);
        let count = 0, solution;
        for (const i of indices) {
            if (!grid[i])
                continue;
            const bit = 1 << grid[i];
            for (const g of groups[i]) {
                if (used[g] & bit)
                    return { count: 0, solution: undefined };
                used[g] |= bit;
            }
        }
        function visit() {
            if (--maxVisits < 0)
                throw new RangeError('Search budget exceeded');
            let index = -1, options;
            for (const i of indices) {
                if (grid[i])
                    continue;
                const [r, c, b] = groups[i];
                const choices = bits[1022 & ~(used[r] | used[c] | used[b])];
                if (!choices.length)
                    return;
                if (!options || choices.length < options.length) {
                    index = i;
                    options = choices;
                    if (choices.length === 1)
                        break;
                }
            }
            if (!options) {
                if (count === 0)
                    solution = grid.filter((n) => n !== 0);
                count++;
                return;
            }
            const [r, c, b] = groups[index];
            for (const n of random ? shuffle(options.slice()) : options) {
                const bit = 1 << n;
                grid[index] = n;
                used[r] |= bit;
                used[c] |= bit;
                used[b] |= bit;
                visit();
                grid[index] = 0;
                used[r] ^= bit;
                used[c] ^= bit;
                used[b] ^= bit;
                if (count >= limit)
                    return;
            }
        }
        visit();
        return { count, solution };
    }
    function candidateMask(grid, i) {
        if (grid[i])
            return 0;
        let mask = 1022;
        for (const j of peers[i])
            mask &= ~(1 << grid[j]);
        return mask;
    }
    function candidates(grid, i) {
        return bits[candidateMask(grid, i)];
    }
    // Two parallel strong links share a baseline. Since at most one base can
    // be true, a cell seeing both roofs cannot contain their digit.
    function skyscraper(possible) {
        for (const n of digits) {
            const allows = (i) => possible[i].includes(n);
            for (const axis of ['row', 'col']) {
                const cross = axis === 'row' ? col : row;
                const offset = axis === 'row' ? 0 : 9;
                const pairs = units.slice(offset, offset + 9)
                    .map(unit => unit.filter(allows)).filter(pair => pair.length === 2);
                for (const [index, first] of pairs.entries()) {
                    for (const second of pairs.slice(index + 1)) {
                        const a = first.find(i => second.some(j => cross(j) === cross(i)));
                        if (a === undefined)
                            continue;
                        const b = second.find(j => cross(j) === cross(a));
                        const x = first.find(i => i !== a);
                        const y = second.find(i => i !== b);
                        if (cross(x) === cross(y))
                            continue; // A rectangle, not a skyscraper.
                        const targets = peers[x].filter(i => i !== a && i !== b && allows(i) && peers[y].includes(i));
                        if (targets.length)
                            return { type: 'skyscraper', n, axis, bases: [a, b], roofs: [x, y], targets };
                    }
                }
            }
        }
        return null;
    }
    function placements(grid, solution, selected, possible) {
        const order = [selected, ...indices.filter(i => i !== selected)];
        const error = order.find(i => grid[i] && grid[i] !== solution[i]);
        if (error !== undefined)
            return [{ i: error, n: grid[error], type: 'error' }];
        const found = new Map();
        for (const i of order) {
            if (possible[i].length === 1) {
                found.set('single', { i, n: possible[i][0], type: 'single' });
                break;
            }
        }
        for (const i of order) {
            for (const n of possible[i]) {
                for (const g of groups[i]) {
                    const type = g < 9 ? 'row' : g < 18 ? 'col' : 'box';
                    if (!found.has(type) && units[g].every(j => j === i || !possible[j].includes(n))) {
                        found.set(type, { i, n, type, group: g % 9 + 1 });
                    }
                }
            }
        }
        return [...found.values()];
    }
    function trialHint(grid, solution, selected, possible) {
        const empty = [selected, ...indices.filter(i => i !== selected)].filter(i => !grid[i]);
        if (!empty.length)
            return null;
        // When singles run out, prove which candidate can lead to a full grid.
        const i = empty.sort((a, b) => possible[a].length - possible[b].length)[0];
        const rejected = possible[i].filter(n => {
            const trial = grid.slice();
            trial[i] = n;
            return !search(trial, 1).count;
        });
        return { i, type: 'trial', n: solution[i], rejected };
    }
    // Preserve the placement-only model used for the original bank ratings.
    function hint(grid, solution, selected) {
        const possible = indices.map(i => candidates(grid, i));
        return placements(grid, solution, selected, possible)[0] ?? trialHint(grid, solution, selected, possible);
    }
    return { shuffle, search, hint, placements, trialHint, units, skyscraper, candidates, candidateMask, peers, row, col, box, digits, bits };
}
const Sudoku = createSudoku();
// Generated by tools/build-bank.ts. Clues, SE, HoDoKu, ratepuzzle.
const bank = [
    ["500007000080601005469830210010002030706594108050100060075018492200406050000200003", 1.2, 168, 0],
    ["065703209809100400230890010000008700028974650006500000010089045002005106503607920", 1.2, 160, 0],
    ["000510290001400005020370106607953400050607010003184507302041050100009700046035000", 1.2, 164, 0],
    ["009400507057020084803050010030200450680040073074003060020080301410030790305004800", 1.2, 168, 0],
    ["418000007700600258250030194800000012040283070690000003527060041384001006900000835", 1.2, 160, 0],
    ["304052080806000004200080507947305800000894000005607493401070005500000109090560308", 1.2, 168, 0],
    ["003005276251097000600380001160074030400526007070130062700059003000740528325800700", 1.2, 152, 0],
    ["802005007009132058405800200390027800106000702008510096007001503580793600200400901", 1.2, 156, 0],
    ["009012007405000602270960501030000900962405718001000060104097056306000109700650200", 1.2, 164, 0],
    ["401000000950273040020050036705602190302194507069507402670020010010748029000000704", 1.2, 152, 0],
    ["300000605710063009560209701620708003030000050400301068903607012200810094801000006", 1.2, 164, 0],
    ["000024805010805290000906734021469080000000000090138450854701000039602040102540000", 1.2, 164, 0],
    ["160070035300600109894530602048096000050010080000850420703089564409005007510040098", 1.2, 152, 0],
    ["820459006076032400405700200080904017007020300540103020004007901001290830900341062", 1.2, 152, 0],
    ["001968050300450009059023406900015040020000010010740005803570260500091003070386500", 1.2, 164, 0],
    ["510460200306109540004302006230600070750040081060007052600904100043701805002086034", 1.2, 152, 0],
    ["040507800007001050581439070000218503035090180809356000050872961090100700008903040", 1.2, 152, 0],
    ["501473609000100804020605107000938206090000010607241000302706040809004000406852301", 1.2, 156, 0],
    ["163025748080700906000386010900010800600070004004090001050432000306007080241860357", 1.2, 160, 0],
    ["542006701700420605006710000304800000020341070000009403000083100108057009205100867", 1.2, 168, 0],
    ["984007050010003000700090018427960501300070006601025784270080005000200070040700823", 1.2, 168, 0],
    ["003060040200070536064000802070048601809206407506910020907000180685090004020080900", 1.2, 164, 0],
    ["080000370650800020204760850508100003016932540300004607023097405060001032075000060", 1.2, 160, 0],
    ["040009001600251804120304060403020715000000000281090603050407096307918002900500080", 1.2, 164, 0],
    ["410200753000603140007504009103000007004321900900000305600802500038107000271009038", 1.2, 168, 0],
    ["702401350140000208003060007020807090387695124010204080600040500209000046058706901", 1.2, 152, 0],
    ["387006000400082000021704803603025100000679000005430206802503470000260008000100632", 1.2, 168, 0],
    ["170685023850072006206194078000009000007020900000400000920817304400950017710246059", 1.2, 152, 0],
    ["468030295300240800910856700609400010000010000020007908006194082004073009193020476", 1.2, 152, 0],
    ["075900000001203650204856001369712000400080006000364927700428509042605100000007480", 1.2, 152, 0],
    ["271049003090060710056007004012674000408000609000983240100700490089030050500190326", 1.2, 156, 0],
    ["167803000390500480000270316950068200003000800006320094274051000018004052000702641", 1.2, 156, 0],
    ["709020036600709020280600497000057308500408001807190000458002019060905002970060503", 1.2, 156, 0],
    ["064259010007016809150380000570040001480000065300060074000091032903820600020634190", 1.2, 156, 0],
    ["120050000000610475007890602000548069980060024760329000408075200372086000000030097", 1.2, 160, 0],
    ["700952400209000510805143097002000060506421809090000100650839701087000605001675008", 1.2, 152, 0],
    ["003520706716040000290000430907203150048050360032604908071000049000070613304096200", 1.2, 152, 0],
    ["280597601090010000004060509950100030100843007040009068801030400000020080609784015", 1.2, 168, 0],
    ["080040007600879030093016000130760008278030695400028013000680250020451009300090080", 1.2, 160, 0],
    ["640002380023600597000050620000090830908020105061080000094030000582007910076500048", 1.2, 168, 0],
    ["802043010600587304040009500006201470200906005013408200005300040409815007030760902", 1.2, 156, 0],
    ["439701800810003724002060190300070001001030500600050008068010400127900086003607912", 1.2, 160, 0],
    ["020836000684005039531900000000062310160374092043180000000003978390400651000791020", 1.2, 152, 0],
    ["613200070009106304040800016790080630000631000036020085380007060901302800020008143", 1.2, 160, 0],
    ["000610000106800074005249301903500000527408196000002405708126900460005802000084000", 1.2, 164, 0],
    ["259604701000735402000002508000806300030090040002503000508300000304259000901408653", 1.2, 168, 0],
    ["042000076601280000050400030200904718800625004493108002020003080000046103380000650", 1.2, 168, 0],
    ["000650041201900050094000762010504297005030800976801030157000480080003105340085000", 1.2, 160, 0],
    ["400870050810062430002450090900008004054296780600700005060047500041680072030025006", 1.2, 160, 0],
    ["074210800910080500036054200700060980081030450093040002008470690007090028009025140", 1.2, 160, 0],
    ["091025074035894000402007009920000680000040000073000045500600408000918520260450790", 1.2, 168, 0],
    ["080927406230050000709400500600700280978642315012005009006004703000070068807563040", 1.2, 152, 0],
    ["015029600002700590070460020000513046403090701950674000090056030086007400007140260", 1.2, 160, 0],
    ["008004203370502040100630809500400000804256307000008004405069001010705068706100900", 1.2, 168, 0],
    ["008070300170304906604900027307008009081569270200700508920006701805107032006020400", 1.2, 152, 0],
    ["689703020102050000047000109020037001071945280800120040203000690000090502050201378", 1.2, 160, 0],
    ["040870390078009002306001857700035980000060000069780003482500609900600120017098030", 1.2, 160, 0],
    ["043080050061700023059600810027001098080090030910800760036002580570008340090050270", 1.2, 160, 0],
    ["080629010510780090009000002108007500903518407004900801800000200040072056090364070", 1.2, 168, 0],
    ["080607200001952708000310409830470500590060027006023084608095000103784600005106040", 1.2, 152, 0],
    ["510000702720003064394207500062009000130000097000500240001604359640900021209000076", 1.2, 164, 0],
    ["000387094004069070009040003648013050205794608070850421800070900090420300460931000", 1.2, 152, 0],
    ["000000004024308170071524006010402903098153640403809010900645230046201750100000000", 1.2, 152, 0],
    ["090650000040809607368004001000300089019427530730008000500900172903102060000085090", 1.2, 168, 0],
    ["007928016060030780501040209600079000390102047000380005809060401076090050240715900", 1.2, 156, 0],
    ["900108623260935000008200009001090007450010096800070100500001900000483015142709008", 1.2, 168, 0],
    ["614802000230190068089067003308009000100000009000700602400370820750028041000504796", 1.2, 164, 0],
    ["479006500002007034306142009090053000017000950000970060700389106960700200001200397", 1.2, 164, 0],
    ["690200075700108306008706204910670030006080400040021069403802900109407002280005043", 1.2, 152, 0],
    ["614890000800703160037016005705039600003000500006250307500980730091502006000061952", 1.2, 156, 0],
    ["510924630003000014260300050001297500009586100005431900040009021150000400098142065", 2, 152, 0],
    ["400690003380201000106305400041000075030174060870000210008903602000402058200068001", 1.2, 168, 0],
    ["010385060520100973060002050600000207180607034702000001090500040375006019040971020", 1.2, 164, 0],
    ["307120060409000031651800002070340150804010203035069040200005984590000607040081305", 1.2, 152, 0],
    ["100503000730109450005400810350690702901000605407058031076005100019806074000907008", 1.2, 156, 0],
    ["040632578306500410208010000035080000021357690000020850000070309013005207792863040", 1.2, 152, 0],
    ["576000234090043865000620709005008076007000300910400500401082000729510080368000152", 1.2, 156, 0],
    ["180900005020081306073000809300608050960503087050102003205000630406320090700009021", 1.2, 164, 0],
    ["520160400000007536067395000000009163300706002816200000000671980675900000001032047", 1.2, 164, 0],
    ["002500000080207469309008021050900674840672053796005010930100705527804030000003800", 1.2, 152, 0],
    ["700015608000804100198003040800490056070601080960038002080100235009507000402380001", 1.2, 164, 0],
    ["000270090740009138609083000008700021095842370270001400000930207381600054020015000", 1.2, 160, 0],
    ["004910802900450001130870000843000007090381020200000385000049068500037009409028100", 1.2, 248, 0],
    ["600000000070018409010064057125986034040307010780421695430670020207130040000000003", 1.2, 156, 0],
    ["900500100048030009072008540317005206009603700206700834021400360800050910005007002", 1.2, 164, 0],
    ["420009180590210640013060050060005239100020006972600010040050320081046095057800061", 1.2, 152, 0],
    ["080019403000030002070602500607028305052764190908350706004106050700040000501870060", 1.2, 160, 0],
    ["010700200000104078604820095060285410800906002095471080780012504130508000002007030", 1.2, 156, 0],
    ["060010000020360000035807010900205461256143798184609005040701950000036080000050020", 1.2, 160, 0],
    ["079104000180602570060008109024070000036401720000060940301800090047905081000306450", 1.2, 164, 0],
    ["000092008402170000359800000920680031800931005170025069000009682000058904700260000", 1.2, 168, 0],
    ["005024860704008000618090274800006000409030705000400009246070598000500407057840100", 1.2, 168, 0],
    ["509048020070105096060093800706510008003080600800036407007350060650209080010860509", 1.2, 160, 0],
    ["081020730593700008000380009720106080000453000040208051100067000200001863064030190", 1.2, 168, 0],
    ["650308904000270000032060807760090205001020300304050019203080790000032000806709032", 1.2, 168, 0],
    ["891000735050031094700050010920000400065070180003000072040060007510240060672000941", 1.2, 168, 0],
    ["059800310107090000000102940690274800430905072005683094013408000000030501072001480", 1.2, 156, 0],
    ["050210900203009050190000236025001879037090420819700560564000092080900705001052080", 1.2, 152, 0],
    ["592100630010900720000254019400300000930647052000002008280715000041006090056009281", 1.2, 160, 0],
    ["020010000768004021001200503089500102075103490304002870107009600890400217000060080", 1.2, 164, 0],
    ["008050060050076309603200040009060005400000002500020600040002106706190020010040900", 1.5, 216, 0],
    ["009000000300104008004620710005001802000245000902300600051098300800406005000000100", 1.5, 200, 0],
    ["001002500370000120020100807986000750050060010043000689805004070017000048009700200", 1.2, 184, 0],
    ["900205000020000050037081000890306205302040801701908046000850960040000080000702004", 1.2, 204, 0],
    ["001056008090000320000430060009003082006508700780600100020049000065000040100260800", 1.2, 316, 0],
    ["050600003390024000278903400600002000040598020000400005004205367000370084100006050", 1.2, 184, 0],
    ["000080920094107800810000000009008060360259084050600200000000012001706430032040000", 4.2, 902, 1.1875],
    ["000700000400000702030006908508301040302070509070605301601800020705000003000004000", 1.2, 270, 0],
    ["600900370000170900000603028005060700320704085007030600410506000003087000072009004", 1.2, 188, 0],
    ["000000102078009004001060030000795400024638790003241000030010200900300610605000000", 1.5, 192, 0],
    ["000005810970000352800900074008500090000461000020003500460008005587000026032700000", 1.2, 192, 0],
    ["000516940594080001600090050069000000800934007000000190020050008900040526057862000", 1.5, 334, 0],
    ["003904002000127800800000400507000901010405060406000205008000006001549000700308100", 1.2, 296, 0],
    ["789000251005190070400700090010200300060000040002004060050003006040015700398000415", 1.2, 188, 0],
    ["610000805530102097000803000000000041940080023270000000000709000350608019409000076", 2, 192, 0],
    ["305640097060008200082039050008000000790020036000000700070280360006400020520063408", 1.2, 184, 0],
    ["010036020830009700206580000008000000623090478000000200000013907009800062060940080", 1.5, 192, 0],
    ["002345000380600004640008023809500000000812000000006708590400012100003079000189500", 1.2, 184, 0],
    ["061000084000070230002840007600708009080293060900504001800031600016080000530000140", 1.2, 184, 0],
    ["780040000090003080601002000900021008403705602800360004000200507040600030000030061", 1.5, 206, 0],
    ["200409000001280769000067040605190080000000000030048605050970000964021300000804006", 1.2, 188, 0],
    ["009830004000000006000947080070000002946128375500000060020614000600000000400083600", 4.2, 1120, 1.75],
    ["401900020000460030000720600015040270608010405094050180002096000050084000030002908", 1.5, 184, 0],
    ["060204310004009082700000940080010000903607104000090030091000003350100400048905060", 1.2, 188, 0],
    ["007080040000045000510300070650010700402070605001060032040007061000450000060020400", 1.5, 270, 0],
    ["000000200903000080600080005801092500590736012002810403400020007080000109009000000", 1.5, 200, 0],
    ["060000209002700300000200804080430007650102098100089030408001000006007900501000080", 1.7, 296, 0],
    ["200700000000069004309821006002080430800000002036090700500938107100450000000007005", 1.5, 196, 0],
    ["003009004064003020907600010010902006002365400400108030050007102040200560200500700", 1.2, 184, 0],
    ["050003026000546003009001500000005087140729065760800000003400600400652000510300040", 1.2, 184, 0],
    ["137004082000139040090700600040080500050000060009060030001006050080341000320800194", 1.2, 188, 0],
    ["007500000080000001006207590600009850825000917079800006094105600300000040000006200", 1.5, 316, 0],
    ["500270080043018050000060301007000020129050843080000100204090000050380410010042005", 1.2, 184, 0],
    ["194008000000200048025130900617050004000000000400010396009062850230001000000700432", 1.2, 188, 0],
    ["740000002500004601000109745000400060807205904050008000325706000908300006400000053", 1.2, 188, 0],
    ["000001532108000006600307010000035260090104080083290000020503004900000703345700000", 1.2, 188, 0],
    ["100300700047000830006200000070623941000704000314598060000002400069000520001005008", 1.5, 198, 0],
    ["020073000500600007100000035000708063417000298360902000230000009700006002000290010", 1.5, 306, 0],
    ["000045000903087100078031000001370008060812040800069700000120430004790802000450000", 1.2, 184, 0],
    ["900400507830010900060000400003600059090357060250004300009000010002040095605001002", 1.2, 242, 0],
    ["518604002030800500200000000002000713003010800154000200000000008001008070900405321", 1.5, 340, 0],
    ["350000047001007500000060309700001900423070156009300008607080000005600700190000083", 1.5, 282, 0],
    ["600587000500300000720009350903060085006000400250010607087400069000008003000951008", 1.2, 238, 0],
    ["200410600001000007600725400094003080000679000060800520006134005400000900008062004", 1.2, 192, 0],
    ["026105090000000001091006054003057060005803100080460700630500920900000000050309470", 1.2, 198, 0],
    ["028907030090300020403852000084000050900000002030000870000179305070005090050603280", 1.5, 188, 0],
    ["000000010008004200004062759052007090716090842040200670365170900007500300090000000", 1.2, 184, 0],
    ["708010009090003700506089010002800003000176000100002800020940306009600070600030908", 1.2, 242, 0],
    ["402100000070625000000087002190000080780301024050000013500970000000254070000006305", 1.2, 196, 0],
    ["000470000070003005308002600800049003940735021500210009009300506100800070000051000", 1.2, 192, 0],
    ["002030040080409200134087050000000020200301006090000000040520317005803060010070500", 1.2, 196, 0],
    ["100308004080120600509760000905040000800000007000070502000053106001089030300407008", 1.5, 196, 0],
    ["000002008004000030007035001070900062546070819930001040400380700080000100600400000", 1.2, 210, 0],
    ["000000209000096307300520840006004573400000002738200400067039004203750000901000000", 1.2, 188, 0],
    ["057609800000700050160000027020870009000060000800034060530000048040006000008401370", 4.2, 840, 1.5625],
    ["010903060900000000370064001087032006050000030200490180500380029000000003030609010", 1.5, 226, 0],
    ["000007540600428007402050030800005200096000370003900001020080703300294008089700000", 1.2, 218, 0],
    ["000005040800301009000000120009830002706452901500019600071000000900104003080600000", 1.5, 240, 0],
    ["106708300700000000204059000803591060500030001060287405000840109000000006008602703", 1.2, 184, 0],
    ["000000002308720009009004685072000094900000008840000360196400800200018406500000000", 7.1, 896, 1.375],
    ["000870000700000010500026903476035002300714005100680437807240006030000001000068000", 1.2, 184, 0],
    ["970005010052000790000700400500020080827010346010070002005007000081000560090600074", 4.2, 442, 1.25],
    ["006070093540000700010080056000300004490108037200007000750040060002000045160050200", 1.5, 196, 0],
    ["060103052020050800504200306000029008009040700400870000206008507005060080980405060", 1.2, 314, 0],
    ["000210506061004732020060400630000000100000008000000097008050070359800260206031000", 1.5, 206, 0],
    ["409130020023804000650070000005000040308915602060000500000090034000407950090023807", 1.2, 224, 0],
    ["028000610146003000050180290002004000000278000000600300093065080000700435075000920", 1.2, 192, 0],
    ["600000980004005003058007012000070090030918020010040000590200640100700200062000001", 1.2, 200, 0],
    ["900000070070600852560870490000018000004207100000530000091065087385004010020000005", 1.2, 228, 0],
    ["200300008008200057004869100000090006000185000700020000009538700350002800800001002", 1.5, 310, 0],
    ["900007800080340500104000002210070000058463120000010056500000401003089070001700003", 1.5, 192, 0],
    ["001940580506300000040000200008004021012857630630200800005000010000006402084091300", 1.2, 184, 0],
    ["095860107010000002004590000060300200108605704007009080000014600900000030601053420", 1.2, 188, 0],
    ["005004208008060700460830001500001400200070005001900007100059082006080100809400500", 1.2, 212, 0],
    ["100078005007060048000002900540020017019000530830050094008600000620090400400280009", 1.2, 188, 0],
    ["005804000400310060080050043910500700802000301003009025340090050090035004000701900", 1.2, 308, 0],
    ["800072030005900000260305480081007503000040000704100890023804061000009300070630004", 1.2, 184, 0],
    ["000061093070300002008000010006023908900040007205970600030000500600002070490630000", 1.2, 200, 0],
    ["000001800050427960007850000043106009000000000900305740000042500079638020006500000", 1.2, 196, 0],
    ["006001000000086045050079008640100070070030010080007053500460020130750000000900500", 1.5, 290, 0],
    ["520410300030000098700680150000004060001876200070900000093065001210000030007041025", 1.2, 184, 0],
    ["900317850100009000607000000050800902026935740409006080000000209000100004091724008", 1.2, 184, 0],
    ["006781003013400768870000000042000500100060004005000370000000095469003820500697400", 1.2, 184, 0],
    ["000694700009370180700010005100089570000000000058130009500020007076041900001753000", 1.5, 348, 0],
    ["005028930000300800930050004003080071090604080870010200700060092006007000089140700", 1.5, 188, 0],
    ["176280000000050960503001000631000080087000540050000716000800405045030000000045178", 1.2, 188, 0],
    ["100008020000160008089350006900006010801000604060700009600091470200047000010800002", 1.5, 276, 0],
    ["762500049040200000103400006074000500300040007005000190400006902000004060890002451", 1.5, 342, 0],
    ["009067500003410000701008060260080000035020740000040025040800107000094600006170400", 1.5, 272, 0],
    ["800000970900700600002961300000310000057486190000075000004693200008007009019000006", 1.5, 212, 0],
    ["000006070600007580000108463150003020900652001070800095864205000097400006030700000", 1.2, 224, 0],
    ["000007030304108002060000900009052480050030010023890500006000020500406107080200000", 1.5, 200, 0],
    ["045007063803001070600305000960500040000030000030004018000703001010400907450800230", 1.5, 192, 0],
    ["709030000806410020000006007280000705067583240305000089100300000030058104000090302", 1.2, 184, 0],
    ["409358007005009000036007001003780000700000003000034500100800790000500200900271306", 1.5, 296, 0],
    ["006809003000060780100003900042000009790601025500000670007100002024070000900302800", 1.2, 216, 0],
    ["520040900300510200000000073007806032010030050650102400960000000002085001004090025", 1.5, 192, 0],
    ["814007090900005007600040030008054000001060400000130700080070004400800009070400381", 1.5, 400, 0],
    ["671800090080002003092760001260090080000000000050070029800037940500600030030001675", 1.2, 188, 0],
    ["090200006060010305008560002007020008400080007500040600900076100106050080800002060", 1.2, 200, 0],
    ["009018000016000000300207409504120006000645000900073104803906001000000970000780300", 1.5, 192, 0],
    ["037400000504800010680005900006004001070060080200100300005700032020003109000002560", 1.5, 200, 0],
    ["061002043000006079700000000006520704970408015504019200000000006690800000420600930", 1.2, 268, 0],
    ["030005408054310090806020010900000756000000000781000002010060204070041560609700080", 1.2, 188, 0],
    ["079800060080005007230460001007089050000070000010540200300098015700300020060002380", 1.2, 262, 0],
    ["070301006200590003003047010034000020100405009090000180040750900300082007500904060", 1.2, 188, 0],
    ["020300940510000823900700000093200056800070002760004180000003001185000094046005070", 1.2, 184, 0],
    ["000630802050000970000972501000000694000703000125000000902167000078000010504028000", 1.2, 196, 0],
    ["000001053050800004947000012300504270004000300079203006460000937800002060730600000", 1.5, 258, 0],
    ["020006010043001007001287406700310900000090000008062001409125300100800690080600020", 1.2, 184, 0],
    ["400503020000400086302070409590100000020000060000008092704080605950007000010605007", 1.2, 196, 0],
    ["087100060001080004000560201060700019070040030540006020403071000800050700090008140", 1.2, 192, 0],
    ["760951004004080700000000080950470060200090003040028071070000000006040500300265047", 1.2, 202, 0],
    ["270300400386009000000206080000060007750090043900040000020704000000900874007001092", 1.2, 360, 0],
    ["810000350700180400093500000006809003500000007400205900000001630007054001065000024", 1.2, 206, 0],
    ["035000029490005003206030000300040201007000300801090007000010805100200076560000910", 1.5, 196, 0],
    ["000502704500060010009000200000075986081000340956430000003000400090010007807906000", 1.2, 196, 0],
    ["000040510300100200170005000000538760000416000081927000000800053008001002062070000", 1.2, 360, 0],
    ["001700508700300040890040200010070050049010730070090080004050017080007005907002800", 1.5, 192, 0],
    ["806009400050070000200408070000105034300060002940702000010206007000040080007800205", 1.5, 220, 0],
    ["000910000007420160090000082700840005908501604100032008420000070019056200000094000", 1.2, 188, 0],
    ["706012000000009030912400070080300009305000207100005060090001326050900000000640901", 1.2, 256, 0],
    ["003190600109065020000800709400000072000080000690000004807006000020940507006072400", 1.2, 200, 0],
    ["030090704006040800748600000020059000015070490000860020000005247002030900907010030", 1.2, 192, 0],
    ["500030600003007000100268000300800740704602308059003002000185007000700900001090006", 1.2, 196, 0],
    ["080000000704100809900820107601000308400359001305000204206034005509001706000000010", 1.2, 184, 0],
    ["061090040007000905080420600203900500170030028006004301002019050604000100010040760", 1.2, 184, 0],
    ["000004238086020010402000560090705000003000600000806090048000109060010380319200000", 1.2, 286, 0],
    ["000060702500340901000080004900006410000918000025700009200090000801072006709050000", 2.5, 320, 1.375],
    ["020000634060002900095046000006290008700000006900063500000430720004100060379000010", 1.2, 286, 0],
    ["018050600050093000000201000030000160980000052062000030000705000000380040001040320", 1.5, 262, 0],
    ["000020000726000008100908000030014005508000107200350090000209006600000743000060000", 2, 282, 0],
    ["700000300000826000000000820607500280092080750054007603049000000000379000001000008", 1.7, 248, 0],
    ["000053207002000109080000540009307000010080050000504900094000020806000700105630000", 2.5, 478, 1.625],
    ["400006090000120000605074000109000005308702109700000403000260801000095000080300007", 1.2, 224, 0],
    ["000800320002190000500000048204070000061000270000030406720000004000017900048005000", 1.2, 322, 0],
    ["120000000000050408008000027002507800800406005003902100290000500401070000000000046", 1.5, 322, 0],
    ["400000076002067100000004502093005000000320000000600840200700000004190700570000009", 7.2, 2616, 1.9375],
    ["048200050000000600200507000400000000067000590010000004100403087804000000020008063", 2.3, 350, 0],
    ["049720030106500080003100000010000400004090600008000070000005800090004301060013940", 2, 678, 1.875],
    ["000000601020010800710003050008025000200801003000360900050900014004070090906000000", 1.2, 212, 0],
    ["004003008000678000037001200010000062200000009340000010008700920000412000600900300", 1.2, 212, 0],
    ["000300158000000042020019070980060300000050000005080069060120090140000000892006000", 1.2, 208, 0],
    ["100263907000400000500000360052100000000508000000007840075000001000004000401975003", 1.5, 372, 0],
    ["030009000002530001907020000009800000170302089000001300000040506500068400000900020", 1.5, 312, 0],
    ["000068320620100005004050000000600030005000400090007001000040500800002006042590000", 7.1, 1530, 2.0625],
    ["100306200000140080056007300000700000003264800000008000001400520082075000004902000", 1.5, 208, 0],
    ["902000000400510000615090004004007000380050067000100900800020473000073009000000106", 1.5, 338, 0],
    ["000007030450003000003000514980005000007030100040700082709000400000100027060300000", 1.5, 276, 0],
    ["500010080000806300030000419000002143080000060291400000924000030008509000060040007", 1.2, 234, 0],
    ["004000000308219000002400098905000000030807020000000107650002400000503706000000000", 7.1, 1670, 2.3125],
    ["203007604040060080000004005007000802000703000409000300000109000000040020701000408", 2, 390, 1.5625],
    ["030000700702503000600007008040360009300702006200098030900200007000109603006000050", 1.2, 304, 0],
    ["200740089040860120000000000080001600030000010002300070000000000029050060600074005", 7.1, 2880, 1.0625],
    ["000000300200004000050281006500000930010308040092000001600917020000500003004000000", 1.2, 340, 0],
    ["459280100000000000061900400930000000500090004000000038004006370000000000003047219", 1.5, 276, 0],
    ["370201009002000000400090100830500000100704006000006053001050004000000200200603098", 1.5, 352, 0],
    ["000120470300000060290600008410000000080040050000000024800001039060000001029036000", 1.5, 216, 0],
    ["800000950000600007063050000607340090040000060020090405000030620700002000038000001", 1.5, 346, 0],
    ["098070004200000000560908000007081200000050000005630700000103095000000007400020130", 7.2, 3186, 1.625],
    ["008005000060008397000130800090000701000706000805000020006013000312400060000800400", 1.2, 212, 0],
    ["001000300605080000308004010000500007070806050900003000030900708000060201007000600", 1.2, 350, 0],
    ["800007564000500070000042008080003000630000047000100030500490000070001000468200001", 2, 382, 1],
    ["600100052002000081800003900000004120100207009028300000003700005780000600250009008", 1.5, 374, 0],
    ["067002000000000301030190000050300900040000710208001050000023040805000000000700120", 1.2, 260, 0],
    ["000000050002034000070600310005810039800040005160053800081009040000580700030000000", 1.5, 378, 0],
    ["508009007000080093000047600053400000701000905000005230006750000870010000100300504", 1.5, 374, 0],
    ["007000109080900000069048300004006003050402090800300400001830760000009040708000900", 2, 374, 1.5],
    ["900300060100000800067208000000600540030040020045003000000105780002000001070006009", 7.2, 2226, 2.75],
    ["008051200500000000012060807050009100003002409001800070905020640000000008000480000", 7.1, 1632, 1.375],
    ["050000060000000170013964000080009000930070046000500020000136580071000000060000030", 1.5, 226, 0],
    ["703400520008000000000062000500120078900070005830056002000210000000000100071005206", 4.4, 498, 1.1875],
    ["000001960000579800730004200300000700980000032002000001004700028003692000027300000", 1.2, 204, 0],
    ["000020609200409005000500830050000000801706204000000060010002000600904000408070000", 7.7, 3150, 3.6875],
    ["000965270000013000030000800607000080010306040050000709003000020000120000021639000", 1.5, 242, 0],
    ["000001057970000400060003000000070090350109074010020000000900030003000026190500000", 6.6, 610, 1.5625],
    ["403000010700001000006920000000400078800036009940108500000064900000000007050000204", 2, 376, 0],
    ["080030000000060019300205000800006040902000608060400003000901002520080000010040050", 1.5, 286, 0],
    ["008700305000080000903000100000004006400915003300200001001040509000090000805003200", 2, 406, 0],
    ["900108005150070000000000603280060000000923000000080064800000000300050091700804006", 2, 266, 0],
    ["000403080000650120000001070009010830001040700074030900020700000097064000050309000", 1.2, 208, 0],
    ["800594360000000708300800000180205000020000010000306084000009002704000000098431006", 1.5, 204, 0],
    ["030000061006900000070010504000000092204798103590000000302060070000007800940000010", 1.2, 208, 0],
    ["020085100000000000107000095390100007000704060400062009740010206000000000001020050", 6.6, 1266, 2],
    ["004002085003819000200600000070008040820000013010700060000003004000567800530200900", 1.2, 214, 0],
    ["200000100030070028005206030074000002082000410300000570050108200920060050008000004", 1.2, 284, 0],
    ["007000050000009400540863020710600000030907060000004071020746013004200000070000500", 1.2, 254, 0],
    ["600270000100000065040603007490008001001000400800700096700106050310000002000025003", 1.2, 244, 0],
    ["600075001200006780300000000920000530000050000016000074000000007075200008800590002", 1.5, 306, 0],
    ["107082900002090000000100070000000704400631005506000000030008000000060300008340609", 1.7, 296, 0],
    ["406050008070089053008000000007000001500164007300000500000000600860520030100040809", 4.2, 478, 1.1875],
    ["040305100609200300100006000000000001060407020900000400000700002003008009007903080", 1.5, 310, 0],
    ["090010000005040870100068002700900004008030100900004008500470003036820000000090040", 1.5, 258, 0],
    ["400700800060000900803102076070600000001070600000009030740803209005000080002005007", 2, 298, 0],
    ["000070030490023000200100000017000080800050006040080720000009002000360075020040300", 1.5, 376, 0],
    ["500008302860700041000001600103000000090307080000000409006200000270003000305400006", 1.5, 212, 0],
    ["207010040100000800098460000001020070034080010020070400000052160002000004010000205", 7.1, 1828, 3.5],
    ["100070090030400001009002780500006000002000300000200004093800500200007040060020007", 1.5, 340, 0],
    ["040705000028006005000090001000050030006107400050020000400080000200400870000203010", 1.2, 260, 0],
    ["080000300100024780300058040700000000820070035000000008030980007018560003006000010", 1.5, 368, 0],
    ["000070030900036008000105600005020040007000200020050800000203000801700009030090006", 2, 280, 0],
    ["560300400028000090000000000094030005003467900600050800000000000040009650006003029", 1.5, 266, 0],
    ["507430000000700600680000037320000900071000420009000076940000018008005000000089503", 1.2, 204, 0],
    ["070500200240000180008300000094002000700000002000700960000003600037000015001004020", 1.5, 290, 0],
    ["000000800090800032000021000000030410802109300014070500000290000130007090007000000", 1.2, 320, 0],
    ["840000000003804100006200304700030020009000400050090006905007600008902700000000052", 2, 312, 0],
    ["060000100073008000080090500000409300500603004009105000004030060000900410008000090", 1.5, 340, 0],
    ["500000000009074580001900700050809003090000020000103070004007300010480900000000002", 1.2, 320, 0],
    ["870004300004000008000300600106000000780901063000000501005003000900000200007500089", 1.5, 220, 0],
    ["000000502040203670000000034300080009000407000700052000910000000053901060607000000", 2, 220, 0],
    ["090004680050063000600580010005000000400908003000000200017025004000100070004800000", 1.5, 300, 0],
    ["000007080900040010017005603000008000058070320000500000601200790090050001030900000", 1.5, 266, 0],
    ["002000580003800042000020603080007000096000370000390050609000000730502900051000800", 9.1, 8290, 4.6875],
    ["008700100050002300100030040409580000000629000000071908090040001002100060005006200", 1.5, 388, 0],
    ["000076502100020000000490310006300000701050906000009800038042000000030004407680000", 7.1, 1518, 1.4375],
    ["204030905000800020090005600400900000001000209000003008002300040030006000908120503", 7.1, 1702, 2.125],
    ["010800705000004060027005001000600000053090420000083000200900150060400000009008030", 1.5, 326, 0],
    ["065090340000003002080060905000130007000000000900086000304010070800500000097040180", 2, 212, 0],
    ["000060008000780010980002060206000930700000002049000501010200053020037000600040000", 1.2, 212, 0],
    ["300050810004010070000000502008000060000805020070009100402000000060000407015060003", 1.5, 280, 0],
    ["030080400000140053001002000300070120000010000029000006000700900790035000002008035", 6.6, 826, 1.8125],
    ["080000001023900080001058000730000650006020800058000014000510400090003720800000090", 1.2, 268, 0],
    ["280000056931200000500030000000019040010040090040580000000070009000004523350000064", 1.2, 288, 0],
    ["006020008200000400900000006019407000060000090000501670700000009008006047600030100", 6.6, 590, 1.25],
    ["900080070800009000104060000410300700090040080008007015000050207000200009030070001", 2.6, 436, 1.4375],
    ["500000060001590240068000700006043500000902000003680100005000480082071900070000001", 1.2, 204, 0],
    ["930000000400600070720008000360200000000703002000001096009100068010006005000000027", 3.4, 580, 2.0625],
    ["902000003060210708005080200300102000000060000000803005007020300209034070800000402", 1.5, 348, 0],
    ["000000070291000300000406200010087004702000809400910020005609000006000453070000000", 1.5, 292, 0],
    ["006500480000900003090008206084090005000205000900040370705600030800009000049007500", 2.8, 564, 1.25],
    ["080004050003080000006001043008600000702000601000007300630200710000070906070400030", 6.6, 872, 1.375],
    ["080000007704005802902600000060054001005000600800360070000001709503700406400000020", 7.1, 1034, 1.5625],
    ["405700090070800000000000400910060030500208007030010048007000000000003080020005309", 1.2, 290, 0],
    ["000004001740001029008000007000009002005020490200500000500003900970200034400600000", 8.3, 3736, 3.75],
    ["030020007824070006007000040000009100710000039006300000050000700300050614400060090", 1.5, 322, 0],
    ["000620000079300026000107040031004000008010700000500280050706000890001670000082000", 1.2, 268, 0],
    ["097000031500300960030000000003004009960702053400600800000000080074008005680000190", 1.5, 284, 0],
    ["001645800600070005007010000075000003006000200100000640000090300800050000002163000", 2.8, 610, 1.125],
    ["200001093001090000803000000034002050500907001080400730000000805000050100960100004", 4.2, 472, 1.125],
    ["102500000097002000050048000865000900000000000001000856000950070700100500000006302", 1.7, 500, 1],
    ["708023000903000800600070000305009000200601003000400906000060009006000208000390107", 1.2, 362, 0],
    ["600300000700501000510007002000000386046080790987000000200700058000209007000006009", 1.5, 308, 0],
    ["408000300060000000000094720803069000000071600000380102072950000000000050005000208", 2, 286, 0],
    ["000065390503200000000000485260800701000000000401003029172000000000006203036910000", 1.5, 204, 0],
    ["003501060500000049008030100005960000030050020000084600004010700310000006090306500", 1.5, 278, 0],
    ["800090003506081000900007580007200000080060030000003800095000002000450607400070000", 2, 466, 1],
    ["000600053600000000875040000100050070397080560050060008000070601000000004210004000", 1.5, 336, 0],
    ["490070010870350006000009020000803000030040070000907000060700000100098052080010047", 2, 248, 0],
    ["620900000107000000000050091809370000500000007000014509360090000000000305000007048", 1.2, 270, 0],
    ["000080400010004003580006009000000260905000107028000000000501092000407010001090000", 6.6, 650, 1.4375],
    ["070041050500030600010700000400008060100000002060300004000006240004090003080050090", 7.2, 1590, 2.6875],
    ["009040000040607201180000005010008000300501008000420010800000034901804060000000700", 1.5, 322, 0],
    ["074060085000400360100000040800745030000000000020613009050000008043008000910050670", 1.5, 304, 0],
    ["004520069080001003500900018900700200000000000008005001260009005800100090190054800", 7.2, 2194, 1.625],
    ["060003000030502074001709360800000000003601700000000009019807500370105040000300010", 1.2, 254, 0],
    ["500100000017980005090200840800070100000000000006010007029006010400091680000005003", 1.5, 212, 0],
    ["204009080080700020970040000029038050000000000060510490000080079090005060030100805", 1.5, 294, 0],
    ["001604580050000602420080000742000030000000000030000264000060078604000050079801300", 1.2, 334, 0],
    ["000000006006080402405700001000005800300409005007600000500001609803040100100000000", 4.2, 600, 2.125],
    ["042000100000046790900805000020001000080070060000900040000104005038620000007000680", 2, 366, 0],
    ["916005800000000030030902000060508000080000720000107004000809070050000000008300490", 4.2, 930, 1.6875],
    ["000900000001070095009004030016000050700681004040000100070100500590043700000002000", 2, 416, 0],
    ["080003104900020300005000090100098500003000800008710006030000600009030002807100050", 2, 372, 0],
    ["100500870080007000530000240000250007003070500900004000068000094000900020029006000", 1.7, 456, 1.5],
    ["600040000005039040090000200300000002250000079900006001009010030020890700000060008", 1.5, 400, 0],
    ["900000000000904210000076003829001030050000040040300852100760000087405000000000001", 2.3, 352, 0],
    ["700000000030400000081070023207040300003020500005860102120090830000002050000600007", 6.6, 768, 1.9375],
    ["004000010080002090006030500005000087400000005820000400003040700070800040040070301", 1.5, 370, 0],
    ["270004980500030002090720100000000001003070800400000000004059030800060009057400016", 1.2, 208, 0],
    ["001003900000008001090000040070000024054701390280090010020000070700300000008400500", 7.1, 1656, 1.1875],
    ["000907500400000030023840007200160009000000000100023006600094720090000005002306000", 4.6, 652, 2.4375],
    ["000090200091540007500800004860000001000305000400000083700006002100079650004030000", 1.2, 242, 0],
    ["008570040007090506096000100860005000030000070000100093001000350703050400050012700", 1.5, 234, 0],
    ["004008050050070009600050700002390040007000200090026800006010003900030020020800100", 7.1, 1072, 2.625],
    ["106030900080009004900086007690300000007000200000005093400290001800600040001040809", 6.6, 484, 1.5],
    ["000020093030008500508000700704209000060010080000305107003000902006700030890030000", 1.5, 228, 0],
    ["579018006060070080000009307000052000010000070000860000907500000030080020600130598", 1.5, 304, 0],
    ["000240305200800000000051000390000061506000402180000039008390000000006003709002000", 2, 362, 0],
    ["009006120003000509700900000900400037040503060370009005000002006607000800092100300", 1.5, 314, 0],
    ["031000900000000805005300070040080500910050062007040090050006200806000000003000150", 1.5, 266, 0],
    ["003700008020050000870000060604900500000206000001008306010000059000020030300001200", 1.5, 420, 0],
    ["207000000006000308014050060020600000009408600000007010090040120302000400000700900", 4.2, 500, 1],
    ["004003080730400000501000040210000000006751400000020091020000900000002056070300800", 7.1, 4066, 1.3125],
    ["000000000050004860240800003700049300400030009006580004300001042014600070000000000", 1.5, 346, 0],
    ["417600000000100700000070004170800400900406003004005081200090000001004000000001398", 4.6, 692, 1],
    ["605700000840500010030000095000600300060000050004007000380100020010006043000002100", 2, 360, 0],
    ["000000037600708150000350602004020700080000060007080900405093000093804001810000000", 2, 294, 0],
    ["270003000060040000100007005409700028001805400820004103900400006000090040000100079", 1.5, 204, 0],
    ["030700004706005000000000907051070000409516803000030190502000000000100708100002030", 1.5, 358, 0],
    ["000900004900001000106008030000830105000602000309017000070500803000700001500006000", 2, 340, 0],
    ["800012600000050078000004001000060050406000302030040000580700000320080000001900007", 1.2, 220, 0],
    ["407085000000060740060002010050000094040020030810000060030200070075090000000670901", 2, 208, 0],
    ["190500400400000600000402007059701030000060000060205970900103000007000002008007063", 1.2, 288, 0],
    ["002670040004003087000000900700230000041000250000010008030000000520700400080051000", 4.2, 910, 2.3125],
    ["000000304000200670000008001700600010431509726060001003200800000089003000503000000", 8.9, 9214, 3.375],
    ["304000000000023400000098501050000203020514090409000010907280000008360000000000109", 1.2, 208, 0],
    ["009600180400090070703000000500062000016000750000350009000000901030020007075009600", 1.5, 252, 0],
    ["000000700052400009803005200020700003034501620900004010007200106300008950009000000", 1.5, 244, 0],
    ["000000307700200090042507000409000000005483200000000104000702910070008006601000000", 1.5, 356, 0],
    ["000700008160030045090000200000480091030105020780092000003000010610020037900007000", 1.2, 204, 0],
    ["079200500000300782800050000406100030000628000010003000000030009983004000002009370", 1.5, 268, 0],
    ["060049000002000600010086003103000060800514007050000802700960050005000100000130070", 7.2, 1978, 1.1875],
    ["580000020000040090600002005010200038840107062720009010400900006050060000060000051", 2.6, 314, 1.5625],
    ["305002004000005000060301700503000007021000890800000205004106030000500000700900601", 4.5, 982, 2.25],
    ["809070006700000000040608100030400010500317004060002050008205090000000002200060501", 2, 278, 0],
    ["040100809960008000000300016205400700000070000006001004430005000000200090702003080", 1.5, 266, 0],
    ["001500006760430000900006007094001000000043000000000890200300001000092068600008400", 2.6, 416, 1.3125],
    ["608000000000008095000070400800720050470010038020094006001060000280400000000000703", 2, 296, 0],
    ["308007400000090083002000000100400700807000302009006008000000260690070000005800900", 1.7, 390, 0],
    ["300040580008006000605080003003005000400260007000800200800010904000900600074000002", 1.5, 346, 0],
    ["800500020600730500027000000000000402052080970403000000000000210005043006070008004", 1.5, 366, 0],
    ["000020005008000020050710060001800600704000103005006400030041090040000700800050000", 1.5, 380, 0],
    ["500008040083054107004200000000000060678000354040000000000009600706420980030700002", 6.6, 524, 1.4375],
    ["060090000700010020100005900076009000300102004000600580004700001020080007000030050", 1.5, 410, 0],
    ["006020900035000700120700000500412000090080060000697004000005038001000570008070100", 1.5, 268, 0],
    ["000093000369005000070040050005800403200000005703004200010030070000100962000470000", 1.5, 242, 0],
    ["450201000080000074009604000006000930040905020021000500000107800790000010000302097", 1.2, 244, 0],
    ["300007900007090402002040051000170004050000060200063000760080200405010800008700005", 1.5, 244, 0],
    ["060309000301000000720014080502080004000090000800040706050460012000000807000105040", 1.2, 208, 0],
    ["000049002900080000430002007003007240008050700041900800800600054000030009300290000", 6.6, 868, 1.125],
    ["000704000090000605200000970010007038800010006320900050053000002706000010000405000", 1.5, 366, 0],
    ["000400059400020000950310400015000004000684000700000320002046091000090005170005000", 1.5, 298, 0],
    ["800700004001009500000630810064000100005108700007000960028071000003800400500004001", 1.5, 394, 0],
    ["100030054700000600306098000800003400037000190009100005000240309001000008920080007", 4.2, 384, 1.0625],
    ["296500000000070205008000004005090002000000000600020100900002400103480000000009813", 5.6, 770, 1.375],
    ["040500000009007140000000078800019000017050860000470005160000000095100600000005020", 1.5, 396, 0],
    ["078000005309050801000690000080005300030010040002300010000071000907020604500000170", 7.1, 1828, 1.8125],
    ["093100000607000830000000924031006000050030070000900580172000000065000302000002710", 1.5, 228, 0],
    ["200107003070206001000000800002070008006408100900010200005000000800302090700805004", 4.2, 862, 1.375],
    ["004500600800030000000010007070400310003000200025003094700080043000060009002005000", 2.3, 350, 0],
    ["004007200900400600031060000050046000308070104000980070000090780003002006009600300", 2, 278, 0],
    ["300000080901003600260095000000000900004726100002000000000160095009300806070000004", 2.8, 426, 2],
    ["605091003089030175700000000007800090000000000030009500000000001396010020200370008", 1.2, 312, 0],
    ["000216000050900401020003006000000089034109250260000000700400060905001070000785000", 1.5, 204, 0],
    ["000250060530040700092007008000006204000010000904500000800700390006080047070063000", 1.7, 308, 0],
    ["003720400009000306600100007007860000100000009000090500900008002208000600006040900", 2, 540, 1.6875],
    ["000093700030400200040280050980300600000060000003008029090012070002009040008670000", 1.5, 258, 0],
    ["070000600004090083090270005006007000080629030000500200600053020750040300003000010", 1.5, 248, 0],
    ["000052009000010082060000050200900040803060207050000003049000070780090000500480000", 1.5, 296, 0],
    ["007906000900310008060008005008100040020000050030005000500800020800041009000502804", 1.5, 332, 0],
    ["021009000530006800600000000076008003003000400200300170000000005005100028000200740", 7.2, 2770, 4.0625],
    ["007062080000000040003194005035200600000905000002001350200416800070000000060570100", 1.5, 244, 0],
    ["900000700200300000000579601000093010007000200060410009008147000000006002001000007", 2.6, 620, 1.1875],
    ["000000002000056180800002405000800200090010040004005000107420903062730000300000000", 7.1, 1086, 1.4375],
    ["001090000080000004390001070005000090209030701430000200010900038800600050000080400", 2, 326, 0],
    ["058900670000000802002400010000300000180506047000007000010009400405000000023001580", 1.5, 332, 0],
    ["200000400000120009000763000005801900190000038008309500000516000600097000009000005", 1.5, 292, 0],
    ["094600208000000600200500017300705800020000070008902003180004005002000000409006380", 7.1, 1114, 1.3125],
    ["305080107000900000620000000970005004006070800500800029000000073000004000402050906", 4.5, 1376, 2.125],
    ["000000068560900100700001945000002073600000001820100000182300004006009027370000000", 1.2, 214, 0],
    ["000309608001000903090100002900500000005703800000008004800004030502000100306905000", 1.5, 262, 0],
    ["020753900500000006000100030019080000806000502000020190050002000700000004003564020", 1.5, 332, 0],
    ["005100630470306000300020000003002710000000000021600900000080007000701049057004100", 8.3, 4052, 3.375],
    ["000070000100406080006013070250000040700080002060000015040820900030105007000040000", 2, 416, 1.875],
    ["000000003605080000400201870000900051020816090970005000092307008000050704700000000", 1.2, 208, 0],
    ["062957000500000000000300600007090003015000890200010500009002000000000004000145320", 1.2, 420, 0],
    ["800003102090605000300000070480030000000702000000090058040000005000209010709300004", 7.2, 1330, 2.375],
    ["000200450000106090250300006006400005010000070900002800500003084060504000094001000", 4.2, 1182, 1.375],
    ["070000480000014000009000605405070000700409008000050300307000100000830000052100070", 1.5, 430, 0],
    ["000060007000100930010000048001090003040602090600010500170000080023004000900050000", 2.6, 430, 1.9375],
    ["003051069000000000006040003640800005300495002900006074500080900000000000290160800", 1.5, 328, 0],
    ["390500060000370005750000080000030802005010600402050000070000096200097000060003021", 1.5, 328, 0],
    ["280000000009071000000080549002050008045908620900060100437020000000840200000000064", 1.2, 274, 0],
    ["000190800408300000700004020580001203004000900302600051030400006000003108001076000", 1.5, 384, 0],
    ["000205900085000201400080760000000827000030000758000000097010008501000640004503000", 1.2, 218, 0],
    ["400100000010000502008060000040050206069327840805090070000080400502000060000005007", 6.6, 768, 1.0625],
    ["000100000010270408006000130070001095005308700690500010037000500508034070000002000", 6.6, 1264, 2.375],
    ["048000900963000040001400020600020000480503069000040008010008300050000614006000580", 7.1, 964, 2.25],
    ["020070519097000006500800000004009000050030070000500200000002004900000150182040090", 7.1, 1066, 1.875],
    ["140600002008000091706200300005002000000030900000700400001008004420000500500004069", 7.3, 3246, 2.9375],
    ["684000000503100000000000003360005000000807100002406058400000000706008004000000276", 2.3, 260, 0],
    ["009010350006000004207300090700804000060509010000601007070003905900000700083050600", 2, 254, 0],
    ["010000936000000000026050004002900305000670000105002700900060540001000000634000070", 7.1, 916, 1.4375],
    ["000000010310504082805000006000900700048050630002007000100000503570103048080000000", 2, 388, 1.5625],
    ["000096007507100406000000050105029760000000000076450908010000000302001805600380000", 1.5, 264, 0],
    ["002060000800000049000104800007043056003010700680570100008301000910000002000050900", 1.5, 208, 0],
    ["005000480010094200020005007000020010090050040040068000200500000009780060057000900", 1.5, 286, 0],
    ["000000060009601005104080030008006400300805006002900500070030604900204300080000000", 1.2, 302, 0],
    ["700002540040000381030008000070000006001040700300000090000700020597000030064500008", 7.1, 1146, 1],
    ["007002300600080090051000002500230001060000070200078009700000910040020006003100500", 1.2, 212, 0]
];
const jigsawBank = [
    ["021000000378196520000900037000650300903870002710080200500204983100307458804020006", 40, 0, 0, "000112222001111112000312222440335555444433555644333355664777778666777888666788888"],
    ["014000200506420010200000050430679000090200040650081490020508630300800001805130962", 42, 0, 0, "000111111000122222030112242330544442335554444336655555336777777666888877666888887"],
    ["000007259004095780000732006030208060100673945010900000000014320005300600860409501", 42, 0, 0, "000111222001111222000011232445555233444455333664455337668458737688888777666688777"],
    ["420001085870150000235408790501039860068000900980005010092000008010782500103090020", 40, 0, 0, "000000111222200111232220411333325441335555444635555474636688477666668777888888777"],
    ["050020001074060900900006580100009800590870200280691005002517308008000000319784602", 41, 0, 0, "000111122000111222033412225003414525633444555663474855663478858633777888666777788"],
    ["802706100074592010090008200016900053005273061000160902743010605160007008500000370", 39, 0, 0, "001111122000132222000133324055113224555533444665734444655737888666777788666778888"],
    ["400060008040000071761408092970502043007024005519080704092070400800100057030740209", 39, 0, 0, "000122233040123335040122335040112535446112535466712555446717888646777788666778888"],
    ["253000914807009526004950302006500089409203000002640800925000107001780400048000060", 40, 0, 0, "000111222000111222330411225330414525330444555633774855663744858666778888666777788"],
    ["941726000750603000065009820204060700683001005800000562526030009470050001030980076", 39, 0, 0, "000122222000121122033111142033155444033555544633577548636577448666777788666788888"],
    ["009810300623005704007209085490503006100908627900020543006000900080052009064300250", 39, 0, 0, "000001222001111222031111242035555246333555446773335466773885446788888446777788666"],
    ["023047098900000600750920403540010326130708042000234500081405000400093010095006000", 40, 0, 0, "001111222000011122000331224555331224655334444665533474655838477668888877666887777"],
    ["630091040107840906000000170496380000000104600763000080500460302019000700304900861", 36, 6, 0, "000111222000013222001113442551133422555534444555333344667778888667677788666677888"],
    ["030000270756201034000306005120090000005470003010803657000008769090040508061907040", 42, 0, 0, "000111222000113222040113252044113552444333555646773855646773858646773888666777888"],
    ["065007903000009002930801006401020507000204390040176250600010009100003875070092004", 42, 0, 0, "000001222001111222001131224555133244555533344563337744566677448666678888677778888"],
    ["865300204419250068000680000271800000320040976006020001100706489030900007080402013", 39, 0, 0, "000011222001111222304111225304444255303344555333644555737668888777766688777666888"],
    ["090002308076340000001058000200080756905407863380000000102870004460005270720094005", 41, 0, 0, "000111222000113322400015322441115322445555333444455663778885663777788666777888866"],
    ["000006000361098052000072800102030500900084203004025609409000167710209430600000928", 41, 0, 0, "000111222003111222003441522003411552333444555333446575888846675886666677888677777"],
    ["400080370010900000057304090200098500506039082860713004901006040624001030005042600", 41, 0, 0, "000011222300111224300111224330155224355554444333356674888556774888866677886667777"],
    ["690020130010835400040050003753160080204900000000486020125390007389000751400000090", 41, 0, 0, "001111222300011222300441255300411225333444555663444755663377775666688777688888887"],
    ["564310209000203050005062810290000360042100905450800001080001002000900108819520043", 40, 0, 0, "000011122000012222011112322444415333445555333644755533647758888666777778666678888"],
    ["300000008740085006083609704000807400950000600478536019637010040024760800000450360", 40, 0, 0, "000111222033111222003141522033441525033444555063444775663887775666887875666888877"],
    ["010090830080017000743258006008400010509800304000003002402109078107085403630704080", 40, 0, 0, "000111222000111222033141552003144522333444555633444755636887775666888777666888877"],
    ["060428003905001024023800510200000000809070461071034890750103089390006100000080040", 41, 0, 0, "000112222000011222001111322444551333644555373644555573644688773666688773688888777"],
    ["824300700006109040400956230300002090005210080000060013973020060150647009200000104", 42, 0, 0, "001122222300111122330011122300445555330444555333444465777786665777886666778888886"],
    ["630950201005000703004300597056407100020080000970030058740008309509203810008100000", 42, 0, 0, "000001111023333331023331111022244444022555554225555444667778888667677788666677888"],
    ["000380000070210058813597600006035009305401907900806075000603002490702006207000503", 40, 0, 0, "000111222000131222400131122404133552444335555464335775664635877666688887688887777"],
    ["060008020001460070080002500840907061700601803030584090070000030316870400954200100", 42, 0, 0, "000111222000111222300011442356616422356666444355566444355777778355777888333788888"],
    ["023040016901086000460057800000000100000070600030700954640213507000008261817020493", 41, 0, 0, "000011222000111222001131242555133442555553444533333444666666788676777788677788888"],
    ["405020019980256437000091205807003102053010706679000000040000028028069000502004900", 40, 0, 0, "001111222000001222001111322444553332444453333465555537466658877666688777688888777"],
    ["000020005506091040145036089900060054002010000053600007604000931200058076061400590", 42, 0, 0, "000011222000311242003311242553331442555331142555637444566677488666678888677777888"],
    ["031500007900086300816000400007008236029071085083060010002800960094035008060009523", 40, 0, 0, "001111222000011222003111442303555542333355442635554444637788888666778778666677788"],
    ["240098736032500000008600005469013200007950000001860307106020400800405160674080010", 40, 0, 0, "000111122001111222003312222303444455303445555333444555667778888666777788666677888"],
    ["042908613600415002080063054000702040714006009009601008021007006370529000900030000", 39, 2, 0, "011111222000011222030011224033555424333554444633555544637777888666777778666688888"],
    ["080400200200908050004023090501209040830142675465071000700006524002607039300504000", 39, 0, 0, "000001222001101322401111322441455322444445333555555336778886636778786666777788886"],
    ["790300506040076000003000900501002070079804152984250630025003064007620309010009805", 39, 0, 0, "001112222000011322000111332444155332444555532644455733668858737666888777666888777"],
    ["060047920080502100294701008000000300632010709308690200870100030005000092026003471", 41, 0, 0, "012223333012122333011142253001442553011444455000446655778886665778788665777788866"],
    ["370860140041020080008094037600000094269010000057940302800052900790006420000709815", 39, 0, 0, "000123333000123333040122355041112255444412255644112775648888875666688775666887777"],
    ["050430109130000748800102000008000604903040087015207803527600001600013070080729406", 39, 0, 0, "000111122003411222003411255033412225033445555336444457366777757666888777666888888"],
    ["001526040053401090000908120628349010000867350060000200200084000010690070080230001", 42, 0, 0, "000111222003111222003144552003144522633144555663744455633777775636787788666888888"],
    ["000007000670514000145002789960073005891050070037640008719420536000000010250901000", 40, 0, 0, "000011222001011122031112224033355524335554444333566444775586666777888866777788886"],
    ["010000000630007900709304602070602001286103049094005036320000000541000320960740003", 42, 0, 0, "000111122030111224330112224300522554303555544333654444776658888777668688777766688"],
    ["200806409490523061007940053749200000163000008506370000020600017900000380071095806", 39, 0, 0, "000111122000111122003122222033334555333444655344474655888874655887876666887777766"],
    ["000600905040721800006905348002009053053200000710058004301500082000802419200060571", 40, 0, 0, "001112222000012122030111122330444455333444555363475588663475588667777778666678888"],
    ["005084000164507308200000657490000010000015290028009734002038401000970002600450900", 42, 0, 0, "000112222003111222003111142003333442555333444665555444655777788667778888666677888"],
    ["050070001090658314016490003000300289000703105240030076000187402427000030000001607", 41, 0, 0, "000122222030122112030111112033344555033445555334444455666667888666777788677778888"],
    ["418300090960017800200800415370020140081900760004008007702001000020740001050280604", 41, 0, 0, "000111122033112222033144222003145555033144455063744855663774885666777788666778888"],
    ["300900800000060932490020076200009765000712000079650421008246150600407009025091003", 39, 0, 0, "011222333011122333012222334011155434055555444000055446777888466777788666778888666"],
    ["087403050259000000605900800346012500070800039892005067460000912010068740020009003", 40, 0, 0, "000111112000112222003311244505332224555333344565364444566667788567777888667778888"],
    ["600179845090037006000410030731640050000298000862753410000500090000060780006020073", 41, 0, 0, "000111111002222211300042215330442255333444555333444565777786665788888866777788666"],
    ["070304000060000019000018360000006874090740500007435106410003098209000005748059031", 42, 0, 0, "001112222000111123440155223400155223404655533444653337486656377886666777888888777"],
    ["020040050730601090010279003004500002903426010402108960541080079206090300300004800", 40, 0, 0, "001111222000011223440115223400515223444555333444555633778866663778888666777778886"],
    ["045600001610050320890200000008090036009347210173000945034000050086005002952413080", 39, 0, 0, "000112222000111122304441222300441555333341555334446655376666885777766888777768888"],
    ["071043925200109000000000170060008009500074208486907051100780690690001000025090410", 41, 0, 0, "000011111020333141022553141022253444022253444555553334667778888667677888666677788"],
    ["030298100804000007061080209018072004720003408300004000005169083080700500079020801", 42, 0, 0, "011223333011222233001224533001424553061444555061444555061777888667778888666677788"],
    ["950740021479100586382005007013070040000034275000001692000460038000009050800000063", 38, 3, 0, "000111222001131122401135552400035522444433552464333357468888757666888777666688777"],
    ["740006982924000010000209800053168497000405160630802501076001008008700206082000009", 39, 0, 0, "011111222010001222000031442555531442555533342533334444666677788667777788666788888"],
    ["014800003945368000060015020000023060230004700127009008090006580802700406600230940", 41, 0, 0, "000011111022331331002333341022355541022554444225555446777788846777786866788886666"],
    ["600800000083092000829004300900063800056740030437906000304650720568120900742080090", 39, 0, 0, "001112222000011123400511223440515223444555333464555333467777888666677788666778888"],
    ["000308062806050730632000080008630195300594028900061370060103007074900000040000050", 42, 0, 0, "000111122003311222003112222003144555333344555344444665777888665788888865777776666"],
    ["609080540500410300000650903040090070700930008395078610200040800400169082907800035", 40, 0, 0, "000011111023333311022333311002455555022444455222464475888466675886666777888867777"],
    ["006527834080006005054090020400080002027030016560010900608750000000863050145072009", 41, 0, 0, "000111222000111222300114425303314225333444555336445575666477775667777888666888888"],
    ["007205030920300617006801040691030028080459061100040300000000002854020170260710500", 40, 0, 0, "000112222001111122300041222333041555333444555634474585636477588666778888666777788"],
    ["384009072120304000957862104000000210260780040895023701010200900000930000502008603", 39, 0, 0, "000111111000121122003222222033334555334444555634444557636687757666687777688888887"],
    ["005060072009000500706305148267450000050030007900000025412980750070640380680009210", 40, 0, 0, "000011222001111223400151223440551223444555333446555733466688773668888777666888777"],
    ["028000507007180002619057003006542100000004631701005000000728015005060700274309850", 40, 0, 0, "000111111000222221003222211033444455333445455366445557368887577366887777666688887"],
    ["058017060400000000210476900071904600002530071509060000105048007896701204730205100", 39, 0, 0, "000112222033412152003411152003411552033445552333444455666677788667777888666778888"],
    ["908237001802400000405100080740009810500980046600000205000610030004350090300708924", 42, 0, 0, "001122222000111122300011122304445555333444455633344557666377577666887777668888888"],
    ["205000401300097608000053002950280310407600820081300500064000070098072040000740906", 42, 0, 0, "000112222001111222000311442330351442633354444633557774655577788666578778666588888"],
    ["710050300609080070800003050040070920500460008295830000903040502351924007006015893", 39, 0, 0, "000012222000011122011111332444445322455545333445555333667777778666778878666688888"],
    ["040030910903400870002140638000000740020080490100700053051000309230908064400320107", 41, 0, 0, "001111222000311222000311224550331424655533444655337448665377488665777788666778888"],
    ["850030042026097500030050006307945080900000074190726800013408000600500020508203009", 41, 0, 0, "000011112001012222031112222034444555333444565373384465377886665778888865777786665"],
    ["300072085026005943000006410950864070002000009060093528001049036490607100035000004", 40, 0, 0, "000112222000111222003141552033441152333344455334445556777778566877778666888888666"],
    ["213608007035000082590280003384905001870500024600170300007050009900400006040390015", 40, 0, 0, "001111222300011222300441522300411552333444555633444755638877757666887777666688888"],
    ["000203400009040052045000071082300000000614205026100984800002049501409703270030510", 41, 0, 0, "000011111002222211002322211403333555444333555444443655777666685776668888777768888"],
    ["062703058795481020000509040000005209658900304089000000000040001143208005070006480", 42, 0, 0, "000111222000111122003114442033554422335555442633355544636677788666777888667778888"],
    ["109602074803456201010079000290001540734260910060000002607000029000094007940000003", 41, 0, 0, "000011111020333311022333311022443555022444555224444556777788856778786666778888666"],
    ["020090638705000040193086000308004056009002010642715380534070800000008260080103407", 39, 0, 0, "000111222300111222300141225300441255333445555663444455663377888666777788667778888"],
    ["802400050400503002587060403904200360723000594060045007005020006600004035030000048", 40, 2, 0, "000111222300114222330144252300144552330114555336744558366774858666677888667777888"],
    ["300024005016583490090010000601038000500000021420005800004350278750400180100690502", 41, 0, 0, "001111122000111223400012223405552233444555533664455333664777777664788888666778888"],
    ["700403960401009000096542000830007006005070341007280509000701200014000600078604053", 42, 0, 0, "000111111000222211300222221303444444333454455333555555666667777666688777888888877"],
    ["040052603000380001007040090003607002900038000806005204081009005469020187230001069", 42, 0, 0, "000111222000111222033141552003341522333444555634444755636777758666788788666778888"],
    ["701600050069008100400002000354000961608104079075001208010090823046003007032070614", 39, 0, 0, "000111222003111244003115224003155224333555244663557448633757488666777888666777888"],
    ["800002497060700020127009000700245600006070000008500270000050002542907306073826051", 39, 3, 0, "000111222000111222300441522330411552336444555366447558336477858636777888666777888"],
    ["084091002200050187078324609510070008400705000067809200802640003001900300900000006", 42, 0, 0, "000011222000111223001114223554414223555444463755546663757786663777886633778888883"],
    ["000030076670021000000500020100670452340210780002908300507409230010740005080350090", 42, 0, 0, "001111222000112222000011132444455532445453333445555363777766663777868866778888886"],
    ["100954008050030409000260750600102074509000030400070000706000100015029007200000005", 42, 6, 0, "000112222000111122003141222033144445333445555334465575386666775888666777888886777"],
    ["905010600703560200020000006306029050050000149000041000060750010830105060001006930", 39, 7, 0, "000111222003111222033114425033144425033445425063455555663777788666678888667777888"],
    ["006042000000060000000009000410700600800000206900836127538017902091000000620304700", 32, 16, 0, "000112222000011132044111332044153332444555532465555332466778888666677888667777788"],
    ["500389000786050020000408910090200657025790000050042008000800500400005000030007000", 44, 5, 0, "000000122030333112033344122555341112555344112565674422566674488667778888667777888"],
    ["090300000305820169600090052000000023709036005800600590083060000070083200060040008", 43, 4, 0, "000111122000112222300111224330555424633554444663755544633758888636778888666777778"],
    ["080010075000007010140000000000063297670230950590000000721080530000520100000050700", 43, 6, 0, "000111222001111222300041522304441525334344555333344565777778665788788666778888666"],
    ["859000004620800000070960030305406000268700000090027050030009701980070002700590000", 39, 8, 0, "000111123000114223055144223005142223665144273655554773668854773668884733668888777"],
    ["013608079905004000070009000700450800050000003006590340040370008800140920501080000", 41, 6, 0, "011222333012222333011442553011442553011445553000044456777778856788888666777886666"],
    ["000400700071000000000006410080560071702000300406000000007340500094010607060097154", 44, 5, 0, "000011222011113322004413332044511532044555532644455332666758888667788788666777778"],
    ["983050006002670800108000200600000000310028060000309000420130908000004700730200040", 47, 2, 0, "000011222000111223041111223044452233445555553446553333466667788667677888677778888"],
    ["900700000708003410000000268600000000080300040520018004345000006800140305104009003", 47, 2, 0, "000112222003412122033411152033414552003414556773444556733885586777888886777866666"],
    ["008000900007000450400050080689405000076940000503000009705608000090071060860500740", 38, 10, 0, "000112333000112433050112433055112433555122444552226444757666668777766688777888888"],
    ["410005280092701456000000900200007009000100000040000070120079000930050718800004100", 35, 14, 0, "001111122000112223000014223554414223555444333555564733866664773888867777888866677"],
    ["050809200140005030020104050500000000060053000803010400005040060036590001008237094", 44, 3, 0, "000001111020022221022223111455553313444455333444465573888666573886666677888877777"],
    ["620040001005700030000950000100539706763004000000470003500800000000203000374690008", 46, 3, 0, "000011222000111222033144422031114552334444555333645575883666775888866777888666777"],
    ["040600502800010900961300420000420107104203056070000040000000600010002005409000030", 45, 4, 0, "001111222300112222300014452303114452303444556333745556887745566887777766888887666"],
    ["008000900000803700400370500080060007070941060600005019000408075305200140000000290", 48, 1, 0, "001111222000011222030411122034444525333344555363445555367777788667777888666668888"],
    ["008600500010060030003018260800003000602800003300000002700005400469001070085307009", 42, 7, 0, "011112333012222333012422353011424553014444555000044565778888665777788666777888666"],
    ["000000780760008395009200008002016540907800060006090001603100000090070256000002907", 44, 3, 0, "011111222000011223040011223045555223444555633744455633777486633777888666778888866"],
    ["200003016000600983006890500813400000704302601500010000005000004600035090020760000", 44, 4, 0, "000111112000012222001112233445555223444455333644555373664677773666688877688888877"],
    ["600009703902007064203000000804003000001008376400100900740005100050080407000010600", 41, 8, 0, "000012222001111223400111223440155233444553333644555553646777777666688787668888887"],
    ["009780450000100760708060000200500008920600040000308027304000080090000315001030004", 43, 6, 0, "000111222003114222003114522003114552333444655333444655777778655778888666778888666"],
    ["010003806060042037009000084030900000300480060600350000100020073000014608058076041", 45, 1, 0, "000111222000111222300141252304441552333344555336644575366848775668888777666888777"],
    ["000090610600124039089005372000000008004001207400908000703000045000000420040007090", 45, 4, 0, "000111222001111222033141522033344552036444555036444775336888755666668777688888777"],
    ["087020000095037068401000239060900023008000070000340710003580002052700301040000007", 43, 3, 0, "000011223000011223041111223441555233444455223445555333666777788667778788666678888"],
    ["100050874020034061008641302604100000042003605001020000200060500000500103800000706", 44, 2, 0, "000111222000111222300144225330144255336144555336444755336687757666688777688888877"],
    ["090820000000760034803050007006000000400000009100300070005617002379086501601040000", 44, 5, 0, "000111122300112222330111422300544424306555444366775554366777758336778858666788888"],
    ["006701020702903648007800100030500070000002000320079000073605000000040396640018000", 43, 4, 0, "011223333011222343001552243011552443001552643071555644078888646778888646777778666"],
    ["009860000000000805085930010130080520020300000600702100001490032048003670002070000", 46, 2, 0, "000000111002222111032224511332424515333444555366644577368884557368888887666677777"],
    ["000000861650000000001000640000800539006500418080043906000400093067080300039008100", 41, 7, 0, "000122222000122112033111112003445555333444555633744455636748888666788788666777778"],
    ["700000000106040002260000000413702000000300027000079000901604580390068004047003090", 37, 11, 1, "001111222001011222000011332444455532445555332446557338466677338666778888667777888"],
    ["903401060000070001306509470002010000000036000000708600027104300800267590009800700", 45, 2, 0, "001111222300011422305551422300051422333551444336555744366688774668888777666888777"],
    ["200070301009000000804152070000001420401026003070400056103000960090600000047005000", 37, 12, 0, "000111112003112222003142252033144552033444455633745555663748888666778788666777788"],
    ["002000000400000021000020048103000070701032500005700013500204039020100000609510482", 37, 11, 0, "000111222000111222030441252033341552334441555336444577366888557666688777668888777"],
    ["137950080420600710900000200040002003300407065000000048800300506050000097004000050", 46, 3, 0, "011111222000012222330011122330445555330444555333444455666677788667777888666778888"],
    ["209840000470090000850062009040006000000030004730019806314000090900050003000200740", 39, 10, 0, "001111222011001222000011232444555332444453333445555633777775666777886666788888886"],
    ["050297004000043000000001000400056001007430590504000007049100600081000039706080005", 44, 5, 0, "000011222001011222031111244033354224335554444366555574336888577666668777688888777"],
    ["090056831605000174810000000000000900008395000070004508300000785000517400006008302", 42, 5, 0, "000001111002222211002322111443323555444333355644443557688888857688877757666666777"],
    ["004300086009200000900080704000460273420050008300005000260030051000603092000100500", 45, 4, 0, "011111222000011222300014255333014255333444255634447885636647855666677888677777888"],
    ["014070026008500000680400050006040008570600040035098160300007010167850000090100000", 39, 8, 0, "000011222001111232044111232044455232044555533645553333646667777666868777888888877"],
    ["600000870700000000004070602500000020000210954070003081007000000240608590305940708", 41, 8, 0, "000111222030112222030111124035555524033354444335556644377777664778888666778888866"],
    ["800000916300008000001040030456203000910000300004080657000074008089020003570009400", 46, 2, 0, "000011222000011222301111244333152254333555554635544444637777778666678888666778888"],
    ["200060103950000002000042000100000000690000034000800007420710305567930020036020040", 40, 9, 0, "000011222030011222031111422035515424335555444333355444666667777668888877668888777"],
    ["004060000050700000700000002000040000032417809180000004840109670075604080900571020", 47, 1, 0, "001111222301111122300002222330405555333444455364444755366688757666887777668888877"],
    ["090003021070210086001068704002809010006000500080600390010080073200040060030920100", 44, 2, 0, "011222334011222334011122334010152334000555434055555444666666667886888777888877777"],
    ["470000250200095367500009030360527000000086500000040000050060010007030080930050400", 43, 6, 0, "000011222000111222031114552033314522333444555364444555367778888667677888666677788"],
    ["009002000240050090003900241050010470060005010000006380004300156605100000006071900", 47, 1, 0, "001111222001111322000014322555044322555444333565444737566688737666688737688888777"],
    ["050309000070200500800001409004105830008052004127040000740908060603004001009400080", 44, 2, 0, "000111222000122232044111132044551332044555333446555537466888837666877777666888877"],
    ["000000009901058020400170060234000170000000090700003902560091304042700001810000030", 41, 7, 0, "000011222000113442051113442055113442553333462557734462557838862777888866777886666"],
    ["070000040328109056000000632040800079809700003480010000063591700000002900000030000", 44, 5, 0, "000111222003111422033511422035514422033555446073355546773888446777786666778888866"],
    ["875016943010300208300020000500790004900080750000500390703000001050600030000105060", 46, 1, 0, "001222333011222333001244353001244355011244555011444556777888856778888666777786666"],
    ["001763000000009300008001700074380100015090840840070269000004690400030510000058007", 45, 1, 0, "000111222003111222003311442300315422333355444655555447666588747666888777668888777"],
    ["418000002000000097700000085000020000904006720001830040807510600190070200645002870", 46, 1, 0, "001111222000311222040311252040313552444333556774433556744888556778886666777788866"],
    ["000015000000107860300600080500008106100060950070054610000001273607009431000006590", 39, 7, 0, "000011222330411222300411252300411255334414555336444775836666775886866775888886777"],
    ["004000000600300074300760080078030000025807000800520030906000245237400050000040708", 38, 10, 0, "001111122000012222300112442330514442333555544333555544666678888666677778677778888"],
    ["035000407047000016000000160000809370304000000608970502400530008700090204000007050", 44, 5, 0, "000012222300111222301111142300555442333555444363355447666665847688888877668877777"],
    ["000007160160090003040051000406000712509020000000408591090016825000009000053100900", 44, 3, 0, "000111122030112222030114522030414525333444555363444755366677775666877778668888888"],
    ["001500004400007602000000000000704019940073500060152498007030940870940206004000007", 44, 2, 0, "001111222001111222300144552330044522330444555333344655778888656777778666778888666"],
    ["108705003070900006452100007200307000080000700960008000700800960000089070039004008", 34, 15, 0, "011111222033111224003351244033355244033555224000565564777766664788888864777788866"],
    ["620080104148060000300700408000001080000004037286005000900300056730000901000040003", 46, 3, 0, "000001111002021213022222213444455113464453333465555533466775888666777778667788888"],
    ["084000005002400008600005741008526174060300002000800026007003000003950007040702000", 42, 6, 0, "001111222000011222000111332445555322444555333664455373644888377666877777666888887"],
    ["190430070060507000600941030000000700035826040009704300000008000001002000074160805", 47, 1, 0, "000012222301111422300114442303115442303555542333555544666677788666777888667778888"],
    ["040600007004270006000502040009060000306084000008125603060037009700890060090000802", 45, 3, 0, "001111222001011222000031242553331442555533444555633447888636477866666777888886777"],
    ["006000000200000003000610498010054769080020070000907030805700300030060057000130046", 42, 7, 0, "000111112030111222033122224033555244003555444633575544636678884666677888677777888"],
    ["060240750000190000417000600020700809800000000790001524000016405000400260000080103", 45, 4, 0, "000111222000111322040511322440515322444555333444555633777888663777778666788888666"],
    ["601300900004071000010040683003607840000013209800000020100080036000000705000204008", 46, 3, 0, "001112222000112222300011112303444555333444565733346665778844655777888665777888866"],
    ["300000100064510790003000060020065030000490000000602000642050803000048615415000200", 34, 14, 0, "000111222000111222033114552033414522033444555633444575638888577688688877666667777"],
    ["700000800800010736040680070400000109590800463000000920080090050900320001010730098", 45, 2, 0, "000112222030411112034412222033411555033444555033346665777746655777788666788888886"],
    ["500107200782000010010034590000720080600579400900850000400092000057000009060903002", 45, 2, 0, "001111222001111222300014552300344552333344552364444555366667788667677888677778888"],
    ["040000000000000030236807050092080017705000980080020795607003048004002300920100506", 45, 1, 0, "000112222000111332400113322440155322466155333446555553446788888646777778666777888"],
    ["093000042600024083050306009104000007780053900000140005327000000010705000540002000", 41, 7, 0, "001111222000111222330011442330055422635555444635575744633777784663778888666678888"],
    ["000041000307806040603004000100309400048100200051000690000670150800915000010400809", 44, 3, 0, "000111222033111222003114252003144552303444555333444555666778888667777888666677788"],
    ["003080600000007502030002708020003400008056100000000080050201300006408930042695000", 40, 9, 0, "000111122000112222030411552036415552336444552336744455366784888336788878666777778"],
    ["001000402860030019030008700000302500600010940007000031780091000010000800408079003", 43, 6, 0, "001112222000111122000011222334445555333444455333344555666667788667777888667778888"],
    ["000431000409850000100002430002700300000000205040520790000970610900040806060200957", 46, 1, 0, "000112222003111122003111222003444555333344555634445557634888877666688877666887777"],
    ["000000050016070003500080079601300780000800000079005468907000531750008000008050007", 33, 16, 0, "000000111022222211002321111433325555444333355644443557648888857666688887666777777"],
    ["500007409000000000200090060019080000092006810000000005064700500000050900085000071", 33, 21, 1, "000111222003141222033441225003411255303414555333444566777777566888777566888888666"],
    ["080090000000000000000000186000680902810943070000000348090860000428000000004700500", 35, 17, 2, "001111222000111122000013322444455322444555333465555333466777788666677888667778888"],
    ["004075091070020004000000009905000000030000000000000008600207003053080942000543000", 46, 4, 5, "000112222003111124003111224003555244333655247338654447388655547888666777888666777"],
    ["070090300010005008040200000000076985005360004000000013000000100051740000300800060", 40, 12, 2, "000112222000111222033111122003445555333444555633444755636477778666777788666888888"],
    ["000020000007580900000700801046139007091000000003000609300208190760000000000040060", 38, 14, 1, "011222333011222333011224335011424355001444555066447555006477888666777788666778888"],
    ["080000050950000100000504029000000980014930060007080000000000700030000070070040892", 34, 20, 1, "000012222000111222001111122334444555333445555333344455666667788677677888667778888"],
    ["130005200200003091070002900000397018000000650090000070000030700900100345000000000", 37, 16, 1, "000122222033121122033111124033555144003554444033555544667778888667777888666667788"],
    ["037000000005008000000041700003070040000000293800034060040000085060090508000160400", 39, 14, 1, "000111222000112222003111122303345555333345555344444445666777778667787788666688888"],
    ["000000070000000000270006405007680003034000009006003900410200698700000050000940700", 34, 18, 2, "000001111022222311000422331555422311554444333555544433666677888677777788666678888"],
    ["400593070300270040905004706040010600020000130000000004000000000059300000072001000", 26, 25, 3, "000111122030411552030411522033414522034444552333645552736666688777768888777766888"],
    ["000087000207600009000040020040075638000090100010568090000000910100050006030900700", 41, 10, 1, "000112222001111122300041122303445552333344655734448655737488655777886666777888866"],
    ["301000000700030000080000400235000060000402085070801002000003009000600390010020600", 40, 14, 1, "000122222000133322400133322440113555466613557446813577466811577468888557466888777"],
    ["800025001000070000050008017000047000000800600700056803900003708080700004000000109", 38, 14, 2, "000012222000111122003111442333155422333555444335555664777786664777788864788888666"],
    ["026000000000002546807003000000659000000000004090007081009005170000000000058741000", 30, 24, 1, "000012222000111112001134422555134422555333444565333374665887774668887777666688887"],
    ["020690500000007009104080060058736002009000000007000041000050000001200000380060020", 39, 14, 1, "000123333400122223440123333400122255440115555446117755646177758666777788666888888"],
    ["000000703069807305370004062000000530000000016002070004000320009000203080203060000", 39, 12, 1, "000111112003122112003122222033344555034444555333464456777766556777886666778888888"],
    ["270003108000009307430000500307000400000306005605040000000000000050600024020400059", 33, 19, 1, "001111122001012222000011332444455332445555332444665333776655888776666688777778888"],
    ["410000008000800001000000000000025983100003026300000002240007000690052007070600000", 36, 17, 2, "000001222001111222001131224555133244655333444665334447665388877665888877665887777"],
    ["007920040800000400640012800000000310080000006000080500000000000764800250500030007", 38, 14, 3, "000111112003112222033114422033555442033544442063555547663888577666888877666887777"],
    ["003000140518000769000000010000009007900000004037000290860040000400870001000001000", 29, 22, 4, "000111222003111222003415252003415255333415555333444444666677777666887887668888877"],
    ["100200030382006000600000000590000100000405700005060078000804000028003001900600500", 38, 15, 1, "000111122000112222330114222330144555330444555336444775366777755666788888666778888"],
    ["040380000600007403000734690080006000400000200000160000034005080820000006710000004", 35, 16, 2, "000000111022221131004222231554423331555444431555544333666677777666677787688888888"],
    ["050310200017080905000030810000000006000000500080020670501060000020001000000092700", 30, 24, 1, "000111222000131222440131122400133552444335556744338556774388566777888566777888666"],
    ["080700000500946000000000039007200940000000402002194003014002300000001000003070010", 31, 18, 5, "000111222000111222030114522330414552333444455663447555663877775663888877666888877"],
    ["000000500000000000061053040000004013072030905010500000000865000250100070000017008", 40, 14, 1, "000012222300112122301111122300444555333344655734444665738888655777786665777888866"],
    ["290300400000000090070000050065000008080000001030060102000680074308100060600090000", 42, 10, 3, "000011222001111222300441552330411522333445555366444455366777888366777788666778888"],
    ["005170002802036000000040700740000000500800970429000065000050000900010050007000006", 31, 21, 2, "001111222300111242300155242330155242330055644733855644773885644778886666777788866"],
    ["000006002000053689005000340000300020000001003200670008000040000040030006007018004", 48, 4, 3, "000111122030122222033111122033445555003444455333644775886664775888666675888867777"],
    ["800009007000000504000890000700020908002605000000047290000300605049002003000034710", 40, 11, 1, "000111222001111222000331142053334442555333442555563477588866447888866677886667777"],
    ["014700000000000300400850201000000027002001004000400893020000400000002906230980700", 40, 12, 1, "001111222000012232040111132045553332645455532644475533644777838666788888666777788"],
    ["000150000000035000910000270060000000100620007500790316802000605000003020600000000", 33, 20, 2, "001112222000012122300011122333341555344444445366455555367777777366687887666888888"],
    ["060009002010040050000000300720650000501004206300005007000590700850001000000000010", 33, 20, 2, "000111122000311222040311222044331525443333555444435566778888566778788566777788666"],
    ["004200003000000021030000147105040600006000008400006000000380060092004070300700010", 29, 24, 1, "001111222000131224000331224055331244655531274655337774656837444656877778666888888"],
    ["070020046000700230008200100002001097000005000700000009000879014610530008907000000", 40, 11, 1, "000111112000112222033412255033414225033444455333445556777775866777888866788886666"],
    ["200000806000800037090006020030200405409000000027000000040000109050080003600570000", 29, 23, 3, "000012222300111122300111122303444552333444555663745585663744785667777788666788888"],
    ["020408000800000000700000080000025310007132906000004000204000501008070200601040009", 39, 11, 3, "000001122010011222011112232444533332444555333466655553466758888466777778667778888"],
    ["006007000040020000800970050200500004070480020000000705090610030030800000100703089", 40, 12, 1, "000122222000111122030111122033344444335555544333555544667777778667688778666688888"],
    ["080030054000082000090000200600508300070090001038050407000000010800003000760000030", 36, 18, 1, "000001222000111222011111233444455233645555233644557883644757883667777883666677888"],
    ["000002003030010600000030000900500017209000000004006039040395000307004090000200006", 36, 18, 1, "000111111002233111044233333044233555044222255044462555766666658776788688777778888"],
    ["000000000030700046850000007007280601070000000063000008210000000390010850100003062", 35, 18, 1, "001111222000031422053331422053531422055531466755331466758888446778788446777788666"],
    ["090080243000004980080090010000000004020000390600900002802640000250000060030000700", 35, 18, 1, "001111222300111222330011244300555224330655444333655444776655888777668888777766688"],
    ["010760400000804000020070000600900000400006000009050100065000800002345670000600510", 33, 18, 3, "000112222000111132400155532404153332444155332464555372466888377666887777666888877"],
    ["056000800009015400900003200610580000000067008830000040700100300060800000001008620", 36, 14, 2, "000111123000112223400111223440555223444555323466577333466557778466777888666788888"],
    ["040000130059030004000703600000800052000000000070400010000009875090005000085074000", 37, 16, 2, "000000111222220111322200114335255414335555444633355744663887774668888777666688877"],
    ["009100000000400501350602400102705040020010005080000000790540002000250084004000000", 36, 15, 1, "000011122000111122001122223444455233455555333444655333774666668776688688777778888"],
    ["000100809030701080800000000001200003008400000056003002002040900000012604103006020", 36, 15, 2, "000011222000111232045511332045511332444556332447556832477566838477766888777666888"],
    ["020354000700009000508002700000900020000500002351006007000700056000060000075620040", 30, 21, 2, "001112222000111122003144125003445525333444525333644555377666666777688886777788888"],
    ["600054780500100869000000100000070900000010000000985300010006053036008010000030000", 38, 15, 1, "000112222000111122001133442505133422555333444565533444665777788666788778666778888"],
    ["001403000300000000000002650000004700000091000104000839400506100000809045007200010", 43, 10, 1, "000111222000111222033141142033544442035555542333355546777777746888877666888886666"],
    ["001050000900700250600020009890200003457000000002006007080000070304070801270000080", 39, 12, 1, "000111122003111222033142252033144452003445555633447855663477885666777788666778888"],
    ["670302504300807090000100380000010600007240003003020000000000002000000000000675400", 43, 11, 1, "001111222000011222300114552330144552333444552363474855366478885666778788666777788"],
    ["000790004001000000009001000005486001204050000103000000900800360308900006000007800", 46, 7, 2, "000112222000112122303411122303415555303444455333444555677777778676788888666666888"],
    ["900070000003051072000000900057020090005006739090067005000009024000400367000000200", 38, 13, 1, "000011122030111122033142222033145552034445556333744456888774556888877666887777666"],
    ["010400087090600100820300700050700000000000006630100004060090005075010600000070002", 44, 9, 1, "000122222000111122030141122034441555634444455633335555637777788636678788666778888"],
    ["000000023000832400620000091000004109080210060000480372000000004000000017070000008", 38, 15, 1, "000112333000112333400122335401112355444612755884662755844462755888662777888666777"],
    ["700090208030500000076100032002000003060012040201040009407030006000000080000768000", 39, 11, 2, "000111222300111222330114225300414255330444455366474558336775588666778888666777788"],
    ["600420700010000000007000000080000030000708200008002006042070061001250400000014028", 25, 28, 1, "000111222000111222033441522003411552333444555366474555367774888366677788666778888"],
    ["000160000001009008700000000060000040354010000000490007400907005970600300020308090", 33, 20, 1, "000111222000111322004115332044155322645555332644455733644887737666688777668888877"],
    ["004103500000406000001030605630900008300500260006002000050068904070020000000000007", 37, 14, 2, "000111222000111222003141225303441525333644555737644555737644888737668888777666688"],
    ["503000098004000000006350000307089050070400003600003007109000840400030100000840000", 39, 12, 2, "000011122000111222001113222445553332445555533644445333667747888667777788666678888"],
    ["070000800056000900508006710830905600000850200091702500000070050000000000900240000", 32, 19, 2, "000112344000122334500122334506122344556112344556112334556777888566777788666778888"],
    ["070900020000050008000030000065000000810003500030020090007019000091500843000000980", 28, 25, 2, "000112222000112122330411122330415555630444555633444455633777777666877788666888888"],
    ["047090281000020090902800000004000000603948000100300000000000020090000000580207400", 32, 21, 2, "001111222301111442300015422303055422333055424336555444666665777666888877888887777"],
    ["000000000000100000530000068000010200100820003268400000000005004900080417400570906", 40, 13, 1, "001111222001011123000012223445553223644553333664455553644778888646777788666777888"],
    ["000000100000000026020100050600000010401000602010020009150600700768900200090040501", 38, 12, 3, "000111122000112222300011224333315244355355444335555466778888446778888666777778666"],
    ["030209500000060700060184003807500692000076100000000006071002060040000200050007000", 38, 13, 1, "000111222000113222040013252441113255444443556433333556788888556787888666777777666"],
    ["900040007004300900000009063709000408000050001301700040806030000105000000093500004", 34, 17, 2, "000111112000112112003222222033444445333445555363445557366885777666888777666888877"],
    ["809046050321009000540000000000000375000067000030000090000000186000700020000005031", 36, 18, 1, "000111122000011222001112223444552333444555633474585663478885563778788863777786666"],
    ["504006000370000020000907501600000000430600800000070000000302184046001090000704900", 33, 17, 3, "000111122300111222300441222303441552303445555333444655777776665778878666788888866"],
    ["000730009000000704009000807010450300080570000020003040895000010400000000760001950", 31, 21, 1, "000012222001111122033441222003411555333444555333444565777766566787776666788888888"],
    ["507000160000000009006530400300020000060700020000000203208010005003200010021305890", 36, 15, 1, "001111222000311222000331224550331424555531444565738884566733884667777884666677788"],
    ["050604700094080006700043000023067004600008490080010000000000000040009201000000040", 37, 16, 1, "000011222000111232001141232554441332655744332665744338655774838655778888666677788"],
    ["020000710000080030700000050270600540080706000901800076007090000008300005005000009", 33, 20, 1, "011122233012222333011422355011443355010443556000444456777788856777886856778886666"],
    ["000070900002000100070030209239000650006050090000000300600007500900800005507010000", 30, 24, 1, "000111111002111333022433333024443555024444455022265555777266668776668868777788888"],
    ["800014000000005000005040803400803902090600000200090080000000761000007009070120000", 40, 14, 1, "000112222001111222300014422303114555333344556334444556777788556778888886777866666"],
    ["006200000235000870700001324807000090000074000009000052000903017000309000000008040", 35, 17, 1, "000122222001112112300011122330444555333344455334445555666677777668877877666888888"],
    ["300420600200000890000000030800014000900000006000050080030002010140005360091630502", 43, 8, 1, "000011222000011222301114252331144452333445555333444665777778655787778666888888666"],
    ["750806300000620000000030000000050008005000100000043200000007602040700905510270080", 38, 13, 3, "000112222000111222003411252303441155333645555377644458377664458377666688777688888"],
    ["000008000082006005006104907060000020000000571010060702100007060007200003000070400", 32, 21, 1, "011111122000012222030011442333055422333555444365575544367778848666777888666677888"]
];
function* combinations(list, size, start = 0) {
    for (let i = start; i <= list.length - size; i++) {
        if (size === 1)
            yield [list[i]];
        else
            for (const tail of combinations(list, size - 1, i + 1))
                yield [list[i], ...tail];
    }
}
// One productive example per technique, computed from verified candidates only.
// A region is always a unit supplied by the puzzle, including on jigsaw boards.
function findEliminations(rules, masks) {
    const { units, digits, bits, peers, box } = rules;
    const possible = masks.map(mask => bits[mask]);
    const cells = units.slice(0, 9).flat().filter(i => masks[i]);
    const sees = (i, j) => peers[i].includes(j);
    const spots = units.map(unit => digits.map(n => unit.filter(i => masks[i] & (1 << n))));
    const positions = (g, n) => spots[g][n - 1];
    const results = new Map();
    function add(method, digits, primary, secondary, targets, remove) {
        if (results.has(method))
            return;
        const removals = targets.flatMap(i => bits[masks[i] & remove].map(n => ({ i, n })));
        if (removals.length)
            results.set(method, { type: 'elimination', method, digits, primary, secondary, removals });
    }
    for (const n of digits) {
        for (let g = 0; g < 27; g++) {
            const points = positions(g, n);
            if (points.length < 2)
                continue;
            const first = points[0];
            const cross = g < 18 ? [18 + box(first)] : [rules.row(first), 9 + rules.col(first)];
            for (const h of cross) {
                if (points.every(i => units[h].includes(i))) {
                    add(g < 18 ? 'claiming' : 'pointing', [n], points, [], positions(h, n).filter(i => !points.includes(i)), 1 << n);
                }
            }
        }
    }
    const naked = ['nakedPair', 'nakedTriple', 'nakedQuad'];
    const hidden = ['hiddenPair', 'hiddenTriple', 'hiddenQuad'];
    const fish = ['xWing', 'swordfish', 'jellyfish'];
    for (const k of [2, 3, 4]) {
        const visible = naked[k - 2], concealed = hidden[k - 2];
        for (const [g, unit] of units.entries()) {
            if (!results.has(visible)) {
                const small = unit.filter(i => possible[i].length >= 2 && possible[i].length <= k);
                for (const group of combinations(small, k)) {
                    const union = group.reduce((mask, i) => mask | masks[i], 0);
                    if (bits[union].length !== k)
                        continue;
                    add(visible, bits[union], group, [], unit.filter(i => !group.includes(i)), union);
                    if (results.has(visible))
                        break;
                }
            }
            if (!results.has(concealed)) {
                const rare = digits.filter(n => positions(g, n).length >= 2 && positions(g, n).length <= k);
                for (const group of combinations(rare, k)) {
                    const places = [...new Set(group.flatMap(n => positions(g, n)))];
                    if (places.length !== k)
                        continue;
                    const keep = group.reduce((mask, n) => mask | (1 << n), 0);
                    add(concealed, group, places, [], places, ~keep);
                    if (results.has(concealed))
                        break;
                }
            }
        }
        const method = fish[k - 2];
        for (const offset of [0, 9]) {
            const cross = offset === 0 ? rules.col : rules.row;
            for (const n of digits) {
                if (results.has(method))
                    break;
                const lines = digits.map(d => positions(offset + d - 1, n)).filter(p => p.length >= 2 && p.length <= k);
                for (const group of combinations(lines, k)) {
                    const anchors = group.flat();
                    const covers = new Set(anchors.map(cross));
                    if (covers.size !== k || [...covers].some(c => anchors.filter(i => cross(i) === c).length < 2))
                        continue;
                    add(method, [n], anchors, [], cells.filter(i => covers.has(cross(i)) && !anchors.includes(i)), 1 << n);
                    if (results.has(method))
                        break;
                }
            }
        }
    }
    const sky = rules.skyscraper(possible);
    if (sky)
        add('skyscraper', [sky.n], sky.bases, sky.roofs, sky.targets, 1 << sky.n);
    const common = (a, b) => peers[a].filter(i => sees(i, b));
    const strong = (g, n) => positions(g, n).length === 2;
    for (const n of digits) {
        if (results.has('kite'))
            break;
        for (let r = 0; r < 9; r++) {
            if (!strong(r, n))
                continue;
            for (let c = 9; c < 18; c++) {
                if (!strong(c, n))
                    continue;
                const horizontal = positions(r, n), vertical = positions(c, n);
                if (horizontal.some(i => vertical.includes(i)))
                    continue;
                for (const a of horizontal)
                    for (const b of vertical) {
                        if (box(a) !== box(b))
                            continue;
                        const x = horizontal.find(i => i !== a), y = vertical.find(i => i !== b);
                        add('kite', [n], [a, b], [x, y], common(x, y).filter(i => i !== a && i !== b), 1 << n);
                    }
            }
        }
    }
    const pairs = cells.filter(i => possible[i].length === 2);
    for (const pivot of cells) {
        const size = possible[pivot].length;
        if (size !== 2 && size !== 3)
            continue;
        const method = size === 2 ? 'xyWing' : 'xyzWing';
        if (results.has(method))
            continue;
        for (const wings of combinations(pairs.filter(i => sees(pivot, i)), 2)) {
            const a = wings[0], b = wings[1];
            const z = masks[a] & masks[b];
            const union = masks[a] | masks[b];
            if (bits[union].length !== 3 || masks[pivot] !== (size === 2 ? union ^ z : union))
                continue;
            const targets = common(a, b).filter(i => i !== pivot && (size === 2 || sees(i, pivot)));
            add(method, bits[union], [pivot], wings, targets, z);
        }
    }
    for (const wings of combinations(pairs, 2)) {
        if (results.has('wWing'))
            break;
        const a = wings[0], b = wings[1];
        if (masks[a] !== masks[b] || sees(a, b))
            continue;
        for (const n of possible[a])
            for (let g = 0; g < 27; g++) {
                if (!strong(g, n))
                    continue;
                const link = positions(g, n);
                if (link.includes(a) || link.includes(b))
                    continue;
                const [x, y] = [link[0], link[1]];
                if ((sees(a, x) && sees(b, y)) || (sees(a, y) && sees(b, x))) {
                    add('wWing', possible[a], wings, link, common(a, b).filter(i => !link.includes(i)), masks[a] ^ (1 << n));
                }
            }
    }
    // A single digit alternates along each connected component of strong links.
    for (const n of digits) {
        const links = new Map();
        for (let g = 0; g < 27; g++) {
            if (!strong(g, n))
                continue;
            const pair = positions(g, n);
            for (const i of pair) {
                if (!links.has(i))
                    links.set(i, []);
                links.get(i).push(pair.find(j => j !== i));
            }
        }
        const visited = new Set();
        for (const root of links.keys()) {
            if (visited.has(root))
                continue;
            const colors = [[root], []];
            const queue = [root];
            visited.add(root);
            for (const i of queue)
                for (const j of links.get(i)) {
                    if (visited.has(j))
                        continue;
                    visited.add(j);
                    colors[colors[0].includes(i) ? 1 : 0].push(j);
                    queue.push(j);
                }
            if (queue.length < 4)
                continue;
            for (const color of colors) {
                if (color.some(i => color.some(j => sees(i, j))))
                    add('colorWrap', [n], ...colors, color, 1 << n);
            }
            add('colorTrap', [n], ...colors, cells.filter(i => !queue.includes(i) && colors.every(color => color.some(j => sees(i, j)))), 1 << n);
        }
    }
    // Unique rectangle type 1. A swap must preserve each region, so opposite
    // corners must belong to different regions, even for irregular shapes.
    for (const extra of cells) {
        if (possible[extra].length < 3 || results.has('rectangle'))
            continue;
        for (const x of units[rules.row(extra)])
            for (const y of units[9 + rules.col(extra)]) {
                if (possible[x].length !== 2 || masks[x] !== masks[y] || (masks[extra] & masks[x]) !== masks[x])
                    continue;
                const opposite = 9 * rules.row(y) + rules.col(x);
                if (masks[x] !== masks[opposite] || box(extra) === box(opposite) || box(x) === box(y))
                    continue;
                if (new Set([extra, x, y, opposite].map(box)).size === 2) {
                    add('rectangle', possible[x], [x, y, opposite], [extra], [extra], masks[x]);
                }
            }
    }
    return [...results.values()];
}
function puzzleBank(variant) {
    return variant === 'jigsaw' ? jigsawBank : bank;
}
function variantOf(entry) {
    return entry.length === 5 ? 'jigsaw' : 'sudoku';
}
function difficultyOf(entry) {
    if (entry.length === 5)
        return entry[3] ? 2 : entry[2] ? 1 : 0;
    return entry[1] >= 4 || entry[2] >= 800 ? 2 : entry[1] >= 1.5 || entry[2] >= 300 ? 1 : 0;
}
// Numbered seeds address a bank row. Other strings use FNV-1a over UTF-8.
// Neither the active difficulty nor the previous game participates in the lookup.
function seededEntry(seed, variant) {
    const entries = puzzleBank(variant);
    const numbered = (variant === 'jigsaw' ? /^J-(\d+)$/i : /^S-(\d+)$/i).exec(seed);
    const entry = numbered && entries[Number(numbered[1]) - 1];
    if (entry)
        return entry;
    let hash = 2166136261;
    for (const byte of new TextEncoder().encode(seed)) {
        hash = Math.imul(hash ^ byte, 16777619);
    }
    return entries[(hash >>> 0) % entries.length];
}
function validMasks(data) {
    return Array.isArray(data) && data.length === 81 && data.every((n) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 1022 && n % 2 === 0);
}
const CELL_COLOR_COUNT = 6;
function validColors(data) {
    return Array.isArray(data) && data.length === 81 && data.every((n) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= CELL_COLOR_COUNT);
}
function validStep(data, clues, solution) {
    return isObject(data) && typeof data.selected === 'number' &&
        Number.isInteger(data.selected) && data.selected >= 0 && data.selected < 81 &&
        Array.isArray(data.values) && data.values.length === 81 &&
        data.values.every((n, i) => typeof n === 'number' && Number.isInteger(n) &&
            n >= 0 && n <= 9 && (!clues[i] || clues[i] === n)) &&
        validMasks(data.notes) && (data.excluded === undefined || (validMasks(data.excluded) &&
        data.excluded.every((mask, i) => !(mask & (1 << solution[i]))))) &&
        (data.colors === undefined || validColors(data.colors));
}
class Session {
    entry;
    rules;
    seed;
    clues;
    solution;
    step;
    history = [];
    elapsed = 0;
    started = false;
    pencil = false;
    // These belong to the attempt, outside the undo history.
    assisted = false;
    recorded = false;
    constructor(entry, seed) {
        this.entry = entry;
        const variant = variantOf(entry);
        this.rules = entry.length === 5 ? createSudoku(entry[4]) : Sudoku;
        const prefix = variant === 'jigsaw' ? 'J-' : 'S-';
        this.seed = seed ?? prefix + String(puzzleBank(variant).indexOf(entry) + 1).padStart(3, '0');
        this.clues = Array.from(entry[0], n => Number(n));
        const result = this.rules.search(this.clues);
        if (result.count !== 1 || !result.solution)
            throw new Error('Invalid puzzle');
        this.solution = result.solution;
        this.step = {
            values: this.clues.slice(), notes: Array(81).fill(0),
            selected: [30, 31, 32, 40, 41, 49, 50].find(i => !this.clues[i]) ?? this.clues.indexOf(0)
        };
    }
    static fresh(level, current, variant = current ? variantOf(current) : 'sudoku') {
        const choices = puzzleBank(variant).filter(e => difficultyOf(e) === level && e !== current);
        return new Session(choices[Math.floor(Math.random() * choices.length)]);
    }
    static fromSeed(raw, variant = 'sudoku') {
        const seed = raw.trim().normalize('NFC');
        if (!seed)
            return undefined;
        return new Session(seededEntry(seed, variant), seed);
    }
    static restore(data, variant = 'sudoku') {
        if (!isObject(data))
            return;
        const entry = puzzleBank(variant).find(e => e[0] === data.id && e[4] === data.regions);
        if (!entry)
            return;
        const seeded = typeof data.seed === 'string' ? Session.fromSeed(data.seed, variant) : undefined;
        const session = seeded?.entry === entry ? seeded : new Session(entry);
        if (!validStep(data.step, session.clues, session.solution) || !Array.isArray(data.history) ||
            !data.history.every((x) => validStep(x, session.clues, session.solution)))
            return;
        session.step = data.step;
        session.history = data.history;
        session.elapsed = typeof data.elapsed === 'number' && Number.isFinite(data.elapsed) ? Math.max(0, data.elapsed) : 0;
        session.started = data.started === true;
        session.pencil = data.pencil === true;
        session.assisted = data.assisted === true || (data.assisted === undefined &&
            [session.step, ...session.history].some(step => step.excluded?.some(Boolean)));
        session.recorded = data.recorded === true || session.won;
        return session;
    }
    toJSON() {
        const { step, history, elapsed, started, pencil, assisted, recorded } = this;
        return { id: this.entry[0], regions: this.entry[4], seed: this.seed, step, history, elapsed, started, pencil, assisted, recorded };
    }
    get won() { return this.solution.every((n, i) => n === this.step.values[i]); }
    reset() {
        return new Session(this.entry, this.seed);
    }
    remember() {
        const { values, notes, colors } = this.step;
        this.history.push({
            ...this.step,
            values: values.slice(),
            notes: notes.slice(),
            ...(colors ? { colors: colors.slice() } : {})
        });
        this.started = true;
    }
    colorAt(i) {
        return this.step.colors?.[i] ?? 0;
    }
    hasColors() {
        return !!this.step.colors?.some(Boolean);
    }
    setColor(color, i = this.step.selected) {
        if (this.won || !Number.isInteger(color) || color < 0 || color > CELL_COLOR_COUNT)
            return false;
        const current = this.colorAt(i);
        if (current === color)
            return false;
        this.remember();
        const colors = this.step.colors ? this.step.colors.slice() : Array(81).fill(0);
        colors[i] = color;
        if (colors.some(Boolean))
            this.step.colors = colors;
        else
            delete this.step.colors;
        return true;
    }
    clearColors() {
        if (this.won || !this.hasColors())
            return false;
        this.remember();
        delete this.step.colors;
        return true;
    }
    candidateMask(i) {
        return this.rules.candidateMask(this.step.values, i) & ~(this.step.excluded?.[i] ?? 0);
    }
    hints(alternatives = true) {
        const { values, selected } = this.step;
        const masks = values.map((_, i) => this.candidateMask(i));
        const possible = masks.map(mask => this.rules.bits[mask]);
        const basic = this.rules.placements(values, this.solution, selected, possible);
        if (basic[0]?.type === 'error' || (!alternatives && basic.length))
            return basic;
        const hints = [...basic, ...findEliminations(this.rules, masks)];
        if (hints.length)
            return hints;
        const trial = this.rules.trialHint(values, this.solution, selected, possible);
        return trial ? [trial] : [];
    }
    requestHints() {
        const choices = this.hints();
        if (choices.length)
            this.started = this.assisted = true;
        return choices;
    }
    nextHint() {
        return this.hints(false)[0] ?? null;
    }
    applyElimination(pattern) {
        const changes = new Map();
        for (const { i, n } of pattern.removals) {
            if (this.solution[i] === n || !(this.candidateMask(i) & (1 << n)))
                return false;
            changes.set(i, (changes.get(i) ?? 0) | (1 << n));
        }
        if (!changes.size)
            return false;
        this.remember();
        const excluded = this.step.excluded?.slice() ?? Array(81).fill(0);
        for (const [i, mask] of changes) {
            excluded[i] |= mask;
            this.step.notes[i] = (this.step.notes[i] || this.candidateMask(i)) & ~mask;
        }
        this.assisted = true;
        this.step.excluded = excluded;
        return true;
    }
    autoNotes(countsAsAssist = true) {
        const { values, notes } = this.step;
        const computed = values.map((_, i) => this.candidateMask(i));
        if (computed.every((mask, i) => mask === notes[i]))
            return false;
        this.remember();
        if (countsAsAssist)
            this.assisted = true;
        this.step.notes = computed;
        return true;
    }
    input(n, applyHint = false, forceValue = false) {
        const { selected: i, values, notes } = this.step;
        if (this.clues[i] || this.won)
            return false;
        const draft = !applyHint && !forceValue && this.pencil && n !== 0;
        if (draft ? !!values[i] : n === values[i] && !notes[i])
            return false;
        this.remember();
        if (applyHint)
            this.assisted = true;
        if (draft) {
            notes[i] ^= 1 << n;
        }
        else {
            if (values[i] && values[i] === this.solution[i])
                delete this.step.excluded;
            values[i] = n;
            notes[i] = 0;
            if (n === this.solution[i]) {
                for (const j of this.rules.peers[i])
                    notes[j] &= ~(1 << n);
            }
        }
        return true;
    }
    undo() {
        const previous = this.history.pop();
        if (previous)
            this.step = previous;
    }
}
function validFinish(value) {
    return isObject(value) && typeof value.seed === 'string' && !!value.seed.trim() &&
        typeof value.elapsed === 'number' && Number.isSafeInteger(value.elapsed) && value.elapsed >= 0 &&
        typeof value.finishedAt === 'number' && Number.isSafeInteger(value.finishedAt) &&
        value.finishedAt >= 0 && value.finishedAt <= 8.64e15;
}
function compareFinishes(a, b) {
    return a.elapsed - b.elapsed || a.finishedAt - b.finishedAt;
}
function formatDuration(ms, precise = false) {
    const seconds = Math.floor(ms / 1000);
    const clock = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
    return precise ? clock + '.' + String(Math.floor(ms % 1000)).padStart(3, '0') : clock;
}
class SudokuRecords {
    boards = {};
    limit = 10;
    autoAssist = true;
    get capacity() { return this.limit; }
    setCapacity(n) {
        if (!Number.isInteger(n) || n < 1 || n > 100)
            return false;
        this.limit = n;
        for (const board of Object.values(this.boards))
            board.best.splice(n);
        return true;
    }
    standings(variant, level, assisted) {
        const key = variant + '.' + level + (assisted ? '.assisted' : '.clear');
        return this.boards[key] ??= { count: 0, best: [] };
    }
    // An undo after winning must not submit the same attempt again.
    finish(game, now = Date.now()) {
        if (!game.won || game.recorded)
            return;
        const board = this.standings(variantOf(game.entry), difficultyOf(game.entry), game.assisted);
        const result = { seed: game.seed, elapsed: Math.floor(game.elapsed), finishedAt: now };
        board.count++;
        board.best.push(result);
        board.best.sort(compareFinishes);
        board.best.splice(this.limit);
        game.recorded = true;
        return { result, rank: board.best.indexOf(result) + 1 };
    }
    static restore(data) {
        const records = new SudokuRecords();
        if (!isObject(data))
            return records;
        if (typeof data.limit === 'number')
            records.setCapacity(data.limit);
        records.autoAssist = data.autoAssist !== false;
        if (!isObject(data.boards))
            return records;
        for (const [key, board] of Object.entries(data.boards)) {
            if (!/^(sudoku|jigsaw)\.[012]\.(clear|assisted)$/.test(key) ||
                !isObject(board) || !Array.isArray(board.best))
                continue;
            const valid = board.best.filter(validFinish);
            const count = typeof board.count === 'number' && Number.isSafeInteger(board.count)
                ? Math.max(board.count, valid.length) : valid.length;
            records.boards[key] = { count, best: valid.sort(compareFinishes).slice(0, records.limit) };
        }
        return records;
    }
}
var Mines;
(function (Mines) {
    Mines.sizes = [10, 25, 50, 200, 500];
    Mines.minSide = 5;
    Mines.maxSide = 1000;
    Mines.maxNoGuessSide = 32;
    Mines.levels = ['easy', 'medium', 'hard'];
    Mines.density = { easy: .12, medium: .16, hard: .20 };
    Mines.isValidSide = (n) => typeof n === 'number' && Number.isInteger(n) && n >= Mines.minSide && n <= Mines.maxSide;
    Mines.mineCount = (side, level) => Math.max(1, Math.min(side * side - 9, Math.round(side * side * Mines.density[level])));
    function createBoard(side, level) {
        const total = Mines.mineCount(side, level);
        const cells = Array.from({ length: side * side }, (_, i) => i);
        const around = cells.map(i => {
            const neighbors = [];
            const x = i % side, y = Math.floor(i / side);
            for (let r = Math.max(0, y - 1); r <= Math.min(side - 1, y + 1); r++) {
                for (let c = Math.max(0, x - 1); c <= Math.min(side - 1, x + 1); c++) {
                    if (r * side + c !== i)
                        neighbors.push(r * side + c);
                }
            }
            return neighbors;
        });
        function count(layout, i) {
            let n = 0;
            for (const j of around[i])
                if (layout.has(j))
                    n++;
            return n;
        }
        // Flags are guesses. Only revealed numbers and the mine total are evidence.
        function constraints(layout, open) {
            const clues = [];
            for (const i of open) {
                const area = around[i].filter(j => !open.has(j));
                if (area.length)
                    clues.push({ area, count: count(layout, i) });
            }
            clues.push({ area: cells.filter(i => !open.has(i)), count: total });
            return clues;
        }
        // -1 unknown, 0 safe, 1 mine. Return a frontier cell to branch on, or
        // -1 if only the global total remains. null means a contradiction.
        function propagate(clues, state, layout) {
            for (;;) {
                let changed = false, branch = -1, smallest = Infinity;
                for (const clue of clues) {
                    let left = clue.count, unknown = 0, last = -1, original = 0;
                    for (const i of clue.area) {
                        if (state[i] === -1) {
                            unknown++;
                            last = i;
                            if (layout.has(i))
                                original++;
                        }
                        else
                            left -= state[i];
                    }
                    if (left < 0 || left > unknown)
                        return null;
                    if (!unknown)
                        continue;
                    if (left === 0 || left === unknown) {
                        for (const i of clue.area)
                            if (state[i] === -1)
                                state[i] = left ? 1 : 0;
                        changed = true;
                    }
                    else if (clue !== clues.at(-1)) {
                        // Resolve conflicts near the target before branching on distant regions.
                        const priority = unknown + (original === left ? 8 : 0);
                        if (priority < smallest) {
                            smallest = priority;
                            branch = last;
                        }
                    }
                }
                if (!changed)
                    return branch;
            }
        }
        // Try to refute safety. A witness doubles as the final layout on a guess.
        // Prefer the original placement, but explore both values before proving safe.
        function withMine(layout, open, target) {
            if (open.has(target))
                return null;
            if (layout.has(target))
                return layout;
            // A swap outside all visible clues needs no search.
            if (around[target].every(i => !open.has(i))) {
                for (const i of layout)
                    if (around[i].every(j => !open.has(j))) {
                        const result = new Set(layout);
                        result.delete(i);
                        result.add(target);
                        return result;
                    }
            }
            const clues = constraints(layout, open);
            function search(state) {
                const i = propagate(clues, state, layout);
                if (i === null)
                    return null;
                if (i === -1) {
                    const result = new Set(cells.filter(j => state[j] === 1));
                    // Unconstrained cells are interchangeable. Fill them without branching.
                    for (const pool of [layout, cells]) {
                        for (const j of pool)
                            if (state[j] === -1 && result.size < total)
                                result.add(j);
                    }
                    return result;
                }
                const first = Number(layout.has(i));
                const copy = state.slice();
                copy[i] = first;
                const result = search(copy);
                if (result)
                    return result;
                state[i] = 1 - first;
                return search(state);
            }
            const state = new Int8Array(cells.length).fill(-1);
            for (const j of open)
                state[j] = 0;
            state[target] = 1;
            return search(state);
        }
        function expand(layout, open, queue, flags) {
            for (const i of queue) {
                if (open.has(i) || flags?.has(i))
                    continue;
                open.add(i);
                if (count(layout, i) === 0)
                    queue.push(...around[i]);
            }
        }
        // Each opening is one click. A number outside every opening needs its own click.
        function benchmark(layout) {
            const reached = new Set();
            let openings = 0;
            for (const i of cells) {
                if (layout.has(i) || reached.has(i) || count(layout, i))
                    continue;
                expand(layout, reached, [i]);
                openings++;
            }
            return openings + cells.length - layout.size - reached.size;
        }
        // Replay only deductions. Revisit a clue when a neighbor becomes known,
        // instead of scanning the whole board again for every wave of new clues.
        function solve(layout, first) {
            const state = new Int8Array(cells.length).fill(-1);
            const queue = [];
            let remaining = total, unknown = cells.length;
            function mark(i, mine) {
                state[i] = mine;
                unknown--;
                remaining -= mine;
                if (!mine)
                    queue.push(i);
                for (const j of around[i])
                    if (state[j] === 0)
                        queue.push(j);
            }
            mark(first, 0);
            for (const i of queue) {
                let left = 0, hidden = 0;
                for (const j of around[i]) {
                    if (layout.has(j))
                        left++;
                    if (state[j] === 1)
                        left--;
                    if (state[j] === -1)
                        hidden++;
                }
                if (hidden && (left === 0 || left === hidden)) {
                    for (const j of around[i])
                        if (state[j] === -1)
                            mark(j, left ? 1 : 0);
                }
            }
            // The global mine count resolves all remaining tiles in either case.
            return remaining === 0 || remaining === unknown ? null : state;
        }
        function solvable(layout, first) {
            return benchmark(layout) > 1 && !solve(layout, first);
        }
        function generate(first, random = Math.random) {
            // After a stalled random board, use a repeatable sequence so every
            // supported starting position can be checked even with a broken RNG.
            let seed = first + 1;
            const fallback = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2 ** 32;
            for (let attempt = 0; attempt < 4; attempt++) {
                if (attempt)
                    random = fallback;
                const pool = cells.filter(i => i !== first && !around[first].includes(i));
                const pick = (list) => list[Math.floor(random() * list.length)];
                for (let i = 0; i < total; i++) {
                    const j = i + Math.floor(random() * (pool.length - i));
                    [pool[i], pool[j]] = [pool[j], pool[i]];
                }
                const layout = new Set(pool.slice(0, total));
                for (let step = 0; step < 64; step++) {
                    const stuck = solve(layout, first);
                    if (!stuck) {
                        if (benchmark(layout) > 1)
                            return layout;
                        break;
                    }
                    // Move a mine on the stalled frontier, then re-prove from scratch.
                    const blocked = [...layout].filter(i => stuck[i] === -1 && around[i].some(j => stuck[j] === 0));
                    const from = pick(blocked.length ? blocked : [...layout].filter(i => stuck[i] === -1));
                    const to = pick(pool.filter(i => !layout.has(i)));
                    layout.delete(from);
                    layout.add(to);
                }
            }
            throw new Error('No solvable layout');
        }
        return { side, level, cells, total, count, around, expand, withMine, generate, solvable, benchmark };
    }
    class Game {
        mode;
        board;
        constructor(mode, side = 10, level = 'medium') {
            this.mode = mode;
            this.board = createBoard(side, level);
        }
        fresh() { return new Game(this.mode, this.board.side, this.board.level); }
        benchmark = 0;
        open = new Set();
        flags = new Set();
        layout = new Set();
        hit = -1;
        guessed = false;
        toJSON() {
            return { mode: this.mode, side: this.board.side, level: this.board.level, open: [...this.open], flags: [...this.flags], layout: [...this.layout] };
        }
        static restore(data) {
            if (!isObject(data) || (data.mode !== 'normal' && data.mode !== 'expert'))
                return;
            const rawSide = data.side === undefined ? 10 : data.side;
            const side = Mines.isValidSide(rawSide) && rawSide <= Mines.maxNoGuessSide ? rawSide : undefined;
            const level = Mines.levels.find(l => l === (data.level === undefined ? 'medium' : data.level));
            if (!side || !level)
                return;
            const game = new Game(data.mode, side, level);
            const { cells, total, solvable } = game.board;
            const valid = (a) => Array.isArray(a) && a.length <= cells.length &&
                a.every(i => Number.isInteger(i) && i >= 0 && i < cells.length) && new Set(a).size === a.length;
            if (!valid(data.open) || !valid(data.flags) || !valid(data.layout))
                return;
            game.layout = new Set(data.layout);
            if (data.flags.length > total || data.open.some(i => game.layout.has(i)))
                return;
            for (const i of data.open)
                game.open.add(i);
            for (const i of data.flags) {
                if (game.open.has(i))
                    return;
                game.flags.add(i);
            }
            const first = data.open[0];
            if (first === undefined)
                return game.layout.size ? undefined : game;
            if (game.layout.size !== total || game.won || game.clue(first) || !solvable(game.layout, first))
                return;
            game.benchmark = game.board.benchmark(game.layout);
            return game;
        }
        get won() { return this.open.size === this.board.cells.length - this.board.total; }
        get over() { return this.hit >= 0 || this.won; }
        clue(i) { return this.board.count(this.layout, i); }
        flag(i) {
            if (this.over || this.open.has(i))
                return;
            if (!this.flags.delete(i) && this.flags.size < this.board.total)
                this.flags.add(i);
        }
        reveal(i) {
            if (this.over || this.flags.has(i))
                return;
            const { count, around, generate, expand, withMine } = this.board;
            let targets = [i];
            if (this.open.has(i)) {
                if (count(this.flags, i) !== this.clue(i))
                    return;
                targets = around[i].filter(j => !this.open.has(j) && !this.flags.has(j));
            }
            if (!this.layout.size) {
                this.layout = generate(i);
                this.benchmark = this.board.benchmark(this.layout);
            }
            else {
                // A chord is one move. Test every target against the pre-move clues.
                for (const j of targets) {
                    const losing = this.mode === 'expert' ? withMine(this.layout, this.open, j)
                        : this.layout.has(j) ? this.layout : null;
                    if (losing) {
                        this.guessed = !this.layout.has(j);
                        this.layout = losing;
                        this.hit = j;
                        return;
                    }
                }
            }
            expand(this.layout, this.open, targets, this.flags);
            if (this.won)
                for (const j of this.layout)
                    this.flags.add(j);
        }
        get cellCount() { return this.board.cells.length; }
        get openCount() { return this.open.size; }
        get flagCount() { return this.flags.size; }
        isOpen(i) { return this.open.has(i); }
        isFlag(i) { return this.flags.has(i); }
        isMine(i) { return this.layout.has(i); }
    }
    Mines.Game = Game;
    function packBits(src) {
        const out = new Uint8Array((src.length + 7) >> 3);
        for (let i = 0; i < src.length; i++) {
            if (src[i])
                out[i >> 3] = out[i >> 3] | (1 << (i & 7));
        }
        return out;
    }
    function unpackBits(src, len, dst) {
        let count = 0;
        for (let i = 0; i < len; i++) {
            if ((src[i >> 3] >> (i & 7)) & 1) {
                dst[i] = 1;
                count++;
            }
        }
        return count;
    }
    class LargeGame {
        mode;
        board;
        cellCount;
        mines;
        clues;
        opened;
        flagged;
        generated = false;
        benchmark = 0;
        openCount = 0;
        flagCount = 0;
        hit = -1;
        guessed = false;
        lastOpened = [];
        constructor(mode, side, level = 'medium') {
            this.mode = mode;
            const total = Mines.mineCount(side, level);
            this.board = { side, level, total };
            this.cellCount = side * side;
            this.mines = new Uint8Array(this.cellCount);
            this.clues = new Uint8Array(this.cellCount);
            this.opened = new Uint8Array(this.cellCount);
            this.flagged = new Uint8Array(this.cellCount);
        }
        fresh() { return new LargeGame(this.mode, this.board.side, this.board.level); }
        get won() { return this.openCount === this.cellCount - this.board.total; }
        get over() { return this.hit >= 0 || this.won; }
        isOpen(i) { return this.opened[i] === 1; }
        isFlag(i) { return this.flagged[i] === 1; }
        isMine(i) { return this.mines[i] === 1; }
        clue(i) { return this.clues[i] ?? 0; }
        generate(first) {
            const { side, total } = this.board;
            const fx = first % side, fy = Math.floor(first / side);
            const n = this.cellCount;
            let placed = 0;
            // Fast rejection sampling avoids allocating a 1M-element pool array.
            while (placed < total) {
                const idx = Math.floor(Math.random() * n);
                if (this.mines[idx])
                    continue;
                const x = idx % side, y = Math.floor(idx / side);
                if (Math.abs(x - fx) <= 1 && Math.abs(y - fy) <= 1)
                    continue;
                this.mines[idx] = 1;
                placed++;
                const r0 = Math.max(0, y - 1), r1 = Math.min(side - 1, y + 1);
                const c0 = Math.max(0, x - 1), c1 = Math.min(side - 1, x + 1);
                for (let r = r0; r <= r1; r++) {
                    const row = r * side;
                    for (let c = c0; c <= c1; c++) {
                        const j = row + c;
                        if (j !== idx)
                            this.clues[j] = this.clues[j] + 1;
                    }
                }
            }
            this.generated = true;
        }
        flag(i) {
            if (this.over || i < 0 || i >= this.cellCount || this.opened[i])
                return;
            if (this.flagged[i]) {
                this.flagged[i] = 0;
                this.flagCount--;
            }
            else if (this.flagCount < this.board.total) {
                this.flagged[i] = 1;
                this.flagCount++;
            }
        }
        reveal(i) {
            if (this.over || i < 0 || i >= this.cellCount || this.flagged[i])
                return;
            const { side } = this.board;
            const targets = [];
            if (this.opened[i]) {
                const x = i % side, y = Math.floor(i / side);
                const r0 = Math.max(0, y - 1), r1 = Math.min(side - 1, y + 1);
                const c0 = Math.max(0, x - 1), c1 = Math.min(side - 1, x + 1);
                let flagsAround = 0;
                for (let r = r0; r <= r1; r++) {
                    const row = r * side;
                    for (let c = c0; c <= c1; c++) {
                        const j = row + c;
                        if (j !== i && this.flagged[j])
                            flagsAround++;
                    }
                }
                if (flagsAround !== this.clues[i])
                    return;
                for (let r = r0; r <= r1; r++) {
                    const row = r * side;
                    for (let c = c0; c <= c1; c++) {
                        const j = row + c;
                        if (j !== i && !this.opened[j] && !this.flagged[j])
                            targets.push(j);
                    }
                }
            }
            else {
                targets.push(i);
            }
            if (!this.generated)
                this.generate(i);
            for (const j of targets) {
                if (this.mines[j]) {
                    this.hit = j;
                    return;
                }
            }
            const queue = [];
            this.lastOpened = [];
            for (const j of targets) {
                if (!this.opened[j] && !this.flagged[j]) {
                    this.opened[j] = 1;
                    this.openCount++;
                    if (this.lastOpened.length < 600)
                        this.lastOpened.push(j);
                    if (this.clues[j] === 0)
                        queue.push(j);
                }
            }
            for (let head = 0; head < queue.length; head++) {
                const cur = queue[head];
                const x = cur % side, y = Math.floor(cur / side);
                const r0 = Math.max(0, y - 1), r1 = Math.min(side - 1, y + 1);
                const c0 = Math.max(0, x - 1), c1 = Math.min(side - 1, x + 1);
                for (let r = r0; r <= r1; r++) {
                    const row = r * side;
                    for (let c = c0; c <= c1; c++) {
                        const j = row + c;
                        if (!this.opened[j] && !this.flagged[j] && !this.mines[j]) {
                            this.opened[j] = 1;
                            this.openCount++;
                            if (this.lastOpened.length < 600)
                                this.lastOpened.push(j);
                            if (this.clues[j] === 0)
                                queue.push(j);
                        }
                    }
                }
            }
            if (this.won) {
                for (let j = 0; j < this.cellCount; j++) {
                    if (this.mines[j] && !this.flagged[j]) {
                        this.flagged[j] = 1;
                        this.flagCount++;
                    }
                }
            }
        }
        snapshot() {
            return {
                mode: this.mode,
                side: this.board.side,
                level: this.board.level,
                generated: this.generated,
                mines: packBits(this.mines),
                opened: packBits(this.opened),
                flagged: packBits(this.flagged)
            };
        }
        static restoreSnapshot(data) {
            if (!isObject(data) || (data.mode !== 'normal' && data.mode !== 'expert'))
                return;
            if (!Mines.isValidSide(data.side) || data.side <= Mines.maxNoGuessSide)
                return;
            const level = Mines.levels.find(l => l === data.level);
            if (!level || typeof data.generated !== 'boolean')
                return;
            if (!(data.mines instanceof Uint8Array) || !(data.opened instanceof Uint8Array) || !(data.flagged instanceof Uint8Array))
                return;
            const expectedBytes = (data.side * data.side + 7) >> 3;
            if (data.mines.length !== expectedBytes || data.opened.length !== expectedBytes || data.flagged.length !== expectedBytes)
                return;
            const game = new LargeGame(data.mode, data.side, level);
            const mineCountLoaded = unpackBits(data.mines, game.cellCount, game.mines);
            const openCount = unpackBits(data.opened, game.cellCount, game.opened);
            const flagCount = unpackBits(data.flagged, game.cellCount, game.flagged);
            if (data.generated && mineCountLoaded !== game.board.total)
                return;
            if (!data.generated && (mineCountLoaded !== 0 || openCount !== 0))
                return;
            if (flagCount > game.board.total)
                return;
            for (let i = 0; i < game.cellCount; i++) {
                if (game.opened[i] && (game.mines[i] || game.flagged[i]))
                    return;
            }
            if (openCount >= game.cellCount - game.board.total)
                return;
            game.generated = data.generated;
            game.openCount = openCount;
            game.flagCount = flagCount;
            if (data.generated) {
                const { side } = game.board;
                for (let idx = 0; idx < game.cellCount; idx++) {
                    if (!game.mines[idx])
                        continue;
                    const x = idx % side, y = Math.floor(idx / side);
                    const r0 = Math.max(0, y - 1), r1 = Math.min(side - 1, y + 1);
                    const c0 = Math.max(0, x - 1), c1 = Math.min(side - 1, x + 1);
                    for (let r = r0; r <= r1; r++) {
                        const row = r * side;
                        for (let c = c0; c <= c1; c++) {
                            const j = row + c;
                            if (j !== idx)
                                game.clues[j] = game.clues[j] + 1;
                        }
                    }
                }
            }
            return game;
        }
    }
    Mines.LargeGame = LargeGame;
    function create(mode, side = 10, level = 'medium') {
        return side > Mines.maxNoGuessSide ? new LargeGame(mode, side, level) : new Game(mode, side, level);
    }
    Mines.create = create;
})(Mines || (Mines = {}));
var Hexcells;
(function (Hexcells) {
    // Flat-top hex clockwise neighbor directions
    Hexcells.DIRS = [
        { q: 1, r: 0 },
        { q: 1, r: -1 },
        { q: 0, r: -1 },
        { q: -1, r: 0 },
        { q: -1, r: 1 },
        { q: 0, r: 1 },
    ];
    // Line clue ray directions
    Hexcells.LINE_DIRS = [
        { q: 0, r: 1 }, // 0: vertical down
        { q: 1, r: 0 }, // 1: diagonal down-right
        { q: -1, r: 1 }, // 2: diagonal down-left
    ];
    Hexcells.DIFFICULTIES = ['easy', 'medium', 'hard'];
    function coordKey(q, r) {
        return q + ',' + r;
    }
    Hexcells.coordKey = coordKey;
    function hexDist(a, b) {
        const dq = a.q - b.q;
        const dr = a.r - b.r;
        const ds = (-a.q - a.r) - (-b.q - b.r);
        return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(ds));
    }
    Hexcells.hexDist = hexDist;
    /** Flat-top axial to pixel center (unit radius R = 1). */
    function axialToPixel(q, r, radius = 1) {
        return {
            x: radius * 1.5 * q,
            y: radius * Math.sqrt(3) * (r + q / 2),
        };
    }
    Hexcells.axialToPixel = axialToPixel;
    function formatClue(count, kind) {
        if (kind === 'contiguous')
            return '{' + count + '}';
        if (kind === 'separated')
            return '-' + count + '-';
        return String(count);
    }
    Hexcells.formatClue = formatClue;
    /** Check whether a subset of 6-ring neighbor slots (0..5) forms a single contiguous arc. */
    function isRingContiguous(slots) {
        const n = slots.length;
        if (n <= 1 || n === 6)
            return true;
        let mask = 0;
        for (const s of slots)
            mask |= 1 << s;
        let adjPairs = 0;
        for (let i = 0; i < 6; i++) {
            if ((mask & (1 << i)) && (mask & (1 << ((i + 1) % 6))))
                adjPairs++;
        }
        return adjPairs === n - 1;
    }
    Hexcells.isRingContiguous = isRingContiguous;
    /** Check whether selected step indices along a line are strictly consecutive without any gap/hole. */
    function isLineContiguous(steps) {
        if (steps.length <= 1)
            return true;
        for (let i = 1; i < steps.length; i++) {
            if (steps[i] !== steps[i - 1] + 1)
                return false;
        }
        return true;
    }
    Hexcells.isLineContiguous = isLineContiguous;
    // Deterministic PRNG (Mulberry32 + FNV-1a string hash)
    function hashSeed(seed) {
        let h = 2166136261 >>> 0;
        for (let i = 0; i < seed.length; i++) {
            h ^= seed.charCodeAt(i);
            h = Math.imul(h, 16777619) >>> 0;
        }
        return h || 0x9e3779b9;
    }
    function makeRng(seed) {
        let a = hashSeed(seed);
        return () => {
            a = (a + 0x6d2b79f5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    function randomSeed() {
        const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
        let out = '';
        for (let i = 0; i < 6; i++) {
            out += chars[Math.floor(Math.random() * chars.length)];
        }
        return out;
    }
    Hexcells.randomSeed = randomSeed;
    function normalizeSeed(raw) {
        const cleaned = raw.trim().toUpperCase().replace(/[^0-9A-Z_-]/g, '').slice(0, 16);
        return cleaned || randomSeed();
    }
    Hexcells.normalizeSeed = normalizeSeed;
    function buildTopology(cells) {
        const byCoord = new Map();
        for (let i = 0; i < cells.length; i++) {
            byCoord.set(coordKey(cells[i].q, cells[i].r), i);
        }
        const neighbors = cells.map(c => {
            const list = [];
            for (let slot = 0; slot < 6; slot++) {
                const d = Hexcells.DIRS[slot];
                const id = byCoord.get(coordKey(c.q + d.q, c.r + d.r));
                if (id !== undefined)
                    list.push({ id, slot });
            }
            return list;
        });
        const flowers = cells.map((c, idx) => {
            const list = [];
            for (let j = 0; j < cells.length; j++) {
                if (j === idx)
                    continue;
                if (hexDist(c, cells[j]) <= 2)
                    list.push(j);
            }
            return list;
        });
        return { neighbors, flowers, byCoord };
    }
    Hexcells.buildTopology = buildTopology;
    function buildActiveConstraints(puzzle, topo, revealed) {
        const out = [];
        const { cells, lines } = puzzle;
        for (const cell of cells) {
            if (!revealed.has(cell.id))
                continue;
            if (!cell.isBlue && cell.neighborClue) {
                const nbs = topo.neighbors[cell.id];
                const unknown = [];
                let knownBlue = 0;
                const allCells = [];
                const positions = [];
                for (const nb of nbs) {
                    allCells.push(nb.id);
                    positions.push(nb.slot);
                    if (revealed.has(nb.id)) {
                        if (cells[nb.id].isBlue)
                            knownBlue++;
                    }
                    else {
                        unknown.push(nb.id);
                    }
                }
                if (unknown.length > 0) {
                    out.push({
                        source: 'neighbor',
                        sourceId: cell.id,
                        kind: cell.neighborClue.kind,
                        totalNeed: cell.neighborClue.count,
                        allCells,
                        positions,
                        isRing: true,
                        unknown,
                        need: cell.neighborClue.count - knownBlue,
                    });
                }
            }
            else if (cell.isBlue && cell.flowerClue !== null) {
                const fl = topo.flowers[cell.id];
                const unknown = [];
                let knownBlue = 0;
                for (const id of fl) {
                    if (revealed.has(id)) {
                        if (cells[id].isBlue)
                            knownBlue++;
                    }
                    else {
                        unknown.push(id);
                    }
                }
                if (unknown.length > 0) {
                    out.push({
                        source: 'flower',
                        sourceId: cell.id,
                        kind: 'plain',
                        totalNeed: cell.flowerClue,
                        allCells: fl,
                        positions: [],
                        isRing: false,
                        unknown,
                        need: cell.flowerClue - knownBlue,
                    });
                }
            }
        }
        for (const line of lines) {
            const unknown = [];
            let knownBlue = 0;
            for (const id of line.cells) {
                if (revealed.has(id)) {
                    if (cells[id].isBlue)
                        knownBlue++;
                }
                else {
                    unknown.push(id);
                }
            }
            if (unknown.length > 0) {
                out.push({
                    source: 'line',
                    sourceId: line.id,
                    kind: line.kind,
                    totalNeed: line.count,
                    allCells: line.cells,
                    positions: line.steps,
                    isRing: false,
                    unknown,
                    need: line.count - knownBlue,
                });
            }
        }
        return out;
    }
    /** Check whether a full assignment of a constraint's cells satisfies its kind (plain / contiguous / separated). */
    function constraintSatisfied(c, puzzle, revealed, assign) {
        let blueCount = 0;
        const bluePos = [];
        for (let i = 0; i < c.allCells.length; i++) {
            const id = c.allCells[i];
            const val = revealed.has(id) ? puzzle.cells[id].isBlue : assign.get(id);
            if (val) {
                blueCount++;
                if (c.kind !== 'plain')
                    bluePos.push(c.positions[i]);
            }
        }
        if (blueCount !== c.totalNeed)
            return false;
        if (c.kind === 'plain')
            return true;
        const contig = c.isRing ? isRingContiguous(bluePos) : isLineContiguous(bluePos);
        return c.kind === 'contiguous' ? contig : !contig;
    }
    /** Single-constraint exact deduction. Returns all forced moves from this constraint alone. */
    function deduceSingle(c, puzzle, revealed) {
        const k = c.unknown.length;
        if (k === 0)
            return [];
        if (c.need === 0) {
            return c.unknown.map(id => ({ cellId: id, action: 'black' }));
        }
        if (c.need === k) {
            return c.unknown.map(id => ({ cellId: id, action: 'blue' }));
        }
        if (c.kind === 'plain' || k > 12)
            return [];
        // Enumerate valid combinations of size c.need from k unknown cells
        const alwaysBlue = new Uint8Array(k);
        const alwaysBlack = new Uint8Array(k);
        alwaysBlue.fill(1);
        alwaysBlack.fill(1);
        let solutions = 0;
        const assign = new Map();
        function dfs(idx, chosen) {
            if (chosen > c.need || chosen + (k - idx) < c.need)
                return;
            if (idx === k) {
                if (!constraintSatisfied(c, puzzle, revealed, assign))
                    return;
                solutions++;
                for (let i = 0; i < k; i++) {
                    if (assign.get(c.unknown[i]))
                        alwaysBlack[i] = 0;
                    else
                        alwaysBlue[i] = 0;
                }
                return;
            }
            const id = c.unknown[idx];
            assign.set(id, true);
            dfs(idx + 1, chosen + 1);
            assign.set(id, false);
            dfs(idx + 1, chosen);
        }
        dfs(0, 0);
        if (solutions === 0)
            return [];
        const forced = [];
        for (let i = 0; i < k; i++) {
            if (alwaysBlue[i])
                forced.push({ cellId: c.unknown[i], action: 'blue' });
            else if (alwaysBlack[i])
                forced.push({ cellId: c.unknown[i], action: 'black' });
        }
        return forced;
    }
    function makeDeduction(cellId, action, c) {
        return {
            cellId,
            action,
            source: c.source,
            sourceCells: c.source === 'line' ? [] : [c.sourceId],
            sourceLines: c.source === 'line' ? [c.sourceId] : [],
        };
    }
    /**
     * Find one logically forced move from the current revealed state.
     * Returns null if no logical deduction is available (or puzzle is already solved).
     */
    function findDeduction(puzzle, topo, revealed) {
        const unknownAll = [];
        let knownBlueTotal = 0;
        for (const c of puzzle.cells) {
            if (revealed.has(c.id)) {
                if (c.isBlue)
                    knownBlueTotal++;
            }
            else {
                unknownAll.push(c.id);
            }
        }
        if (unknownAll.length === 0)
            return null;
        const remainingBlue = puzzle.totalBlue - knownBlueTotal;
        // 0. Global remaining blue check
        if (remainingBlue === 0) {
            return { cellId: unknownAll[0], action: 'black', source: 'remaining', sourceCells: [], sourceLines: [] };
        }
        if (remainingBlue === unknownAll.length) {
            return { cellId: unknownAll[0], action: 'blue', source: 'remaining', sourceCells: [], sourceLines: [] };
        }
        const constraints = buildActiveConstraints(puzzle, topo, revealed);
        // 1. Single-constraint deductions (prefer neighbor -> line -> flower for clearest player hints)
        const order = { neighbor: 0, line: 1, flower: 2 };
        constraints.sort((a, b) => order[a.source] - order[b.source] || a.unknown.length - b.unknown.length);
        for (const c of constraints) {
            const forced = deduceSingle(c, puzzle, revealed);
            if (forced.length > 0) {
                return makeDeduction(forced[0].cellId, forced[0].action, c);
            }
        }
        // 2. Pairwise subset / overlap difference between any two constraints (fast, handles large flowers)
        for (let i = 0; i < constraints.length; i++) {
            const a = constraints[i];
            const setA = new Set(a.unknown);
            for (let j = i + 1; j < constraints.length; j++) {
                const b = constraints[j];
                let sharedCount = 0;
                const onlyB = [];
                for (const id of b.unknown) {
                    if (setA.has(id))
                        sharedCount++;
                    else
                        onlyB.push(id);
                }
                if (sharedCount === 0)
                    continue;
                const setB = new Set(b.unknown);
                const onlyA = a.unknown.filter(id => !setB.has(id));
                const minShared = Math.max(0, a.need - onlyA.length, b.need - onlyB.length);
                const maxShared = Math.min(sharedCount, a.need, b.need);
                const sourceCells = [];
                const sourceLines = [];
                for (const x of [a, b]) {
                    if (x.source === 'line')
                        sourceLines.push(x.sourceId);
                    else
                        sourceCells.push(x.sourceId);
                }
                if (onlyA.length > 0) {
                    if (a.need - maxShared === onlyA.length) {
                        return { cellId: onlyA[0], action: 'blue', source: 'coupled', sourceCells, sourceLines };
                    }
                    if (a.need - minShared === 0) {
                        return { cellId: onlyA[0], action: 'black', source: 'coupled', sourceCells, sourceLines };
                    }
                }
                if (onlyB.length > 0) {
                    if (b.need - maxShared === onlyB.length) {
                        return { cellId: onlyB[0], action: 'blue', source: 'coupled', sourceCells, sourceLines };
                    }
                    if (b.need - minShared === 0) {
                        return { cellId: onlyB[0], action: 'black', source: 'coupled', sourceCells, sourceLines };
                    }
                }
            }
        }
        // 3. Coupled component CSP backtracking (includes contiguity + remaining blue bounds)
        const varToCons = new Map();
        for (const c of constraints) {
            for (const id of c.unknown) {
                let list = varToCons.get(id);
                if (!list) {
                    list = [];
                    varToCons.set(id, list);
                }
                list.push(c);
            }
        }
        const visitedVars = new Set();
        const MAX_NODES = 6000;
        for (const startVar of varToCons.keys()) {
            if (visitedVars.has(startVar))
                continue;
            // BFS connected component
            const compVars = [];
            const compConsSet = new Set();
            const queue = [startVar];
            visitedVars.add(startVar);
            while (queue.length > 0) {
                const v = queue.shift();
                compVars.push(v);
                for (const c of varToCons.get(v)) {
                    if (!compConsSet.has(c)) {
                        compConsSet.add(c);
                        for (const u of c.unknown) {
                            if (!visitedVars.has(u)) {
                                visitedVars.add(u);
                                queue.push(u);
                            }
                        }
                    }
                }
            }
            if (compVars.length > 18)
                continue;
            const compCons = [...compConsSet];
            const outsideUnknown = unknownAll.length - compVars.length;
            const minCompBlue = Math.max(0, remainingBlue - outsideUnknown);
            const maxCompBlue = Math.min(compVars.length, remainingBlue);
            // Order variables by highest constraint degree
            compVars.sort((a, b) => (varToCons.get(b)?.length ?? 0) - (varToCons.get(a)?.length ?? 0));
            const varIndex = new Map();
            compVars.forEach((id, idx) => varIndex.set(id, idx));
            // Precompute remaining counts per constraint as we assign
            const conRemUnknown = compCons.map(c => c.unknown.length);
            const conBlueSoFar = compCons.map(() => 0);
            const varConsIdx = compVars.map(id => {
                const list = [];
                for (let ci = 0; ci < compCons.length; ci++) {
                    if (compCons[ci].unknown.includes(id))
                        list.push(ci);
                }
                return list;
            });
            const alwaysBlue = new Uint8Array(compVars.length);
            const alwaysBlack = new Uint8Array(compVars.length);
            alwaysBlue.fill(1);
            alwaysBlack.fill(1);
            const assign = new Map();
            let nodes = 0;
            let aborted = false;
            let solutions = 0;
            function search(idx, compBlues) {
                if (aborted)
                    return;
                if (++nodes > MAX_NODES) {
                    aborted = true;
                    return;
                }
                if (compBlues > maxCompBlue || compBlues + (compVars.length - idx) < minCompBlue)
                    return;
                if (idx === compVars.length) {
                    solutions++;
                    for (let i = 0; i < compVars.length; i++) {
                        if (assign.get(compVars[i]))
                            alwaysBlack[i] = 0;
                        else
                            alwaysBlue[i] = 0;
                    }
                    return;
                }
                const id = compVars[idx];
                const cList = varConsIdx[idx];
                for (const val of [true, false]) {
                    let ok = true;
                    assign.set(id, val);
                    for (const ci of cList) {
                        conRemUnknown[ci]--;
                        if (val)
                            conBlueSoFar[ci]++;
                        const c = compCons[ci];
                        if (conBlueSoFar[ci] > c.need || conBlueSoFar[ci] + conRemUnknown[ci] < c.need) {
                            ok = false;
                        }
                        else if (conRemUnknown[ci] === 0 && c.kind !== 'plain') {
                            if (!constraintSatisfied(c, puzzle, revealed, assign))
                                ok = false;
                        }
                    }
                    if (ok)
                        search(idx + 1, compBlues + (val ? 1 : 0));
                    for (const ci of cList) {
                        conRemUnknown[ci]++;
                        if (val)
                            conBlueSoFar[ci]--;
                    }
                    assign.delete(id);
                    if (aborted)
                        return;
                }
            }
            search(0, 0);
            if (!aborted && solutions > 0) {
                const sourceCells = [];
                const sourceLines = [];
                for (const c of compCons) {
                    if (c.source === 'line')
                        sourceLines.push(c.sourceId);
                    else
                        sourceCells.push(c.sourceId);
                }
                for (let i = 0; i < compVars.length; i++) {
                    if (alwaysBlue[i]) {
                        return { cellId: compVars[i], action: 'blue', source: 'coupled', sourceCells, sourceLines };
                    }
                    if (alwaysBlack[i]) {
                        return { cellId: compVars[i], action: 'black', source: 'coupled', sourceCells, sourceLines };
                    }
                }
                // Also check if outside-component cells are forced by remainingBlue
                if (outsideUnknown > 0) {
                    // If every valid solution uses the exact same blue count in this component?
                    // Handled implicitly if maxCompBlue === minCompBlue; check exact bounds:
                    let minUsed = compVars.length;
                    let maxUsed = 0;
                    // Quick check: if all solutions had compBlues === remainingBlue, outside must be black.
                    // We can only tell if we tracked min/max; let's skip unless simple.
                    void minUsed;
                    void maxUsed;
                }
            }
        }
        return null;
    }
    Hexcells.findDeduction = findDeduction;
    /** Run logical solver to completion from initial state. Returns whether 100% solved without guessing. */
    function solveLogical(puzzle, topo) {
        const t = topo ?? buildTopology(puzzle.cells);
        const revealed = new Set();
        for (const c of puzzle.cells)
            if (c.initial)
                revealed.add(c.id);
        let coupledSteps = 0;
        while (revealed.size < puzzle.cells.length) {
            const step = findDeduction(puzzle, t, revealed);
            if (!step)
                break;
            if (step.source === 'coupled')
                coupledSteps++;
            revealed.add(step.cellId);
        }
        return {
            solved: revealed.size === puzzle.cells.length,
            revealedCount: revealed.size,
            coupledSteps,
        };
    }
    Hexcells.solveLogical = solveLogical;
    // ---- Shape Templates & Puzzle Generator ----
    function hexGrid(radius, filter) {
        const out = [];
        for (let q = -radius; q <= radius; q++) {
            for (let r = -radius; r <= radius; r++) {
                const s = -q - r;
                if (Math.abs(s) > radius)
                    continue;
                if (!filter || filter(q, r, s))
                    out.push({ q, r });
            }
        }
        return out;
    }
    function pickShape(difficulty, rng) {
        if (difficulty === 'easy') {
            const variants = [
                // Classic radius-2 full hexagon (19 cells)
                () => hexGrid(2),
                // Radius-2 with center hole + 6 wings (24 cells)
                () => hexGrid(3, (q, r, s) => {
                    const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
                    if (d === 0)
                        return false;
                    if (d <= 2)
                        return true;
                    return q === 0 || r === 0 || s === 0;
                }),
                // Compact diamond (21 cells)
                () => hexGrid(3, (q, r, s) => Math.abs(q) <= 2 && Math.abs(r) <= 2 && Math.abs(s) <= 3 && !(Math.abs(q) === 2 && Math.abs(r) === 2)),
            ];
            return variants[Math.floor(rng() * variants.length)]();
        }
        if (difficulty === 'medium') {
            const variants = [
                // Radius-3 full hexagon (37 cells)
                () => hexGrid(3),
                // Radius-3 ring with hollow center (30 cells)
                () => hexGrid(3, (q, r, s) => Math.max(Math.abs(q), Math.abs(r), Math.abs(s)) >= 2 || (q === 0 && r === 0)),
                // Symmetric twin-petal / butterfly (33 cells)
                () => hexGrid(3, (q, r, s) => !(q === 0 && Math.abs(r) >= 2) && !(Math.abs(s) === 3 && Math.abs(q) === 3)),
                // 6-pointed star (37 cells)
                () => hexGrid(4, (q, r, s) => {
                    const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
                    if (d <= 2)
                        return true;
                    return (Math.abs(q) <= 1 || Math.abs(r) <= 1 || Math.abs(s) <= 1) && d <= 3;
                }),
            ];
            return variants[Math.floor(rng() * variants.length)]();
        }
        // Hard: larger intricate shapes (46–61 cells)
        const variants = [
            // Radius-4 full hexagon (61 cells) with symmetric cutouts -> ~49 cells
            () => hexGrid(4, (q, r, s) => {
                const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
                if (d === 4 && (Math.abs(q) === 4 || Math.abs(r) === 4 || Math.abs(s) === 4))
                    return false;
                if (d === 2 && (q === 0 || r === 0 || s === 0))
                    return false;
                return true;
            }),
            // Radius-4 grand ring + core (49 cells)
            () => hexGrid(4, (q, r, s) => {
                const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
                return d !== 2 || (q === 0 || r === 0);
            }),
            // Wide honeycomb (53 cells)
            () => hexGrid(4, (q, r, s) => Math.abs(q) <= 3 && Math.abs(r) <= 3 && Math.abs(s) <= 4 && !(q === 0 && r === 0)),
        ];
        return variants[Math.floor(rng() * variants.length)]();
    }
    function extractCandidateLines(coords, topo) {
        const out = [];
        for (let dir = 0; dir <= 2; dir = (dir + 1)) {
            const dv = Hexcells.LINE_DIRS[dir];
            // Group cells by their line key
            const groups = new Map();
            for (let id = 0; id < coords.length; id++) {
                const c = coords[id];
                let lineKey;
                let t;
                if (dir === 0) {
                    lineKey = c.q;
                    t = c.r;
                }
                else if (dir === 1) {
                    lineKey = c.r;
                    t = c.q;
                }
                else {
                    lineKey = -c.q - c.r;
                    t = c.r;
                }
                let arr = groups.get(lineKey);
                if (!arr) {
                    arr = [];
                    groups.set(lineKey, arr);
                }
                arr.push({ id, t });
            }
            for (const arr of groups.values()) {
                if (arr.length < 3)
                    continue;
                arr.sort((a, b) => a.t - b.t);
                const first = coords[arr[0].id];
                const minT = arr[0].t;
                const anchorQ = first.q - dv.q;
                const anchorR = first.r - dv.r;
                // Skip if anchor collides with an existing cell (shouldn't happen since minT is smallest)
                if (topo.byCoord.has(coordKey(anchorQ, anchorR)))
                    continue;
                out.push({
                    dir,
                    q: anchorQ,
                    r: anchorR,
                    cells: arr.map(x => x.id),
                    steps: arr.map(x => x.t - minT),
                });
            }
        }
        return out;
    }
    function shuffle(arr, rng) {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            const tmp = arr[i];
            arr[i] = arr[j];
            arr[j] = tmp;
        }
        return arr;
    }
    /**
     * Deterministically generate a 100% logically solvable (no-guess) Hexcells puzzle.
     */
    function generate(difficulty, rawSeed) {
        const seed = normalizeSeed(rawSeed ?? randomSeed());
        const rng = makeRng(difficulty + ':' + seed);
        const coords = pickShape(difficulty, rng);
        const topo = buildTopology(coords);
        const n = coords.length;
        // Assign blue cells (~44%–49% density)
        const density = difficulty === 'easy' ? 0.44 : difficulty === 'medium' ? 0.47 : 0.49;
        const targetBlue = Math.max(4, Math.min(n - 5, Math.round(n * density)));
        const order = shuffle(Array.from({ length: n }, (_, i) => i), rng);
        const isBlue = new Array(n).fill(false);
        for (let i = 0; i < targetBlue; i++)
            isBlue[order[i]] = true;
        // Precompute true neighbor counts & contiguity
        const nbCount = new Array(n).fill(0);
        const nbSpecial = new Array(n).fill('plain');
        for (let i = 0; i < n; i++) {
            const slots = [];
            for (const nb of topo.neighbors[i]) {
                if (isBlue[nb.id])
                    slots.push(nb.slot);
            }
            nbCount[i] = slots.length;
            if (slots.length >= 2 && slots.length <= 5) {
                nbSpecial[i] = isRingContiguous(slots) ? 'contiguous' : 'separated';
            }
        }
        // Precompute true flower counts
        const flCount = new Array(n).fill(0);
        for (let i = 0; i < n; i++) {
            let cnt = 0;
            for (const id of topo.flowers[i])
                if (isBlue[id])
                    cnt++;
            flCount[i] = cnt;
        }
        // Precompute candidate lines
        const allCandLines = extractCandidateLines(coords, topo);
        const candLineInfo = allCandLines.map((cl, idx) => {
            const blueSteps = [];
            for (let i = 0; i < cl.cells.length; i++) {
                if (isBlue[cl.cells[i]])
                    blueSteps.push(cl.steps[i]);
            }
            const count = blueSteps.length;
            let special = 'plain';
            if (count >= 2 && count < cl.cells.length) {
                special = isLineContiguous(blueSteps) ? 'contiguous' : 'separated';
            }
            return { ...cl, idx, count, special };
        });
        // Mutable clue configuration that we refine until logically solvable
        const showNbClue = new Array(n).fill(true);
        const nbKind = new Array(n).fill('plain');
        const showFlower = new Array(n).fill(false);
        const initial = new Array(n).fill(false);
        const activeLines = new Map();
        // Style by difficulty
        const useContigChance = difficulty === 'easy' ? 0.15 : difficulty === 'medium' ? 0.48 : 0.65;
        const hideBlackChance = difficulty === 'easy' ? 0.0 : difficulty === 'medium' ? 0.08 : 0.18;
        const flowerChance = difficulty === 'easy' ? 0.0 : difficulty === 'medium' ? 0.22 : 0.34;
        for (let i = 0; i < n; i++) {
            if (!isBlue[i]) {
                if (nbSpecial[i] !== 'plain' && rng() < useContigChance) {
                    nbKind[i] = nbSpecial[i];
                }
                if (nbCount[i] > 0 && rng() < hideBlackChance) {
                    showNbClue[i] = false;
                }
            }
            else {
                if (rng() < flowerChance)
                    showFlower[i] = true;
            }
        }
        // Initial revealed black cells (prefer 0-count or low-count black cells spread around)
        const blackIds = Array.from({ length: n }, (_, i) => i).filter(i => !isBlue[i]);
        const zeroBlacks = shuffle(blackIds.filter(i => nbCount[i] === 0), rng);
        const otherBlacks = shuffle(blackIds.filter(i => nbCount[i] > 0), rng);
        const startCount = difficulty === 'easy' ? 3 : difficulty === 'medium' ? 3 : 4;
        const pickedStarts = [...zeroBlacks, ...otherBlacks].slice(0, startCount);
        for (const id of pickedStarts) {
            initial[id] = true;
            showNbClue[id] = true;
        }
        // Initial line clues (avoid overlapping anchors)
        const usedAnchors = new Set();
        const initialLineTarget = difficulty === 'easy' ? 3 : difficulty === 'medium' ? 5 : 7;
        const shuffledLines = shuffle([...candLineInfo], rng);
        for (const cl of shuffledLines) {
            if (activeLines.size >= initialLineTarget)
                break;
            if (cl.count === 0)
                continue;
            const aKey = coordKey(cl.q, cl.r);
            if (usedAnchors.has(aKey))
                continue;
            usedAnchors.add(aKey);
            const kind = cl.special !== 'plain' && rng() < useContigChance ? cl.special : 'plain';
            activeLines.set(cl.idx, kind);
        }
        function buildPuzzle() {
            const cells = coords.map((c, id) => ({
                id,
                q: c.q,
                r: c.r,
                isBlue: isBlue[id],
                neighborClue: !isBlue[id] && showNbClue[id]
                    ? { count: nbCount[id], kind: nbKind[id] }
                    : null,
                flowerClue: isBlue[id] && showFlower[id] ? flCount[id] : null,
                initial: initial[id],
            }));
            const lines = [];
            let lineId = 0;
            for (const [idx, kind] of activeLines.entries()) {
                const cl = candLineInfo[idx];
                lines.push({
                    id: lineId++,
                    dir: cl.dir,
                    q: cl.q,
                    r: cl.r,
                    count: cl.count,
                    kind,
                    cells: cl.cells,
                    steps: cl.steps,
                });
            }
            return { difficulty, seed, cells, lines, totalBlue: targetBlue };
        }
        // Iteratively solve & patch any logical dead-end until 100% no-guess solvable
        for (let iter = 0; iter < n + 20; iter++) {
            const puzzle = buildPuzzle();
            const revealed = new Set();
            for (const c of puzzle.cells)
                if (c.initial)
                    revealed.add(c.id);
            while (revealed.size < n) {
                const step = findDeduction(puzzle, topo, revealed);
                if (!step)
                    break;
                revealed.add(step.cellId);
            }
            if (revealed.size === n) {
                return puzzle;
            }
            // Stuck! Patch the frontier with the least intrusive clue upgrade:
            let patched = false;
            // (a) Restore a hidden black clue on an already-revealed frontier black cell
            for (const id of revealed) {
                if (!isBlue[id] && !showNbClue[id]) {
                    const hasHiddenNb = topo.neighbors[id].some(nb => !revealed.has(nb.id));
                    if (hasHiddenNb) {
                        showNbClue[id] = true;
                        patched = true;
                        break;
                    }
                }
            }
            if (patched)
                continue;
            // (b) Upgrade a frontier revealed black cell's clue to contiguous/separated
            if (difficulty !== 'easy') {
                for (const id of revealed) {
                    if (!isBlue[id] && showNbClue[id] && nbKind[id] === 'plain' && nbSpecial[id] !== 'plain') {
                        const hasHiddenNb = topo.neighbors[id].some(nb => !revealed.has(nb.id));
                        if (hasHiddenNb) {
                            nbKind[id] = nbSpecial[id];
                            patched = true;
                            break;
                        }
                    }
                }
                if (patched)
                    continue;
            }
            // (c) Enable a flower clue on a revealed blue cell touching hidden cells
            if (difficulty !== 'easy') {
                for (const id of revealed) {
                    if (isBlue[id] && !showFlower[id]) {
                        const hasHiddenFl = topo.flowers[id].some(fid => !revealed.has(fid));
                        if (hasHiddenFl) {
                            showFlower[id] = true;
                            patched = true;
                            break;
                        }
                    }
                }
                if (patched)
                    continue;
            }
            // (d) Add a new line clue intersecting remaining hidden cells
            for (const cl of shuffledLines) {
                if (activeLines.has(cl.idx))
                    continue;
                const aKey = coordKey(cl.q, cl.r);
                if (usedAnchors.has(aKey))
                    continue;
                const hiddenOnLine = cl.cells.filter(id => !revealed.has(id)).length;
                if (hiddenOnLine > 0 && hiddenOnLine <= 5) {
                    usedAnchors.add(aKey);
                    activeLines.set(cl.idx, cl.special !== 'plain' && difficulty !== 'easy' ? cl.special : 'plain');
                    patched = true;
                    break;
                }
            }
            if (patched)
                continue;
            // (e) Reveal one unrevealed black cell (or blue cell if only blues remain) as an initial clue
            const hiddenBlacks = Array.from({ length: n }, (_, i) => i).filter(i => !revealed.has(i) && !isBlue[i]);
            if (hiddenBlacks.length > 0) {
                const pick = hiddenBlacks[Math.floor(rng() * hiddenBlacks.length)];
                initial[pick] = true;
                showNbClue[pick] = true;
            }
            else {
                const hiddenBlues = Array.from({ length: n }, (_, i) => i).filter(i => !revealed.has(i));
                if (hiddenBlues.length > 0) {
                    const pick = hiddenBlues[0];
                    initial[pick] = true;
                }
            }
        }
        return buildPuzzle();
    }
    Hexcells.generate = generate;
    // ---- Interactive Game Session ----
    class Game {
        puzzle;
        topo;
        revealed;
        dimmedLines;
        dimmedCells;
        mistakes = 0;
        hintsUsed = 0;
        lastWrongCell = -1;
        constructor(difficulty = 'easy', seed) {
            this.puzzle = generate(difficulty, seed);
            this.topo = buildTopology(this.puzzle.cells);
            this.revealed = new Set();
            this.dimmedLines = new Set();
            this.dimmedCells = new Set();
            for (const c of this.puzzle.cells) {
                if (c.initial)
                    this.revealed.add(c.id);
            }
        }
        get remainingBlue() {
            let found = 0;
            for (const id of this.revealed) {
                if (this.puzzle.cells[id].isBlue)
                    found++;
            }
            return this.puzzle.totalBlue - found;
        }
        get remainingCells() {
            return this.puzzle.cells.length - this.revealed.size;
        }
        get progressCount() {
            let initialCount = 0;
            for (const c of this.puzzle.cells)
                if (c.initial)
                    initialCount++;
            return Math.max(0, this.revealed.size - initialCount);
        }
        get progressTotal() {
            let initialCount = 0;
            for (const c of this.puzzle.cells)
                if (c.initial)
                    initialCount++;
            return Math.max(1, this.puzzle.cells.length - initialCount);
        }
        get won() {
            return this.revealed.size === this.puzzle.cells.length;
        }
        get started() {
            let initialCount = 0;
            for (const c of this.puzzle.cells)
                if (c.initial)
                    initialCount++;
            return this.revealed.size > initialCount || this.mistakes > 0;
        }
        stateOf(id) {
            if (!this.revealed.has(id))
                return 'hidden';
            return this.puzzle.cells[id].isBlue ? 'blue' : 'black';
        }
        /**
         * Player acts on a hidden cell: mark as 'blue' or clear as 'black'.
         * Returns 'ok' | 'wrong' | 'noop'.
         */
        act(id, action) {
            if (this.won)
                return 'noop';
            const cell = this.puzzle.cells[id];
            if (!cell || this.revealed.has(id))
                return 'noop';
            const correct = action === 'blue' ? cell.isBlue : !cell.isBlue;
            if (correct) {
                this.revealed.add(id);
                this.lastWrongCell = -1;
                return 'ok';
            }
            this.mistakes++;
            this.lastWrongCell = id;
            return 'wrong';
        }
        /** Check whether a revealed black clue cell or blue flower cell has all its target cells revealed. */
        isCellClueComplete(id) {
            const cell = this.puzzle.cells[id];
            if (!cell || !this.revealed.has(id))
                return false;
            if (!cell.isBlue && cell.neighborClue) {
                return this.topo.neighbors[id].every(nb => this.revealed.has(nb.id));
            }
            if (cell.isBlue && cell.flowerClue !== null) {
                return this.topo.flowers[id].every(fid => this.revealed.has(fid));
            }
            return false;
        }
        isLineComplete(lineId) {
            const line = this.puzzle.lines[lineId];
            if (!line)
                return false;
            return line.cells.every(id => this.revealed.has(id));
        }
        /**
         * Cascade-reveal remaining unrevealed black cells belonging to any active clue
         * (revealed neighbor clue, revealed flower clue, line clue, or remaining blue total)
         * whose blue count has already been fully satisfied.
         * Returns newly revealed cell IDs in wave order.
         */
        autoRevealSatisfied() {
            const opened = [];
            let changed = true;
            while (changed && !this.won) {
                changed = false;
                const toOpen = new Set();
                // Global remaining blue === 0 -> all hidden cells are black
                if (this.remainingBlue === 0) {
                    for (const c of this.puzzle.cells) {
                        if (!this.revealed.has(c.id) && !c.isBlue)
                            toOpen.add(c.id);
                    }
                }
                // Active revealed black neighbor clues & blue flower clues
                for (const id of this.revealed) {
                    const cell = this.puzzle.cells[id];
                    if (!cell.isBlue && cell.neighborClue) {
                        const nbs = this.topo.neighbors[id];
                        let found = 0;
                        for (const nb of nbs) {
                            if (this.revealed.has(nb.id) && this.puzzle.cells[nb.id].isBlue)
                                found++;
                        }
                        if (found === cell.neighborClue.count) {
                            for (const nb of nbs) {
                                if (!this.revealed.has(nb.id) && !this.puzzle.cells[nb.id].isBlue)
                                    toOpen.add(nb.id);
                            }
                        }
                    }
                    else if (cell.isBlue && cell.flowerClue !== null) {
                        const fl = this.topo.flowers[id];
                        let found = 0;
                        for (const fid of fl) {
                            if (this.revealed.has(fid) && this.puzzle.cells[fid].isBlue)
                                found++;
                        }
                        if (found === cell.flowerClue) {
                            for (const fid of fl) {
                                if (!this.revealed.has(fid) && !this.puzzle.cells[fid].isBlue)
                                    toOpen.add(fid);
                            }
                        }
                    }
                }
                // Active line clues
                for (const line of this.puzzle.lines) {
                    let found = 0;
                    for (const cid of line.cells) {
                        if (this.revealed.has(cid) && this.puzzle.cells[cid].isBlue)
                            found++;
                    }
                    if (found === line.count) {
                        for (const cid of line.cells) {
                            if (!this.revealed.has(cid) && !this.puzzle.cells[cid].isBlue)
                                toOpen.add(cid);
                        }
                    }
                }
                for (const id of toOpen) {
                    this.revealed.add(id);
                    opened.push(id);
                    changed = true;
                }
            }
            return opened;
        }
        toggleDimLine(lineId) {
            if (this.dimmedLines.has(lineId))
                this.dimmedLines.delete(lineId);
            else
                this.dimmedLines.add(lineId);
        }
        toggleDimCell(cellId) {
            if (!this.revealed.has(cellId))
                return;
            if (this.dimmedCells.has(cellId))
                this.dimmedCells.delete(cellId);
            else
                this.dimmedCells.add(cellId);
        }
        hint() {
            if (this.won)
                return null;
            const d = findDeduction(this.puzzle, this.topo, this.revealed);
            if (d)
                this.hintsUsed++;
            return d;
        }
        reset() {
            this.revealed.clear();
            this.dimmedLines.clear();
            this.dimmedCells.clear();
            for (const c of this.puzzle.cells) {
                if (c.initial)
                    this.revealed.add(c.id);
            }
            this.mistakes = 0;
            this.hintsUsed = 0;
            this.lastWrongCell = -1;
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                revealed: [...this.revealed],
                dimmedLines: [...this.dimmedLines],
                dimmedCells: [...this.dimmedCells],
                mistakes: this.mistakes,
                hintsUsed: this.hintsUsed,
            };
        }
        static restore(raw) {
            if (!raw || typeof raw !== 'object')
                return null;
            const d = raw;
            if (d.v !== 1)
                return null;
            if (d.difficulty !== 'easy' && d.difficulty !== 'medium' && d.difficulty !== 'hard')
                return null;
            if (typeof d.seed !== 'string' || !d.seed)
                return null;
            if (!Array.isArray(d.revealed))
                return null;
            const game = new Game(d.difficulty, d.seed);
            const n = game.puzzle.cells.length;
            for (const id of d.revealed) {
                if (typeof id !== 'number' || !Number.isInteger(id) || id < 0 || id >= n)
                    return null;
                game.revealed.add(id);
            }
            if (Array.isArray(d.dimmedLines)) {
                for (const id of d.dimmedLines) {
                    if (typeof id === 'number' && Number.isInteger(id) && id >= 0 && id < game.puzzle.lines.length) {
                        game.dimmedLines.add(id);
                    }
                }
            }
            if (Array.isArray(d.dimmedCells)) {
                for (const id of d.dimmedCells) {
                    if (typeof id === 'number' && Number.isInteger(id) && id >= 0 && id < n && game.revealed.has(id)) {
                        game.dimmedCells.add(id);
                    }
                }
            }
            if (typeof d.mistakes === 'number' && Number.isInteger(d.mistakes) && d.mistakes >= 0) {
                game.mistakes = d.mistakes;
            }
            if (typeof d.hintsUsed === 'number' && Number.isInteger(d.hintsUsed) && d.hintsUsed >= 0) {
                game.hintsUsed = d.hintsUsed;
            }
            return game;
        }
    }
    Hexcells.Game = Game;
})(Hexcells || (Hexcells = {}));
var Nonogram;
(function (Nonogram) {
    // Cell states: -1 = crossed (empty mark), 0 = blank, 1..K = color index
    Nonogram.CROSS = -1;
    Nonogram.EMPTY = 0;
    function decodeGrid(puzzle) {
        const map = new Map();
        puzzle.palette.forEach((c, idx) => map.set(c.code, idx + 1));
        const grid = [];
        for (const row of puzzle.rows) {
            for (const ch of row) {
                if (ch === '.' || ch === ' ')
                    grid.push(0);
                else {
                    const color = map.get(ch);
                    if (color === undefined)
                        throw new Error(`Unknown color code "${ch}" in puzzle ${puzzle.id}`);
                    grid.push(color);
                }
            }
        }
        return grid;
    }
    Nonogram.decodeGrid = decodeGrid;
    function computeLineClues(line) {
        const clues = [];
        let currentColor = 0;
        let count = 0;
        for (const cell of line) {
            const color = cell > 0 ? cell : 0;
            if (color > 0) {
                if (color === currentColor) {
                    count++;
                }
                else {
                    if (count > 0)
                        clues.push({ count, color: currentColor });
                    currentColor = color;
                    count = 1;
                }
            }
            else if (count > 0) {
                clues.push({ count, color: currentColor });
                currentColor = 0;
                count = 0;
            }
        }
        if (count > 0)
            clues.push({ count, color: currentColor });
        return clues;
    }
    Nonogram.computeLineClues = computeLineClues;
    function cluesEqual(a, b) {
        if (a.length !== b.length)
            return false;
        for (let i = 0; i < a.length; i++) {
            if (a[i].count !== b[i].count || a[i].color !== b[i].color)
                return false;
        }
        return true;
    }
    Nonogram.cluesEqual = cluesEqual;
    function computeAllClues(grid, width, height) {
        const rowClues = [];
        const colClues = [];
        for (let r = 0; r < height; r++) {
            const line = [];
            for (let c = 0; c < width; c++)
                line.push(grid[r * width + c]);
            rowClues.push(computeLineClues(line));
        }
        for (let c = 0; c < width; c++) {
            const line = [];
            for (let r = 0; r < height; r++)
                line.push(grid[r * width + c]);
            colClues.push(computeLineClues(line));
        }
        return { rowClues, colClues };
    }
    Nonogram.computeAllClues = computeAllClues;
    /**
     * Determine which individual clues in a line are satisfied from left/right ends
     * or when the whole line matches.
     */
    function matchLineClueFlags(line, clues) {
        const current = computeLineClues(line);
        if (cluesEqual(current, clues)) {
            return { complete: true, flags: clues.map(() => true) };
        }
        const flags = clues.map(() => false);
        if (clues.length === 0)
            return { complete: false, flags };
        // Prefix scan: mark clues confirmed from the start up to the first blank (0) cell
        const n = line.length;
        let clueIdx = 0;
        let i = 0;
        while (i < n && clueIdx < clues.length) {
            while (i < n && line[i] === Nonogram.CROSS)
                i++;
            if (i >= n || line[i] === Nonogram.EMPTY)
                break;
            const color = line[i];
            let run = 0;
            while (i < n && line[i] === color) {
                run++;
                i++;
            }
            // A run is sealed on the right if at edge, followed by CROSS, or followed by a different color
            const sealed = i >= n || line[i] === Nonogram.CROSS || (line[i] > 0 && line[i] !== color);
            if (sealed && color === clues[clueIdx].color && run === clues[clueIdx].count) {
                flags[clueIdx] = true;
                clueIdx++;
            }
            else {
                break;
            }
        }
        // Suffix scan: mark clues confirmed from the end backwards
        let rClueIdx = clues.length - 1;
        let j = n - 1;
        while (j >= 0 && rClueIdx >= clueIdx) {
            while (j >= 0 && line[j] === Nonogram.CROSS)
                j--;
            if (j < 0 || line[j] === Nonogram.EMPTY)
                break;
            const color = line[j];
            let run = 0;
            while (j >= 0 && line[j] === color) {
                run++;
                j--;
            }
            const sealed = j < 0 || line[j] === Nonogram.CROSS || (line[j] > 0 && line[j] !== color);
            if (sealed && color === clues[rClueIdx].color && run === clues[rClueIdx].count) {
                flags[rClueIdx] = true;
                rClueIdx--;
            }
            else {
                break;
            }
        }
        return { complete: false, flags };
    }
    Nonogram.matchLineClueFlags = matchLineClueFlags;
    class Game {
        puzzle;
        width;
        height;
        solution;
        rowClues;
        colClues;
        totalColored;
        cells;
        history;
        mistakes;
        won;
        constructor(puzzle) {
            this.puzzle = puzzle;
            this.height = puzzle.rows.length;
            this.width = puzzle.rows[0]?.length ?? puzzle.size;
            this.solution = decodeGrid(puzzle);
            const { rowClues, colClues } = computeAllClues(this.solution, this.width, this.height);
            this.rowClues = rowClues;
            this.colClues = colClues;
            this.totalColored = this.solution.filter(v => v > 0).length;
            this.cells = new Array(this.width * this.height).fill(Nonogram.EMPTY);
            this.history = [];
            this.mistakes = 0;
            this.won = false;
        }
        index(r, c) {
            return r * this.width + c;
        }
        rowValues(r) {
            const start = r * this.width;
            return this.cells.slice(start, start + this.width);
        }
        colValues(c) {
            const out = [];
            for (let r = 0; r < this.height; r++)
                out.push(this.cells[r * this.width + c]);
            return out;
        }
        rowStatus(r) {
            return matchLineClueFlags(this.rowValues(r), this.rowClues[r]);
        }
        colStatus(c) {
            return matchLineClueFlags(this.colValues(c), this.colClues[c]);
        }
        filledCount() {
            let count = 0;
            for (const v of this.cells)
                if (v > 0)
                    count++;
            return count;
        }
        hasProgress() {
            return this.cells.some(v => v !== Nonogram.EMPTY);
        }
        checkWin() {
            for (let r = 0; r < this.height; r++) {
                if (!cluesEqual(computeLineClues(this.rowValues(r)), this.rowClues[r]))
                    return false;
            }
            for (let c = 0; c < this.width; c++) {
                if (!cluesEqual(computeLineClues(this.colValues(c)), this.colClues[c]))
                    return false;
            }
            return true;
        }
        /**
         * Apply a batch of cell edits as one undoable step.
         * Optionally auto-crosses remaining blank cells in newly completed rows/cols.
         */
        applyBatch(edits, autoCross) {
            if (this.won || edits.length === 0)
                return [];
            const changes = [];
            const touchedRows = new Set();
            const touchedCols = new Set();
            const maxColor = this.puzzle.palette.length;
            for (const { index, value } of edits) {
                if (index < 0 || index >= this.cells.length)
                    continue;
                if (value < Nonogram.CROSS || value > maxColor)
                    continue;
                const prev = this.cells[index];
                if (prev === value)
                    continue;
                this.cells[index] = value;
                changes.push({ index, prev, next: value });
                touchedRows.add(Math.floor(index / this.width));
                touchedCols.add(index % this.width);
            }
            if (changes.length === 0)
                return [];
            if (autoCross) {
                for (const r of touchedRows) {
                    if (this.rowStatus(r).complete) {
                        for (let c = 0; c < this.width; c++) {
                            const idx = this.index(r, c);
                            if (this.cells[idx] === Nonogram.EMPTY) {
                                this.cells[idx] = Nonogram.CROSS;
                                changes.push({ index: idx, prev: Nonogram.EMPTY, next: Nonogram.CROSS });
                            }
                        }
                    }
                }
                for (const c of touchedCols) {
                    if (this.colStatus(c).complete) {
                        for (let r = 0; r < this.height; r++) {
                            const idx = this.index(r, c);
                            if (this.cells[idx] === Nonogram.EMPTY) {
                                this.cells[idx] = Nonogram.CROSS;
                                changes.push({ index: idx, prev: Nonogram.EMPTY, next: Nonogram.CROSS });
                            }
                        }
                    }
                }
            }
            this.history.push(changes);
            if (this.history.length > 300)
                this.history.shift();
            this.won = this.checkWin();
            return changes;
        }
        setCell(index, value, autoCross) {
            return this.applyBatch([{ index, value }], autoCross);
        }
        undo() {
            const step = this.history.pop();
            if (!step)
                return false;
            for (let i = step.length - 1; i >= 0; i--) {
                const { index, prev } = step[i];
                this.cells[index] = prev;
            }
            this.won = this.checkWin();
            return true;
        }
        reset() {
            this.cells.fill(Nonogram.EMPTY);
            this.history = [];
            this.mistakes = 0;
            this.won = false;
        }
        /**
         * Reveal a helpful cell: first fix any wrong cell, otherwise reveal an uncolored target cell,
         * otherwise cross an empty non-target cell.
         */
        hint(autoCross) {
            if (this.won)
                return null;
            // 1. Wrongly colored cell or wrongly crossed cell
            for (let i = 0; i < this.cells.length; i++) {
                const cur = this.cells[i];
                const sol = this.solution[i];
                if (cur > 0 && cur !== sol) {
                    const next = sol > 0 ? sol : Nonogram.CROSS;
                    this.applyBatch([{ index: i, value: next }], autoCross);
                    return { index: i, value: next, fixed: true };
                }
                if (cur === Nonogram.CROSS && sol > 0) {
                    this.applyBatch([{ index: i, value: sol }], autoCross);
                    return { index: i, value: sol, fixed: true };
                }
            }
            // 2. Unfilled colored cell (pick one from a row/col that is closest to completion)
            let bestIdx = -1;
            let bestScore = Infinity;
            for (let i = 0; i < this.cells.length; i++) {
                if (this.cells[i] === Nonogram.EMPTY && this.solution[i] > 0) {
                    const r = Math.floor(i / this.width);
                    const c = i % this.width;
                    let remRow = 0;
                    for (let cc = 0; cc < this.width; cc++) {
                        const idx = this.index(r, cc);
                        if (this.cells[idx] !== this.solution[idx] && this.solution[idx] > 0)
                            remRow++;
                    }
                    let remCol = 0;
                    for (let rr = 0; rr < this.height; rr++) {
                        const idx = this.index(rr, c);
                        if (this.cells[idx] !== this.solution[idx] && this.solution[idx] > 0)
                            remCol++;
                    }
                    const score = Math.min(remRow, remCol);
                    if (score < bestScore) {
                        bestScore = score;
                        bestIdx = i;
                    }
                }
            }
            if (bestIdx >= 0) {
                const val = this.solution[bestIdx];
                this.applyBatch([{ index: bestIdx, value: val }], autoCross);
                return { index: bestIdx, value: val, fixed: false };
            }
            return null;
        }
        toJSON() {
            return {
                puzzleId: this.puzzle.id,
                cells: [...this.cells],
                history: this.history.map(step => step.map(c => ({ ...c }))),
                mistakes: this.mistakes,
            };
        }
        static restore(raw, lookup) {
            if (!raw || typeof raw !== 'object')
                return null;
            const data = raw;
            if (typeof data.puzzleId !== 'string')
                return null;
            const puzzle = lookup(data.puzzleId);
            if (!puzzle)
                return null;
            const game = new Game(puzzle);
            const len = game.width * game.height;
            const maxColor = puzzle.palette.length;
            if (!Array.isArray(data.cells) || data.cells.length !== len)
                return null;
            for (let i = 0; i < len; i++) {
                const v = data.cells[i];
                if (typeof v !== 'number' || !Number.isInteger(v) || v < Nonogram.CROSS || v > maxColor)
                    return null;
                game.cells[i] = v;
            }
            if (Array.isArray(data.history)) {
                const restoredHistory = [];
                for (const step of data.history) {
                    if (!Array.isArray(step))
                        continue;
                    const cleanStep = [];
                    for (const ch of step) {
                        if (ch && typeof ch === 'object' &&
                            typeof ch.index === 'number' && Number.isInteger(ch.index) && ch.index >= 0 && ch.index < len &&
                            typeof ch.prev === 'number' && Number.isInteger(ch.prev) && ch.prev >= Nonogram.CROSS && ch.prev <= maxColor &&
                            typeof ch.next === 'number' && Number.isInteger(ch.next) && ch.next >= Nonogram.CROSS && ch.next <= maxColor) {
                            cleanStep.push({ index: ch.index, prev: ch.prev, next: ch.next });
                        }
                    }
                    if (cleanStep.length > 0)
                        restoredHistory.push(cleanStep);
                }
                game.history = restoredHistory.slice(-300);
            }
            if (typeof data.mistakes === 'number' && Number.isInteger(data.mistakes) && data.mistakes >= 0) {
                game.mistakes = data.mistakes;
            }
            game.won = game.checkWin();
            return game;
        }
    }
    Nonogram.Game = Game;
    const RANDOM_PALETTE = [
        { code: '1', hex: '#e5484d' }, // Red
        { code: '2', hex: '#2b7de9' }, // Blue
        { code: '3', hex: '#f5c418' }, // Yellow
        { code: '4', hex: '#2da44e' }, // Green
        { code: '5', hex: '#8e4ec6' }, // Purple
    ];
    const MONO_PALETTE = [{ code: '#', hex: '#2c3e50' }];
    function mulberry32(seed) {
        let a = seed >>> 0;
        return () => {
            a = (a + 0x6d2b79f5) >>> 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    const DENSITY_TARGET = {
        light: 0.44,
        medium: 0.56,
        dense: 0.68,
    };
    /**
     * Fast single-line DP constraint propagator supporting both monochrome and multicolor clues.
     * Returns a bitmask of possible states per cell: bit 0 = empty, bit c = color c (1..K).
     */
    function deduceLine(known, clues, numColors) {
        const n = known.length;
        const m = clues.length;
        const allMask = (1 << (numColors + 1)) - 1;
        const allowed = known.map(v => {
            if (v === Nonogram.CROSS)
                return 1;
            if (v > 0)
                return 1 << v;
            return allMask;
        });
        // canEmpty[i]: cell i can be empty
        // canColor[c][i]: cell i can be color c
        // prefixEmpty[i]: number of cells in [0..i) that CANNOT be empty
        const noEmptyPrefix = new Int32Array(n + 1);
        for (let i = 0; i < n; i++)
            noEmptyPrefix[i + 1] = noEmptyPrefix[i] + ((allowed[i] & 1) ? 0 : 1);
        const canPlaceRun = (c, start, len) => {
            const bit = 1 << c;
            for (let i = start; i < start + len; i++) {
                if ((allowed[i] & bit) === 0)
                    return false;
            }
            return true;
        };
        // Forward DP: fwd[k][i] = true if first k clues can be placed within [0..i)
        const fwd = Array.from({ length: m + 1 }, () => new Uint8Array(n + 1));
        fwd[0][0] = 1;
        for (let i = 1; i <= n; i++) {
            if (noEmptyPrefix[i] === 0)
                fwd[0][i] = 1;
        }
        for (let k = 1; k <= m; k++) {
            const clue = clues[k - 1];
            const prevSame = k > 1 && clues[k - 2].color === clue.color;
            const gap = prevSame ? 1 : 0;
            for (let end = clue.count; end <= n; end++) {
                // Option 1: cell end-1 is empty
                if ((allowed[end - 1] & 1) && fwd[k][end - 1]) {
                    fwd[k][end] = 1;
                    continue;
                }
                // Option 2: clue k-1 ends exactly at end-1 (occupying [start..end))
                const start = end - clue.count;
                if (start < gap)
                    continue;
                if (gap === 1 && (allowed[start - 1] & 1) === 0)
                    continue;
                if (fwd[k - 1][start - gap] && canPlaceRun(clue.color, start, clue.count)) {
                    fwd[k][end] = 1;
                }
            }
        }
        if (!fwd[m][n])
            return null;
        // Backward DP: bwd[k][i] = true if clues [k..m) can be placed within [i..n)
        const bwd = Array.from({ length: m + 1 }, () => new Uint8Array(n + 1));
        bwd[m][n] = 1;
        for (let i = n - 1; i >= 0; i--) {
            if ((allowed[i] & 1) && bwd[m][i + 1])
                bwd[m][i] = 1;
        }
        for (let k = m - 1; k >= 0; k--) {
            const clue = clues[k];
            const nextSame = k + 1 < m && clues[k + 1].color === clue.color;
            const gap = nextSame ? 1 : 0;
            for (let start = n - clue.count; start >= 0; start--) {
                if ((allowed[start] & 1) && bwd[k][start + 1]) {
                    bwd[k][start] = 1;
                    continue;
                }
                const end = start + clue.count;
                if (end + gap > n)
                    continue;
                if (gap === 1 && (allowed[end] & 1) === 0)
                    continue;
                if (bwd[k + 1][end + gap] && canPlaceRun(clue.color, start, clue.count)) {
                    bwd[k][start] = 1;
                }
            }
        }
        // Collect valid state bitmasks across all valid placements
        const out = new Array(n).fill(0);
        // Empty cells: cell i can be empty if some k has fwd[k][i] && bwd[k][i+1]
        for (let i = 0; i < n; i++) {
            if ((allowed[i] & 1) === 0)
                continue;
            for (let k = 0; k <= m; k++) {
                if (fwd[k][i] && bwd[k][i + 1]) {
                    out[i] = out[i] | 1;
                    break;
                }
            }
        }
        // Colored runs: clue k placed at [start..end)
        for (let k = 0; k < m; k++) {
            const clue = clues[k];
            const prevSame = k > 0 && clues[k - 1].color === clue.color;
            const nextSame = k + 1 < m && clues[k + 1].color === clue.color;
            const preGap = prevSame ? 1 : 0;
            const postGap = nextSame ? 1 : 0;
            const bit = 1 << clue.color;
            for (let start = preGap; start + clue.count + postGap <= n; start++) {
                const end = start + clue.count;
                if (preGap === 1 && (allowed[start - 1] & 1) === 0)
                    continue;
                if (postGap === 1 && (allowed[end] & 1) === 0)
                    continue;
                if (!fwd[k][start - preGap] || !bwd[k + 1][end + postGap])
                    continue;
                if (!canPlaceRun(clue.color, start, clue.count))
                    continue;
                for (let i = start; i < end; i++)
                    out[i] = out[i] | bit;
            }
        }
        return out;
    }
    /**
     * Measure how many cells can be deduced purely by iterative row/column line propagation.
     * Returns a ratio in [0, 1].
     */
    function lineSolvability(grid, width, height, numColors) {
        const { rowClues, colClues } = computeAllClues(grid, width, height);
        const board = new Array(width * height).fill(Nonogram.EMPTY);
        let knownCount = 0;
        let changed = true;
        let passes = 0;
        while (changed && passes < 40) {
            changed = false;
            passes++;
            for (let r = 0; r < height; r++) {
                const line = [];
                for (let c = 0; c < width; c++)
                    line.push(board[r * width + c]);
                const masks = deduceLine(line, rowClues[r], numColors);
                if (!masks)
                    return 0;
                for (let c = 0; c < width; c++) {
                    const idx = r * width + c;
                    if (board[idx] !== Nonogram.EMPTY)
                        continue;
                    const m = masks[c];
                    if (m > 0 && (m & (m - 1)) === 0) {
                        const bitPos = Math.round(Math.log2(m));
                        board[idx] = bitPos === 0 ? Nonogram.CROSS : bitPos;
                        knownCount++;
                        changed = true;
                    }
                }
            }
            for (let c = 0; c < width; c++) {
                const line = [];
                for (let r = 0; r < height; r++)
                    line.push(board[r * width + c]);
                const masks = deduceLine(line, colClues[c], numColors);
                if (!masks)
                    return 0;
                for (let r = 0; r < height; r++) {
                    const idx = r * width + c;
                    if (board[idx] !== Nonogram.EMPTY)
                        continue;
                    const m = masks[r];
                    if (m > 0 && (m & (m - 1)) === 0) {
                        const bitPos = Math.round(Math.log2(m));
                        board[idx] = bitPos === 0 ? Nonogram.CROSS : bitPos;
                        knownCount++;
                        changed = true;
                    }
                }
            }
        }
        return knownCount / (width * height);
    }
    Nonogram.lineSolvability = lineSolvability;
    function generateCandidateGrid(size, colorCount, density, rand) {
        const target = DENSITY_TARGET[density];
        const grid = new Array(size * size).fill(0);
        const symmetric = rand() < 0.35;
        // 1. Seed initial blobs with slight spatial coherence
        for (let r = 0; r < size; r++) {
            const colLimit = symmetric ? Math.ceil(size / 2) : size;
            for (let c = 0; c < colLimit; c++) {
                const left = c > 0 ? grid[r * size + c - 1] : 0;
                const up = r > 0 ? grid[(r - 1) * size + c] : 0;
                const neighborBoost = (left > 0 ? 0.14 : -0.05) + (up > 0 ? 0.14 : -0.05);
                const p = Math.min(0.88, Math.max(0.12, target + neighborBoost));
                let val = 0;
                if (rand() < p) {
                    if (colorCount === 1) {
                        val = 1;
                    }
                    else if (left > 0 && rand() < 0.55) {
                        val = left;
                    }
                    else if (up > 0 && rand() < 0.55) {
                        val = up;
                    }
                    else {
                        val = 1 + Math.floor(rand() * colorCount);
                    }
                }
                grid[r * size + c] = val;
                if (symmetric)
                    grid[r * size + (size - 1 - c)] = val;
            }
        }
        // 2. Ensure no completely empty rows or columns
        for (let r = 0; r < size; r++) {
            let has = false;
            for (let c = 0; c < size; c++)
                if (grid[r * size + c] > 0) {
                    has = true;
                    break;
                }
            if (!has) {
                const c = Math.floor(rand() * size);
                grid[r * size + c] = 1 + Math.floor(rand() * colorCount);
            }
        }
        for (let c = 0; c < size; c++) {
            let has = false;
            for (let r = 0; r < size; r++)
                if (grid[r * size + c] > 0) {
                    has = true;
                    break;
                }
            if (!has) {
                const r = Math.floor(rand() * size);
                grid[r * size + c] = 1 + Math.floor(rand() * colorCount);
            }
        }
        // 3. Ensure every requested color appears at least once
        if (colorCount > 1) {
            const counts = new Array(colorCount + 1).fill(0);
            for (const v of grid)
                counts[v]++;
            for (let color = 1; color <= colorCount; color++) {
                if (counts[color] === 0) {
                    // Pick a filled cell (preferring most abundant color) to recolor
                    const idx = Math.floor(rand() * grid.length);
                    grid[idx] = color;
                }
            }
        }
        return grid;
    }
    function formatRandomId(spec) {
        const d = spec.density[0]; // l | m | d
        return `rand:${spec.mode}:${spec.size}:${spec.colorCount}:${d}:${spec.seed >>> 0}`;
    }
    Nonogram.formatRandomId = formatRandomId;
    function parseRandomId(id) {
        if (!id.startsWith('rand:'))
            return null;
        const parts = id.split(':');
        if (parts.length !== 6)
            return null;
        const mode = parts[1];
        const size = Number(parts[2]);
        const colorCount = Number(parts[3]);
        const dChar = parts[4];
        const seed = Number(parts[5]);
        if (mode !== 'mono' && mode !== 'color')
            return null;
        if (size !== 5 && size !== 10 && size !== 15)
            return null;
        if (!Number.isInteger(colorCount) || colorCount < 1 || colorCount > 5)
            return null;
        if (mode === 'mono' && colorCount !== 1)
            return null;
        if (mode === 'color' && colorCount < 2)
            return null;
        const density = dChar === 'l' ? 'light' : dChar === 'm' ? 'medium' : dChar === 'd' ? 'dense' : null;
        if (!density)
            return null;
        if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff)
            return null;
        return { mode, size, colorCount, density, seed };
    }
    Nonogram.parseRandomId = parseRandomId;
    function generateRandomPuzzle(options) {
        const mode = options.mode;
        const size = options.size;
        const colorCount = mode === 'mono' ? 1 : Math.min(5, Math.max(2, options.colorCount ?? 3));
        const density = options.density ?? 'medium';
        const seed = (options.seed ?? Math.floor(Math.random() * 0xffffffff)) >>> 0;
        const spec = { mode, size, colorCount, density, seed };
        const rand = mulberry32(seed);
        const attempts = size === 5 ? 24 : size === 10 ? 18 : 8;
        let bestGrid = null;
        let bestScore = -1;
        for (let a = 0; a < attempts; a++) {
            const candidate = generateCandidateGrid(size, colorCount, density, rand);
            const score = lineSolvability(candidate, size, size, colorCount);
            if (score > bestScore) {
                bestScore = score;
                bestGrid = candidate;
            }
            if (score >= 1)
                break;
        }
        const palette = mode === 'mono' ? MONO_PALETTE : RANDOM_PALETTE.slice(0, colorCount);
        const grid = bestGrid;
        const rows = [];
        for (let r = 0; r < size; r++) {
            let line = '';
            for (let c = 0; c < size; c++) {
                const v = grid[r * size + c];
                line += v === 0 ? '.' : palette[v - 1].code;
            }
            rows.push(line);
        }
        const tag = String(seed % 10000).padStart(4, '0');
        return {
            id: formatRandomId(spec),
            mode,
            size,
            category: 'random',
            names: {
                'zh-CN': `随机图案 #${tag}`,
                'zh-TW': `隨機圖案 #${tag}`,
                en: `Random #${tag}`,
                ja: `ランダム #${tag}`,
            },
            palette,
            rows,
        };
    }
    Nonogram.generateRandomPuzzle = generateRandomPuzzle;
    function isRandomPuzzle(id) {
        return id.startsWith('rand:');
    }
    Nonogram.isRandomPuzzle = isRandomPuzzle;
})(Nonogram || (Nonogram = {}));
var Nonogram;
(function (Nonogram) {
    const MONO = [{ code: '#', hex: '#2c3e50' }];
    const C = {
        R: { code: 'R', hex: '#e5484d' }, // Red
        O: { code: 'O', hex: '#f76b15' }, // Orange
        Y: { code: 'Y', hex: '#f5c418' }, // Yellow
        G: { code: 'G', hex: '#2da44e' }, // Green
        T: { code: 'T', hex: '#12a594' }, // Teal
        B: { code: 'B', hex: '#2b7de9' }, // Blue
        P: { code: 'P', hex: '#8e4ec6' }, // Purple
        M: { code: 'M', hex: '#e93d82' }, // Magenta / Pink
        N: { code: 'N', hex: '#8c5a3c' }, // Brown
        K: { code: 'K', hex: '#272b33' }, // Charcoal / Black
        S: { code: 'S', hex: '#7e8896' }, // Silver / Gray
        W: { code: 'W', hex: '#d7e3ee' }, // Ice / Light Blue-White
        C: { code: 'C', hex: '#f2b880' }, // Cream / Tan
    };
    Nonogram.PUZZLES = [
        // =========================================================================
        // MONOCHROME 5x5 (10 puzzles)
        // =========================================================================
        {
            id: 'mono-5-heart',
            mode: 'mono',
            size: 5,
            category: 'symbol',
            names: { 'zh-CN': '爱心', 'zh-TW': '愛心', en: 'Heart', ja: 'ハート' },
            palette: MONO,
            rows: [
                '.#.#.',
                '#####',
                '#####',
                '.###.',
                '..#..',
            ],
        },
        {
            id: 'mono-5-smile',
            mode: 'mono',
            size: 5,
            category: 'symbol',
            names: { 'zh-CN': '笑脸', 'zh-TW': '笑臉', en: 'Smile', ja: 'スマイル' },
            palette: MONO,
            rows: [
                '.#.#.',
                '.#.#.',
                '.....',
                '#...#',
                '.###.',
            ],
        },
        {
            id: 'mono-5-note',
            mode: 'mono',
            size: 5,
            category: 'symbol',
            names: { 'zh-CN': '音符', 'zh-TW': '音符', en: 'Music Note', ja: '音符' },
            palette: MONO,
            rows: [
                '..###',
                '..#..',
                '..#..',
                '###..',
                '###..',
            ],
        },
        {
            id: 'mono-5-house',
            mode: 'mono',
            size: 5,
            category: 'object',
            names: { 'zh-CN': '小屋', 'zh-TW': '小屋', en: 'House', ja: 'おうち' },
            palette: MONO,
            rows: [
                '..#..',
                '.###.',
                '#####',
                '.#.#.',
                '.###.',
            ],
        },
        {
            id: 'mono-5-hourglass',
            mode: 'mono',
            size: 5,
            category: 'object',
            names: { 'zh-CN': '沙漏', 'zh-TW': '沙漏', en: 'Hourglass', ja: '砂時計' },
            palette: MONO,
            rows: [
                '#####',
                '.###.',
                '..#..',
                '.#.#.',
                '#####',
            ],
        },
        {
            id: 'mono-5-anchor',
            mode: 'mono',
            size: 5,
            category: 'object',
            names: { 'zh-CN': '船锚', 'zh-TW': '船錨', en: 'Anchor', ja: 'いかり' },
            palette: MONO,
            rows: [
                '..#..',
                '.###.',
                '..#..',
                '#.#.#',
                '.###.',
            ],
        },
        {
            id: 'mono-5-paw',
            mode: 'mono',
            size: 5,
            category: 'animal',
            names: { 'zh-CN': '猫爪', 'zh-TW': '貓爪', en: 'Paw', ja: '肉球' },
            palette: MONO,
            rows: [
                '.#.#.',
                '#...#',
                '..#..',
                '.###.',
                '.#.#.',
            ],
        },
        {
            id: 'mono-5-cup',
            mode: 'mono',
            size: 5,
            category: 'food',
            names: { 'zh-CN': '茶杯', 'zh-TW': '茶杯', en: 'Teacup', ja: 'ティーカップ' },
            palette: MONO,
            rows: [
                '####.',
                '####.',
                '#####',
                '####.',
                '.##..',
            ],
        },
        {
            id: 'mono-5-trophy',
            mode: 'mono',
            size: 5,
            category: 'object',
            names: { 'zh-CN': '奖杯', 'zh-TW': '獎盃', en: 'Trophy', ja: 'トロフィー' },
            palette: MONO,
            rows: [
                '#####',
                '#####',
                '.###.',
                '..#..',
                '.###.',
            ],
        },
        {
            id: 'mono-5-gem',
            mode: 'mono',
            size: 5,
            category: 'symbol',
            names: { 'zh-CN': '钻石', 'zh-TW': '鑽石', en: 'Diamond', ja: 'ダイヤ' },
            palette: MONO,
            rows: [
                '.###.',
                '#####',
                '#.###',
                '.###.',
                '..#..',
            ],
        },
        // =========================================================================
        // MONOCHROME 10x10 (12 puzzles)
        // =========================================================================
        {
            id: 'mono-10-cat',
            mode: 'mono',
            size: 10,
            category: 'animal',
            names: { 'zh-CN': '小猫', 'zh-TW': '小貓', en: 'Cat', ja: 'ネコ' },
            palette: MONO,
            rows: [
                '.#......#.',
                '.##....##.',
                '.########.',
                '##########',
                '##.#..#.##',
                '##########',
                '.###..###.',
                '..######..',
                '.########.',
                '.##.##.##.',
            ],
        },
        {
            id: 'mono-10-dog',
            mode: 'mono',
            size: 10,
            category: 'animal',
            names: { 'zh-CN': '小狗', 'zh-TW': '小狗', en: 'Puppy', ja: '子犬' },
            palette: MONO,
            rows: [
                '..##..##..',
                '.########.',
                '##.####.##',
                '##.#..#.##',
                '##.####.##',
                '.###..###.',
                '..######..',
                '..##..##..',
                '.###..###.',
                '.##....##.',
            ],
        },
        {
            id: 'mono-10-penguin',
            mode: 'mono',
            size: 10,
            category: 'animal',
            names: { 'zh-CN': '企鹅', 'zh-TW': '企鵝', en: 'Penguin', ja: 'ペンギン' },
            palette: MONO,
            rows: [
                '...####...',
                '..######..',
                '..#.##.#..',
                '..######..',
                '.##....##.',
                '###....###',
                '###....###',
                '.##....##.',
                '..######..',
                '.###..###.',
            ],
        },
        {
            id: 'mono-10-sailboat',
            mode: 'mono',
            size: 10,
            category: 'object',
            names: { 'zh-CN': '帆船', 'zh-TW': '帆船', en: 'Sailboat', ja: 'ヨット' },
            palette: MONO,
            rows: [
                '....#.....',
                '....##....',
                '...###....',
                '..#####...',
                '.######...',
                '########..',
                '....#.....',
                '##########',
                '.########.',
                '..######..',
            ],
        },
        {
            id: 'mono-10-umbrella',
            mode: 'mono',
            size: 10,
            category: 'object',
            names: { 'zh-CN': '雨伞', 'zh-TW': '雨傘', en: 'Umbrella', ja: '傘' },
            palette: MONO,
            rows: [
                '....##....',
                '..######..',
                '.########.',
                '##########',
                '##..##..##',
                '....##....',
                '....##....',
                '....##....',
                '..#.##....',
                '...###....',
            ],
        },
        {
            id: 'mono-10-coffee',
            mode: 'mono',
            size: 10,
            category: 'food',
            names: { 'zh-CN': '咖啡杯', 'zh-TW': '咖啡杯', en: 'Coffee Cup', ja: 'コーヒー' },
            palette: MONO,
            rows: [
                '..#..#....',
                '...#..#...',
                '..........',
                '.#######..',
                '.#########',
                '.#######.#',
                '.#########',
                '.#######..',
                '..#####...',
                '.#######..',
            ],
        },
        {
            id: 'mono-10-crown',
            mode: 'mono',
            size: 10,
            category: 'object',
            names: { 'zh-CN': '皇冠', 'zh-TW': '皇冠', en: 'Crown', ja: '王冠' },
            palette: MONO,
            rows: [
                '..........',
                '#...##...#',
                '##..##..##',
                '###.##.###',
                '##########',
                '##########',
                '.##.##.##.',
                '.########.',
                '.########.',
                '..........',
            ],
        },
        {
            id: 'mono-10-alien',
            mode: 'mono',
            size: 10,
            category: 'symbol',
            names: { 'zh-CN': '外星人', 'zh-TW': '外星人', en: 'Space Invader', ja: 'インベーダー' },
            palette: MONO,
            rows: [
                '..#....#..',
                '...#..#...',
                '..######..',
                '.##.##.##.',
                '##########',
                '#.######.#',
                '#.#....#.#',
                '...##.##..',
                '..#....#..',
                '.#......#.',
            ],
        },
        {
            id: 'mono-10-butterfly',
            mode: 'mono',
            size: 10,
            category: 'animal',
            names: { 'zh-CN': '蝴蝶', 'zh-TW': '蝴蝶', en: 'Butterfly', ja: 'ちょうちょ' },
            palette: MONO,
            rows: [
                '..#....#..',
                '.###..###.',
                '####..####',
                '####..####',
                '.########.',
                '..######..',
                '.########.',
                '####..####',
                '.###..###.',
                '..#....#..',
            ],
        },
        {
            id: 'mono-10-mushroom',
            mode: 'mono',
            size: 10,
            category: 'nature',
            names: { 'zh-CN': '蘑菇', 'zh-TW': '蘑菇', en: 'Mushroom', ja: 'キノコ' },
            palette: MONO,
            rows: [
                '..######..',
                '.###..###.',
                '###....###',
                '#.######.#',
                '##########',
                '##########',
                '...####...',
                '...####...',
                '...####...',
                '..######..',
            ],
        },
        {
            id: 'mono-10-rocket',
            mode: 'mono',
            size: 10,
            category: 'object',
            names: { 'zh-CN': '火箭', 'zh-TW': '火箭', en: 'Rocket', ja: 'ロケット' },
            palette: MONO,
            rows: [
                '....##....',
                '...####...',
                '..######..',
                '..##..##..',
                '..##..##..',
                '..######..',
                '.########.',
                '###.##.###',
                '#..####..#',
                '...#..#...',
            ],
        },
        {
            id: 'mono-10-lantern',
            mode: 'mono',
            size: 10,
            category: 'object',
            names: { 'zh-CN': '灯笼', 'zh-TW': '燈籠', en: 'Lantern', ja: 'ちょうちん' },
            palette: MONO,
            rows: [
                '....##....',
                '..######..',
                '.##.##.##.',
                '##..##..##',
                '##.####.##',
                '##..##..##',
                '.##.##.##.',
                '..######..',
                '....##....',
                '...#..#...',
            ],
        },
        // =========================================================================
        // MONOCHROME 15x15 (8 puzzles)
        // =========================================================================
        {
            id: 'mono-15-owl',
            mode: 'mono',
            size: 15,
            category: 'animal',
            names: { 'zh-CN': '猫头鹰', 'zh-TW': '貓頭鷹', en: 'Owl', ja: 'フクロウ' },
            palette: MONO,
            rows: [
                '..##.......##..',
                '..###.....###..',
                '..###########..',
                '.#############.',
                '.##...###...##.',
                '.##.#.###.#.##.',
                '.##...###...##.',
                '.######.######.',
                '..####...####..',
                '.###.#####.###.',
                '.##.##.#.##.##.',
                '.##..#####..##.',
                '..###.....###..',
                '....##...##....',
                '...###...###...',
            ],
        },
        {
            id: 'mono-15-whale',
            mode: 'mono',
            size: 15,
            category: 'animal',
            names: { 'zh-CN': '鲸鱼', 'zh-TW': '鯨魚', en: 'Whale', ja: 'クジラ' },
            palette: MONO,
            rows: [
                '....#...#......',
                '...#..#..#.....',
                '......#........',
                '...............',
                '....######.....',
                '..##########...',
                '.###########..#',
                '###.########.##',
                '############.##',
                '##############.',
                '.############..',
                '..###...####...',
                '...............',
                '##.##.##.##.##.',
                '.##.##.##.##.##',
            ],
        },
        {
            id: 'mono-15-castle',
            mode: 'mono',
            size: 15,
            category: 'object',
            names: { 'zh-CN': '城堡', 'zh-TW': '城堡', en: 'Castle', ja: 'お城' },
            palette: MONO,
            rows: [
                '#.#...#.#...#.#',
                '###...###...###',
                '###..#####..###',
                '###..#####..###',
                '###############',
                '###############',
                '##.#########.##',
                '##.#########.##',
                '###############',
                '#####.....#####',
                '####.......####',
                '####.......####',
                '####.......####',
                '####.......####',
                '###############',
            ],
        },
        {
            id: 'mono-15-fuji',
            mode: 'mono',
            size: 15,
            category: 'nature',
            names: { 'zh-CN': '富士山', 'zh-TW': '富士山', en: 'Mt. Fuji', ja: '富士山' },
            palette: MONO,
            rows: [
                '..........###..',
                '.........#####.',
                '.........#####.',
                '..........###..',
                '......###......',
                '.....##.##.....',
                '....#..#..#....',
                '...###.#.###...',
                '..###########..',
                '.#############.',
                '###############',
                '...............',
                '.####.....####.',
                '....#######....',
                '##.....###...##',
            ],
        },
        {
            id: 'mono-15-lighthouse',
            mode: 'mono',
            size: 15,
            category: 'object',
            names: { 'zh-CN': '灯塔', 'zh-TW': '燈塔', en: 'Lighthouse', ja: '灯台' },
            palette: MONO,
            rows: [
                '.......#.......',
                '......###......',
                '#....#####....#',
                '..#..#...#..#..',
                '.....#####.....',
                '.....#####.....',
                '....##...##....',
                '....#######....',
                '....#######....',
                '...###...###...',
                '...#########...',
                '...#########...',
                '..###########..',
                '.#############.',
                '###############',
            ],
        },
        {
            id: 'mono-15-fox',
            mode: 'mono',
            size: 15,
            category: 'animal',
            names: { 'zh-CN': '小狐狸', 'zh-TW': '小狐狸', en: 'Fox', ja: 'キツネ' },
            palette: MONO,
            rows: [
                '.##.........##.',
                '.###.......###.',
                '.####.....####.',
                '.#############.',
                '###############',
                '###..#####..###',
                '###.#.###.#.###',
                '.#############.',
                '..###.###.###..',
                '...###...###...',
                '....#######....',
                '.....#####.....',
                '......###......',
                '.......#.......',
                '...............',
            ],
        },
        {
            id: 'mono-15-piano',
            mode: 'mono',
            size: 15,
            category: 'object',
            names: { 'zh-CN': '钢琴键', 'zh-TW': '鋼琴鍵', en: 'Piano Keys', ja: 'ピアノ' },
            palette: MONO,
            rows: [
                '###############',
                '###############',
                '#..##.##..##.##',
                '#..##.##..##.##',
                '#..##.##..##.##',
                '#..##.##..##.##',
                '#..##.##..##.##',
                '#..##.##..##.##',
                '#..##.##..##.##',
                '#...#..#...#..#',
                '#...#..#...#..#',
                '#...#..#...#..#',
                '#...#..#...#..#',
                '#...#..#...#..#',
                '###############',
            ],
        },
        {
            id: 'mono-15-tree',
            mode: 'mono',
            size: 15,
            category: 'nature',
            names: { 'zh-CN': '松树', 'zh-TW': '松樹', en: 'Pine Tree', ja: 'もみの木' },
            palette: MONO,
            rows: [
                '.......#.......',
                '......###......',
                '.....#####.....',
                '....#######....',
                '.....#####.....',
                '....#######....',
                '...#########...',
                '..###########..',
                '....#######....',
                '...#########...',
                '..###########..',
                '.#############.',
                '......###......',
                '......###......',
                '....#######....',
            ],
        },
        // =========================================================================
        // MULTICOLOR 5x5 (8 puzzles)
        // =========================================================================
        {
            id: 'color-5-strawberry',
            mode: 'color',
            size: 5,
            category: 'food',
            names: { 'zh-CN': '草莓', 'zh-TW': '草莓', en: 'Strawberry', ja: 'いちご' },
            palette: [C.G, C.R, C.Y],
            rows: [
                '.GGG.',
                'RRYRR',
                'RYRRY',
                '.RRR.',
                '..R..',
            ],
        },
        {
            id: 'color-5-pokeball',
            mode: 'color',
            size: 5,
            category: 'object',
            names: { 'zh-CN': '精灵球', 'zh-TW': '精靈球', en: 'Capsule Ball', ja: 'モンスターボール' },
            palette: [C.R, C.K, C.W],
            rows: [
                '.RRR.',
                'RRRRR',
                'KKWKK',
                'WWWWW',
                '.WWW.',
            ],
        },
        {
            id: 'color-5-duck',
            mode: 'color',
            size: 5,
            category: 'animal',
            names: { 'zh-CN': '小黄鸭', 'zh-TW': '小黃鴨', en: 'Rubber Duck', ja: 'アヒル' },
            palette: [C.Y, C.O, C.K],
            rows: [
                '.YY..',
                'YKYY.',
                'OYYY.',
                '.YYYY',
                '..OO.',
            ],
        },
        {
            id: 'color-5-carrot',
            mode: 'color',
            size: 5,
            category: 'food',
            names: { 'zh-CN': '胡萝卜', 'zh-TW': '胡蘿蔔', en: 'Carrot', ja: 'にんじん' },
            palette: [C.G, C.O],
            rows: [
                '...GG',
                '..OOG',
                '.OOO.',
                'OOO..',
                'OO...',
            ],
        },
        {
            id: 'color-5-cherry',
            mode: 'color',
            size: 5,
            category: 'food',
            names: { 'zh-CN': '樱桃', 'zh-TW': '櫻桃', en: 'Cherries', ja: 'さくらんぼ' },
            palette: [C.G, C.R],
            rows: [
                '..GG.',
                '.G..G',
                '.G..G',
                'RR.RR',
                'RR.RR',
            ],
        },
        {
            id: 'color-5-cactus',
            mode: 'color',
            size: 5,
            category: 'nature',
            names: { 'zh-CN': '仙人掌', 'zh-TW': '仙人掌', en: 'Cactus', ja: 'サボテン' },
            palette: [C.G, C.M, C.N],
            rows: [
                '..M..',
                'G.G.G',
                'GGGGG',
                '..G..',
                '.NNN.',
            ],
        },
        {
            id: 'color-5-rainbow-heart',
            mode: 'color',
            size: 5,
            category: 'symbol',
            names: { 'zh-CN': '彩虹心', 'zh-TW': '彩虹心', en: 'Rainbow Heart', ja: '虹ハート' },
            palette: [C.R, C.Y, C.B, C.P],
            rows: [
                '.R.R.',
                'RRRRR',
                'YYYYY',
                '.BBB.',
                '..P..',
            ],
        },
        {
            id: 'color-5-gem',
            mode: 'color',
            size: 5,
            category: 'symbol',
            names: { 'zh-CN': '蓝宝石', 'zh-TW': '藍寶石', en: 'Sapphire', ja: 'サファイア' },
            palette: [C.W, C.T, C.B],
            rows: [
                '.WTB.',
                'WTTBB',
                'TTBBB',
                '.TBB.',
                '..B..',
            ],
        },
        // =========================================================================
        // MULTICOLOR 10x10 (10 puzzles)
        // =========================================================================
        {
            id: 'color-10-watermelon',
            mode: 'color',
            size: 10,
            category: 'food',
            names: { 'zh-CN': '西瓜', 'zh-TW': '西瓜', en: 'Watermelon', ja: 'スイカ' },
            palette: [C.R, C.K, C.W, C.G],
            rows: [
                '..........',
                '....RR....',
                '...RRRR...',
                '..RKRRKR..',
                '.RRRRRRRR.',
                'RRKRRRRKRR',
                'RRRRKRRRRR',
                'WWWWWWWWWW',
                '.GGGGGGGG.',
                '..GGGGGG..',
            ],
        },
        {
            id: 'color-10-burger',
            mode: 'color',
            size: 10,
            category: 'food',
            names: { 'zh-CN': '汉堡', 'zh-TW': '漢堡', en: 'Burger', ja: 'ハンバーガー' },
            palette: [C.O, C.Y, C.G, C.R, C.N],
            rows: [
                '..OOOOOO..',
                '.OOYOOYOO.',
                'OOOOOOOOOO',
                'GGGGGGGGGG',
                'RRRRRRRRRR',
                'YYYYYYYYYY',
                'NNNNNNNNNN',
                'OOOOOOOOOO',
                '.OOOOOOOO.',
                '..........',
            ],
        },
        {
            id: 'color-10-sunflower',
            mode: 'color',
            size: 10,
            category: 'nature',
            names: { 'zh-CN': '向日葵', 'zh-TW': '向日葵', en: 'Sunflower', ja: 'ひまわり' },
            palette: [C.Y, C.N, C.G],
            rows: [
                '..YY..YY..',
                '.YYYYYYYY.',
                'YYNNNNNNYY',
                'YNNNNNNNNY',
                'YYNNNNNNYY',
                '.YYYYYYYY.',
                '..YYGGYY..',
                '....GG.GG.',
                '..GGGGGG..',
                '....GG....',
            ],
        },
        {
            id: 'color-10-clownfish',
            mode: 'color',
            size: 10,
            category: 'animal',
            names: { 'zh-CN': '小丑鱼', 'zh-TW': '小丑魚', en: 'Clownfish', ja: 'カクレクマノミ' },
            palette: [C.O, C.W, C.K],
            rows: [
                '..........',
                '...OOO....',
                '..OOWOO..O',
                '.OKOWOOWOO',
                'OOOWOOOWOO',
                'OOOWOOOWOO',
                '.OOOWOOWOO',
                '..OOWOO..O',
                '...OOO....',
                '..........',
            ],
        },
        {
            id: 'color-10-mushroom',
            mode: 'color',
            size: 10,
            category: 'nature',
            names: { 'zh-CN': '红蘑菇', 'zh-TW': '紅蘑菇', en: 'Red Mushroom', ja: '赤キノコ' },
            palette: [C.R, C.W, C.C, C.K],
            rows: [
                '..RRRRRR..',
                '.RRWWRWRR.',
                'RRWWWRRRRR',
                'RRRWRRRWWR',
                'RRRRRRWWWR',
                '.KKKKKKKK.',
                '..CKCCKC..',
                '..CCCCCC..',
                '..CCCCCC..',
                '...CCCC...',
            ],
        },
        {
            id: 'color-10-balloon',
            mode: 'color',
            size: 10,
            category: 'object',
            names: { 'zh-CN': '热气球', 'zh-TW': '熱氣球', en: 'Hot Air Balloon', ja: '熱気球' },
            palette: [C.R, C.Y, C.B, C.N],
            rows: [
                '..RRRRRR..',
                '.RYYBBYYR.',
                'RYYBBBBYYR',
                'RYYBBBBYYR',
                'RYYBBBBYYR',
                '.RYYBBYYR.',
                '..RRYYRR..',
                '...N..N...',
                '...NNNN...',
                '...NNNN...',
            ],
        },
        {
            id: 'color-10-sushi',
            mode: 'color',
            size: 10,
            category: 'food',
            names: { 'zh-CN': '三文鱼寿司', 'zh-TW': '鮭魚壽司', en: 'Salmon Sushi', ja: 'サーモン寿司' },
            palette: [C.O, C.W, C.K, C.G],
            rows: [
                '..........',
                '..OOOOOO..',
                '.OOWOOWOO.',
                'OOOWOOWOOO',
                'OOWOOWOOWO',
                '.WWKKKKWW.',
                '.WWKKKKWW.',
                '.WWKKKKWW.',
                'GGGGGGGGGG',
                '..........',
            ],
        },
        {
            id: 'color-10-apple',
            mode: 'color',
            size: 10,
            category: 'food',
            names: { 'zh-CN': '红苹果', 'zh-TW': '紅蘋果', en: 'Red Apple', ja: 'リンゴ' },
            palette: [C.N, C.G, C.R, C.W],
            rows: [
                '....N.GG..',
                '....NGGG..',
                '..RRNRRR..',
                '.RRWRRRRR.',
                'RRWRRRRRRR',
                'RRRRRRRRRR',
                'RRRRRRRRRR',
                '.RRRRRRRR.',
                '..RRRRRR..',
                '...R..R...',
            ],
        },
        {
            id: 'color-10-rainbow',
            mode: 'color',
            size: 10,
            category: 'nature',
            names: { 'zh-CN': '彩虹云', 'zh-TW': '彩虹雲', en: 'Rainbow Cloud', ja: '虹と雲' },
            palette: [C.R, C.Y, C.G, C.B, C.W],
            rows: [
                '..RRRRRR..',
                '.RYYYYYYR.',
                'RYGGGGGGYR',
                'RYGBBBGBYR',
                'RYGB..BGYR',
                'RYGB..BGYR',
                'WWGB..BGWW',
                'WWWW..WWWW',
                'WWWW..WWWW',
                '.WW....WW.',
            ],
        },
        {
            id: 'color-10-penguin',
            mode: 'color',
            size: 10,
            category: 'animal',
            names: { 'zh-CN': '彩色企鹅', 'zh-TW': '彩色企鵝', en: 'Color Penguin', ja: 'ペンギン(彩)' },
            palette: [C.K, C.W, C.O, C.B],
            rows: [
                '...KKKK...',
                '..KKKKKK..',
                '..KWKKWK..',
                '..KKOOKK..',
                '.KKBBBBKK.',
                'KKKWWWWKKK',
                'KKKWWWWKKK',
                '.KKWWWWKK.',
                '..KKKKKK..',
                '..OO..OO..',
            ],
        },
        // =========================================================================
        // MULTICOLOR 15x15 (6 puzzles)
        // =========================================================================
        {
            id: 'color-15-shiba',
            mode: 'color',
            size: 15,
            category: 'animal',
            names: { 'zh-CN': '柴犬', 'zh-TW': '柴犬', en: 'Shiba Inu', ja: '柴犬' },
            palette: [C.O, C.C, C.K, C.M],
            rows: [
                '..OO.......OO..',
                '.OOCO.....OCOO.',
                '.OOCOO...OOCOO.',
                '.OOOOOOOOOOOOO.',
                'OOOOOOOOOOOOOOO',
                'OOOOCCOOOCCOOOO',
                'OOOKCOOOOCKOOOO',
                'OOOCCCCCCCCCOOO',
                '.OOCCCCKCCCCOO.',
                '..OCCC.K.CCCO..',
                '..OCCCCMCCCCO..',
                '...OCCCCCCCO...',
                '....OOOOOOO....',
                '...OCCCCCCCO...',
                '...OCCCCCCCO...',
            ],
        },
        {
            id: 'color-15-xmas',
            mode: 'color',
            size: 15,
            category: 'nature',
            names: { 'zh-CN': '圣诞树', 'zh-TW': '聖誕樹', en: 'Christmas Tree', ja: 'クリスマスツリー' },
            palette: [C.Y, C.G, C.R, C.B, C.N],
            rows: [
                '.......Y.......',
                '......YYY......',
                '.......Y.......',
                '......GGG......',
                '.....GRGGG.....',
                '....GGGGGGG....',
                '.....GGGBG.....',
                '....GGGGGGG....',
                '...GGRGGGGGG...',
                '..GGGGGGGYGGG..',
                '....GGGGGGG....',
                '...GGGBGGGRG...',
                '..GGGGGGGGGGG..',
                '......NNN......',
                '.....NNNNN.....',
            ],
        },
        {
            id: 'color-15-rocket',
            mode: 'color',
            size: 15,
            category: 'object',
            names: { 'zh-CN': '火箭升空', 'zh-TW': '火箭升空', en: 'Rocket Launch', ja: 'ロケット発射' },
            palette: [C.R, C.W, C.B, C.O, C.Y],
            rows: [
                '.......R.......',
                '......RRR......',
                '.....RRRRR.....',
                '....WWWWWWW....',
                '....WWBBBWW....',
                '....WBBBBBWW...',
                '....WWBBBWW....',
                '....WWWWWWW....',
                '...RWWWWWWWR...',
                '..RRWWWWWWWRR..',
                '.RRRWWWWWWWRRR.',
                '.RR..RRRRR..RR.',
                '.....OOYOO.....',
                '......OYY......',
                '.......Y.......',
            ],
        },
        {
            id: 'color-15-fuji-sunrise',
            mode: 'color',
            size: 15,
            category: 'nature',
            names: { 'zh-CN': '日出富士', 'zh-TW': '日出富士', en: 'Fuji Sunrise', ja: '赤富士と朝日' },
            palette: [C.R, C.O, C.W, C.B, C.T],
            rows: [
                '..........RRR..',
                '.........RRRRR.',
                '.........RROOR.',
                '..........RRR..',
                '......WWW......',
                '.....WWWWW.....',
                '....WWBWBWW....',
                '...BBBBBBBBB...',
                '..BBBBBBBBBBB..',
                '.BBBBBBBBBBBBB.',
                'BBBBBBBBBBBBBBB',
                'TTTTTTTTTTTTTTT',
                'TTWWTTTTTTWWTTT',
                'TTTTTTWWTTTTTTT',
                'TTWWTTTTTTWWTTT',
            ],
        },
        {
            id: 'color-15-koi',
            mode: 'color',
            size: 15,
            category: 'animal',
            names: { 'zh-CN': '锦鲤', 'zh-TW': '錦鯉', en: 'Koi Fish', ja: '錦鯉' },
            palette: [C.R, C.W, C.O, C.K, C.B],
            rows: [
                'BBBBBBBBBBBBBBB',
                'BBBB..RRR..BBBB',
                'BBB..RRRRR..BBB',
                'BB..RRWKWWR..BB',
                'BB..RWWWWWWR.BB',
                'B..OOOWWWWOO..B',
                'B..OOORRRROO..B',
                'BB..WWWRRRWW.BB',
                'BB...WWWWW...BB',
                'BBB...RRR...BBB',
                'BBBB..WWW..BBBB',
                'BBB..WWRWW..BBB',
                'BB..WW...WW..BB',
                'BBBB.......BBBB',
                'BBBBBBBBBBBBBBB',
            ],
        },
        {
            id: 'color-15-neon-butterfly',
            mode: 'color',
            size: 15,
            category: 'animal',
            names: { 'zh-CN': '霓虹蝶', 'zh-TW': '霓虹蝶', en: 'Neon Butterfly', ja: 'ネオン蝶' },
            palette: [C.M, C.T, C.P, C.Y, C.K],
            rows: [
                '...M.......M...',
                '..MMM.....MMM..',
                '.MMYMM...MMYMM.',
                'MMYYYMM.MMYYYMM',
                'MMYTTMMKMMTTYMM',
                '.MMTTMPKPMTTMM.',
                '..MMMPPKPPMMM..',
                '....PPPKPPP....',
                '..PPTTPKPTTPP..',
                '.PPTTMPKPMTTPP.',
                'PPTTMMM.MMMTTPP',
                '.PPPPM...MPPPP.',
                '..PPM.....MPP..',
                '...............',
                '...............',
            ],
        },
    ];
    function findPuzzle(id) {
        const builtIn = Nonogram.PUZZLES.find(p => p.id === id);
        if (builtIn)
            return builtIn;
        const spec = Nonogram.parseRandomId(id);
        return spec ? Nonogram.generateRandomPuzzle(spec) : undefined;
    }
    Nonogram.findPuzzle = findPuzzle;
})(Nonogram || (Nonogram = {}));
var PuzzleCore;
(function (PuzzleCore) {
    PuzzleCore.DIFFICULTIES = ['easy', 'medium', 'hard'];
    function hashSeed(seed) {
        let h = 2166136261 >>> 0;
        for (let i = 0; i < seed.length; i++) {
            h ^= seed.charCodeAt(i);
            h = Math.imul(h, 16777619) >>> 0;
        }
        return h || 1;
    }
    PuzzleCore.hashSeed = hashSeed;
    function createRng(seed) {
        let s = hashSeed(seed);
        return () => {
            s = (s + 0x6d2b79f5) >>> 0;
            let t = Math.imul(s ^ (s >>> 15), 1 | s);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    PuzzleCore.createRng = createRng;
    const SEED_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    function randomSeed(length = 6) {
        let out = '';
        for (let i = 0; i < length; i++) {
            out += SEED_CHARS[Math.floor(Math.random() * SEED_CHARS.length)];
        }
        return out;
    }
    PuzzleCore.randomSeed = randomSeed;
    function normalizeSeed(raw) {
        if (!raw)
            return randomSeed();
        const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16);
        return cleaned || randomSeed();
    }
    PuzzleCore.normalizeSeed = normalizeSeed;
    function shuffle(items, rng) {
        for (let i = items.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            const tmp = items[i];
            items[i] = items[j];
            items[j] = tmp;
        }
        return items;
    }
    PuzzleCore.shuffle = shuffle;
    function randInt(rng, min, max) {
        return min + Math.floor(rng() * (max - min + 1));
    }
    PuzzleCore.randInt = randInt;
    function generateLatinSquare(n, rng) {
        const grid = new Array(n * n).fill(0);
        const rowMask = new Int32Array(n);
        const colMask = new Int32Array(n);
        const digits = [];
        for (let d = 1; d <= n; d++)
            digits.push(d);
        function fill(idx) {
            if (idx === n * n)
                return true;
            const r = Math.floor(idx / n);
            const c = idx % n;
            const used = rowMask[r] | colMask[c];
            const order = shuffle(digits.slice(), rng);
            for (const d of order) {
                const bit = 1 << d;
                if (used & bit)
                    continue;
                grid[idx] = d;
                rowMask[r] = rowMask[r] | bit;
                colMask[c] = colMask[c] | bit;
                if (fill(idx + 1))
                    return true;
                rowMask[r] = rowMask[r] ^ bit;
                colMask[c] = colMask[c] ^ bit;
            }
            grid[idx] = 0;
            return false;
        }
        fill(0);
        return grid;
    }
    PuzzleCore.generateLatinSquare = generateLatinSquare;
    PuzzleCore.DIRS4 = [
        [-1, 0], [1, 0], [0, -1], [0, 1],
    ];
    PuzzleCore.DIRS8 = [
        [-1, -1], [-1, 0], [-1, 1],
        [0, -1], [0, 1],
        [1, -1], [1, 0], [1, 1],
    ];
    class UnionFind {
        parent;
        rank;
        components;
        constructor(size) {
            this.parent = new Int32Array(size);
            this.rank = new Uint8Array(size);
            this.components = size;
            for (let i = 0; i < size; i++)
                this.parent[i] = i;
        }
        find(x) {
            let r = x;
            while (this.parent[r] !== r)
                r = this.parent[r];
            let cur = x;
            while (cur !== r) {
                const next = this.parent[cur];
                this.parent[cur] = r;
                cur = next;
            }
            return r;
        }
        union(a, b) {
            const ra = this.find(a);
            const rb = this.find(b);
            if (ra === rb)
                return false;
            const rka = this.rank[ra];
            const rkb = this.rank[rb];
            if (rka < rkb)
                this.parent[ra] = rb;
            else if (rka > rkb)
                this.parent[rb] = ra;
            else {
                this.parent[rb] = ra;
                this.rank[ra] = rka + 1;
            }
            this.components--;
            return true;
        }
    }
    PuzzleCore.UnionFind = UnionFind;
})(PuzzleCore || (PuzzleCore = {}));
var LightUp;
(function (LightUp) {
    LightUp.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { w: 7, h: 7, wallRatio: 0.24, clueKeep: 0.80 },
        medium: { w: 10, h: 10, wallRatio: 0.25, clueKeep: 0.68 },
        hard: { w: 12, h: 12, wallRatio: 0.26, clueKeep: 0.58 },
    };
    function buildLightMap(w, h, cells) {
        const n = w * h;
        const vis = Array.from({ length: n }, () => []);
        const whiteIds = [];
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const idx = r * w + c;
                if (cells[idx] !== -2)
                    continue;
                whiteIds.push(idx);
                const list = vis[idx];
                list.push(idx);
                for (const [dr, dc] of PuzzleCore.DIRS4) {
                    let nr = r + dr;
                    let nc = c + dc;
                    while (nr >= 0 && nr < h && nc >= 0 && nc < w) {
                        const nidx = nr * w + nc;
                        if (cells[nidx] !== -2)
                            break;
                        list.push(nidx);
                        nr += dr;
                        nc += dc;
                    }
                }
            }
        }
        return { vis, whiteIds };
    }
    function countSolutions(w, h, cells, limit = 2, nodeLimit = 25000) {
        const n = w * h;
        const { vis, whiteIds } = buildLightMap(w, h, cells);
        // state: 0 = unknown, 1 = bulb, -1 = forbidden
        const state = new Int8Array(n);
        const litBy = new Int16Array(n);
        // Precompute numbered walls and their orthogonal white neighbors
        const walls = [];
        const cellWalls = Array.from({ length: n }, () => []);
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const idx = r * w + c;
                const def = cells[idx];
                if (def >= 0) {
                    const nbs = [];
                    for (const [dr, dc] of PuzzleCore.DIRS4) {
                        const nr = r + dr;
                        const nc = c + dc;
                        if (nr >= 0 && nr < h && nc >= 0 && nc < w && cells[nr * w + nc] === -2) {
                            const nidx = nr * w + nc;
                            nbs.push(nidx);
                            cellWalls[nidx].push(walls.length);
                        }
                    }
                    walls.push({ idx, req: def, nbs });
                }
            }
        }
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        // Trail for fast backtracking
        const trailCell = [];
        const trailPrev = [];
        function assign(idx, val) {
            const cur = state[idx];
            if (cur === val)
                return true;
            if (cur !== 0)
                return false;
            trailCell.push(idx);
            trailPrev.push(cur);
            state[idx] = val;
            if (val === 1) {
                const seen = vis[idx];
                for (let i = 0; i < seen.length; i++) {
                    const t = seen[i];
                    litBy[t] = litBy[t] + 1;
                    if (t !== idx) {
                        if (state[t] === 1)
                            return false;
                        if (state[t] === 0) {
                            trailCell.push(t);
                            trailPrev.push(0);
                            state[t] = -1;
                        }
                    }
                }
            }
            return true;
        }
        function undo(mark) {
            while (trailCell.length > mark) {
                const idx = trailCell.pop();
                const prev = trailPrev.pop();
                const was = state[idx];
                state[idx] = prev;
                if (was === 1) {
                    const seen = vis[idx];
                    for (let i = 0; i < seen.length; i++) {
                        const t = seen[i];
                        litBy[t] = litBy[t] - 1;
                    }
                }
            }
        }
        function propagate() {
            let changed = true;
            while (changed) {
                changed = false;
                // 1. Check numbered walls
                for (let i = 0; i < walls.length; i++) {
                    const wall = walls[i];
                    let bulbs = 0;
                    let unk = 0;
                    for (let j = 0; j < wall.nbs.length; j++) {
                        const st = state[wall.nbs[j]];
                        if (st === 1)
                            bulbs++;
                        else if (st === 0)
                            unk++;
                    }
                    if (bulbs > wall.req || bulbs + unk < wall.req)
                        return false;
                    if (unk > 0 && bulbs === wall.req) {
                        for (let j = 0; j < wall.nbs.length; j++) {
                            const nb = wall.nbs[j];
                            if (state[nb] === 0) {
                                if (!assign(nb, -1))
                                    return false;
                                changed = true;
                            }
                        }
                    }
                    else if (unk > 0 && bulbs + unk === wall.req) {
                        for (let j = 0; j < wall.nbs.length; j++) {
                            const nb = wall.nbs[j];
                            if (state[nb] === 0) {
                                if (!assign(nb, 1))
                                    return false;
                                changed = true;
                            }
                        }
                    }
                }
                // 2. Check unlit white cells
                for (let i = 0; i < whiteIds.length; i++) {
                    const idx = whiteIds[i];
                    if (litBy[idx] > 0)
                        continue;
                    const seen = vis[idx];
                    let cand = -1;
                    let count = 0;
                    for (let j = 0; j < seen.length; j++) {
                        const t = seen[j];
                        if (state[t] === 0) {
                            cand = t;
                            count++;
                            if (count > 1)
                                break;
                        }
                    }
                    if (count === 0)
                        return false;
                    if (count === 1) {
                        if (!assign(cand, 1))
                            return false;
                        changed = true;
                    }
                }
            }
            return true;
        }
        function search() {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            const mark = trailCell.length;
            if (!propagate()) {
                undo(mark);
                return;
            }
            // Pick best branching variable: prioritize tightest wall or unlit cell with fewest options
            let bestCell = -1;
            let bestScore = 1e9;
            for (let i = 0; i < walls.length; i++) {
                const wall = walls[i];
                let bulbs = 0;
                let firstUnk = -1;
                let unk = 0;
                for (let j = 0; j < wall.nbs.length; j++) {
                    const nb = wall.nbs[j];
                    if (state[nb] === 1)
                        bulbs++;
                    else if (state[nb] === 0) {
                        if (firstUnk < 0)
                            firstUnk = nb;
                        unk++;
                    }
                }
                if (unk > 0 && unk < bestScore) {
                    bestScore = unk;
                    bestCell = firstUnk;
                }
            }
            if (bestCell < 0) {
                let minCands = 1e9;
                for (let i = 0; i < whiteIds.length; i++) {
                    const idx = whiteIds[i];
                    if (litBy[idx] > 0)
                        continue;
                    const seen = vis[idx];
                    let count = 0;
                    let firstCand = -1;
                    for (let j = 0; j < seen.length; j++) {
                        const t = seen[j];
                        if (state[t] === 0) {
                            if (firstCand < 0)
                                firstCand = t;
                            count++;
                            if (count >= minCands)
                                break;
                        }
                    }
                    if (count < minCands && firstCand >= 0) {
                        minCands = count;
                        bestCell = firstCand;
                    }
                }
            }
            if (bestCell < 0) {
                // Verify all white cells are lit
                for (let i = 0; i < whiteIds.length; i++) {
                    if (litBy[whiteIds[i]] === 0) {
                        undo(mark);
                        return;
                    }
                }
                solutions++;
                if (!firstSol) {
                    firstSol = new Array(n).fill(false);
                    for (let i = 0; i < n; i++)
                        if (state[i] === 1)
                            firstSol[i] = true;
                }
                undo(mark);
                return;
            }
            // Try placing bulb first
            const m1 = trailCell.length;
            if (assign(bestCell, 1))
                search();
            undo(m1);
            if (solutions < limit && nodes < nodeLimit) {
                const m2 = trailCell.length;
                if (assign(bestCell, -1))
                    search();
                undo(m2);
            }
            undo(mark);
        }
        search();
        return { count: solutions, solution: firstSol };
    }
    LightUp.countSolutions = countSolutions;
    function tryBuildCandidate(w, h, wallRatio, clueKeep, rng) {
        const n = w * h;
        const cells = new Array(n).fill(-2);
        // Place black walls with subtle rotational symmetry
        const targetWalls = Math.round(n * wallRatio);
        const halfOrder = [];
        for (let i = 0; i < Math.ceil(n / 2); i++)
            halfOrder.push(i);
        PuzzleCore.shuffle(halfOrder, rng);
        let wallCount = 0;
        for (const idx of halfOrder) {
            if (wallCount >= targetWalls)
                break;
            const mirror = n - 1 - idx;
            cells[idx] = -1;
            wallCount++;
            if (mirror !== idx && wallCount < targetWalls) {
                cells[mirror] = -1;
                wallCount++;
            }
        }
        // Build a valid full lighting solution
        const { vis, whiteIds } = buildLightMap(w, h, cells);
        if (whiteIds.length < Math.floor(n * 0.55))
            return null;
        const lit = new Uint8Array(n);
        const solution = new Array(n).fill(false);
        const order = PuzzleCore.shuffle(whiteIds.slice(), rng);
        for (const idx of order) {
            if (lit[idx])
                continue;
            solution[idx] = true;
            for (const t of vis[idx])
                lit[t] = 1;
        }
        // Assign all wall clues first
        const wallIndices = [];
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const idx = r * w + c;
                if (cells[idx] === -2)
                    continue;
                let adjBulbs = 0;
                let adjWhite = 0;
                for (const [dr, dc] of PuzzleCore.DIRS4) {
                    const nr = r + dr;
                    const nc = c + dc;
                    if (nr >= 0 && nr < h && nc >= 0 && nc < w && cells[nr * w + nc] === -2) {
                        adjWhite++;
                        if (solution[nr * w + nc])
                            adjBulbs++;
                    }
                }
                if (adjWhite > 0) {
                    cells[idx] = adjBulbs;
                    wallIndices.push(idx);
                }
                else {
                    cells[idx] = -1;
                }
            }
        }
        // Check uniqueness with all clues present
        const fullCheck = countSolutions(w, h, cells, 2, 12000);
        if (fullCheck.count !== 1)
            return null;
        // Prune redundant wall numbers while preserving unique solution
        PuzzleCore.shuffle(wallIndices, rng);
        const minKeep = Math.max(2, Math.floor(wallIndices.length * clueKeep));
        let kept = wallIndices.length;
        for (const idx of wallIndices) {
            if (kept <= minKeep)
                break;
            const saved = cells[idx];
            cells[idx] = -1;
            const check = countSolutions(w, h, cells, 2, 8000);
            if (check.count === 1) {
                kept--;
            }
            else {
                cells[idx] = saved;
            }
        }
        return { cells, solution };
    }
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const rng = PuzzleCore.createRng(`lightup:${difficulty}:${seed}`);
        for (let attempt = 0; attempt < 90; attempt++) {
            const built = tryBuildCandidate(cfg.w, cfg.h, cfg.wallRatio, cfg.clueKeep, rng);
            if (built) {
                return {
                    width: cfg.w,
                    height: cfg.h,
                    difficulty,
                    seed,
                    cells: built.cells,
                    solution: built.solution,
                };
            }
        }
        // Deterministic fallback with slightly higher wall density (guaranteed fast convergence)
        for (let attempt = 0; attempt < 120; attempt++) {
            const built = tryBuildCandidate(cfg.w, cfg.h, cfg.wallRatio + 0.06, 0.9, rng);
            if (built) {
                return {
                    width: cfg.w,
                    height: cfg.h,
                    difficulty,
                    seed,
                    cells: built.cells,
                    solution: built.solution,
                };
            }
        }
        // Ultimate fallback: minimal valid grid
        const cells = new Array(cfg.w * cfg.h).fill(-2);
        const solution = new Array(cfg.w * cfg.h).fill(false);
        for (let r = 0; r < cfg.h; r++) {
            for (let c = 0; c < cfg.w; c++) {
                const idx = r * cfg.w + c;
                if ((r + c) % 2 === 1)
                    cells[idx] = -1;
                else
                    solution[idx] = true;
            }
        }
        return { width: cfg.w, height: cfg.h, difficulty, seed, cells, solution };
    }
    LightUp.generate = generate;
    function evaluate(puzzle, marks) {
        const { width: w, height: h, cells } = puzzle;
        const n = w * h;
        const lit = new Array(n).fill(false);
        const bulbConflict = new Array(n).fill(false);
        const wallState = new Array(n).fill(-1);
        let whiteCount = 0;
        let bulbCount = 0;
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const idx = r * w + c;
                if (cells[idx] === -2) {
                    whiteCount++;
                    if (marks[idx] === 1) {
                        bulbCount++;
                        lit[idx] = true;
                        for (const [dr, dc] of PuzzleCore.DIRS4) {
                            let nr = r + dr;
                            let nc = c + dc;
                            while (nr >= 0 && nr < h && nc >= 0 && nc < w) {
                                const nidx = nr * w + nc;
                                if (cells[nidx] !== -2)
                                    break;
                                lit[nidx] = true;
                                if (marks[nidx] === 1) {
                                    bulbConflict[idx] = true;
                                    bulbConflict[nidx] = true;
                                }
                                nr += dr;
                                nc += dc;
                            }
                        }
                    }
                }
            }
        }
        let litCount = 0;
        let errorCount = 0;
        for (let i = 0; i < n; i++) {
            if (cells[i] === -2 && lit[i])
                litCount++;
            if (bulbConflict[i])
                errorCount++;
        }
        let wallsSatisfied = true;
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const idx = r * w + c;
                const req = cells[idx];
                if (req >= 0) {
                    let adjBulbs = 0;
                    let adjPossible = 0;
                    for (const [dr, dc] of PuzzleCore.DIRS4) {
                        const nr = r + dr;
                        const nc = c + dc;
                        if (nr >= 0 && nr < h && nc >= 0 && nc < w && cells[nr * w + nc] === -2) {
                            const nidx = nr * w + nc;
                            if (marks[nidx] === 1)
                                adjBulbs++;
                            else if (marks[nidx] === 0 && !lit[nidx])
                                adjPossible++;
                        }
                    }
                    if (adjBulbs > req) {
                        wallState[idx] = 2;
                        wallsSatisfied = false;
                        errorCount++;
                    }
                    else if (adjBulbs === req) {
                        wallState[idx] = 1;
                    }
                    else {
                        wallState[idx] = adjBulbs + adjPossible < req ? 2 : 0;
                        if (wallState[idx] === 2)
                            errorCount++;
                        wallsSatisfied = false;
                    }
                }
            }
        }
        const solved = litCount === whiteCount && errorCount === 0 && wallsSatisfied;
        return { lit, bulbConflict, wallState, litCount, whiteCount, bulbCount, errorCount, solved };
    }
    LightUp.evaluate = evaluate;
    class Game {
        puzzle;
        marks;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.marks = new Array(this.puzzle.width * this.puzzle.height).fill(0);
        }
        get status() {
            return evaluate(this.puzzle, this.marks);
        }
        get canUndo() {
            return this.history.length > 0;
        }
        setMark(index, next) {
            if (index < 0 || index >= this.marks.length)
                return false;
            if (this.puzzle.cells[index] !== -2)
                return false;
            const prev = this.marks[index];
            if (prev === next)
                return false;
            this.marks[index] = next;
            this.history.push({ index, prev, next });
            this.started = true;
            this.won = this.status.solved;
            return true;
        }
        toggleBulb(index) {
            if (index < 0 || index >= this.marks.length || this.puzzle.cells[index] !== -2)
                return false;
            const cur = this.marks[index];
            return this.setMark(index, cur === 1 ? 0 : 1);
        }
        toggleCross(index) {
            if (index < 0 || index >= this.marks.length || this.puzzle.cells[index] !== -2)
                return false;
            const cur = this.marks[index];
            return this.setMark(index, cur === 2 ? 0 : 2);
        }
        undo() {
            const step = this.history.pop();
            if (!step)
                return false;
            this.marks[step.index] = step.prev;
            this.won = this.status.solved;
            return true;
        }
        reset() {
            this.marks.fill(0);
            this.history.length = 0;
            this.started = false;
            this.won = false;
        }
        hint() {
            if (this.won)
                return null;
            const sol = this.puzzle.solution;
            // 1. Remove any misplaced bulb first
            for (let i = 0; i < this.marks.length; i++) {
                if (this.puzzle.cells[i] === -2 && this.marks[i] === 1 && !sol[i]) {
                    return { index: i, action: 'remove' };
                }
            }
            // 2. Place a missing bulb (preferring one adjacent to an unsatisfied numbered wall)
            const st = this.status;
            for (let i = 0; i < this.marks.length; i++) {
                if (this.puzzle.cells[i] === -2 && sol[i] && this.marks[i] !== 1) {
                    const r = Math.floor(i / this.puzzle.width);
                    const c = i % this.puzzle.width;
                    for (const [dr, dc] of PuzzleCore.DIRS4) {
                        const nr = r + dr;
                        const nc = c + dc;
                        if (nr >= 0 && nr < this.puzzle.height && nc >= 0 && nc < this.puzzle.width) {
                            const widx = nr * this.puzzle.width + nc;
                            if (this.puzzle.cells[widx] >= 0 && st.wallState[widx] !== 1) {
                                return { index: i, action: 'place' };
                            }
                        }
                    }
                }
            }
            for (let i = 0; i < this.marks.length; i++) {
                if (this.puzzle.cells[i] === -2 && sol[i] && this.marks[i] !== 1) {
                    return { index: i, action: 'place' };
                }
            }
            return null;
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                marks: this.marks.slice(),
                history: this.history.slice(-200),
            };
        }
        static restore(raw) {
            if (!raw || typeof raw !== 'object')
                return null;
            const obj = raw;
            if (obj.v !== 1)
                return null;
            const diff = obj.difficulty;
            if (diff !== 'easy' && diff !== 'medium' && diff !== 'hard')
                return null;
            if (typeof obj.seed !== 'string' || !obj.seed.trim())
                return null;
            if (!Array.isArray(obj.marks))
                return null;
            const game = new Game(diff, obj.seed);
            if (obj.marks.length !== game.marks.length)
                return null;
            for (let i = 0; i < obj.marks.length; i++) {
                const m = obj.marks[i];
                if (m !== 0 && m !== 1 && m !== 2)
                    return null;
                if (game.puzzle.cells[i] !== -2 && m !== 0)
                    return null;
                game.marks[i] = m;
            }
            if (Array.isArray(obj.history)) {
                for (const item of obj.history) {
                    if (!item || typeof item !== 'object')
                        continue;
                    const h = item;
                    if (typeof h.index === 'number' && h.index >= 0 && h.index < game.marks.length &&
                        (h.prev === 0 || h.prev === 1 || h.prev === 2) &&
                        (h.next === 0 || h.next === 1 || h.next === 2)) {
                        game.history.push({ index: h.index, prev: h.prev, next: h.next });
                    }
                }
            }
            game.started = game.marks.some(m => m !== 0) || game.history.length > 0;
            game.won = game.status.solved;
            return game;
        }
    }
    LightUp.Game = Game;
})(LightUp || (LightUp = {}));
var Tents;
(function (Tents) {
    Tents.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { w: 6, h: 6, targetRatio: 0.22 },
        medium: { w: 8, h: 8, targetRatio: 0.21 },
        hard: { w: 10, h: 10, targetRatio: 0.20 },
    };
    function hasPerfectMatching(w, h, treeIds, tentIds) {
        if (treeIds.length !== tentIds.length)
            return false;
        const tentIndex = new Map();
        for (let i = 0; i < tentIds.length; i++)
            tentIndex.set(tentIds[i], i);
        const adj = treeIds.map(tid => {
            const r = Math.floor(tid / w);
            const c = tid % w;
            const list = [];
            for (const [dr, dc] of PuzzleCore.DIRS4) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < h && nc >= 0 && nc < w) {
                    const ti = tentIndex.get(nr * w + nc);
                    if (ti !== undefined)
                        list.push(ti);
                }
            }
            return list;
        });
        const matchTent = new Int32Array(tentIds.length).fill(-1);
        const seen = new Uint8Array(tentIds.length);
        function dfs(u) {
            const nbs = adj[u];
            for (let i = 0; i < nbs.length; i++) {
                const v = nbs[i];
                if (seen[v])
                    continue;
                seen[v] = 1;
                if (matchTent[v] === -1 || dfs(matchTent[v])) {
                    matchTent[v] = u;
                    return true;
                }
            }
            return false;
        }
        for (let u = 0; u < treeIds.length; u++) {
            seen.fill(0);
            if (!dfs(u))
                return false;
        }
        return true;
    }
    function countSolutions(w, h, trees, rowClues, colClues, limit = 2, nodeLimit = 30000) {
        const n = w * h;
        // state: 0 = unknown, 1 = tent, -1 = grass/tree
        const state = new Int8Array(n);
        const treeIds = [];
        const treeAdj = [];
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const idx = r * w + c;
                if (trees[idx]) {
                    state[idx] = -1;
                    treeIds.push(idx);
                    const nbs = [];
                    for (const [dr, dc] of PuzzleCore.DIRS4) {
                        const nr = r + dr;
                        const nc = c + dc;
                        if (nr >= 0 && nr < h && nc >= 0 && nc < w && !trees[nr * w + nc]) {
                            nbs.push(nr * w + nc);
                        }
                    }
                    treeAdj.push(nbs);
                }
                else {
                    // A cell with no orthogonal tree can never hold a tent
                    let hasTree = false;
                    for (const [dr, dc] of PuzzleCore.DIRS4) {
                        const nr = r + dr;
                        const nc = c + dc;
                        if (nr >= 0 && nr < h && nc >= 0 && nc < w && trees[nr * w + nc]) {
                            hasTree = true;
                            break;
                        }
                    }
                    if (!hasTree)
                        state[idx] = -1;
                }
            }
        }
        const trailCell = [];
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        function assign(idx, val) {
            const cur = state[idx];
            if (cur === val)
                return true;
            if (cur !== 0)
                return false;
            trailCell.push(idx);
            state[idx] = val;
            if (val === 1) {
                const r = Math.floor(idx / w);
                const c = idx % w;
                for (const [dr, dc] of PuzzleCore.DIRS8) {
                    const nr = r + dr;
                    const nc = c + dc;
                    if (nr >= 0 && nr < h && nc >= 0 && nc < w) {
                        const nidx = nr * w + nc;
                        if (state[nidx] === 1)
                            return false;
                        if (state[nidx] === 0) {
                            trailCell.push(nidx);
                            state[nidx] = -1;
                        }
                    }
                }
            }
            return true;
        }
        function undo(mark) {
            while (trailCell.length > mark) {
                state[trailCell.pop()] = 0;
            }
        }
        function propagate() {
            let changed = true;
            while (changed) {
                changed = false;
                // Row constraints
                for (let r = 0; r < h; r++) {
                    let tents = 0;
                    let unk = 0;
                    for (let c = 0; c < w; c++) {
                        const st = state[r * w + c];
                        if (st === 1)
                            tents++;
                        else if (st === 0)
                            unk++;
                    }
                    const req = rowClues[r];
                    if (tents > req || tents + unk < req)
                        return false;
                    if (unk > 0 && tents === req) {
                        for (let c = 0; c < w; c++) {
                            const idx = r * w + c;
                            if (state[idx] === 0) {
                                if (!assign(idx, -1))
                                    return false;
                                changed = true;
                            }
                        }
                    }
                    else if (unk > 0 && tents + unk === req) {
                        for (let c = 0; c < w; c++) {
                            const idx = r * w + c;
                            if (state[idx] === 0) {
                                if (!assign(idx, 1))
                                    return false;
                                changed = true;
                            }
                        }
                    }
                }
                // Column constraints
                for (let c = 0; c < w; c++) {
                    let tents = 0;
                    let unk = 0;
                    for (let r = 0; r < h; r++) {
                        const st = state[r * w + c];
                        if (st === 1)
                            tents++;
                        else if (st === 0)
                            unk++;
                    }
                    const req = colClues[c];
                    if (tents > req || tents + unk < req)
                        return false;
                    if (unk > 0 && tents === req) {
                        for (let r = 0; r < h; r++) {
                            const idx = r * w + c;
                            if (state[idx] === 0) {
                                if (!assign(idx, -1))
                                    return false;
                                changed = true;
                            }
                        }
                    }
                    else if (unk > 0 && tents + unk === req) {
                        for (let r = 0; r < h; r++) {
                            const idx = r * w + c;
                            if (state[idx] === 0) {
                                if (!assign(idx, 1))
                                    return false;
                                changed = true;
                            }
                        }
                    }
                }
                // Tree adjacency constraints (every tree needs at least 1 available/placed tent neighbor)
                for (let i = 0; i < treeAdj.length; i++) {
                    const nbs = treeAdj[i];
                    let hasTent = false;
                    let unkCount = 0;
                    let lastUnk = -1;
                    for (let j = 0; j < nbs.length; j++) {
                        const nb = nbs[j];
                        const st = state[nb];
                        if (st === 1)
                            hasTent = true;
                        else if (st === 0) {
                            unkCount++;
                            lastUnk = nb;
                        }
                    }
                    if (!hasTent && unkCount === 0)
                        return false;
                    if (!hasTent && unkCount === 1) {
                        if (!assign(lastUnk, 1))
                            return false;
                        changed = true;
                    }
                }
            }
            return true;
        }
        function search() {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            const mark = trailCell.length;
            if (!propagate()) {
                undo(mark);
                return;
            }
            // Pick unknown cell in tightest row/col
            let bestCell = -1;
            let bestScore = 1e9;
            for (let r = 0; r < h; r++) {
                let unk = 0;
                let firstUnk = -1;
                for (let c = 0; c < w; c++) {
                    const idx = r * w + c;
                    if (state[idx] === 0) {
                        if (firstUnk < 0)
                            firstUnk = idx;
                        unk++;
                    }
                }
                if (unk > 0 && unk < bestScore) {
                    bestScore = unk;
                    bestCell = firstUnk;
                }
            }
            if (bestCell < 0) {
                const tentIds = [];
                for (let i = 0; i < n; i++)
                    if (state[i] === 1)
                        tentIds.push(i);
                if (hasPerfectMatching(w, h, treeIds, tentIds)) {
                    solutions++;
                    if (!firstSol) {
                        firstSol = new Array(n).fill(false);
                        for (const tid of tentIds)
                            firstSol[tid] = true;
                    }
                }
                undo(mark);
                return;
            }
            const m1 = trailCell.length;
            if (assign(bestCell, 1))
                search();
            undo(m1);
            if (solutions < limit && nodes < nodeLimit) {
                const m2 = trailCell.length;
                if (assign(bestCell, -1))
                    search();
                undo(m2);
            }
            undo(mark);
        }
        search();
        return { count: solutions, solution: firstSol };
    }
    Tents.countSolutions = countSolutions;
    function tryBuildCandidate(w, h, targetTents, rng) {
        const n = w * h;
        const solution = new Array(n).fill(false);
        const trees = new Array(n).fill(false);
        const order = [];
        for (let i = 0; i < n; i++)
            order.push(i);
        PuzzleCore.shuffle(order, rng);
        let placed = 0;
        for (const idx of order) {
            if (placed >= targetTents)
                break;
            if (trees[idx] || solution[idx])
                continue;
            const r = Math.floor(idx / w);
            const c = idx % w;
            // Check no 8-neighbor tent
            let conflict = false;
            for (const [dr, dc] of PuzzleCore.DIRS8) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < h && nc >= 0 && nc < w && solution[nr * w + nc]) {
                    conflict = true;
                    break;
                }
            }
            if (conflict)
                continue;
            // Find an empty orthogonal neighbor for its paired tree
            const treeCands = [];
            for (const [dr, dc] of PuzzleCore.DIRS4) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < h && nc >= 0 && nc < w) {
                    const nidx = nr * w + nc;
                    if (!trees[nidx] && !solution[nidx])
                        treeCands.push(nidx);
                }
            }
            if (treeCands.length === 0)
                continue;
            const treeIdx = treeCands[Math.floor(rng() * treeCands.length)];
            solution[idx] = true;
            trees[treeIdx] = true;
            placed++;
        }
        if (placed < Math.max(4, Math.floor(targetTents * 0.72)))
            return null;
        const rowClues = new Array(h).fill(0);
        const colClues = new Array(w).fill(0);
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                if (solution[r * w + c]) {
                    rowClues[r] = rowClues[r] + 1;
                    colClues[c] = colClues[c] + 1;
                }
            }
        }
        const check = countSolutions(w, h, trees, rowClues, colClues, 2, 18000);
        if (check.count !== 1)
            return null;
        return { trees, rowClues, colClues, solution };
    }
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const target = Math.round(cfg.w * cfg.h * cfg.targetRatio);
        const rng = PuzzleCore.createRng(`tents:${difficulty}:${seed}`);
        for (let attempt = 0; attempt < 220; attempt++) {
            const built = tryBuildCandidate(cfg.w, cfg.h, target, rng);
            if (built) {
                return {
                    width: cfg.w,
                    height: cfg.h,
                    difficulty,
                    seed,
                    trees: built.trees,
                    rowClues: built.rowClues,
                    colClues: built.colClues,
                    solution: built.solution,
                };
            }
        }
        // Fallback: simple guaranteed unique pattern
        const w = cfg.w;
        const h = cfg.h;
        const trees = new Array(w * h).fill(false);
        const solution = new Array(w * h).fill(false);
        const rowClues = new Array(h).fill(0);
        const colClues = new Array(w).fill(0);
        for (let r = 0; r < h; r += 2) {
            for (let c = 0; c + 1 < w; c += 2) {
                solution[r * w + c] = true;
                trees[r * w + c + 1] = true;
                rowClues[r] = rowClues[r] + 1;
                colClues[c] = colClues[c] + 1;
            }
        }
        return { width: w, height: h, difficulty, seed, trees, rowClues, colClues, solution };
    }
    Tents.generate = generate;
    function evaluate(puzzle, marks) {
        const { width: w, height: h, trees, rowClues, colClues } = puzzle;
        const n = w * h;
        const rowState = new Array(h).fill(0);
        const colState = new Array(w).fill(0);
        const tentConflict = new Array(n).fill(false);
        const treeIds = [];
        const tentIds = [];
        for (let i = 0; i < n; i++) {
            if (trees[i])
                treeIds.push(i);
            else if (marks[i] === 1)
                tentIds.push(i);
        }
        let errorCount = 0;
        for (const idx of tentIds) {
            const r = Math.floor(idx / w);
            const c = idx % w;
            let hasTree = false;
            for (const [dr, dc] of PuzzleCore.DIRS4) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < h && nc >= 0 && nc < w && trees[nr * w + nc]) {
                    hasTree = true;
                    break;
                }
            }
            if (!hasTree)
                tentConflict[idx] = true;
            for (const [dr, dc] of PuzzleCore.DIRS8) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < h && nc >= 0 && nc < w && marks[nr * w + nc] === 1) {
                    tentConflict[idx] = true;
                    tentConflict[nr * w + nc] = true;
                }
            }
        }
        for (let i = 0; i < n; i++)
            if (tentConflict[i])
                errorCount++;
        let rowsOk = true;
        for (let r = 0; r < h; r++) {
            let tents = 0;
            let open = 0;
            for (let c = 0; c < w; c++) {
                const idx = r * w + c;
                if (trees[idx])
                    continue;
                if (marks[idx] === 1)
                    tents++;
                else if (marks[idx] === 0)
                    open++;
            }
            const req = rowClues[r];
            if (tents > req || tents + open < req) {
                rowState[r] = 2;
                rowsOk = false;
                errorCount++;
            }
            else if (tents === req) {
                rowState[r] = 1;
            }
            else {
                rowState[r] = 0;
                rowsOk = false;
            }
        }
        let colsOk = true;
        for (let c = 0; c < w; c++) {
            let tents = 0;
            let open = 0;
            for (let r = 0; r < h; r++) {
                const idx = r * w + c;
                if (trees[idx])
                    continue;
                if (marks[idx] === 1)
                    tents++;
                else if (marks[idx] === 0)
                    open++;
            }
            const req = colClues[c];
            if (tents > req || tents + open < req) {
                colState[c] = 2;
                colsOk = false;
                errorCount++;
            }
            else if (tents === req) {
                colState[c] = 1;
            }
            else {
                colState[c] = 0;
                colsOk = false;
            }
        }
        const solved = errorCount === 0 &&
            rowsOk &&
            colsOk &&
            tentIds.length === treeIds.length &&
            hasPerfectMatching(w, h, treeIds, tentIds);
        return {
            rowState,
            colState,
            tentConflict,
            tentCount: tentIds.length,
            treeCount: treeIds.length,
            errorCount,
            solved,
        };
    }
    Tents.evaluate = evaluate;
    class Game {
        puzzle;
        marks;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.marks = new Array(this.puzzle.width * this.puzzle.height).fill(0);
        }
        get status() {
            return evaluate(this.puzzle, this.marks);
        }
        get canUndo() {
            return this.history.length > 0;
        }
        setMark(index, next) {
            if (index < 0 || index >= this.marks.length)
                return false;
            if (this.puzzle.trees[index])
                return false;
            const prev = this.marks[index];
            if (prev === next)
                return false;
            this.marks[index] = next;
            this.history.push({ index, prev, next });
            this.started = true;
            this.won = this.status.solved;
            return true;
        }
        toggleTent(index) {
            if (index < 0 || index >= this.marks.length || this.puzzle.trees[index])
                return false;
            return this.setMark(index, this.marks[index] === 1 ? 0 : 1);
        }
        toggleGrass(index) {
            if (index < 0 || index >= this.marks.length || this.puzzle.trees[index])
                return false;
            return this.setMark(index, this.marks[index] === 2 ? 0 : 2);
        }
        undo() {
            const step = this.history.pop();
            if (!step)
                return false;
            this.marks[step.index] = step.prev;
            this.won = this.status.solved;
            return true;
        }
        reset() {
            this.marks.fill(0);
            this.history.length = 0;
            this.started = false;
            this.won = false;
        }
        hint() {
            if (this.won)
                return null;
            const sol = this.puzzle.solution;
            for (let i = 0; i < this.marks.length; i++) {
                if (!this.puzzle.trees[i] && this.marks[i] === 1 && !sol[i]) {
                    return { index: i, action: 'remove' };
                }
            }
            for (let i = 0; i < this.marks.length; i++) {
                if (!this.puzzle.trees[i] && sol[i] && this.marks[i] !== 1) {
                    return { index: i, action: 'tent' };
                }
            }
            return null;
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                marks: this.marks.slice(),
                history: this.history.slice(-200),
            };
        }
        static restore(raw) {
            if (!raw || typeof raw !== 'object')
                return null;
            const obj = raw;
            if (obj.v !== 1)
                return null;
            const diff = obj.difficulty;
            if (diff !== 'easy' && diff !== 'medium' && diff !== 'hard')
                return null;
            if (typeof obj.seed !== 'string' || !obj.seed.trim())
                return null;
            if (!Array.isArray(obj.marks))
                return null;
            const game = new Game(diff, obj.seed);
            if (obj.marks.length !== game.marks.length)
                return null;
            for (let i = 0; i < obj.marks.length; i++) {
                const m = obj.marks[i];
                if (m !== 0 && m !== 1 && m !== 2)
                    return null;
                if (game.puzzle.trees[i] && m !== 0)
                    return null;
                game.marks[i] = m;
            }
            if (Array.isArray(obj.history)) {
                for (const item of obj.history) {
                    if (!item || typeof item !== 'object')
                        continue;
                    const h = item;
                    if (typeof h.index === 'number' && h.index >= 0 && h.index < game.marks.length &&
                        (h.prev === 0 || h.prev === 1 || h.prev === 2) &&
                        (h.next === 0 || h.next === 1 || h.next === 2)) {
                        game.history.push({ index: h.index, prev: h.prev, next: h.next });
                    }
                }
            }
            game.started = game.marks.some(m => m !== 0) || game.history.length > 0;
            game.won = game.status.solved;
            return game;
        }
    }
    Tents.Game = Game;
})(Tents || (Tents = {}));
var Loopy;
(function (Loopy) {
    Loopy.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { w: 5, h: 5, keepRatio: 0.56 },
        medium: { w: 7, h: 7, keepRatio: 0.48 },
        hard: { w: 9, h: 9, keepRatio: 0.44 },
    };
    function hEdgeCount(w, h) {
        return w * (h + 1);
    }
    Loopy.hEdgeCount = hEdgeCount;
    function vEdgeCount(w, h) {
        return (w + 1) * h;
    }
    Loopy.vEdgeCount = vEdgeCount;
    function totalEdgeCount(w, h) {
        return hEdgeCount(w, h) + vEdgeCount(w, h);
    }
    Loopy.totalEdgeCount = totalEdgeCount;
    function hEdgeId(w, r, c) {
        return r * w + c;
    }
    Loopy.hEdgeId = hEdgeId;
    function vEdgeId(w, h, r, c) {
        return w * (h + 1) + r * (w + 1) + c;
    }
    Loopy.vEdgeId = vEdgeId;
    function cellEdges(w, h, r, c) {
        return [
            hEdgeId(w, r, c), // top
            hEdgeId(w, r + 1, c), // bottom
            vEdgeId(w, h, r, c), // left
            vEdgeId(w, h, r, c + 1), // right
        ];
    }
    Loopy.cellEdges = cellEdges;
    function edgeEndpoints(w, h, edge) {
        const hc = hEdgeCount(w, h);
        const vw = w + 1;
        if (edge < hc) {
            const r = Math.floor(edge / w);
            const c = edge % w;
            return [r * vw + c, r * vw + c + 1];
        }
        const idx = edge - hc;
        const r = Math.floor(idx / vw);
        const c = idx % vw;
        return [r * vw + c, (r + 1) * vw + c];
    }
    Loopy.edgeEndpoints = edgeEndpoints;
    function buildTopology(w, h) {
        const edgeCount = totalEdgeCount(w, h);
        const vw = w + 1;
        const vh = h + 1;
        const vertexCount = vw * vh;
        const vertexEdges = Array.from({ length: vertexCount }, () => []);
        const endpoints = new Array(edgeCount);
        for (let e = 0; e < edgeCount; e++) {
            const [u, v] = edgeEndpoints(w, h, e);
            endpoints[e] = [u, v];
            vertexEdges[u].push(e);
            vertexEdges[v].push(e);
        }
        const cellEdgeList = [];
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                cellEdgeList.push(cellEdges(w, h, r, c));
            }
        }
        return { edgeCount, vertexCount, vertexEdges, cellEdgeList, endpoints };
    }
    function isSingleClosedLoop(w, h, onEdges) {
        const topo = buildTopology(w, h);
        const deg = new Int8Array(topo.vertexCount);
        let edgeTotal = 0;
        let startV = -1;
        for (let e = 0; e < topo.edgeCount; e++) {
            if (!onEdges[e])
                continue;
            edgeTotal++;
            const [u, v] = topo.endpoints[e];
            deg[u] = deg[u] + 1;
            deg[v] = deg[v] + 1;
            if (startV < 0)
                startV = u;
        }
        if (edgeTotal < 4)
            return false;
        let activeVertices = 0;
        for (let v = 0; v < topo.vertexCount; v++) {
            if (deg[v] !== 0 && deg[v] !== 2)
                return false;
            if (deg[v] === 2)
                activeVertices++;
        }
        // Traverse from startV and confirm all active vertices are visited
        const visited = new Uint8Array(topo.vertexCount);
        const stack = [startV];
        visited[startV] = 1;
        let count = 0;
        while (stack.length > 0) {
            const cur = stack.pop();
            count++;
            for (const e of topo.vertexEdges[cur]) {
                if (!onEdges[e])
                    continue;
                const [u, v] = topo.endpoints[e];
                const next = u === cur ? v : u;
                if (!visited[next]) {
                    visited[next] = 1;
                    stack.push(next);
                }
            }
        }
        return count === activeVertices;
    }
    Loopy.isSingleClosedLoop = isSingleClosedLoop;
    function countSolutions(w, h, clues, limit = 2, nodeLimit = 22000) {
        const topo = buildTopology(w, h);
        const state = new Int8Array(topo.edgeCount); // 0 unknown, 1 on, -1 off
        const trail = [];
        const clueCells = [];
        for (let i = 0; i < clues.length; i++)
            if (clues[i] !== -1)
                clueCells.push(i);
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        function assign(e, val) {
            const cur = state[e];
            if (cur === val)
                return true;
            if (cur !== 0)
                return false;
            trail.push(e);
            state[e] = val;
            return true;
        }
        function undo(mark) {
            while (trail.length > mark)
                state[trail.pop()] = 0;
        }
        function checkSubLoops() {
            const visited = new Uint8Array(topo.vertexCount);
            let loopCount = 0;
            let totalOn = 0;
            let loopOn = 0;
            for (let e = 0; e < topo.edgeCount; e++)
                if (state[e] === 1)
                    totalOn++;
            if (totalOn === 0)
                return 'ok';
            for (let v = 0; v < topo.vertexCount; v++) {
                if (visited[v])
                    continue;
                let deg = 0;
                for (const e of topo.vertexEdges[v])
                    if (state[e] === 1)
                        deg++;
                if (deg === 0)
                    continue;
                // BFS component of ON edges
                const queue = [v];
                visited[v] = 1;
                let allDeg2 = true;
                let compEdges2 = 0;
                for (let qi = 0; qi < queue.length; qi++) {
                    const cur = queue[qi];
                    let d = 0;
                    for (const e of topo.vertexEdges[cur]) {
                        if (state[e] !== 1)
                            continue;
                        d++;
                        const [a, b] = topo.endpoints[e];
                        const next = a === cur ? b : a;
                        if (!visited[next]) {
                            visited[next] = 1;
                            queue.push(next);
                        }
                    }
                    compEdges2 += d;
                    if (d !== 2)
                        allDeg2 = false;
                }
                if (allDeg2) {
                    loopCount++;
                    loopOn += compEdges2 / 2;
                }
            }
            if (loopCount === 0)
                return 'ok';
            if (loopCount > 1)
                return 'bad';
            if (loopOn < totalOn)
                return 'bad';
            // Single closed loop covers all currently ON edges. Check if every clue is already satisfied!
            for (let i = 0; i < clueCells.length; i++) {
                const ci = clueCells[i];
                let on = 0;
                for (const e of topo.cellEdgeList[ci])
                    if (state[e] === 1)
                        on++;
                if (on !== clues[ci])
                    return 'bad';
            }
            return 'complete';
        }
        function propagate() {
            let changed = true;
            while (changed) {
                changed = false;
                // Cell clues
                for (let i = 0; i < clueCells.length; i++) {
                    const ci = clueCells[i];
                    const req = clues[ci];
                    const edges = topo.cellEdgeList[ci];
                    let on = 0;
                    let unk = 0;
                    for (let j = 0; j < 4; j++) {
                        const st = state[edges[j]];
                        if (st === 1)
                            on++;
                        else if (st === 0)
                            unk++;
                    }
                    if (on > req || on + unk < req)
                        return 'bad';
                    if (unk > 0 && on === req) {
                        for (let j = 0; j < 4; j++) {
                            if (state[edges[j]] === 0) {
                                if (!assign(edges[j], -1))
                                    return 'bad';
                                changed = true;
                            }
                        }
                    }
                    else if (unk > 0 && on + unk === req) {
                        for (let j = 0; j < 4; j++) {
                            if (state[edges[j]] === 0) {
                                if (!assign(edges[j], 1))
                                    return 'bad';
                                changed = true;
                            }
                        }
                    }
                }
                // Vertex degree constraints
                for (let v = 0; v < topo.vertexCount; v++) {
                    const edges = topo.vertexEdges[v];
                    let on = 0;
                    let unk = 0;
                    let lastUnk = -1;
                    for (let j = 0; j < edges.length; j++) {
                        const e = edges[j];
                        const st = state[e];
                        if (st === 1)
                            on++;
                        else if (st === 0) {
                            unk++;
                            lastUnk = e;
                        }
                    }
                    if (on > 2)
                        return 'bad';
                    if (on === 1 && unk === 0)
                        return 'bad';
                    if (on === 2 && unk > 0) {
                        for (let j = 0; j < edges.length; j++) {
                            const e = edges[j];
                            if (state[e] === 0) {
                                if (!assign(e, -1))
                                    return 'bad';
                                changed = true;
                            }
                        }
                    }
                    else if (on === 1 && unk === 1) {
                        if (!assign(lastUnk, 1))
                            return 'bad';
                        changed = true;
                    }
                    else if (on === 0 && unk === 1) {
                        if (!assign(lastUnk, -1))
                            return 'bad';
                        changed = true;
                    }
                }
            }
            return checkSubLoops();
        }
        function search() {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            const mark = trail.length;
            const status = propagate();
            if (status === 'bad') {
                undo(mark);
                return;
            }
            if (status === 'complete') {
                solutions++;
                if (!firstSol) {
                    firstSol = new Array(topo.edgeCount).fill(false);
                    for (let e = 0; e < topo.edgeCount; e++)
                        if (state[e] === 1)
                            firstSol[e] = true;
                }
                undo(mark);
                return;
            }
            // Choose an unknown edge touching an active vertex or tight clue cell
            let pick = -1;
            for (let v = 0; v < topo.vertexCount; v++) {
                const edges = topo.vertexEdges[v];
                let on = 0;
                let firstUnk = -1;
                for (let j = 0; j < edges.length; j++) {
                    const e = edges[j];
                    if (state[e] === 1)
                        on++;
                    else if (state[e] === 0 && firstUnk < 0)
                        firstUnk = e;
                }
                if (on === 1 && firstUnk >= 0) {
                    pick = firstUnk;
                    break;
                }
            }
            if (pick < 0) {
                let bestUnk = 5;
                for (let i = 0; i < clueCells.length; i++) {
                    const ci = clueCells[i];
                    const edges = topo.cellEdgeList[ci];
                    let unk = 0;
                    let firstUnk = -1;
                    for (let j = 0; j < 4; j++) {
                        if (state[edges[j]] === 0) {
                            if (firstUnk < 0)
                                firstUnk = edges[j];
                            unk++;
                        }
                    }
                    if (unk > 0 && unk < bestUnk) {
                        bestUnk = unk;
                        pick = firstUnk;
                    }
                }
            }
            if (pick < 0) {
                for (let e = 0; e < topo.edgeCount; e++) {
                    if (state[e] === 0) {
                        pick = e;
                        break;
                    }
                }
            }
            if (pick < 0) {
                undo(mark);
                return;
            }
            const m1 = trail.length;
            if (assign(pick, 1))
                search();
            undo(m1);
            if (solutions < limit && nodes < nodeLimit) {
                const m2 = trail.length;
                if (assign(pick, -1))
                    search();
                undo(m2);
            }
            undo(mark);
        }
        search();
        return { count: solutions, solution: firstSol };
    }
    Loopy.countSolutions = countSolutions;
    function isSimplyConnected(w, h, inside) {
        const n = w * h;
        let inCount = 0;
        let startIn = -1;
        for (let i = 0; i < n; i++) {
            if (inside[i]) {
                inCount++;
                if (startIn < 0)
                    startIn = i;
            }
        }
        if (inCount < 2)
            return false;
        // 1. Inside 4-connected
        const visIn = new Uint8Array(n);
        const qIn = [startIn];
        visIn[startIn] = 1;
        for (let qi = 0; qi < qIn.length; qi++) {
            const cur = qIn[qi];
            const r = Math.floor(cur / w);
            const c = cur % w;
            for (const [dr, dc] of PuzzleCore.DIRS4) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < h && nc >= 0 && nc < w) {
                    const ni = nr * w + nc;
                    if (inside[ni] && !visIn[ni]) {
                        visIn[ni] = 1;
                        qIn.push(ni);
                    }
                }
            }
        }
        if (qIn.length !== inCount)
            return false;
        // 2. Outside (with 1-cell border padding) 4-connected
        const pw = w + 2;
        const ph = h + 2;
        const visOut = new Uint8Array(pw * ph);
        const qOut = [0];
        visOut[0] = 1;
        for (let qi = 0; qi < qOut.length; qi++) {
            const cur = qOut[qi];
            const r = Math.floor(cur / pw);
            const c = cur % pw;
            for (const [dr, dc] of PuzzleCore.DIRS4) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < ph && nc >= 0 && nc < pw) {
                    const pi = nr * pw + nc;
                    if (visOut[pi])
                        continue;
                    const isIn = nr >= 1 && nr <= h && nc >= 1 && nc <= w && inside[(nr - 1) * w + (nc - 1)];
                    if (!isIn) {
                        visOut[pi] = 1;
                        qOut.push(pi);
                    }
                }
            }
        }
        if (qOut.length !== pw * ph - inCount)
            return false;
        // 3. No checkerboard pinch (2x2 diagonal touch)
        for (let r = 0; r < h - 1; r++) {
            for (let c = 0; c < w - 1; c++) {
                const a = inside[r * w + c];
                const b = inside[r * w + c + 1];
                const d = inside[(r + 1) * w + c];
                const e = inside[(r + 1) * w + c + 1];
                if ((a && e && !b && !d) || (!a && !e && b && d))
                    return false;
            }
        }
        return true;
    }
    function boundaryFromInside(w, h, inside) {
        const edges = new Array(totalEdgeCount(w, h)).fill(false);
        // Horizontal edges
        for (let r = 0; r <= h; r++) {
            for (let c = 0; c < w; c++) {
                const above = r > 0 ? inside[(r - 1) * w + c] : false;
                const below = r < h ? inside[r * w + c] : false;
                if (above !== below)
                    edges[hEdgeId(w, r, c)] = true;
            }
        }
        // Vertical edges
        for (let r = 0; r < h; r++) {
            for (let c = 0; c <= w; c++) {
                const left = c > 0 ? inside[r * w + (c - 1)] : false;
                const right = c < w ? inside[r * w + c] : false;
                if (left !== right)
                    edges[vEdgeId(w, h, r, c)] = true;
            }
        }
        return edges;
    }
    function buildLoopCandidate(w, h, keepRatio, rng) {
        const n = w * h;
        const inside = new Array(n).fill(false);
        const startR = PuzzleCore.randInt(rng, 1, Math.max(1, h - 2));
        const startC = PuzzleCore.randInt(rng, 1, Math.max(1, w - 2));
        inside[startR * w + startC] = true;
        const targetCells = Math.floor(n * (0.42 + rng() * 0.22));
        const steps = n * 4;
        let count = 1;
        for (let s = 0; s < steps && count < targetCells; s++) {
            // Gather candidate frontier cells
            const cands = [];
            for (let r = 0; r < h; r++) {
                for (let c = 0; c < w; c++) {
                    const idx = r * w + c;
                    if (inside[idx])
                        continue;
                    let adj = false;
                    for (const [dr, dc] of PuzzleCore.DIRS4) {
                        const nr = r + dr;
                        const nc = c + dc;
                        if (nr >= 0 && nr < h && nc >= 0 && nc < w && inside[nr * w + nc]) {
                            adj = true;
                            break;
                        }
                    }
                    if (adj)
                        cands.push(idx);
                }
            }
            if (cands.length === 0)
                break;
            PuzzleCore.shuffle(cands, rng);
            let added = false;
            for (const idx of cands) {
                inside[idx] = true;
                if (isSimplyConnected(w, h, inside)) {
                    count++;
                    added = true;
                    break;
                }
                inside[idx] = false;
            }
            if (!added)
                break;
        }
        const solution = boundaryFromInside(w, h, inside);
        if (!isSingleClosedLoop(w, h, solution))
            return null;
        const clues = new Array(n).fill(-1);
        const order = [];
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const idx = r * w + c;
                const es = cellEdges(w, h, r, c);
                let cnt = 0;
                for (const e of es)
                    if (solution[e])
                        cnt++;
                clues[idx] = cnt;
                order.push(idx);
            }
        }
        // Verify full clue board is unique
        if (countSolutions(w, h, clues, 2, 12000).count !== 1)
            return null;
        // Prune clues while maintaining uniqueness
        PuzzleCore.shuffle(order, rng);
        const minKeep = Math.max(4, Math.floor(n * keepRatio));
        let kept = n;
        for (const idx of order) {
            if (kept <= minKeep)
                break;
            const saved = clues[idx];
            clues[idx] = -1;
            const res = countSolutions(w, h, clues, 2, 7000);
            if (res.count === 1) {
                kept--;
            }
            else {
                clues[idx] = saved;
            }
        }
        return { clues, solution };
    }
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const rng = PuzzleCore.createRng(`loopy:${difficulty}:${seed}`);
        for (let attempt = 0; attempt < 40; attempt++) {
            const built = buildLoopCandidate(cfg.w, cfg.h, cfg.keepRatio, rng);
            if (built) {
                return {
                    width: cfg.w,
                    height: cfg.h,
                    difficulty,
                    seed,
                    clues: built.clues,
                    solution: built.solution,
                };
            }
        }
        // Fallback: deterministic simple rectangle loop
        const inside = new Array(cfg.w * cfg.h).fill(false);
        for (let r = 1; r < cfg.h - 1; r++) {
            for (let c = 1; c < cfg.w - 1; c++)
                inside[r * cfg.w + c] = true;
        }
        const solution = boundaryFromInside(cfg.w, cfg.h, inside);
        const clues = new Array(cfg.w * cfg.h).fill(-1);
        for (let r = 0; r < cfg.h; r++) {
            for (let c = 0; c < cfg.w; c++) {
                let cnt = 0;
                for (const e of cellEdges(cfg.w, cfg.h, r, c))
                    if (solution[e])
                        cnt++;
                clues[r * cfg.w + c] = cnt;
            }
        }
        return { width: cfg.w, height: cfg.h, difficulty, seed, clues, solution };
    }
    Loopy.generate = generate;
    function evaluate(puzzle, edges) {
        const { width: w, height: h, clues, solution } = puzzle;
        const topo = buildTopology(w, h);
        const clueState = new Array(w * h).fill(-1);
        const vertexError = new Array(topo.vertexCount).fill(false);
        let lineCount = 0;
        let targetLines = 0;
        const onMask = new Array(topo.edgeCount).fill(false);
        for (let e = 0; e < topo.edgeCount; e++) {
            if (edges[e] === 1) {
                lineCount++;
                onMask[e] = true;
            }
            if (solution[e])
                targetLines++;
        }
        let errorCount = 0;
        for (let v = 0; v < topo.vertexCount; v++) {
            let deg = 0;
            let unk = 0;
            for (const e of topo.vertexEdges[v]) {
                if (edges[e] === 1)
                    deg++;
                else if (edges[e] === 0)
                    unk++;
            }
            if (deg > 2 || (deg === 1 && unk === 0)) {
                vertexError[v] = true;
                errorCount++;
            }
        }
        let cluesOk = true;
        for (let i = 0; i < clues.length; i++) {
            const req = clues[i];
            if (req === -1)
                continue;
            let on = 0;
            let unk = 0;
            for (const e of topo.cellEdgeList[i]) {
                if (edges[e] === 1)
                    on++;
                else if (edges[e] === 0)
                    unk++;
            }
            if (on > req || on + unk < req) {
                clueState[i] = 2;
                cluesOk = false;
                errorCount++;
            }
            else if (on === req) {
                clueState[i] = 1;
            }
            else {
                clueState[i] = 0;
                cluesOk = false;
            }
        }
        const singleLoop = errorCount === 0 && isSingleClosedLoop(w, h, onMask);
        const solved = singleLoop && cluesOk;
        return { clueState, vertexError, lineCount, targetLines, errorCount, singleLoop, solved };
    }
    Loopy.evaluate = evaluate;
    class Game {
        puzzle;
        edges;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.edges = new Array(totalEdgeCount(this.puzzle.width, this.puzzle.height)).fill(0);
        }
        get status() {
            return evaluate(this.puzzle, this.edges);
        }
        get canUndo() {
            return this.history.length > 0;
        }
        setEdge(edge, next) {
            if (edge < 0 || edge >= this.edges.length)
                return false;
            const prev = this.edges[edge];
            if (prev === next)
                return false;
            this.edges[edge] = next;
            this.history.push({ edge, prev, next });
            this.started = true;
            this.won = this.status.solved;
            return true;
        }
        toggleLine(edge) {
            if (edge < 0 || edge >= this.edges.length)
                return false;
            return this.setEdge(edge, this.edges[edge] === 1 ? 0 : 1);
        }
        toggleCross(edge) {
            if (edge < 0 || edge >= this.edges.length)
                return false;
            return this.setEdge(edge, this.edges[edge] === 2 ? 0 : 2);
        }
        undo() {
            const step = this.history.pop();
            if (!step)
                return false;
            this.edges[step.edge] = step.prev;
            this.won = this.status.solved;
            return true;
        }
        reset() {
            this.edges.fill(0);
            this.history.length = 0;
            this.started = false;
            this.won = false;
        }
        hint() {
            if (this.won)
                return null;
            const sol = this.puzzle.solution;
            // 1. Remove wrong line
            for (let e = 0; e < this.edges.length; e++) {
                if (this.edges[e] === 1 && !sol[e])
                    return { edge: e, action: 'remove' };
            }
            // 2. Add missing line (prefer near unsatisfied clue)
            const st = this.status;
            for (let r = 0; r < this.puzzle.height; r++) {
                for (let c = 0; c < this.puzzle.width; c++) {
                    const ci = r * this.puzzle.width + c;
                    if (this.puzzle.clues[ci] >= 0 && st.clueState[ci] !== 1) {
                        for (const e of cellEdges(this.puzzle.width, this.puzzle.height, r, c)) {
                            if (sol[e] && this.edges[e] !== 1)
                                return { edge: e, action: 'line' };
                        }
                    }
                }
            }
            for (let e = 0; e < this.edges.length; e++) {
                if (sol[e] && this.edges[e] !== 1)
                    return { edge: e, action: 'line' };
            }
            return null;
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                edges: this.edges.slice(),
                history: this.history.slice(-250),
            };
        }
        static restore(raw) {
            if (!raw || typeof raw !== 'object')
                return null;
            const obj = raw;
            if (obj.v !== 1)
                return null;
            const diff = obj.difficulty;
            if (diff !== 'easy' && diff !== 'medium' && diff !== 'hard')
                return null;
            if (typeof obj.seed !== 'string' || !obj.seed.trim())
                return null;
            if (!Array.isArray(obj.edges))
                return null;
            const game = new Game(diff, obj.seed);
            if (obj.edges.length !== game.edges.length)
                return null;
            for (let i = 0; i < obj.edges.length; i++) {
                const m = obj.edges[i];
                if (m !== 0 && m !== 1 && m !== 2)
                    return null;
                game.edges[i] = m;
            }
            if (Array.isArray(obj.history)) {
                for (const item of obj.history) {
                    if (!item || typeof item !== 'object')
                        continue;
                    const h = item;
                    if (typeof h.edge === 'number' && h.edge >= 0 && h.edge < game.edges.length &&
                        (h.prev === 0 || h.prev === 1 || h.prev === 2) &&
                        (h.next === 0 || h.next === 1 || h.next === 2)) {
                        game.history.push({ edge: h.edge, prev: h.prev, next: h.next });
                    }
                }
            }
            game.started = game.edges.some(m => m !== 0) || game.history.length > 0;
            game.won = game.status.solved;
            return game;
        }
    }
    Loopy.Game = Game;
})(Loopy || (Loopy = {}));
var Bridges;
(function (Bridges) {
    Bridges.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { w: 7, h: 7, islands: 10, extraProb: 0.25 },
        medium: { w: 9, h: 9, islands: 16, extraProb: 0.30 },
        hard: { w: 11, h: 11, islands: 24, extraProb: 0.32 },
    };
    function buildGraph(w, h, islands) {
        const grid = new Int32Array(w * h).fill(-1);
        for (const isl of islands)
            grid[isl.r * w + isl.c] = isl.id;
        const edges = [];
        for (const isl of islands) {
            // Look right
            for (let c = isl.c + 1; c < w; c++) {
                const other = grid[isl.r * w + c];
                if (other !== -1) {
                    edges.push({ id: edges.length, a: isl.id, b: other, dir: 'h' });
                    break;
                }
            }
            // Look down
            for (let r = isl.r + 1; r < h; r++) {
                const other = grid[r * w + isl.c];
                if (other !== -1) {
                    edges.push({ id: edges.length, a: isl.id, b: other, dir: 'v' });
                    break;
                }
            }
        }
        const crosses = Array.from({ length: edges.length }, () => []);
        for (let i = 0; i < edges.length; i++) {
            const e1 = edges[i];
            if (e1.dir !== 'h')
                continue;
            const r = islands[e1.a].r;
            const c1 = Math.min(islands[e1.a].c, islands[e1.b].c);
            const c2 = Math.max(islands[e1.a].c, islands[e1.b].c);
            for (let j = 0; j < edges.length; j++) {
                const e2 = edges[j];
                if (e2.dir !== 'v')
                    continue;
                const c = islands[e2.a].c;
                const r1 = Math.min(islands[e2.a].r, islands[e2.b].r);
                const r2 = Math.max(islands[e2.a].r, islands[e2.b].r);
                if (r > r1 && r < r2 && c > c1 && c < c2) {
                    crosses[i].push(j);
                    crosses[j].push(i);
                }
            }
        }
        return { edges, crosses };
    }
    Bridges.buildGraph = buildGraph;
    function isConnected(islandCount, edges, bridges) {
        if (islandCount <= 1)
            return true;
        const uf = new PuzzleCore.UnionFind(islandCount);
        for (let i = 0; i < edges.length; i++) {
            if (bridges[i] > 0)
                uf.union(edges[i].a, edges[i].b);
        }
        return uf.components === 1;
    }
    Bridges.isConnected = isConnected;
    function countSolutions(islands, edges, crosses, limit = 2, nodeLimit = 24000) {
        const nIsl = islands.length;
        const nEdge = edges.length;
        const islEdges = Array.from({ length: nIsl }, () => []);
        for (const e of edges) {
            islEdges[e.a].push(e.id);
            islEdges[e.b].push(e.id);
        }
        // Domain bounds for each edge: lo[e]..hi[e] in [0..2]
        const lo = new Int8Array(nEdge);
        const hi = new Int8Array(nEdge).fill(2);
        const trail = [];
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        function tighten(e, newLo, newHi) {
            const cl = lo[e];
            const ch = hi[e];
            const nl = Math.max(cl, newLo);
            const nh = Math.min(ch, newHi);
            if (nl > nh)
                return false;
            if (nl === cl && nh === ch)
                return true;
            trail.push({ e, prevLo: cl, prevHi: ch });
            lo[e] = nl;
            hi[e] = nh;
            if (nl > 0) {
                for (const cr of crosses[e]) {
                    if (!tighten(cr, 0, 0))
                        return false;
                }
            }
            return true;
        }
        function undo(mark) {
            while (trail.length > mark) {
                const t = trail.pop();
                lo[t.e] = t.prevLo;
                hi[t.e] = t.prevHi;
            }
        }
        function propagate() {
            let changed = true;
            while (changed) {
                changed = false;
                for (let i = 0; i < nIsl; i++) {
                    const req = islands[i].req;
                    const es = islEdges[i];
                    let minSum = 0;
                    let maxSum = 0;
                    for (let j = 0; j < es.length; j++) {
                        const e = es[j];
                        minSum += lo[e];
                        maxSum += hi[e];
                    }
                    if (minSum > req || maxSum < req)
                        return false;
                    for (let j = 0; j < es.length; j++) {
                        const e = es[j];
                        const otherMin = minSum - lo[e];
                        const otherMax = maxSum - hi[e];
                        const reqLo = req - otherMax;
                        const reqHi = req - otherMin;
                        if (reqLo > lo[e] || reqHi < hi[e]) {
                            if (!tighten(e, reqLo, reqHi))
                                return false;
                            changed = true;
                            break;
                        }
                    }
                }
            }
            // Connectivity upper-bound check: using all edges with hi > 0, graph must be connected
            const ufMax = new PuzzleCore.UnionFind(nIsl);
            for (let e = 0; e < nEdge; e++) {
                if (hi[e] > 0)
                    ufMax.union(edges[e].a, edges[e].b);
            }
            if (ufMax.components > 1)
                return false;
            // Isolated closed component check: if a component of fixed bridges is completely saturated
            // (all its islands have minSum === req === maxSum) yet doesn't contain all islands, prune!
            const ufMin = new PuzzleCore.UnionFind(nIsl);
            for (let e = 0; e < nEdge; e++) {
                if (lo[e] > 0)
                    ufMin.union(edges[e].a, edges[e].b);
            }
            if (ufMin.components > 1) {
                const compSize = new Int32Array(nIsl);
                const compOpen = new Uint8Array(nIsl);
                for (let i = 0; i < nIsl; i++) {
                    const r = ufMin.find(i);
                    compSize[r] = compSize[r] + 1;
                    for (const e of islEdges[i]) {
                        if (hi[e] > lo[e]) {
                            compOpen[r] = 1;
                            break;
                        }
                    }
                }
                for (let i = 0; i < nIsl; i++) {
                    if (compSize[i] > 0 && compSize[i] < nIsl && compOpen[i] === 0)
                        return false;
                }
            }
            return true;
        }
        function search() {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            const mark = trail.length;
            if (!propagate()) {
                undo(mark);
                return;
            }
            // Pick first undecided edge (prefer smallest domain)
            let pick = -1;
            let bestSpan = 4;
            for (let e = 0; e < nEdge; e++) {
                const span = hi[e] - lo[e];
                if (span > 0 && span < bestSpan) {
                    bestSpan = span;
                    pick = e;
                    if (span === 1)
                        break;
                }
            }
            if (pick < 0) {
                const sol = new Array(nEdge);
                for (let e = 0; e < nEdge; e++)
                    sol[e] = lo[e];
                if (isConnected(nIsl, edges, sol)) {
                    solutions++;
                    if (!firstSol)
                        firstSol = sol;
                }
                undo(mark);
                return;
            }
            const start = hi[pick];
            const end = lo[pick];
            for (let v = start; v >= end; v--) {
                if (solutions >= limit || nodes >= nodeLimit)
                    break;
                const m = trail.length;
                if (tighten(pick, v, v))
                    search();
                undo(m);
            }
            undo(mark);
        }
        search();
        return { count: solutions, solution: firstSol };
    }
    Bridges.countSolutions = countSolutions;
    function tryBuildCandidate(w, h, targetIslands, extraProb, rng) {
        // occ: 0 empty, 1 island, 2 bridge
        const occ = new Int8Array(w * h);
        const coords = [];
        const rawBridges = [];
        const sr = PuzzleCore.randInt(rng, 1, h - 2);
        const sc = PuzzleCore.randInt(rng, 1, w - 2);
        occ[sr * w + sc] = 1;
        coords.push({ r: sr, c: sc });
        function hasAdjIsland(r, c) {
            for (const [dr, dc] of PuzzleCore.DIRS4) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < h && nc >= 0 && nc < w && occ[nr * w + nc] === 1)
                    return true;
            }
            return false;
        }
        let failures = 0;
        while (coords.length < targetIslands && failures < 160) {
            const baseId = Math.floor(rng() * coords.length);
            const base = coords[baseId];
            const dirs = PuzzleCore.shuffle(PuzzleCore.DIRS4.slice(), rng);
            let placed = false;
            for (const [dr, dc] of dirs) {
                const cands = [];
                for (let step = 2; step < Math.max(w, h); step++) {
                    const nr = base.r + dr * step;
                    const nc = base.c + dc * step;
                    if (nr < 0 || nr >= h || nc < 0 || nc >= w)
                        break;
                    // Check intermediate cell immediately before (nr, nc)
                    const prevR = base.r + dr * (step - 1);
                    const prevC = base.c + dc * (step - 1);
                    if (occ[prevR * w + prevC] !== 0)
                        break;
                    if (occ[nr * w + nc] !== 0)
                        break;
                    if (!hasAdjIsland(nr, nc))
                        cands.push(step);
                }
                if (cands.length === 0)
                    continue;
                // Prefer shorter/medium jumps for denser, richer graphs
                const pickIdx = Math.min(cands.length - 1, Math.floor(rng() * rng() * cands.length));
                const dist = cands[pickIdx];
                const nr = base.r + dr * dist;
                const nc = base.c + dc * dist;
                for (let s = 1; s < dist; s++) {
                    occ[(base.r + dr * s) * w + (base.c + dc * s)] = 2;
                }
                occ[nr * w + nc] = 1;
                const newId = coords.length;
                coords.push({ r: nr, c: nc });
                rawBridges.push({ a: baseId, b: newId, count: rng() < 0.48 ? 2 : 1 });
                placed = true;
                break;
            }
            if (!placed)
                failures++;
        }
        if (coords.length < Math.max(6, Math.floor(targetIslands * 0.78)))
            return null;
        // Build full visibility graph
        const tempIslands = coords.map((pt, id) => ({ id, r: pt.r, c: pt.c, req: 0 }));
        const { edges, crosses } = buildGraph(w, h, tempIslands);
        const sol = new Array(edges.length).fill(0);
        // Map tree bridges into sol
        for (const rb of rawBridges) {
            const eid = edges.findIndex(e => (e.a === rb.a && e.b === rb.b) || (e.a === rb.b && e.b === rb.a));
            if (eid < 0)
                return null;
            sol[eid] = rb.count;
        }
        // Add extra non-crossing bridges for cycles
        const edgeOrder = edges.map(e => e.id);
        PuzzleCore.shuffle(edgeOrder, rng);
        for (const eid of edgeOrder) {
            if (sol[eid] !== 0)
                continue;
            if (rng() > extraProb)
                continue;
            let blocked = false;
            for (const cr of crosses[eid]) {
                if (sol[cr] > 0) {
                    blocked = true;
                    break;
                }
            }
            if (!blocked)
                sol[eid] = rng() < 0.45 ? 2 : 1;
        }
        // Compute island degrees
        const deg = new Int32Array(coords.length);
        for (let i = 0; i < edges.length; i++) {
            const c = sol[i];
            if (c > 0) {
                deg[edges[i].a] = deg[edges[i].a] + c;
                deg[edges[i].b] = deg[edges[i].b] + c;
            }
        }
        const islands = coords.map((pt, id) => ({ id, r: pt.r, c: pt.c, req: deg[id] }));
        const check = countSolutions(islands, edges, crosses, 2, 16000);
        if (check.count !== 1)
            return null;
        return {
            width: w,
            height: h,
            difficulty: 'easy',
            seed: '',
            islands,
            edges,
            crosses,
            solution: sol,
        };
    }
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const rng = PuzzleCore.createRng(`bridges:${difficulty}:${seed}`);
        for (let attempt = 0; attempt < 90; attempt++) {
            const built = tryBuildCandidate(cfg.w, cfg.h, cfg.islands, cfg.extraProb, rng);
            if (built) {
                return { ...built, difficulty, seed };
            }
        }
        // Guaranteed unique fallback
        const islands = [
            { id: 0, r: 1, c: 1, req: 3 },
            { id: 1, r: 1, c: 5, req: 2 },
            { id: 2, r: 5, c: 1, req: 2 },
            { id: 3, r: 5, c: 5, req: 1 },
        ];
        const { edges, crosses } = buildGraph(cfg.w, cfg.h, islands);
        const res = countSolutions(islands, edges, crosses, 2);
        return {
            width: cfg.w,
            height: cfg.h,
            difficulty,
            seed,
            islands,
            edges,
            crosses,
            solution: res.solution ?? new Array(edges.length).fill(0),
        };
    }
    Bridges.generate = generate;
    function evaluate(puzzle, bridges) {
        const nIsl = puzzle.islands.length;
        const islandDeg = new Array(nIsl).fill(0);
        const islandState = new Array(nIsl).fill(0);
        let totalBridges = 0;
        let targetBridges = 0;
        for (let i = 0; i < puzzle.edges.length; i++) {
            const c = bridges[i];
            totalBridges += c;
            targetBridges += puzzle.solution[i];
            if (c > 0) {
                const e = puzzle.edges[i];
                islandDeg[e.a] = islandDeg[e.a] + c;
                islandDeg[e.b] = islandDeg[e.b] + c;
            }
        }
        let errorCount = 0;
        let allSatisfied = true;
        for (let i = 0; i < nIsl; i++) {
            const deg = islandDeg[i];
            const req = puzzle.islands[i].req;
            if (deg > req) {
                islandState[i] = 2;
                errorCount++;
                allSatisfied = false;
            }
            else if (deg === req) {
                islandState[i] = 1;
            }
            else {
                islandState[i] = 0;
                allSatisfied = false;
            }
        }
        // Check any crossing bridges
        for (let i = 0; i < puzzle.edges.length; i++) {
            if (bridges[i] > 0) {
                for (const cr of puzzle.crosses[i]) {
                    if (cr > i && bridges[cr] > 0)
                        errorCount++;
                }
            }
        }
        const connected = isConnected(nIsl, puzzle.edges, bridges);
        const solved = errorCount === 0 && allSatisfied && connected;
        return { islandDeg, islandState, totalBridges, targetBridges, connected, errorCount, solved };
    }
    Bridges.evaluate = evaluate;
    class Game {
        puzzle;
        bridges;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.bridges = new Array(this.puzzle.edges.length).fill(0);
        }
        get status() {
            return evaluate(this.puzzle, this.bridges);
        }
        get canUndo() {
            return this.history.length > 0;
        }
        isBlocked(edgeId) {
            if (edgeId < 0 || edgeId >= this.bridges.length)
                return true;
            for (const cr of this.puzzle.crosses[edgeId]) {
                if (this.bridges[cr] > 0)
                    return true;
            }
            return false;
        }
        findEdge(a, b) {
            return this.puzzle.edges.findIndex(e => (e.a === a && e.b === b) || (e.a === b && e.b === a));
        }
        setBridge(edgeId, next) {
            if (edgeId < 0 || edgeId >= this.bridges.length)
                return 'noop';
            const prev = this.bridges[edgeId];
            if (prev === next)
                return 'noop';
            if (next > 0 && this.isBlocked(edgeId))
                return 'blocked';
            this.bridges[edgeId] = next;
            this.history.push({ edgeId, prev, next });
            this.started = true;
            this.won = this.status.solved;
            return 'ok';
        }
        cycleEdge(edgeId, dir = 1) {
            if (edgeId < 0 || edgeId >= this.bridges.length)
                return 'noop';
            const cur = this.bridges[edgeId];
            const next = ((cur + dir + 3) % 3);
            return this.setBridge(edgeId, next);
        }
        undo() {
            const step = this.history.pop();
            if (!step)
                return false;
            this.bridges[step.edgeId] = step.prev;
            this.won = this.status.solved;
            return true;
        }
        reset() {
            this.bridges.fill(0);
            this.history.length = 0;
            this.started = false;
            this.won = false;
        }
        hint() {
            if (this.won)
                return null;
            const sol = this.puzzle.solution;
            // 1. Reduce over-built or wrong bridges first
            for (let i = 0; i < this.bridges.length; i++) {
                if (this.bridges[i] > sol[i])
                    return { edgeId: i, target: sol[i] };
            }
            // 2. Add missing bridge (prefer unblocked ones)
            for (let i = 0; i < this.bridges.length; i++) {
                if (this.bridges[i] < sol[i] && !this.isBlocked(i)) {
                    return { edgeId: i, target: sol[i] };
                }
            }
            return null;
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                bridges: this.bridges.slice(),
                history: this.history.slice(-200),
            };
        }
        static restore(raw) {
            if (!raw || typeof raw !== 'object')
                return null;
            const obj = raw;
            if (obj.v !== 1)
                return null;
            const diff = obj.difficulty;
            if (diff !== 'easy' && diff !== 'medium' && diff !== 'hard')
                return null;
            if (typeof obj.seed !== 'string' || !obj.seed.trim())
                return null;
            if (!Array.isArray(obj.bridges))
                return null;
            const game = new Game(diff, obj.seed);
            if (obj.bridges.length !== game.bridges.length)
                return null;
            for (let i = 0; i < obj.bridges.length; i++) {
                const b = obj.bridges[i];
                if (b !== 0 && b !== 1 && b !== 2)
                    return null;
                game.bridges[i] = b;
            }
            if (Array.isArray(obj.history)) {
                for (const item of obj.history) {
                    if (!item || typeof item !== 'object')
                        continue;
                    const h = item;
                    if (typeof h.edgeId === 'number' && h.edgeId >= 0 && h.edgeId < game.bridges.length &&
                        (h.prev === 0 || h.prev === 1 || h.prev === 2) &&
                        (h.next === 0 || h.next === 1 || h.next === 2)) {
                        game.history.push({ edgeId: h.edgeId, prev: h.prev, next: h.next });
                    }
                }
            }
            game.started = game.bridges.some(b => b !== 0) || game.history.length > 0;
            game.won = game.status.solved;
            return game;
        }
    }
    Bridges.Game = Game;
})(Bridges || (Bridges = {}));
var Towers;
(function (Towers) {
    Towers.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { n: 4, clueKeep: 0.75, givens: 1 },
        medium: { n: 5, clueKeep: 0.65, givens: 1 },
        hard: { n: 6, clueKeep: 0.65, givens: 3 },
    };
    function countVisible(seq) {
        let maxH = 0;
        let vis = 0;
        for (let i = 0; i < seq.length; i++) {
            const v = seq[i];
            if (v > maxH) {
                maxH = v;
                vis++;
            }
        }
        return vis;
    }
    Towers.countVisible = countVisible;
    function checkLineClues(line, frontClue, backClue) {
        if (frontClue > 0 && countVisible(line) !== frontClue)
            return false;
        if (backClue > 0) {
            let maxH = 0;
            let vis = 0;
            for (let i = line.length - 1; i >= 0; i--) {
                const v = line[i];
                if (v > maxH) {
                    maxH = v;
                    vis++;
                }
            }
            if (vis !== backClue)
                return false;
        }
        return true;
    }
    function countSolutions(n, top, bottom, left, right, givens, limit = 2, nodeLimit = 40000) {
        const grid = new Int8Array(n * n);
        const rowMask = new Int32Array(n);
        const colMask = new Int32Array(n);
        const rowCount = new Int8Array(n);
        const colCount = new Int8Array(n);
        for (let i = 0; i < n * n; i++) {
            const g = givens[i];
            if (g > 0) {
                const r = Math.floor(i / n);
                const c = i % n;
                const bit = 1 << g;
                if ((rowMask[r] & bit) || (colMask[c] & bit))
                    return { count: 0, solution: null, truncated: false };
                grid[i] = g;
                rowMask[r] = rowMask[r] | bit;
                colMask[c] = colMask[c] | bit;
                rowCount[r] = rowCount[r] + 1;
                colCount[c] = colCount[c] + 1;
            }
        }
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        const fullMask = ((1 << (n + 1)) - 2);
        const lineBuf = new Array(n);
        function checkPartialPrefix(arr, clue) {
            if (clue <= 0)
                return true;
            let maxH = 0;
            let vis = 0;
            for (let i = 0; i < n; i++) {
                const v = arr[i];
                if (v === 0) {
                    // Remaining max possible increases is at most n - maxH
                    return vis <= clue && vis + (n - maxH) >= clue;
                }
                if (v > maxH) {
                    maxH = v;
                    vis++;
                    if (vis > clue)
                        return false;
                }
            }
            return vis === clue;
        }
        function rowValid(r) {
            for (let c = 0; c < n; c++)
                lineBuf[c] = grid[r * n + c];
            if (rowCount[r] === n)
                return checkLineClues(lineBuf, left[r], right[r]);
            if (!checkPartialPrefix(lineBuf, left[r]))
                return false;
            if (right[r] > 0) {
                lineBuf.reverse();
                const ok = checkPartialPrefix(lineBuf, right[r]);
                if (!ok)
                    return false;
            }
            return true;
        }
        function colValid(c) {
            for (let r = 0; r < n; r++)
                lineBuf[r] = grid[r * n + c];
            if (colCount[c] === n)
                return checkLineClues(lineBuf, top[c], bottom[c]);
            if (!checkPartialPrefix(lineBuf, top[c]))
                return false;
            if (bottom[c] > 0) {
                lineBuf.reverse();
                const ok = checkPartialPrefix(lineBuf, bottom[c]);
                if (!ok)
                    return false;
            }
            return true;
        }
        function search() {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            // Pick unfilled cell with fewest candidates (MRV)
            let bestIdx = -1;
            let bestMask = 0;
            let bestPop = n + 1;
            for (let i = 0; i < n * n; i++) {
                if (grid[i] !== 0)
                    continue;
                const r = Math.floor(i / n);
                const c = i % n;
                const avail = fullMask & ~(rowMask[r] | colMask[c]);
                if (avail === 0)
                    return;
                let pop = 0;
                for (let m = avail; m; m &= m - 1)
                    pop++;
                if (pop < bestPop) {
                    bestPop = pop;
                    bestIdx = i;
                    bestMask = avail;
                    if (pop === 1)
                        break;
                }
            }
            if (bestIdx < 0) {
                solutions++;
                if (!firstSol)
                    firstSol = Array.from(grid);
                return;
            }
            const r = Math.floor(bestIdx / n);
            const c = bestIdx % n;
            for (let d = 1; d <= n; d++) {
                if (solutions >= limit || nodes >= nodeLimit)
                    break;
                const bit = 1 << d;
                if (!(bestMask & bit))
                    continue;
                grid[bestIdx] = d;
                rowMask[r] = rowMask[r] | bit;
                colMask[c] = colMask[c] | bit;
                rowCount[r] = rowCount[r] + 1;
                colCount[c] = colCount[c] + 1;
                if (rowValid(r) && colValid(c))
                    search();
                grid[bestIdx] = 0;
                rowMask[r] = rowMask[r] ^ bit;
                colMask[c] = colMask[c] ^ bit;
                rowCount[r] = rowCount[r] - 1;
                colCount[c] = colCount[c] - 1;
            }
        }
        for (let r = 0; r < n; r++)
            if (!rowValid(r))
                return { count: 0, solution: null, truncated: false };
        for (let c = 0; c < n; c++)
            if (!colValid(c))
                return { count: 0, solution: null, truncated: false };
        search();
        return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
    }
    Towers.countSolutions = countSolutions;
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const n = cfg.n;
        const rng = PuzzleCore.createRng(`towers:${difficulty}:${seed}`);
        for (let attempt = 0; attempt < 40; attempt++) {
            const solution = PuzzleCore.generateLatinSquare(n, rng);
            const top = new Array(n);
            const bottom = new Array(n);
            const left = new Array(n);
            const right = new Array(n);
            const givens = new Array(n * n).fill(0);
            for (let r = 0; r < n; r++) {
                const row = [];
                for (let c = 0; c < n; c++)
                    row.push(solution[r * n + c]);
                left[r] = countVisible(row);
                right[r] = countVisible(row.slice().reverse());
            }
            for (let c = 0; c < n; c++) {
                const col = [];
                for (let r = 0; r < n; r++)
                    col.push(solution[r * n + c]);
                top[c] = countVisible(col);
                bottom[c] = countVisible(col.slice().reverse());
            }
            // Add a small number of givens on larger grids for snappy uniqueness
            const cellOrder = Array.from({ length: n * n }, (_, i) => i);
            PuzzleCore.shuffle(cellOrder, rng);
            for (let i = 0; i < cfg.givens; i++) {
                const idx = cellOrder[i];
                givens[idx] = solution[idx];
            }
            const initial = countSolutions(n, top, bottom, left, right, givens, 2, 25000);
            if (initial.count !== 1 || initial.truncated)
                continue;
            // Prune redundant edge clues while preserving unique solution
            const clueRefs = [];
            for (let i = 0; i < n; i++) {
                clueRefs.push({ arr: top, i }, { arr: bottom, i }, { arr: left, i }, { arr: right, i });
            }
            PuzzleCore.shuffle(clueRefs, rng);
            const minKeep = Math.max(n * 2, Math.floor(clueRefs.length * cfg.clueKeep));
            let kept = clueRefs.length;
            for (const ref of clueRefs) {
                if (kept <= minKeep)
                    break;
                const saved = ref.arr[ref.i];
                ref.arr[ref.i] = 0;
                const res = countSolutions(n, top, bottom, left, right, givens, 2, 16000);
                if (res.count === 1 && !res.truncated) {
                    kept--;
                }
                else {
                    ref.arr[ref.i] = saved;
                }
            }
            return { size: n, difficulty, seed, top, bottom, left, right, givens, solution };
        }
        // Fallback: full clues + Latin square
        const solution = PuzzleCore.generateLatinSquare(n, rng);
        const top = new Array(n);
        const bottom = new Array(n);
        const left = new Array(n);
        const right = new Array(n);
        const givens = solution.map((v, i) => (i < n ? v : 0));
        for (let r = 0; r < n; r++) {
            const row = Array.from({ length: n }, (_, c) => solution[r * n + c]);
            left[r] = countVisible(row);
            right[r] = countVisible(row.slice().reverse());
        }
        for (let c = 0; c < n; c++) {
            const col = Array.from({ length: n }, (_, r) => solution[r * n + c]);
            top[c] = countVisible(col);
            bottom[c] = countVisible(col.slice().reverse());
        }
        return { size: n, difficulty, seed, top, bottom, left, right, givens, solution };
    }
    Towers.generate = generate;
    function evaluate(puzzle, values) {
        const n = puzzle.size;
        const cellError = new Array(n * n).fill(false);
        const topState = new Array(n).fill(-1);
        const bottomState = new Array(n).fill(-1);
        const leftState = new Array(n).fill(-1);
        const rightState = new Array(n).fill(-1);
        let filledCount = 0;
        for (let i = 0; i < n * n; i++)
            if (values[i] > 0)
                filledCount++;
        // Duplicate checks in rows and cols
        for (let r = 0; r < n; r++) {
            const seen = new Map();
            for (let c = 0; c < n; c++) {
                const v = values[r * n + c];
                if (v === 0)
                    continue;
                const arr = seen.get(v) ?? [];
                arr.push(r * n + c);
                seen.set(v, arr);
            }
            for (const arr of seen.values()) {
                if (arr.length > 1)
                    for (const idx of arr)
                        cellError[idx] = true;
            }
        }
        for (let c = 0; c < n; c++) {
            const seen = new Map();
            for (let r = 0; r < n; r++) {
                const v = values[r * n + c];
                if (v === 0)
                    continue;
                const arr = seen.get(v) ?? [];
                arr.push(r * n + c);
                seen.set(v, arr);
            }
            for (const arr of seen.values()) {
                if (arr.length > 1)
                    for (const idx of arr)
                        cellError[idx] = true;
            }
        }
        let clueErrors = 0;
        let allCluesOk = true;
        const evalClue = (line, req) => {
            if (req <= 0)
                return -1;
            if (line.every(v => v > 0)) {
                const ok = countVisible(line) === req;
                if (!ok) {
                    clueErrors++;
                    allCluesOk = false;
                    return 2;
                }
                return 1;
            }
            allCluesOk = false;
            return 0;
        };
        for (let r = 0; r < n; r++) {
            const row = Array.from({ length: n }, (_, c) => values[r * n + c]);
            leftState[r] = evalClue(row, puzzle.left[r]);
            rightState[r] = evalClue(row.slice().reverse(), puzzle.right[r]);
        }
        for (let c = 0; c < n; c++) {
            const col = Array.from({ length: n }, (_, r) => values[r * n + c]);
            topState[c] = evalClue(col, puzzle.top[c]);
            bottomState[c] = evalClue(col.slice().reverse(), puzzle.bottom[c]);
        }
        let cellErrCount = 0;
        for (let i = 0; i < n * n; i++)
            if (cellError[i])
                cellErrCount++;
        const errorCount = cellErrCount + clueErrors;
        const solved = filledCount === n * n && errorCount === 0 && allCluesOk;
        return { cellError, topState, bottomState, leftState, rightState, filledCount, totalCells: n * n, errorCount, solved };
    }
    Towers.evaluate = evaluate;
    class Game {
        puzzle;
        values;
        notes; // bitmask (1 << d)
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.values = this.puzzle.givens.slice();
            this.notes = new Array(this.puzzle.size * this.puzzle.size).fill(0);
        }
        get status() {
            return evaluate(this.puzzle, this.values);
        }
        get canUndo() {
            return this.history.length > 0;
        }
        setValue(index, val) {
            if (index < 0 || index >= this.values.length)
                return false;
            if (this.puzzle.givens[index] > 0)
                return false;
            if (val < 0 || val > this.puzzle.size)
                return false;
            const prevVal = this.values[index];
            const prevNote = this.notes[index];
            const nextNote = val > 0 ? 0 : prevNote;
            if (prevVal === val && prevNote === nextNote)
                return false;
            this.values[index] = val;
            this.notes[index] = nextNote;
            this.history.push({ index, prevVal, prevNote, nextVal: val, nextNote });
            this.started = true;
            this.won = this.status.solved;
            return true;
        }
        toggleNote(index, digit) {
            if (index < 0 || index >= this.values.length)
                return false;
            if (this.puzzle.givens[index] > 0 || this.values[index] > 0)
                return false;
            if (digit < 1 || digit > this.puzzle.size)
                return false;
            const prevNote = this.notes[index];
            const nextNote = prevNote ^ (1 << digit);
            this.notes[index] = nextNote;
            this.history.push({ index, prevVal: 0, prevNote, nextVal: 0, nextNote });
            this.started = true;
            return true;
        }
        undo() {
            const step = this.history.pop();
            if (!step)
                return false;
            this.values[step.index] = step.prevVal;
            this.notes[step.index] = step.prevNote;
            this.won = this.status.solved;
            return true;
        }
        reset() {
            for (let i = 0; i < this.values.length; i++) {
                this.values[i] = this.puzzle.givens[i];
                this.notes[i] = 0;
            }
            this.history.length = 0;
            this.started = false;
            this.won = false;
        }
        hint() {
            if (this.won)
                return null;
            const sol = this.puzzle.solution;
            for (let i = 0; i < this.values.length; i++) {
                if (this.values[i] > 0 && this.values[i] !== sol[i]) {
                    return { index: i, value: sol[i], fix: true };
                }
            }
            for (let i = 0; i < this.values.length; i++) {
                if (this.values[i] === 0) {
                    return { index: i, value: sol[i], fix: false };
                }
            }
            return null;
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                values: this.values.slice(),
                notes: this.notes.slice(),
                history: this.history.slice(-200),
            };
        }
        static restore(raw) {
            if (!raw || typeof raw !== 'object')
                return null;
            const obj = raw;
            if (obj.v !== 1)
                return null;
            const diff = obj.difficulty;
            if (diff !== 'easy' && diff !== 'medium' && diff !== 'hard')
                return null;
            if (typeof obj.seed !== 'string' || !obj.seed.trim())
                return null;
            if (!Array.isArray(obj.values) || !Array.isArray(obj.notes))
                return null;
            const game = new Game(diff, obj.seed);
            const len = game.values.length;
            if (obj.values.length !== len || obj.notes.length !== len)
                return null;
            for (let i = 0; i < len; i++) {
                const v = obj.values[i];
                const nt = obj.notes[i];
                if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > game.puzzle.size)
                    return null;
                if (typeof nt !== 'number' || !Number.isInteger(nt) || nt < 0)
                    return null;
                if (game.puzzle.givens[i] > 0 && v !== game.puzzle.givens[i])
                    return null;
                game.values[i] = v;
                game.notes[i] = nt;
            }
            if (Array.isArray(obj.history)) {
                for (const item of obj.history) {
                    if (!item || typeof item !== 'object')
                        continue;
                    const h = item;
                    if (typeof h.index === 'number' && h.index >= 0 && h.index < len &&
                        typeof h.prevVal === 'number' && typeof h.prevNote === 'number' &&
                        typeof h.nextVal === 'number' && typeof h.nextNote === 'number') {
                        game.history.push({ index: h.index, prevVal: h.prevVal, prevNote: h.prevNote, nextVal: h.nextVal, nextNote: h.nextNote });
                    }
                }
            }
            game.started = game.history.length > 0 || game.values.some((v, i) => v !== game.puzzle.givens[i]) || game.notes.some(n => n !== 0);
            game.won = game.status.solved;
            return game;
        }
    }
    Towers.Game = Game;
})(Towers || (Towers = {}));
var Unequal;
(function (Unequal) {
    Unequal.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { n: 4, signKeep: 0.42, givenKeep: 3 },
        medium: { n: 5, signKeep: 0.36, givenKeep: 3 },
        hard: { n: 6, signKeep: 0.32, givenKeep: 4 },
    };
    function countSolutions(n, givens, hSigns, vSigns, limit = 2, nodeLimit = 30000) {
        const total = n * n;
        const grid = new Int8Array(total);
        const rowMask = new Int32Array(n);
        const colMask = new Int32Array(n);
        // Precompute adjacency constraints: each cell -> list of { other, lt } (true if cell < other)
        const adj = Array.from({ length: total }, () => []);
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n - 1; c++) {
                const s = hSigns[r * (n - 1) + c];
                if (s === 0)
                    continue;
                const a = r * n + c;
                const b = r * n + c + 1;
                adj[a].push({ other: b, lt: s === -1 });
                adj[b].push({ other: a, lt: s === 1 });
            }
        }
        for (let r = 0; r < n - 1; r++) {
            for (let c = 0; c < n; c++) {
                const s = vSigns[r * n + c];
                if (s === 0)
                    continue;
                const a = r * n + c;
                const b = (r + 1) * n + c;
                adj[a].push({ other: b, lt: s === -1 });
                adj[b].push({ other: a, lt: s === 1 });
            }
        }
        for (let i = 0; i < total; i++) {
            const g = givens[i];
            if (g > 0) {
                const r = Math.floor(i / n);
                const c = i % n;
                const bit = 1 << g;
                if ((rowMask[r] & bit) || (colMask[c] & bit))
                    return { count: 0, solution: null };
                grid[i] = g;
                rowMask[r] = rowMask[r] | bit;
                colMask[c] = colMask[c] | bit;
            }
        }
        // Verify initial givens respect inequalities
        for (let i = 0; i < total; i++) {
            if (grid[i] === 0)
                continue;
            for (const rel of adj[i]) {
                const ov = grid[rel.other];
                if (ov === 0)
                    continue;
                if (rel.lt ? !(grid[i] < ov) : !(grid[i] > ov))
                    return { count: 0, solution: null };
            }
        }
        const fullMask = ((1 << (n + 1)) - 2);
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        function allowedMask(idx) {
            const r = Math.floor(idx / n);
            const c = idx % n;
            let mask = fullMask & ~(rowMask[r] | colMask[c]);
            let lo = 1;
            let hi = n;
            for (const rel of adj[idx]) {
                const ov = grid[rel.other];
                if (ov > 0) {
                    if (rel.lt)
                        hi = Math.min(hi, ov - 1);
                    else
                        lo = Math.max(lo, ov + 1);
                }
                else {
                    // Even if neighbor is unknown, a < b means a <= n-1 and b >= 2
                    if (rel.lt)
                        hi = Math.min(hi, n - 1);
                    else
                        lo = Math.max(lo, 2);
                }
            }
            if (lo > hi)
                return 0;
            const rangeMask = ((1 << (hi + 1)) - 1) ^ ((1 << lo) - 1);
            mask &= rangeMask;
            return mask;
        }
        function search() {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            let bestIdx = -1;
            let bestMask = 0;
            let bestPop = n + 1;
            for (let i = 0; i < total; i++) {
                if (grid[i] !== 0)
                    continue;
                const avail = allowedMask(i);
                if (avail === 0)
                    return;
                let pop = 0;
                for (let m = avail; m; m &= m - 1)
                    pop++;
                if (pop < bestPop) {
                    bestPop = pop;
                    bestIdx = i;
                    bestMask = avail;
                    if (pop === 1)
                        break;
                }
            }
            if (bestIdx < 0) {
                solutions++;
                if (!firstSol)
                    firstSol = Array.from(grid);
                return;
            }
            const r = Math.floor(bestIdx / n);
            const c = bestIdx % n;
            for (let d = 1; d <= n; d++) {
                if (solutions >= limit || nodes >= nodeLimit)
                    break;
                const bit = 1 << d;
                if (!(bestMask & bit))
                    continue;
                grid[bestIdx] = d;
                rowMask[r] = rowMask[r] | bit;
                colMask[c] = colMask[c] | bit;
                search();
                grid[bestIdx] = 0;
                rowMask[r] = rowMask[r] ^ bit;
                colMask[c] = colMask[c] ^ bit;
            }
        }
        search();
        return { count: solutions, solution: firstSol };
    }
    Unequal.countSolutions = countSolutions;
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const n = cfg.n;
        const rng = PuzzleCore.createRng(`unequal:${difficulty}:${seed}`);
        for (let attempt = 0; attempt < 30; attempt++) {
            const solution = PuzzleCore.generateLatinSquare(n, rng);
            const givens = new Array(n * n).fill(0);
            const hSigns = new Array(n * (n - 1)).fill(0);
            const vSigns = new Array((n - 1) * n).fill(0);
            for (let r = 0; r < n; r++) {
                for (let c = 0; c < n - 1; c++) {
                    hSigns[r * (n - 1) + c] = solution[r * n + c] < solution[r * n + c + 1] ? -1 : 1;
                }
            }
            for (let r = 0; r < n - 1; r++) {
                for (let c = 0; c < n; c++) {
                    vSigns[r * n + c] = solution[r * n + c] < solution[(r + 1) * n + c] ? -1 : 1;
                }
            }
            // Seed a few givens first
            const cellOrder = Array.from({ length: n * n }, (_, i) => i);
            PuzzleCore.shuffle(cellOrder, rng);
            for (let i = 0; i < cfg.givenKeep; i++) {
                const idx = cellOrder[i];
                givens[idx] = solution[idx];
            }
            if (countSolutions(n, givens, hSigns, vSigns, 2, 16000).count !== 1)
                continue;
            // Prune signs while keeping unique solution
            const signRefs = [];
            for (let i = 0; i < hSigns.length; i++)
                signRefs.push({ arr: hSigns, i });
            for (let i = 0; i < vSigns.length; i++)
                signRefs.push({ arr: vSigns, i });
            PuzzleCore.shuffle(signRefs, rng);
            const minSigns = Math.max(n, Math.floor(signRefs.length * cfg.signKeep));
            let kept = signRefs.length;
            for (const ref of signRefs) {
                if (kept <= minSigns)
                    break;
                const saved = ref.arr[ref.i];
                ref.arr[ref.i] = 0;
                if (countSolutions(n, givens, hSigns, vSigns, 2, 8000).count === 1) {
                    kept--;
                }
                else {
                    ref.arr[ref.i] = saved;
                }
            }
            return { size: n, difficulty, seed, givens, hSigns, vSigns, solution };
        }
        // Fallback
        const solution = PuzzleCore.generateLatinSquare(n, rng);
        const hSigns = [];
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n - 1; c++)
                hSigns.push(solution[r * n + c] < solution[r * n + c + 1] ? -1 : 1);
        }
        const vSigns = [];
        for (let r = 0; r < n - 1; r++) {
            for (let c = 0; c < n; c++)
                vSigns.push(solution[r * n + c] < solution[(r + 1) * n + c] ? -1 : 1);
        }
        const givens = solution.map((v, i) => (i < n ? v : 0));
        return { size: n, difficulty, seed, givens, hSigns, vSigns, solution };
    }
    Unequal.generate = generate;
    function evaluate(puzzle, values) {
        const n = puzzle.size;
        const total = n * n;
        const cellError = new Array(total).fill(false);
        const hError = new Array(puzzle.hSigns.length).fill(false);
        const vError = new Array(puzzle.vSigns.length).fill(false);
        let filledCount = 0;
        for (let i = 0; i < total; i++)
            if (values[i] > 0)
                filledCount++;
        // Row & col duplicates
        for (let r = 0; r < n; r++) {
            const seen = new Map();
            for (let c = 0; c < n; c++) {
                const v = values[r * n + c];
                if (v === 0)
                    continue;
                const arr = seen.get(v) ?? [];
                arr.push(r * n + c);
                seen.set(v, arr);
            }
            for (const arr of seen.values())
                if (arr.length > 1)
                    for (const idx of arr)
                        cellError[idx] = true;
        }
        for (let c = 0; c < n; c++) {
            const seen = new Map();
            for (let r = 0; r < n; r++) {
                const v = values[r * n + c];
                if (v === 0)
                    continue;
                const arr = seen.get(v) ?? [];
                arr.push(r * n + c);
                seen.set(v, arr);
            }
            for (const arr of seen.values())
                if (arr.length > 1)
                    for (const idx of arr)
                        cellError[idx] = true;
        }
        let signErrors = 0;
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n - 1; c++) {
                const idx = r * (n - 1) + c;
                const s = puzzle.hSigns[idx];
                if (s === 0)
                    continue;
                const a = values[r * n + c];
                const b = values[r * n + c + 1];
                if (a > 0 && b > 0 && (s === -1 ? !(a < b) : !(a > b))) {
                    hError[idx] = true;
                    signErrors++;
                }
            }
        }
        for (let r = 0; r < n - 1; r++) {
            for (let c = 0; c < n; c++) {
                const idx = r * n + c;
                const s = puzzle.vSigns[idx];
                if (s === 0)
                    continue;
                const a = values[r * n + c];
                const b = values[(r + 1) * n + c];
                if (a > 0 && b > 0 && (s === -1 ? !(a < b) : !(a > b))) {
                    vError[idx] = true;
                    signErrors++;
                }
            }
        }
        let cellErrCount = 0;
        for (let i = 0; i < total; i++)
            if (cellError[i])
                cellErrCount++;
        const errorCount = cellErrCount + signErrors;
        const solved = filledCount === total && errorCount === 0;
        return { cellError, hError, vError, filledCount, totalCells: total, errorCount, solved };
    }
    Unequal.evaluate = evaluate;
    class Game {
        puzzle;
        values;
        notes;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.values = this.puzzle.givens.slice();
            this.notes = new Array(this.puzzle.size * this.puzzle.size).fill(0);
        }
        get status() {
            return evaluate(this.puzzle, this.values);
        }
        get canUndo() {
            return this.history.length > 0;
        }
        setValue(index, val) {
            if (index < 0 || index >= this.values.length)
                return false;
            if (this.puzzle.givens[index] > 0)
                return false;
            if (val < 0 || val > this.puzzle.size)
                return false;
            const prevVal = this.values[index];
            const prevNote = this.notes[index];
            const nextNote = val > 0 ? 0 : prevNote;
            if (prevVal === val && prevNote === nextNote)
                return false;
            this.values[index] = val;
            this.notes[index] = nextNote;
            this.history.push({ index, prevVal, prevNote, nextVal: val, nextNote });
            this.started = true;
            this.won = this.status.solved;
            return true;
        }
        toggleNote(index, digit) {
            if (index < 0 || index >= this.values.length)
                return false;
            if (this.puzzle.givens[index] > 0 || this.values[index] > 0)
                return false;
            if (digit < 1 || digit > this.puzzle.size)
                return false;
            const prevNote = this.notes[index];
            const nextNote = prevNote ^ (1 << digit);
            this.notes[index] = nextNote;
            this.history.push({ index, prevVal: 0, prevNote, nextVal: 0, nextNote });
            this.started = true;
            return true;
        }
        undo() {
            const step = this.history.pop();
            if (!step)
                return false;
            this.values[step.index] = step.prevVal;
            this.notes[step.index] = step.prevNote;
            this.won = this.status.solved;
            return true;
        }
        reset() {
            for (let i = 0; i < this.values.length; i++) {
                this.values[i] = this.puzzle.givens[i];
                this.notes[i] = 0;
            }
            this.history.length = 0;
            this.started = false;
            this.won = false;
        }
        hint() {
            if (this.won)
                return null;
            const sol = this.puzzle.solution;
            for (let i = 0; i < this.values.length; i++) {
                if (this.values[i] > 0 && this.values[i] !== sol[i])
                    return { index: i, value: sol[i], fix: true };
            }
            for (let i = 0; i < this.values.length; i++) {
                if (this.values[i] === 0)
                    return { index: i, value: sol[i], fix: false };
            }
            return null;
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                values: this.values.slice(),
                notes: this.notes.slice(),
                history: this.history.slice(-200),
            };
        }
        static restore(raw) {
            if (!raw || typeof raw !== 'object')
                return null;
            const obj = raw;
            if (obj.v !== 1)
                return null;
            const diff = obj.difficulty;
            if (diff !== 'easy' && diff !== 'medium' && diff !== 'hard')
                return null;
            if (typeof obj.seed !== 'string' || !obj.seed.trim())
                return null;
            if (!Array.isArray(obj.values) || !Array.isArray(obj.notes))
                return null;
            const game = new Game(diff, obj.seed);
            const len = game.values.length;
            if (obj.values.length !== len || obj.notes.length !== len)
                return null;
            for (let i = 0; i < len; i++) {
                const v = obj.values[i];
                const nt = obj.notes[i];
                if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > game.puzzle.size)
                    return null;
                if (typeof nt !== 'number' || !Number.isInteger(nt) || nt < 0)
                    return null;
                if (game.puzzle.givens[i] > 0 && v !== game.puzzle.givens[i])
                    return null;
                game.values[i] = v;
                game.notes[i] = nt;
            }
            if (Array.isArray(obj.history)) {
                for (const item of obj.history) {
                    if (!item || typeof item !== 'object')
                        continue;
                    const h = item;
                    if (typeof h.index === 'number' && h.index >= 0 && h.index < len &&
                        typeof h.prevVal === 'number' && typeof h.prevNote === 'number' &&
                        typeof h.nextVal === 'number' && typeof h.nextNote === 'number') {
                        game.history.push({ index: h.index, prevVal: h.prevVal, prevNote: h.prevNote, nextVal: h.nextVal, nextNote: h.nextNote });
                    }
                }
            }
            game.started = game.history.length > 0 || game.values.some((v, i) => v !== game.puzzle.givens[i]) || game.notes.some(n => n !== 0);
            game.won = game.status.solved;
            return game;
        }
    }
    Unequal.Game = Game;
})(Unequal || (Unequal = {}));
var Calcudoku;
(function (Calcudoku) {
    Calcudoku.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { n: 4, maxCage: 2 },
        medium: { n: 5, maxCage: 3 },
        hard: { n: 6, maxCage: 3 },
    };
    function cageLabel(cage) {
        if (cage.op === '=')
            return String(cage.target);
        const sym = cage.op === '*' ? '×' : cage.op === '/' ? '÷' : cage.op === '-' ? '−' : '+';
        return `${cage.target}${sym}`;
    }
    Calcudoku.cageLabel = cageLabel;
    function checkCageComplete(cage, vals) {
        const nums = cage.cells.map(i => vals[i]);
        if (nums.some(v => v <= 0))
            return false;
        if (cage.op === '=')
            return nums[0] === cage.target;
        if (cage.op === '+') {
            let s = 0;
            for (const v of nums)
                s += v;
            return s === cage.target;
        }
        if (cage.op === '*') {
            let p = 1;
            for (const v of nums)
                p *= v;
            return p === cage.target;
        }
        if (cage.op === '-' && nums.length === 2) {
            return Math.abs(nums[0] - nums[1]) === cage.target;
        }
        if (cage.op === '/' && nums.length === 2) {
            const a = Math.max(nums[0], nums[1]);
            const b = Math.min(nums[0], nums[1]);
            return b > 0 && a === b * cage.target;
        }
        return false;
    }
    Calcudoku.checkCageComplete = checkCageComplete;
    function countSolutions(n, cages, limit = 2, nodeLimit = 35000) {
        const total = n * n;
        const cellCage = new Int32Array(total);
        for (const cage of cages) {
            for (const idx of cage.cells)
                cellCage[idx] = cage.id;
        }
        const grid = new Int8Array(total);
        const rowMask = new Int32Array(n);
        const colMask = new Int32Array(n);
        const fullMask = ((1 << (n + 1)) - 2);
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        function cageFeasible(cage) {
            let filled = 0;
            let sum = 0;
            let prod = 1;
            let firstVal = 0;
            let secondVal = 0;
            for (let i = 0; i < cage.cells.length; i++) {
                const v = grid[cage.cells[i]];
                if (v > 0) {
                    filled++;
                    sum += v;
                    prod *= v;
                    if (filled === 1)
                        firstVal = v;
                    else if (filled === 2)
                        secondVal = v;
                }
            }
            const rem = cage.cells.length - filled;
            if (rem === 0) {
                if (cage.op === '=')
                    return firstVal === cage.target;
                if (cage.op === '+')
                    return sum === cage.target;
                if (cage.op === '*')
                    return prod === cage.target;
                if (cage.op === '-')
                    return Math.abs(firstVal - secondVal) === cage.target;
                if (cage.op === '/') {
                    const hi = Math.max(firstVal, secondVal);
                    const lo = Math.min(firstVal, secondVal);
                    return lo > 0 && hi === lo * cage.target;
                }
                return false;
            }
            // Partial pruning
            if (cage.op === '+') {
                if (sum + rem > cage.target || sum + rem * n < cage.target)
                    return false;
            }
            else if (cage.op === '*') {
                if (cage.target % prod !== 0)
                    return false;
            }
            else if (cage.op === '-' && filled === 1) {
                const hi = firstVal + cage.target;
                const lo = firstVal - cage.target;
                if ((hi > n) && (lo < 1))
                    return false;
            }
            else if (cage.op === '/' && filled === 1) {
                const mul = firstVal * cage.target;
                const divOk = firstVal % cage.target === 0 && firstVal / cage.target >= 1;
                if (mul > n && !divOk)
                    return false;
            }
            return true;
        }
        function search() {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            let bestIdx = -1;
            let bestMask = 0;
            let bestScore = 1e9;
            for (let i = 0; i < total; i++) {
                if (grid[i] !== 0)
                    continue;
                const r = Math.floor(i / n);
                const c = i % n;
                const avail = fullMask & ~(rowMask[r] | colMask[c]);
                if (avail === 0)
                    return;
                const cage = cages[cellCage[i]];
                // For 1-cell cages, force exact value immediately
                if (cage.op === '=') {
                    const bit = 1 << cage.target;
                    if (!(avail & bit))
                        return;
                    bestIdx = i;
                    bestMask = bit;
                    break;
                }
                let pop = 0;
                for (let m = avail; m; m &= m - 1)
                    pop++;
                let remCage = 0;
                for (const ci of cage.cells)
                    if (grid[ci] === 0)
                        remCage++;
                const score = pop * 10 + remCage;
                if (score < bestScore) {
                    bestScore = score;
                    bestIdx = i;
                    bestMask = avail;
                }
            }
            if (bestIdx < 0) {
                solutions++;
                if (!firstSol)
                    firstSol = Array.from(grid);
                return;
            }
            const r = Math.floor(bestIdx / n);
            const c = bestIdx % n;
            const cage = cages[cellCage[bestIdx]];
            for (let d = 1; d <= n; d++) {
                if (solutions >= limit || nodes >= nodeLimit)
                    break;
                const bit = 1 << d;
                if (!(bestMask & bit))
                    continue;
                grid[bestIdx] = d;
                rowMask[r] = rowMask[r] | bit;
                colMask[c] = colMask[c] | bit;
                if (cageFeasible(cage))
                    search();
                grid[bestIdx] = 0;
                rowMask[r] = rowMask[r] ^ bit;
                colMask[c] = colMask[c] ^ bit;
            }
        }
        search();
        return { count: solutions, solution: firstSol };
    }
    Calcudoku.countSolutions = countSolutions;
    function partitionCages(n, maxCage, solution, rng) {
        const total = n * n;
        const assigned = new Uint8Array(total);
        const cages = [];
        const order = Array.from({ length: total }, (_, i) => i);
        PuzzleCore.shuffle(order, rng);
        for (const start of order) {
            if (assigned[start])
                continue;
            assigned[start] = 1;
            const cells = [start];
            const desired = rng() < 0.14 ? 1 : (maxCage >= 3 && rng() < 0.42 ? 3 : 2);
            while (cells.length < desired) {
                const frontier = [];
                for (const cur of cells) {
                    const r = Math.floor(cur / n);
                    const c = cur % n;
                    for (const [dr, dc] of PuzzleCore.DIRS4) {
                        const nr = r + dr;
                        const nc = c + dc;
                        if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
                            const ni = nr * n + nc;
                            if (!assigned[ni] && !frontier.includes(ni))
                                frontier.push(ni);
                        }
                    }
                }
                if (frontier.length === 0)
                    break;
                const next = frontier[Math.floor(rng() * frontier.length)];
                assigned[next] = 1;
                cells.push(next);
            }
            cells.sort((a, b) => a - b);
            const vals = cells.map(i => solution[i]);
            let op = '=';
            let target = vals[0];
            if (cells.length === 2) {
                const a = Math.max(vals[0], vals[1]);
                const b = Math.min(vals[0], vals[1]);
                const ops = ['+', '-', '*'];
                if (a % b === 0)
                    ops.push('/');
                op = ops[Math.floor(rng() * ops.length)];
                target = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : a / b;
            }
            else if (cells.length >= 3) {
                const prod = vals.reduce((acc, v) => acc * v, 1);
                op = prod <= 90 && rng() < 0.5 ? '*' : '+';
                target = op === '*' ? prod : vals.reduce((acc, v) => acc + v, 0);
            }
            cages.push({ id: cages.length, cells, op, target });
        }
        return cages;
    }
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const n = cfg.n;
        const rng = PuzzleCore.createRng(`calcudoku:${difficulty}:${seed}`);
        for (let attempt = 0; attempt < 90; attempt++) {
            const solution = PuzzleCore.generateLatinSquare(n, rng);
            const cages = partitionCages(n, cfg.maxCage, solution, rng);
            const check = countSolutions(n, cages, 2, 18000);
            if (check.count === 1) {
                const cellCage = new Array(n * n).fill(0);
                for (const cage of cages)
                    for (const idx of cage.cells)
                        cellCage[idx] = cage.id;
                return { size: n, difficulty, seed, cages, cellCage, solution };
            }
        }
        // Fallback: 1-cell cages + guaranteed unique pairs
        const solution = PuzzleCore.generateLatinSquare(n, rng);
        const cages = solution.map((v, i) => ({ id: i, cells: [i], op: '=', target: v }));
        const cellCage = solution.map((_, i) => i);
        return { size: n, difficulty, seed, cages, cellCage, solution };
    }
    Calcudoku.generate = generate;
    function evaluate(puzzle, values) {
        const n = puzzle.size;
        const total = n * n;
        const cellError = new Array(total).fill(false);
        const cageState = new Array(puzzle.cages.length).fill(0);
        let filledCount = 0;
        for (let i = 0; i < total; i++)
            if (values[i] > 0)
                filledCount++;
        // Row & col duplicates
        for (let r = 0; r < n; r++) {
            const seen = new Map();
            for (let c = 0; c < n; c++) {
                const v = values[r * n + c];
                if (v === 0)
                    continue;
                const arr = seen.get(v) ?? [];
                arr.push(r * n + c);
                seen.set(v, arr);
            }
            for (const arr of seen.values())
                if (arr.length > 1)
                    for (const idx of arr)
                        cellError[idx] = true;
        }
        for (let c = 0; c < n; c++) {
            const seen = new Map();
            for (let r = 0; r < n; r++) {
                const v = values[r * n + c];
                if (v === 0)
                    continue;
                const arr = seen.get(v) ?? [];
                arr.push(r * n + c);
                seen.set(v, arr);
            }
            for (const arr of seen.values())
                if (arr.length > 1)
                    for (const idx of arr)
                        cellError[idx] = true;
        }
        let cageErrors = 0;
        let allCagesOk = true;
        for (const cage of puzzle.cages) {
            const full = cage.cells.every(i => values[i] > 0);
            if (!full) {
                cageState[cage.id] = 0;
                allCagesOk = false;
            }
            else if (checkCageComplete(cage, values)) {
                cageState[cage.id] = 1;
            }
            else {
                cageState[cage.id] = 2;
                cageErrors++;
                allCagesOk = false;
            }
        }
        let cellErrCount = 0;
        for (let i = 0; i < total; i++)
            if (cellError[i])
                cellErrCount++;
        const errorCount = cellErrCount + cageErrors;
        const solved = filledCount === total && errorCount === 0 && allCagesOk;
        return { cellError, cageState, filledCount, totalCells: total, errorCount, solved };
    }
    Calcudoku.evaluate = evaluate;
    class Game {
        puzzle;
        values;
        notes;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.values = new Array(this.puzzle.size * this.puzzle.size).fill(0);
            this.notes = new Array(this.puzzle.size * this.puzzle.size).fill(0);
        }
        get status() {
            return evaluate(this.puzzle, this.values);
        }
        get canUndo() {
            return this.history.length > 0;
        }
        setValue(index, val) {
            if (index < 0 || index >= this.values.length)
                return false;
            if (val < 0 || val > this.puzzle.size)
                return false;
            const prevVal = this.values[index];
            const prevNote = this.notes[index];
            const nextNote = val > 0 ? 0 : prevNote;
            if (prevVal === val && prevNote === nextNote)
                return false;
            this.values[index] = val;
            this.notes[index] = nextNote;
            this.history.push({ index, prevVal, prevNote, nextVal: val, nextNote });
            this.started = true;
            this.won = this.status.solved;
            return true;
        }
        toggleNote(index, digit) {
            if (index < 0 || index >= this.values.length || this.values[index] > 0)
                return false;
            if (digit < 1 || digit > this.puzzle.size)
                return false;
            const prevNote = this.notes[index];
            const nextNote = prevNote ^ (1 << digit);
            this.notes[index] = nextNote;
            this.history.push({ index, prevVal: 0, prevNote, nextVal: 0, nextNote });
            this.started = true;
            return true;
        }
        undo() {
            const step = this.history.pop();
            if (!step)
                return false;
            this.values[step.index] = step.prevVal;
            this.notes[step.index] = step.prevNote;
            this.won = this.status.solved;
            return true;
        }
        reset() {
            this.values.fill(0);
            this.notes.fill(0);
            this.history.length = 0;
            this.started = false;
            this.won = false;
        }
        hint() {
            if (this.won)
                return null;
            const sol = this.puzzle.solution;
            for (let i = 0; i < this.values.length; i++) {
                if (this.values[i] > 0 && this.values[i] !== sol[i])
                    return { index: i, value: sol[i], fix: true };
            }
            for (let i = 0; i < this.values.length; i++) {
                if (this.values[i] === 0)
                    return { index: i, value: sol[i], fix: false };
            }
            return null;
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                values: this.values.slice(),
                notes: this.notes.slice(),
                history: this.history.slice(-200),
            };
        }
        static restore(raw) {
            if (!raw || typeof raw !== 'object')
                return null;
            const obj = raw;
            if (obj.v !== 1)
                return null;
            const diff = obj.difficulty;
            if (diff !== 'easy' && diff !== 'medium' && diff !== 'hard')
                return null;
            if (typeof obj.seed !== 'string' || !obj.seed.trim())
                return null;
            if (!Array.isArray(obj.values) || !Array.isArray(obj.notes))
                return null;
            const game = new Game(diff, obj.seed);
            const len = game.values.length;
            if (obj.values.length !== len || obj.notes.length !== len)
                return null;
            for (let i = 0; i < len; i++) {
                const v = obj.values[i];
                const nt = obj.notes[i];
                if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > game.puzzle.size)
                    return null;
                if (typeof nt !== 'number' || !Number.isInteger(nt) || nt < 0)
                    return null;
                game.values[i] = v;
                game.notes[i] = nt;
            }
            if (Array.isArray(obj.history)) {
                for (const item of obj.history) {
                    if (!item || typeof item !== 'object')
                        continue;
                    const h = item;
                    if (typeof h.index === 'number' && h.index >= 0 && h.index < len &&
                        typeof h.prevVal === 'number' && typeof h.prevNote === 'number' &&
                        typeof h.nextVal === 'number' && typeof h.nextNote === 'number') {
                        game.history.push({ index: h.index, prevVal: h.prevVal, prevNote: h.prevNote, nextVal: h.nextVal, nextNote: h.nextNote });
                    }
                }
            }
            game.started = game.history.length > 0 || game.values.some(v => v > 0) || game.notes.some(n => n !== 0);
            game.won = game.status.solved;
            return game;
        }
    }
    Calcudoku.Game = Game;
})(Calcudoku || (Calcudoku = {}));
var Unruly;
(function (Unruly) {
    Unruly.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { n: 6, keepRatio: 0.34 },
        medium: { n: 8, keepRatio: 0.30 },
        hard: { n: 10, keepRatio: 0.28 },
    };
    function generateSolvedBoard(n, rng) {
        const half = n / 2;
        const grid = new Int8Array(n * n);
        const rowC1 = new Int8Array(n);
        const rowC2 = new Int8Array(n);
        const colC1 = new Int8Array(n);
        const colC2 = new Int8Array(n);
        function canPlace(r, c, v) {
            if (v === 1 && (rowC1[r] >= half || colC1[c] >= half))
                return false;
            if (v === 2 && (rowC2[r] >= half || colC2[c] >= half))
                return false;
            if (c >= 2 && grid[r * n + c - 1] === v && grid[r * n + c - 2] === v)
                return false;
            if (r >= 2 && grid[(r - 1) * n + c] === v && grid[(r - 2) * n + c] === v)
                return false;
            return true;
        }
        function fill(idx) {
            if (idx === n * n)
                return true;
            const r = Math.floor(idx / n);
            const c = idx % n;
            const first = rng() < 0.5 ? 1 : 2;
            const second = first === 1 ? 2 : 1;
            for (const v of [first, second]) {
                if (!canPlace(r, c, v))
                    continue;
                grid[idx] = v;
                if (v === 1) {
                    rowC1[r] = rowC1[r] + 1;
                    colC1[c] = colC1[c] + 1;
                }
                else {
                    rowC2[r] = rowC2[r] + 1;
                    colC2[c] = colC2[c] + 1;
                }
                if (fill(idx + 1))
                    return true;
                grid[idx] = 0;
                if (v === 1) {
                    rowC1[r] = rowC1[r] - 1;
                    colC1[c] = colC1[c] - 1;
                }
                else {
                    rowC2[r] = rowC2[r] - 1;
                    colC2[c] = colC2[c] - 1;
                }
            }
            return false;
        }
        fill(0);
        return Array.from(grid);
    }
    function countSolutions(n, givens, limit = 2, nodeLimit = 24000) {
        const half = n / 2;
        const total = n * n;
        const grid = new Int8Array(total);
        const trail = [];
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        function assign(idx, v) {
            const cur = grid[idx];
            if (cur === v)
                return true;
            if (cur !== 0)
                return false;
            trail.push(idx);
            grid[idx] = v;
            return true;
        }
        function undo(mark) {
            while (trail.length > mark)
                grid[trail.pop()] = 0;
        }
        for (let i = 0; i < total; i++) {
            if (givens[i] === 1 || givens[i] === 2) {
                if (!assign(i, givens[i]))
                    return { count: 0, solution: null };
            }
        }
        function propagateLine(indices) {
            let c1 = 0;
            let c2 = 0;
            for (let i = 0; i < n; i++) {
                const v = grid[indices[i]];
                if (v === 1)
                    c1++;
                else if (v === 2)
                    c2++;
            }
            if (c1 > half || c2 > half)
                return false;
            // Triple avoidance & forced opposites
            for (let i = 0; i < n - 2; i++) {
                const i0 = indices[i];
                const i1 = indices[i + 1];
                const i2 = indices[i + 2];
                const v0 = grid[i0];
                const v1 = grid[i1];
                const v2 = grid[i2];
                if (v0 !== 0 && v0 === v1 && v1 === v2)
                    return false;
                if (v0 !== 0 && v0 === v1 && v2 === 0) {
                    if (!assign(i2, v0 === 1 ? 2 : 1))
                        return false;
                }
                else if (v1 !== 0 && v1 === v2 && v0 === 0) {
                    if (!assign(i0, v1 === 1 ? 2 : 1))
                        return false;
                }
                else if (v0 !== 0 && v0 === v2 && v1 === 0) {
                    if (!assign(i1, v0 === 1 ? 2 : 1))
                        return false;
                }
            }
            // Quota completion
            c1 = 0;
            c2 = 0;
            for (let i = 0; i < n; i++) {
                const v = grid[indices[i]];
                if (v === 1)
                    c1++;
                else if (v === 2)
                    c2++;
            }
            if (c1 > half || c2 > half)
                return false;
            if (c1 === half && c2 < half) {
                for (let i = 0; i < n; i++) {
                    if (grid[indices[i]] === 0 && !assign(indices[i], 2))
                        return false;
                }
            }
            else if (c2 === half && c1 < half) {
                for (let i = 0; i < n; i++) {
                    if (grid[indices[i]] === 0 && !assign(indices[i], 1))
                        return false;
                }
            }
            return true;
        }
        const lines = [];
        for (let r = 0; r < n; r++)
            lines.push(Array.from({ length: n }, (_, c) => r * n + c));
        for (let c = 0; c < n; c++)
            lines.push(Array.from({ length: n }, (_, r) => r * n + c));
        function propagate() {
            let prevLen = -1;
            while (trail.length !== prevLen) {
                prevLen = trail.length;
                for (let i = 0; i < lines.length; i++) {
                    if (!propagateLine(lines[i]))
                        return false;
                }
            }
            return true;
        }
        function search() {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            const mark = trail.length;
            if (!propagate()) {
                undo(mark);
                return;
            }
            // Pick first empty cell in tightest line
            let pick = -1;
            let bestUnk = n + 1;
            for (let i = 0; i < lines.length; i++) {
                const line = lines[i];
                let unk = 0;
                let first = -1;
                for (let j = 0; j < n; j++) {
                    if (grid[line[j]] === 0) {
                        if (first < 0)
                            first = line[j];
                        unk++;
                    }
                }
                if (unk > 0 && unk < bestUnk) {
                    bestUnk = unk;
                    pick = first;
                }
            }
            if (pick < 0) {
                solutions++;
                if (!firstSol)
                    firstSol = Array.from(grid);
                undo(mark);
                return;
            }
            const m1 = trail.length;
            if (assign(pick, 1))
                search();
            undo(m1);
            if (solutions < limit && nodes < nodeLimit) {
                const m2 = trail.length;
                if (assign(pick, 2))
                    search();
                undo(m2);
            }
            undo(mark);
        }
        search();
        return { count: solutions, solution: firstSol };
    }
    Unruly.countSolutions = countSolutions;
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const n = cfg.n;
        const rng = PuzzleCore.createRng(`unruly:${difficulty}:${seed}`);
        const solution = generateSolvedBoard(n, rng);
        const givens = solution.slice();
        const order = Array.from({ length: n * n }, (_, i) => i);
        PuzzleCore.shuffle(order, rng);
        const minKeep = Math.max(n, Math.floor(n * n * cfg.keepRatio));
        let kept = n * n;
        for (const idx of order) {
            if (kept <= minKeep)
                break;
            const saved = givens[idx];
            givens[idx] = 0;
            const check = countSolutions(n, givens, 2, 6000);
            if (check.count === 1) {
                kept--;
            }
            else {
                givens[idx] = saved;
            }
        }
        return { size: n, difficulty, seed, givens, solution };
    }
    Unruly.generate = generate;
    function evaluate(puzzle, tiles) {
        const n = puzzle.size;
        const half = n / 2;
        const total = n * n;
        const cellError = new Array(total).fill(false);
        let filledCount = 0;
        for (let i = 0; i < total; i++)
            if (tiles[i] > 0)
                filledCount++;
        // Triple violations
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n - 2; c++) {
                const v = tiles[r * n + c];
                if (v > 0 && tiles[r * n + c + 1] === v && tiles[r * n + c + 2] === v) {
                    cellError[r * n + c] = true;
                    cellError[r * n + c + 1] = true;
                    cellError[r * n + c + 2] = true;
                }
            }
        }
        for (let c = 0; c < n; c++) {
            for (let r = 0; r < n - 2; r++) {
                const v = tiles[r * n + c];
                if (v > 0 && tiles[(r + 1) * n + c] === v && tiles[(r + 2) * n + c] === v) {
                    cellError[r * n + c] = true;
                    cellError[(r + 1) * n + c] = true;
                    cellError[(r + 2) * n + c] = true;
                }
            }
        }
        // Row/col over-quota violations
        for (let r = 0; r < n; r++) {
            let c1 = 0;
            let c2 = 0;
            for (let c = 0; c < n; c++) {
                if (tiles[r * n + c] === 1)
                    c1++;
                else if (tiles[r * n + c] === 2)
                    c2++;
            }
            if (c1 > half)
                for (let c = 0; c < n; c++)
                    if (tiles[r * n + c] === 1)
                        cellError[r * n + c] = true;
            if (c2 > half)
                for (let c = 0; c < n; c++)
                    if (tiles[r * n + c] === 2)
                        cellError[r * n + c] = true;
        }
        for (let c = 0; c < n; c++) {
            let c1 = 0;
            let c2 = 0;
            for (let r = 0; r < n; r++) {
                if (tiles[r * n + c] === 1)
                    c1++;
                else if (tiles[r * n + c] === 2)
                    c2++;
            }
            if (c1 > half)
                for (let r = 0; r < n; r++)
                    if (tiles[r * n + c] === 1)
                        cellError[r * n + c] = true;
            if (c2 > half)
                for (let r = 0; r < n; r++)
                    if (tiles[r * n + c] === 2)
                        cellError[r * n + c] = true;
        }
        let errorCount = 0;
        for (let i = 0; i < total; i++)
            if (cellError[i])
                errorCount++;
        const solved = filledCount === total && errorCount === 0;
        return { cellError, filledCount, totalCells: total, errorCount, solved };
    }
    Unruly.evaluate = evaluate;
    class Game {
        puzzle;
        tiles;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.tiles = this.puzzle.givens.slice();
        }
        get status() {
            return evaluate(this.puzzle, this.tiles);
        }
        get canUndo() {
            return this.history.length > 0;
        }
        setTile(index, next) {
            if (index < 0 || index >= this.tiles.length)
                return false;
            if (this.puzzle.givens[index] > 0)
                return false;
            const prev = this.tiles[index];
            if (prev === next)
                return false;
            this.tiles[index] = next;
            this.history.push({ index, prev, next });
            this.started = true;
            this.won = this.status.solved;
            return true;
        }
        toggleTile(index, target) {
            if (index < 0 || index >= this.tiles.length || this.puzzle.givens[index] > 0)
                return false;
            return this.setTile(index, this.tiles[index] === target ? 0 : target);
        }
        undo() {
            const step = this.history.pop();
            if (!step)
                return false;
            this.tiles[step.index] = step.prev;
            this.won = this.status.solved;
            return true;
        }
        reset() {
            for (let i = 0; i < this.tiles.length; i++)
                this.tiles[i] = this.puzzle.givens[i];
            this.history.length = 0;
            this.started = false;
            this.won = false;
        }
        hint() {
            if (this.won)
                return null;
            const sol = this.puzzle.solution;
            for (let i = 0; i < this.tiles.length; i++) {
                if (this.tiles[i] > 0 && this.tiles[i] !== sol[i])
                    return { index: i, tile: sol[i] };
            }
            for (let i = 0; i < this.tiles.length; i++) {
                if (this.tiles[i] === 0)
                    return { index: i, tile: sol[i] };
            }
            return null;
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                tiles: this.tiles.slice(),
                history: this.history.slice(-200),
            };
        }
        static restore(raw) {
            if (!raw || typeof raw !== 'object')
                return null;
            const obj = raw;
            if (obj.v !== 1)
                return null;
            const diff = obj.difficulty;
            if (diff !== 'easy' && diff !== 'medium' && diff !== 'hard')
                return null;
            if (typeof obj.seed !== 'string' || !obj.seed.trim())
                return null;
            if (!Array.isArray(obj.tiles))
                return null;
            const game = new Game(diff, obj.seed);
            if (obj.tiles.length !== game.tiles.length)
                return null;
            for (let i = 0; i < obj.tiles.length; i++) {
                const v = obj.tiles[i];
                if (v !== 0 && v !== 1 && v !== 2)
                    return null;
                if (game.puzzle.givens[i] > 0 && v !== game.puzzle.givens[i])
                    return null;
                game.tiles[i] = v;
            }
            if (Array.isArray(obj.history)) {
                for (const item of obj.history) {
                    if (!item || typeof item !== 'object')
                        continue;
                    const h = item;
                    if (typeof h.index === 'number' && h.index >= 0 && h.index < game.tiles.length &&
                        (h.prev === 0 || h.prev === 1 || h.prev === 2) &&
                        (h.next === 0 || h.next === 1 || h.next === 2)) {
                        game.history.push({ index: h.index, prev: h.prev, next: h.next });
                    }
                }
            }
            game.started = game.history.length > 0 || game.tiles.some((v, i) => v !== game.puzzle.givens[i]);
            game.won = game.status.solved;
            return game;
        }
    }
    Unruly.Game = Game;
})(Unruly || (Unruly = {}));
const hintNames = {
    single: ['唯一候选数', '唯一候選數', 'Naked single', '唯一の候補'],
    row: ['行唯一位置', '橫列唯一位置', 'Hidden single in a row', '行の隠れシングル'],
    col: ['列唯一位置', '直行唯一位置', 'Hidden single in a column', '列の隠れシングル'],
    box: ['宫唯一位置', '宮唯一位置', 'Hidden single in a region', 'ブロックの隠れシングル'],
    trial: ['反证法', '反證法', 'Contradiction', '背理法'],
    error: ['检查填数', '檢查填數', 'Check an entry', '入力の確認'],
    pointing: ['区块排除 · 宫指向行列', '區塊排除 · 宮指向行列', 'Pointing', 'ブロックから行・列へ'],
    claiming: ['区块排除 · 行列指向宫', '區塊排除 · 行列指向宮', 'Claiming', '行・列からブロックへ'],
    nakedPair: ['显性数对', '顯性數對', 'Naked pair', '裸のペア'],
    nakedTriple: ['显性三数组', '顯性三數組', 'Naked triple', '裸のトリプル'],
    nakedQuad: ['显性四数组', '顯性四數組', 'Naked quad', '裸のクアッド'],
    hiddenPair: ['隐性数对', '隱性數對', 'Hidden pair', '隠れペア'],
    hiddenTriple: ['隐性三数组', '隱性三數組', 'Hidden triple', '隠れトリプル'],
    hiddenQuad: ['隐性四数组', '隱性四數組', 'Hidden quad', '隠れクアッド'],
    xWing: ['矩形删除 · X-Wing', '矩形刪除 · X-Wing', 'X-Wing', 'X-Wing'],
    swordfish: ['剑鱼', '劍魚', 'Swordfish', 'ソードフィッシュ'],
    jellyfish: ['水母', '水母', 'Jellyfish', 'ジェリーフィッシュ'],
    skyscraper: ['摩天楼', '摩天樓', 'Skyscraper', 'スカイスクレーパー'],
    kite: ['双线风筝', '雙線風箏', 'Two-string kite', '二本の糸の凧'],
    xyWing: ['XY 翼 · XY-Wing', 'XY 翼 · XY-Wing', 'XY-Wing', 'XY-Wing'],
    xyzWing: ['XYZ 翼 · XYZ-Wing', 'XYZ 翼 · XYZ-Wing', 'XYZ-Wing', 'XYZ-Wing'],
    wWing: ['W 翼 · W-Wing', 'W 翼 · W-Wing', 'W-Wing', 'W-Wing'],
    colorTrap: ['简单染色 · 异色夹击', '簡單染色 · 異色夾擊', 'Color trap', '異色の挟み撃ち'],
    colorWrap: ['简单染色 · 同色矛盾', '簡單染色 · 同色矛盾', 'Color wrap', '同色の矛盾'],
    rectangle: ['唯一矩形 · 一型', '唯一矩形 · 一型', 'Unique rectangle type 1', 'ユニーク矩形 タイプ1'],
};
const nakedRule = [
    '同一行、列或宫里，几格的候选数合起来恰好和格数一样多。其他格不能再用这些数。',
    '同一橫列、直行或宮裡，幾格的候選數合起來恰好和格數一樣多。其他格不能再用這些數。',
    'In one row, column or region, a group has exactly as many candidates as cells. Those digits are reserved for the group.',
    '同じ行・列・ブロック内で、いくつかのマスの候補の種類がマスの数と一致します。他のマスからその候補を消せます。'
];
const hiddenRule = [
    '同一行、列或宫里，几个数字只能出现在同样多的格子里。这些格里的其他候选数都可以排除。',
    '同一橫列、直行或宮裡，幾個數字只能出現在同樣多的格子裡。這些格裡的其他候選數都可以排除。',
    'In one row, column or region, several digits fit only in a matching number of cells. Remove other candidates from those cells.',
    '同じ行・列・ブロック内で、いくつかの数字が同数のマスに限定されます。そのマスの他の候補を消せます。'
];
function fishRule(size, en, ja) {
    return [
        '某数在' + size + '行里只落在同样的' + size + '列。这几列的其他位置就不能填它。行列也可对调。',
        '某數在' + size + '橫列裡只落在相同的' + size + '直行。這幾直行的其他位置就不能填它。行列也可對調。',
        'In ' + en + ' rows, one digit is confined to ' + en + ' columns. Eliminate it elsewhere in those columns. Rows and columns can swap.',
        'ある数字の候補が' + ja + '行で' + ja + '列に限られます。その列の他のマスから消せます。行と列を入れ替えても同様です。'
    ];
}
const hintRules = {
    single: ['找一个只剩一个候选数的空格。', '找一個只剩一個候選數的空格。', 'Look for a cell with only one candidate.', '候補が一つだけ残るマスを探しましょう。'],
    row: ['有一行里，某个数字只剩一个可填的位置。', '有一橫列裡，某個數字只剩一個可填的位置。', 'In one row, a digit fits in just one cell.', 'ある行で、ある数字が入る場所は一つだけです。'],
    col: ['有一列里，某个数字只剩一个可填的位置。', '有一直行裡，某個數字只剩一個可填的位置。', 'In one column, a digit fits in just one cell.', 'ある列で、ある数字が入る場所は一つだけです。'],
    box: ['有一宫里，某个数字只剩一个可填的位置。', '有一宮裡，某個數字只剩一個可填的位置。', 'In one region, a digit fits in just one cell.', 'あるブロックで、ある数字が入る場所は一つだけです。'],
    trial: ['从候选数最少的空格开始，逐一试填，排除会导致无解的数字。', '從候選數最少的空格開始，逐一試填，排除會導致無解的數字。', 'Test the options in a cell with the fewest candidates. Discard any that lead to a contradiction.', '候補の少ないマスで順に数字を試し、矛盾する候補を除きます。'],
    error: ['有个已填的数字会让题目无解，先检查一下。', '有個已填的數字會讓題目無解，先檢查一下。', 'An entered digit prevents a solution. Check your entries first.', '解がなくなる入力があります。まず入力を確認しましょう。'],
    pointing: ['某数在一宫内只出现在同一行或列。沿这条线，可以排除宫外的这个数。', '某數在一宮內只出現在同一橫列或直行。沿這條線，可排除宮外的這個數。', 'A region confines a digit to one row or column. Remove it from the rest of that line.', 'ブロック内の候補が一行か一列に限られたら、その行か列のブロック外から消せます。'],
    claiming: ['某数在一行或一列里只能落在同一宫。这个宫内的其他位置不能再填它。', '某數在一橫列或一直行裡只能落在同一宮。這個宮內的其他位置不能再填它。', 'A row or column confines a digit to one region. Eliminate it elsewhere in that region.', '行か列の候補が一つのブロックに限られたら、ブロック内の他のマスから消せます。'],
    nakedPair: nakedRule, nakedTriple: nakedRule, nakedQuad: nakedRule,
    hiddenPair: hiddenRule, hiddenTriple: hiddenRule, hiddenQuad: hiddenRule,
    xWing: fishRule('两', 'two', '二'), swordfish: fishRule('三', 'three', '三'), jellyfish: fishRule('四', 'four', '四'),
    skyscraper: [
        '找两行或两列，各有两个候选位置。对齐的两个底格最多一个成立，所以至少一个顶格成立。能同时看到两个顶格的格子可以删数。',
        '找兩橫列或兩直行，各有兩個候選位置。對齊的兩個底格最多一個成立，所以至少一個頂格成立。同時看見兩個頂格的格子可刪數。',
        'Two parallel lines each have two spots. The aligned bases cannot both be true, so at least one roof is true. Eliminate from cells seeing both roofs.',
        '平行な二本の線に候補が二つずつ。揃った底の両方には入らないため、少なくとも片方の頂点に入ります。両頂点が見えるマスから消せます。'
    ],
    kite: [
        '一行和一列各有两个候选位置，各取一端落在同一宫。另两端至少有一端成立，可从同时看到这两端的格子删数。',
        '一橫列和一直行各有兩個候選位置，各取一端落在同一宮。另兩端至少有一端成立，可從同時看見這兩端的格子刪數。',
        'A row and column each have two spots. One end of each shares a region. At least one far end is true, so eliminate where both far ends are visible.',
        '行と列に候補が二つずつあり、片端が同じブロックに入ります。反対側の少なくとも一方が真なので、両方が見えるマスから消せます。'
    ],
    xyWing: [
        '中心格只有两个候选数。无论填哪个，都会迫使其中一个翼格填入两翼共有的数。能看到两翼的其他格可以排除它。',
        '中心格只有兩個候選數。無論填哪個，都會迫使其中一個翼格填入兩翼共有的數。看見兩翼的其他格可排除它。',
        'Either choice at the pivot forces one wing to take the shared digit. Remove that digit from other cells seeing both wings.',
        '中心のどちらの候補でも片翼に共通の数字が入ります。両翼が見える他のマスからその数字を消せます。'
    ],
    xyzWing: [
        '中心格有三个候选数，两个翼格各有其中两个。三格中必有一格填入共有的数字，能同时看到三格的地方可以排除它。',
        '中心格有三個候選數，兩個翼格各有其中兩個。三格中必有一格填入共有的數字，同時看見三格的地方可排除它。',
        'The pivot has three candidates and each wing has two of them. The shared digit goes in at least one of the three cells. Eliminate where all three are visible.',
        '中心に三つ、両翼に二つずつ候補があります。三マスのどこかに共通の数字が入るため、三マスが見える場所から消せます。'
    ],
    wWing: [
        '两个不相见的格子有相同的两个候选数。其中一数的强链两端各限制一格，所以另一数至少出现一次。可从这两格的共同邻格排除另一数。',
        '兩個不相見的格子有相同的兩個候選數。其中一數的強鏈兩端各限制一格，所以另一數至少出現一次。可從這兩格的共同鄰格排除另一數。',
        'Two cells share a pair. Each sees a different end of a strong link for one digit. At least one takes the other digit, so remove it from their common peers.',
        '同じ二候補を持つ二マスが、一方の数字の強リンクの両端を別々に見ています。もう一方の数字を共通の隣接マスから消せます。'
    ],
    colorTrap: ['沿同一数字的强链交替染色。其中一种颜色必定成立，能同时看到两色的链外格不能填这个数。', '沿同一數字的強鏈交替染色。其中一種顏色必定成立，同時看見兩色的鏈外格不能填這個數。', 'Alternate colors along strong links for one digit. One color is true, so any outside cell seeing both colors loses that digit.', '一つの数字の強リンクを交互に色分けします。どちらかが真なので、両色が見える鎖の外のマスから消せます。'],
    colorWrap: ['沿同一数字的强链交替染色。若同色两格在同一行、列或宫内，这一整种颜色都不能成立。', '沿同一數字的強鏈交替染色。若同色兩格在同一橫列、直行或宮內，這一整種顏色都不能成立。', 'Alternate colors along strong links. If two cells of one color share a row, column or region, the entire color is false.', '強リンクを交互に色分けします。同色の二マスが行・列・ブロックを共有すると、その色はすべて偽です。'],
    rectangle: ['跨两宫的矩形有三个角只剩相同的数对。若第四角也填这两个数之一，交换后会出现第二解，所以第四角要排除这两个数。', '跨兩宮的矩形有三個角只剩相同的數對。若第四角也填這兩個數之一，交換後會出現第二解，所以第四角要排除這兩個數。', 'Three corners across two regions have the same pair. Using either at the fourth would allow a second solution by swapping the pair. Remove both there.', '二ブロックにまたがる矩形の三隅が同じペアです。残る隅にもペアの数字を使うと入れ替えて別解ができるため、両方消せます。']
};
const hintLabels = {
    choose: ['换个思路', '換個思路', 'Other methods', '別の解き方'],
    back: ['上一步', '上一步', 'Back', '前へ'],
    digit: ['看数字', '看數字', 'Show digits', '数字を見る'],
    position: ['看位置', '看位置', 'Show cells', '位置を見る'],
    targets: ['看排除项', '看排除項', 'Show removals', '消せる候補'],
    remove: ['排除候选', '排除候選', 'Eliminate', '候補を消す'],
    focus: ['关注数字', '留意數字', 'Look for', '注目する数字'],
    help: [
        '点提示或按 H，依次查看方法、数字和位置。可在第一步换个思路。红色划线表示可排除的候选数，点确认按钮才会修改棋盘。按 Esc 关闭提示。',
        '點提示或按 H，依序查看方法、數字和位置。可在第一步換個思路。紅色劃線表示可排除的候選數，按確認按鈕才會修改棋盤。按 Esc 關閉提示。',
        'Choose Hint or press H to reveal the method, digits and cells in turn. Choose another method at the first step. Red strikes mark possible removals. Only the final action changes the grid. Esc closes the hint.',
        'ヒントまたは H で解き方、数字、位置を順に表示します。最初の段階で別の解き方も選べます。赤い取り消し線は消せる候補です。最後の操作で盤面に反映し、Esc で閉じます。'
    ]
};
function hintLanguage(t) {
    const index = locales.findIndex(locale => messages[locale] === t);
    return (copy) => copy[index] ?? copy[2];
}
function methodOf(h) {
    return h.type === 'elimination' ? h.method : h.type;
}
function hintSteps(h) {
    return h.type === 'elimination' ? 4 : 3;
}
function cellRef(i) {
    return 'R' + (Sudoku.row(i) + 1) + 'C' + (Sudoku.col(i) + 1);
}
// Construct only the revealed information, including for assistive technology.
function hintFrame(h, stage, t, at) {
    const tr = hintLanguage(t);
    const method = methodOf(h);
    const name = tr(hintNames[method]);
    const steps = hintSteps(h);
    const last = stage === steps - 1;
    const pattern = h.type === 'elimination' && stage >= 2 ? { ...h, removals: last ? h.removals : [] } : null;
    const position = h.type !== 'elimination' && last ? h.i : null;
    let heading = '', explanation = tr(hintRules[method]), apply = '';
    if (stage > 0) {
        const digits = h.type === 'elimination' ? h.digits : [h.n];
        heading = tr(hintLabels.focus) + '  ' + digits.join(' · ');
    }
    if (pattern) {
        if (!last) {
            explanation = [pattern.primary, pattern.secondary].filter(group => group.length)
                .map(group => group.map(cellRef).join(' · ')).join('  /  ');
        }
        else {
            const groups = new Map();
            for (const { i, n } of pattern.removals) {
                if (!groups.has(i))
                    groups.set(i, []);
                groups.get(i).push(n);
            }
            heading = tr(hintLabels.remove) + '  × ' + pattern.removals.length;
            explanation = [...groups].map(([i, ns]) => cellRef(i) + ' − ' + ns.join(', ')).join(' · ');
            apply = tr(hintLabels.remove);
        }
    }
    else if (h.type !== 'elimination' && last) {
        heading = at(h.i);
        explanation = t[`${h.type}Text`].replaceAll('{n}', String(h.n))
            .replace('{g}', 'group' in h ? String(h.group) : '')
            .replace('{x}', h.type === 'trial' ? h.rejected.join(' / ') : '');
        apply = h.type === 'error' ? t.clear : t.fill.replace('{n}', String(h.n));
    }
    const next = last ? '' : tr(stage === 0 ? hintLabels.digit : stage === 1 ? hintLabels.position : hintLabels.targets);
    return { name, steps, heading, explanation, position, pattern, apply, next };
}
const mineText = {
    'zh-CN': {
        title: '经典扫雷', intro: '从数字推断雷的位置，翻开所有安全格。每一局都能靠推理通关。',
        normal: '普通', expert: '专家', dig: '翻开', flag: '插旗', flags: '剩余旗数', progress: '已翻开',
        mine: '地雷', closed: '未翻开', marked: '已插旗', wrong: '标错了',
        ready: '任选一格开始', playing: '寻找安全格', win: '成功排雷！', loss: '踩到雷了', guess: '猜格触雷',
        normalRule: '首点安全。数字表示周围八格的雷数，右键或切换到插旗来标记地雷。',
        expertRule: '首点安全。之后只能翻开确定安全的格子，猜格会直接变雷。插旗不算推理依据。',
        result: '已翻开所有安全格。', exploded: '红色格子是踩到的雷，叉号表示插错的旗。',
        changed: '根据当时的数字和总雷数，这一格可能有雷。专家模式已将它变为雷。',
        sizes: ['小', '中', '大', '特大', '巨无霸'], size: '棋盘大小', setup: '棋盘与难度', zoom: '放大棋盘', fit: '显示全盘',
        restart: '快速重开', customSize: '自定义大小（5–1000）',
        largeNote: '超过 32×32 的超大棋盘采用极速随机布雷与画布渲染，最高支持 1000×1000。',
        settings: '扫雷设置', modeTitle: '游戏模式',
        tapAction: '点击行为', tapHelp: '当前模式：左键{l}，右键{r}',
        animations: '动画效果', animHelp: '翻开、插旗、踩雷与通关时播放过渡动画。',
        rating: '棋盘指标', density: '雷密度', mines: '{n} 颗雷',
        benchmark: '3BV 是不用插旗和连开时，理论上翻开所有安全格的最少点击数。每片相连的空白区计 1 次，无法随空白区展开的数字格各计 1 次。首点后显示原始棋盘的数值。',
        scale: '简单、中等、困难的雷密度约为 12%、16%、20%。3BV 反映操作量，推理难度还取决于数字间的关系。',
        gameplayTitle: '玩法', controlsTitle: '按键操作',
        rules: '首点安全。数字表示相邻八格中的雷数，每局都能靠推理翻开全部安全格，无需猜测。数字旁的旗数与数字相等时，点击数字可连开其余邻格。',
        controls: '鼠标左键翻开、右键插旗（可在设置中修改点击行为或交换左右键）；按住左键或右键拖动可平移棋盘并自动取消点击。点击已翻开的数字可连开邻格或高亮周围未展开格。滚轮缩放棋盘，移动端支持双指捏合缩放。',
        keyControls: 'WASD 或方向键移动棋盘视图/格子，E 放大、Q 缩小，回车操作，F 插旗，M 静音。',
        modes: '普通模式按原雷区判定。专家模式首点后，只要存在符合已知数字和总雷数的排法能让目标格有雷，翻开它就会触雷。插旗只是标记，连开也遵守同一规则。'
    },
    'zh-TW': {
        title: '經典踩地雷', intro: '從數字推斷地雷的位置，翻開所有安全格。每一局都能靠推理過關。',
        normal: '普通', expert: '專家', dig: '翻開', flag: '插旗', flags: '剩餘旗數', progress: '已翻開',
        mine: '地雷', closed: '未翻開', marked: '已插旗', wrong: '標錯了',
        ready: '任選一格開始', playing: '尋找安全格', win: '成功排雷！', loss: '踩到地雷了', guess: '猜格觸雷',
        normalRule: '首格安全。數字代表周圍八格的地雷數，按右鍵或切換到插旗來標記地雷。',
        expertRule: '首格安全。之後只能翻開確定安全的格子，猜格會直接變成地雷。插旗不算推理依據。',
        result: '已翻開所有安全格。', exploded: '紅色格子是踩到的地雷，叉號代表插錯的旗。',
        changed: '根據當時的數字和地雷總數，這一格可能有雷。專家模式已將它變成地雷。',
        sizes: ['小', '中', '大', '特大', '巨無霸'], size: '棋盤大小', setup: '棋盤與難度', zoom: '放大棋盤', fit: '顯示全盤',
        restart: '快速重開', customSize: '自訂大小（5–1000）',
        largeNote: '超過 32×32 的超大棋盤採用極速隨機布雷與畫布渲染，最高支援 1000×1000。',
        settings: '踩地雷設定', modeTitle: '遊戲模式',
        tapAction: '點擊行為', tapHelp: '目前模式：左鍵{l}，右鍵{r}',
        animations: '動畫效果', animHelp: '翻開、插旗、踩雷與通關時播放過渡動畫。',
        rating: '棋盤指標', density: '地雷密度', mines: '{n} 顆地雷',
        benchmark: '3BV 是不用插旗和連開時，理論上翻開所有安全格的最少點擊數。每片相連的空白區計 1 次，無法隨空白區展開的數字格各計 1 次。首格翻開後顯示原始棋盤的數值。',
        scale: '簡單、中等、困難的地雷密度約為 12%、16%、20%。3BV 反映操作量，推理難度還取決於數字間的關係。',
        gameplayTitle: '玩法', controlsTitle: '按鍵操作',
        rules: '首格安全。數字代表相鄰八格中的地雷數，每局都能靠推理翻開全部安全格，無需猜測。數字旁的旗數與數字相等時，點擊數字可連開其餘鄰格。',
        controls: '滑鼠左鍵翻開、右鍵插旗（可在設定中修改點擊行為或交換左右鍵）；按住左鍵或右鍵拖動可平移棋盤並自動取消點擊。點擊已翻開的數字可連開鄰格或高亮周圍未展開格。滾輪縮放棋盤，行動裝置支援雙指捏合縮放。',
        keyControls: 'WASD 或方向鍵移動棋盤視圖/格子，E 放大、Q 縮小，Enter 操作，F 插旗，M 靜音。',
        modes: '普通模式按原雷區判定。專家模式首格後，只要存在符合已知數字與地雷總數的排法能讓目標格有雷，翻開它就會觸雷。插旗只是標記，連開也遵守同一規則。'
    },
    en: {
        title: 'Classic Minesweeper', intro: 'Read the numbers and uncover every safe tile. Every board can be solved without guessing.',
        normal: 'Normal', expert: 'Expert', dig: 'Reveal', flag: 'Flag', flags: 'Flags left', progress: 'Revealed',
        mine: 'Mine', closed: 'Covered', marked: 'Flagged', wrong: 'Wrong flag',
        ready: 'Start on any tile', playing: 'Find safe tiles', win: 'Board cleared!', loss: 'You hit a mine', guess: 'A guess hit a mine',
        normalRule: 'Your first move is safe. Numbers count adjacent mines. Right-click or use Flag to mark a tile.',
        expertRule: 'Your first move is safe. After that, guesses turn into mines. Flags alone cannot prove a tile safe.',
        result: 'You uncovered every safe tile.', exploded: 'Red marks the mine you hit. Crosses show incorrect flags.',
        changed: 'The clues and mine total allowed a mine here, so Expert mode placed one on this tile.',
        sizes: ['Small', 'Medium', 'Large', 'XL', 'Giant'], size: 'Board size', setup: 'Board & difficulty', zoom: 'Zoom in', fit: 'Fit board',
        restart: 'Quick restart', customSize: 'Custom size (5–1000)',
        largeNote: 'Boards above 32×32 use fast random mine placement and canvas rendering, up to 1000×1000.',
        settings: 'Minesweeper settings', modeTitle: 'Game mode',
        tapAction: 'Click / tap action', tapHelp: 'Current mode: left-click {l}, right-click {r}',
        animations: 'Animations', animHelp: 'Play animations when revealing tiles, flagging, hitting a mine, or winning.',
        rating: 'Board stats', density: 'Mine density', mines: '{n} mines',
        benchmark: '3BV is the minimum number of clicks to clear a board without flags or chords. Count each connected opening once, then add each number no opening reveals. The value refers to the original layout and appears after the first move.',
        scale: 'Easy, Medium and Hard have about 12%, 16% and 20% mines. 3BV measures the work of clearing tiles. The reasoning needed depends on how clues interact.',
        gameplayTitle: 'Gameplay', controlsTitle: 'Controls',
        rules: 'Your first move is safe. Each number counts mines in the eight surrounding tiles, and every board can be solved without guessing. Click a number with enough flags around it to reveal its remaining neighbors.',
        controls: 'Left-click to reveal, right-click to flag (customizable in Settings). Drag with either mouse button to pan the board and cancel the click. Clicking a revealed number chords or highlights covered neighbors. Scroll wheel zooms; pinch to zoom on touch screens.',
        keyControls: 'WASD or arrow keys pan the board / move focus, E zooms in, Q zooms out, Enter acts, F flags, M mutes.',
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
        sizes: ['小', '中', '大', '特大', '超特大'], size: '盤面サイズ', setup: '盤面と難易度', zoom: '拡大する', fit: '全体を表示',
        restart: 'すぐやり直す', customSize: 'カスタムサイズ（5–1000）',
        largeNote: '32×32 を超える超大型盤面は高速ランダム配置とキャンバス描画を使用します（最大 1000×1000）。',
        settings: 'マインスイーパー設定', modeTitle: 'ゲームモード',
        tapAction: 'クリック・タップ操作', tapHelp: '現在のモード：左クリックで{l}、右クリックで{r}',
        animations: 'アニメーション', animHelp: 'マスを開く・旗を立てる・地雷を踏む・クリア時にアニメーションを再生します。',
        rating: '盤面の指標', density: '地雷の密度', mines: '地雷 {n} 個',
        benchmark: '3BV は旗や一括開きを使わずに全ての安全なマスを開くための理論上の最少クリック数です。つながった空白の領域を 1 回ずつ数え、自動で開かない数字のマスを加算します。最初の一手の後に元の盤面の値を表示します。',
        scale: '初級・中級・上級の地雷密度は約 12%、16%、20% です。3BV は操作量の目安で、推理の難しさは数字の組み合わせによって変わります。',
        gameplayTitle: '遊び方', controlsTitle: '操作方法',
        rules: '最初のマスは安全です。数字は周囲 8 マスの地雷の数で、どの盤面も推理だけでクリアできます。周囲の旗の数が数字と一致したら、数字をクリックして残りの隣接マスを開けます。',
        controls: '左クリックで開き、右クリックで旗を立てます（設定で変更可能）。左または右ボタンでドラッグすると盤面を移動しクリックをキャンセルします。開いた数字をクリックすると周囲の未開封マスを強調表示・連開します。ホイールで拡大・縮小、モバイルはピンチで拡大・縮小できます。',
        keyControls: 'WASD または矢印キーで移動、E で拡大、Q で縮小、Enter で操作、F で旗、M で消音します。',
        modes: '通常モードでは地雷の位置は固定です。上級では最初の一手の後、数字と地雷の総数から地雷の可能性が残るマスを開くと地雷になります。旗はメモです。まとめて開く場合も同じルールです。'
    }
};
const hexcellsText = {
    'zh-CN': {
        title: '六角扫雷',
        intro: '在六边形蜂巢中结合邻格、连续标记、花朵范围与整列线索，靠纯逻辑找出全部蓝色格。',
        blue: '标蓝',
        black: '清除',
        remaining: '剩余蓝格',
        mistakes: '失误',
        progress: '已完成',
        ready: '点击任意未翻开格开始推理',
        playing: '找出所有蓝色格',
        win: '完美通关！',
        winWithMistakes: '通关完成！（失误 {n} 次）',
        wrongMove: '判断有误，请重新核对周围线索',
        setup: '难度与种子',
        seed: '种子 Seed',
        randomSeed: '随机',
        zoom: '放大棋盘',
        fit: '显示全盘',
        settings: '六角扫雷设置',
        tapAction: '点击行为',
        tapHelp: '当前模式：左键{l}，右键{r}',
        autoReveal: '自动翻开已完成线索的剩余格',
        autoRevealHelp: '当某条线索范围内的蓝格全部找齐时，自动将其余未翻开的安全格翻开为黑色。',
        autoDim: '自动淡化已完成线索',
        autoDimHelp: '当某数字或整列线索范围内的所有格子都已揭晓时，自动淡化该线索。',
        animations: '动画效果',
        animHelp: '翻开、标蓝、失误提示与通关时播放过渡动画。',
        hint: '提示',
        reset: '重置本题',
        hintNeighbor: '根据高亮黑色格的邻格线索，高亮目标格必然为{action}。',
        hintFlower: '根据高亮蓝色格的 2 格花朵范围线索，目标格必然为{action}。',
        hintLine: '根据高亮整列/斜线线索，目标格必然为{action}。',
        hintRemaining: '结合顶部剩余蓝色格总数，目标格必然为{action}。',
        hintCoupled: '结合多条高亮线索联合推理，目标格必然为{action}。',
        actionBlue: '蓝色',
        actionBlack: '黑色（清除）',
        gameplayTitle: '规则与线索',
        controlsTitle: '操作方式',
        rules: '每个未翻开的橙色六边形要么是蓝色，要么是黑色。每局均可纯逻辑推理通关，无需猜测。',
        clueTypes: '普通数字 n 表示蓝色数量；{n} 表示这 n 个蓝格彼此连续相邻（中间无黑格或空洞）；-n- 表示它们不连续。蓝色格上的数字表示周围 2 格“花朵”范围内（不含自身）的蓝格数；边缘箭头数字表示整条直线（跨越空洞）上的蓝格数。',
        controls: '左键标蓝、右键清除（可在设置中切换点击行为）；按下后移出格子松开可取消。点击数字或整列线索可高亮范围，右键线索可手动淡化标记。滚轮缩放，同时按住左右键拖动棋盘；移动端支持双指捏合缩放。',
        keyControls: 'WASD 或方向键平移棋盘/切换焦点，E 放大、Q 缩小，H 提示，Enter 执行主操作，F 执行副操作，M 静音。',
        summary: '{cells} 格 · {blue} 个蓝格 · {lines} 条直线线索',
        board: '六角扫雷棋盘',
        hiddenCell: '未翻开格',
        blueCell: '蓝色格',
        blackCell: '黑色格',
        lineClue: '直线线索 {clue}',
        flowerClue: '花朵线索 {n}',
        tipNeighborPlain: '周围 6 格共有 {n} 个蓝格（已找到 {found}/{n}）· 点击高亮',
        tipNeighborContig: '周围 6 格共有 {n} 个蓝格，且彼此连续相邻（已找到 {found}/{n}）· 点击高亮',
        tipNeighborSep: '周围 6 格共有 {n} 个蓝格，且不连续（被黑格或空洞隔开，已找到 {found}/{n}）· 点击高亮',
        tipNeighborBlank: '无邻格数量线索（仅确认此格为黑色）',
        tipFlower: '2 格“花朵”范围内（不含自身）共有 {n} 个蓝格（已找到 {found}/{n}）· 点击高亮范围',
        tipLinePlain: '整条直线（含空洞）共有 {n} 个蓝格（已找到 {found}/{n}）· 点击高亮整列',
        tipLineContig: '整条直线共有 {n} 个蓝格，且彼此连续相邻、中间无空洞（已找到 {found}/{n}）· 点击高亮',
        tipLineSep: '整条直线共有 {n} 个蓝格，且不连续、至少被黑格或空洞隔开（已找到 {found}/{n}）· 点击高亮',
    },
    'zh-TW': {
        title: '六角踩地雷',
        intro: '在六邊形蜂巢中結合鄰格、連續標記、花朵範圍與整列線索，靠純邏輯找出全部藍色格。',
        blue: '標藍',
        black: '清除',
        remaining: '剩餘藍格',
        mistakes: '失誤',
        progress: '已完成',
        ready: '點擊任意未翻開格開始推理',
        playing: '找出所有藍色格',
        win: '完美通關！',
        winWithMistakes: '通關完成！（失誤 {n} 次）',
        wrongMove: '判斷有誤，請重新核對周圍線索',
        setup: '難度與種子',
        seed: '種子 Seed',
        randomSeed: '隨機',
        zoom: '放大棋盤',
        fit: '顯示全盤',
        settings: '六角踩地雷設定',
        tapAction: '點擊行為',
        tapHelp: '目前模式：左鍵{l}，右鍵{r}',
        autoReveal: '自動翻開已完成線索的剩餘格',
        autoRevealHelp: '當某條線索範圍內的藍格全部找齊時，自動將其餘未翻開的安全格翻開為黑色。',
        autoDim: '自動淡化已完成線索',
        autoDimHelp: '當某數字或整列線索範圍內的所有格子都已揭曉時，自動淡化該線索。',
        animations: '動畫效果',
        animHelp: '翻開、標藍、失誤提示與通關時播放過渡動畫。',
        hint: '提示',
        reset: '重置本題',
        hintNeighbor: '根據高亮黑色格的鄰格線索，高亮目標格必然為{action}。',
        hintFlower: '根據高亮藍色格的 2 格花朵範圍線索，目標格必然為{action}。',
        hintLine: '根據高亮整列／斜線線索，目標格必然為{action}。',
        hintRemaining: '結合頂部剩餘藍色格總數，目標格必然為{action}。',
        hintCoupled: '結合多條高亮線索聯合推理，目標格必然為{action}。',
        actionBlue: '藍色',
        actionBlack: '黑色（清除）',
        gameplayTitle: '規則與線索',
        controlsTitle: '操作方式',
        rules: '每個未翻開的橙色六邊形要麼是藍色，要麼是黑色。每局均可純邏輯推理通關，無需猜測。',
        clueTypes: '普通數字 n 代表藍色數量；{n} 代表這 n 個藍格彼此連續相鄰（中間無黑格或空洞）；-n- 代表它們不連續。藍色格上的數字代表周圍 2 格「花朵」範圍內（不含自身）的藍格數；邊緣箭頭數字代表整條直線（跨越空洞）上的藍格數。',
        controls: '左鍵標藍、右鍵清除（可在設定中切換點擊行為）；按下後移出格子放開可取消。點擊數字或整列線索可高亮範圍，右鍵線索可手動淡化標記。滾輪縮放，同時按住左右鍵拖動棋盤；行動裝置支援雙指捏合縮放。',
        keyControls: 'WASD 或方向鍵平移棋盤／切換焦點，E 放大、Q 縮小，H 提示，Enter 執行主操作，F 執行副操作，M 靜音。',
        summary: '{cells} 格 · {blue} 個藍格 · {lines} 條直線線索',
        board: '六角踩地雷棋盤',
        hiddenCell: '未翻開格',
        blueCell: '藍色格',
        blackCell: '黑色格',
        lineClue: '直線線索 {clue}',
        flowerClue: '花朵線索 {n}',
        tipNeighborPlain: '周圍 6 格共有 {n} 個藍格（已找到 {found}/{n}）· 點擊高亮',
        tipNeighborContig: '周圍 6 格共有 {n} 個藍格，且彼此連續相鄰（已找到 {found}/{n}）· 點擊高亮',
        tipNeighborSep: '周圍 6 格共有 {n} 個藍格，且不連續（被黑格或空洞隔開，已找到 {found}/{n}）· 點擊高亮',
        tipNeighborBlank: '無鄰格數量線索（僅確認此格為黑色）',
        tipFlower: '2 格「花朵」範圍內（不含自身）共有 {n} 個藍格（已找到 {found}/{n}）· 點擊高亮範圍',
        tipLinePlain: '整條直線（含空洞）共有 {n} 個藍格（已找到 {found}/{n}）· 點擊高亮整列',
        tipLineContig: '整條直線共有 {n} 個藍格，且彼此連續相鄰、中間無空洞（已找到 {found}/{n}）· 點擊高亮',
        tipLineSep: '整條直線共有 {n} 個藍格，且不連續、至少被黑格或空洞隔開（已找到 {found}/{n}）· 點擊高亮',
    },
    en: {
        title: 'Hexcells',
        intro: 'Deduce every blue hexagon using neighbor counts, contiguity clues, flower areas and line totals. Pure logic, no guessing.',
        blue: 'Blue',
        black: 'Clear',
        remaining: 'Blue left',
        mistakes: 'Mistakes',
        progress: 'Solved',
        ready: 'Click any orange hex to start',
        playing: 'Find all blue hexes',
        win: 'Flawless clear!',
        winWithMistakes: 'Puzzle cleared! ({n} mistakes)',
        wrongMove: 'Incorrect move — double-check nearby clues',
        setup: 'Difficulty & seed',
        seed: 'Seed',
        randomSeed: 'Shuffle',
        zoom: 'Zoom in',
        fit: 'Fit board',
        settings: 'Hexcells settings',
        tapAction: 'Click / tap action',
        tapHelp: 'Current mode: left-click {l}, right-click {r}',
        autoReveal: 'Auto-clear satisfied clues',
        autoRevealHelp: 'Automatically clear remaining covered hexes once all blue hexes in a clue have been found.',
        autoDim: 'Auto-dim completed clues',
        autoDimHelp: 'Automatically fade a clue once every hex in its region or line has been revealed.',
        animations: 'Animations',
        animHelp: 'Play transitions when revealing hexes, making mistakes, or completing a board.',
        hint: 'Hint',
        reset: 'Reset',
        hintNeighbor: 'From the highlighted black hex clue, the target hex must be {action}.',
        hintFlower: 'From the highlighted blue flower (radius-2) clue, the target hex must be {action}.',
        hintLine: 'From the highlighted line clue, the target hex must be {action}.',
        hintRemaining: 'From the remaining blue count, the target hex must be {action}.',
        hintCoupled: 'Combining the highlighted clues proves the target hex must be {action}.',
        actionBlue: 'Blue',
        actionBlack: 'Black (Clear)',
        gameplayTitle: 'Rules & Clues',
        controlsTitle: 'Controls',
        rules: 'Each orange hexagon is either Blue or Black. Every puzzle is 100% solvable by pure deduction without guessing.',
        clueTypes: 'A number n counts blue hexes; {n} means those n blue hexes are contiguous (no black hexes or gaps between them); -n- means they are not contiguous. Numbers on blue hexes count blue hexes within 2 steps ("flower", excluding itself). Edge clues count blue hexes along the entire line across gaps.',
        controls: 'Left-click marks Blue, right-click Clears (customizable in Settings). Moving off a hex before releasing cancels the click. Click any clue to highlight its region; right-click clues to dim them. Scroll wheel zooms, hold left + right buttons to drag; pinch to zoom on touch screens.',
        keyControls: 'WASD or arrows pan / move focus, E zooms in, Q zooms out, H hint, Enter primary action, F alternate action, M mute.',
        summary: '{cells} hexes · {blue} blue · {lines} line clues',
        board: 'Hexcells board',
        hiddenCell: 'Hidden hex',
        blueCell: 'Blue hex',
        blackCell: 'Black hex',
        lineClue: 'Line clue {clue}',
        flowerClue: 'Flower clue {n}',
        tipNeighborPlain: '{n} blue hexes among adjacent neighbors ({found}/{n} found) · Click to highlight',
        tipNeighborContig: '{n} contiguous blue neighbors with no gaps between them ({found}/{n} found) · Click to highlight',
        tipNeighborSep: '{n} non-contiguous blue neighbors separated by black/empty space ({found}/{n} found) · Click to highlight',
        tipNeighborBlank: 'No neighbor count clue (confirmed black hex)',
        tipFlower: '{n} blue hexes within 2-step flower radius (excluding itself; {found}/{n} found) · Click to highlight',
        tipLinePlain: '{n} blue hexes along this line across gaps ({found}/{n} found) · Click to highlight',
        tipLineContig: '{n} contiguous blue hexes along this line with no gaps ({found}/{n} found) · Click to highlight',
        tipLineSep: '{n} non-contiguous blue hexes along this line ({found}/{n} found) · Click to highlight',
    },
    ja: {
        title: 'ヘックスセルズ',
        intro: '六角形の盤面で隣接数・連続記号・花範囲・列ヒントを組み合わせて、推理だけで青いマスをすべて見つけよう。',
        blue: '青にする',
        black: '消す',
        remaining: '残りの青',
        mistakes: 'ミス',
        progress: '進捗',
        ready: 'オレンジのマスをクリックして開始',
        playing: '青いマスをすべて探そう',
        win: 'パーフェクトクリア！',
        winWithMistakes: 'クリア！（ミス {n} 回）',
        wrongMove: '間違いです。周囲のヒントを確認してください',
        setup: '難易度とシード',
        seed: 'シード値',
        randomSeed: 'ランダム',
        zoom: '拡大する',
        fit: '全体を表示',
        settings: 'ヘックスセルズ設定',
        tapAction: 'クリック・タップ操作',
        tapHelp: '現在のモード：左クリックで{l}、右クリックで{r}',
        autoReveal: '完了したヒントの残りマスを自動で開く',
        autoRevealHelp: 'ヒント内の青マスがすべて見つかったとき、残りの未開放マスを自動で黒（安全）として開きます。',
        autoDim: '完了したヒントを自動で薄くする',
        autoDimHelp: '範囲内や列上のマスがすべて開いたヒントを自動的に薄く表示します。',
        animations: 'アニメーション',
        animHelp: '開放・ミス・クリア時にアニメーションを再生します。',
        hint: 'ヒント',
        reset: 'リセット',
        hintNeighbor: '強調された黒マスの隣接ヒントから、対象マスは必ず{action}です。',
        hintFlower: '強調された青マスの 2 マス範囲（花）ヒントから、対象マスは必ず{action}です。',
        hintLine: '強調された列・斜めヒントから、対象マスは必ず{action}です。',
        hintRemaining: '残りの青マス総数から、対象マスは必ず{action}です。',
        hintCoupled: '強調された複数のヒントを組み合わせると、対象マスは必ず{action}です。',
        actionBlue: '青',
        actionBlack: '黒（消す）',
        gameplayTitle: 'ルールとヒント',
        controlsTitle: '操作方法',
        rules: 'オレンジの六角形は青または黒です。どの盤面も運に頼らず純粋な論理だけでクリアできます。',
        clueTypes: '通常の数字 n は青の数、{n} はその青マスが隙間なく連続していること、-n- は連続していないことを示します。青マスの数字は周囲 2 マス（花範囲・自身を除く）内の青の数、外側の数字は空白を挟んだ列全体の青の数です。',
        controls: '左クリックで青、右クリックで消します（設定で変更可能）。押したまま別のマスへ動かして離すとキャンセルされます。ヒントをクリックすると範囲を強調表示、右クリックで薄くマークできます。ホイールで拡大縮小、左右同時ドラッグで移動、モバイルはピンチ対応です。',
        keyControls: 'WASD または矢印キーで移動、E で拡大、Q で縮小、H でヒント、Enter で主操作、F で副操作、M で消音します。',
        summary: '{cells} マス · 青 {blue} 個 · 列ヒント {lines} 本',
        board: 'ヘックスセルズ盤面',
        hiddenCell: '未開放マス',
        blueCell: '青マス',
        blackCell: '黒マス',
        lineClue: '列ヒント {clue}',
        flowerClue: '花ヒント {n}',
        tipNeighborPlain: '周囲 6 マスに青が {n} 個（発見済み {found}/{n}）· クリックで強調',
        tipNeighborContig: '周囲 6 マスに連続する青が {n} 個（発見済み {found}/{n}）· クリックで強調',
        tipNeighborSep: '周囲 6 マスに不連続な青が {n} 個（隙間あり・発見済み {found}/{n}）· クリックで強調',
        tipNeighborBlank: '隣接数のヒントなし（黒マス確定）',
        tipFlower: '周囲 2 マス（花範囲・自身を除く）に青が {n} 個（発見済み {found}/{n}）· クリックで強調',
        tipLinePlain: 'この列全体（空白を含む）に青が {n} 個（発見済み {found}/{n}）· クリックで強調',
        tipLineContig: 'この列に隙間なく連続する青が {n} 個（発見済み {found}/{n}）· クリックで強調',
        tipLineSep: 'この列に不連続な青が {n} 個（黒または空白で分断・発見済み {found}/{n}）· クリックで強調',
    },
};
const nonogramText = {
    'zh-CN': {
        title: '单色数织',
        intro: '根据行列数字线索涂黑方格，还原经典单色像素画。内置 30 幅精选图案并支持随机生成。',
        colorTitle: '多色数织',
        colorIntro: '运用多种画笔颜色破解行列数字线索，还原绚丽彩色像素画。内置 24 幅图案并支持随机生成。',
        mono: '单色',
        color: '多色',
        gallery: '图案库',
        random: '随机生成',
        randomTitle: '生成随机数织',
        randomAnother: '再随机一局',
        randomSize: '棋盘尺寸',
        randomColors: '颜色数量',
        randomDensity: '填充密度',
        densityLight: '稀疏',
        densityMedium: '适中',
        densityDense: '密集',
        generateNow: '立即生成',
        colorCountLabel: '{n} 色',
        nextPuzzle: '下一幅',
        allSizes: '全部尺寸',
        solved: '已解开',
        mystery: '未揭晓',
        fill: '涂色',
        cross: '标叉',
        undo: '撤销',
        hint: '提示',
        reset: '重置',
        progress: '填色进度',
        palette: '当前画笔颜色',
        winTitle: '图案完成！',
        winDesc: '你成功还原了「{name}」！',
        monoRule: '同色连续段之间至少留 1 个空格。点击或拖拽涂色，右键标叉。',
        colorRule: '同色段之间至少留 1 格空白，不同颜色的段可以直接相邻。',
        settings: '数织设置',
        autoCross: '完成行列自动补叉',
        autoCrossHelp: '当某一行或列的线索全部满足时，自动将其余空格标为叉号。',
        dragLock: '拖拽锁定行或列',
        dragLockHelp: '按住拖动时自动锁定到同一行或同一列，防止涂偏。',
        helpRules: '每行左侧和每列顶部的数字，按顺序表示该行或该列中每段连续色块的长度。',
        helpColor: '单色模式下，相邻两段之间至少有 1 个空格；多色模式下，相同颜色的两段之间至少有 1 个空格，不同颜色的色块可以直接紧挨在一起。',
        helpControls: '左键点击或拖拽填色，再次点击同色格擦除；右键或切换到「标叉」标记空白格。滚轮或双指捏合缩放画布，鼠标左右键同时按住或双指拖动可平移。支持方向键移动、空格/回车涂色、X 标叉、数字键 1-5 切换颜色、Z 撤销。',
        colorN: '颜色 {n}',
        filled: '已填色',
        crossed: '已标叉',
        blank: '空白',
        confirmReset: '清空当前画板并重新开始这幅图案吗？',
    },
    'zh-TW': {
        title: '單色數織',
        intro: '根據行列數字線索塗黑方格，還原經典單色像素畫。內建 30 幅精選圖案並支援隨機生成。',
        colorTitle: '多色數織',
        colorIntro: '運用多種畫筆顏色破解行列數字線索，還原絢麗彩色像素畫。內建 24 幅圖案並支援隨機生成。',
        mono: '單色',
        color: '多色',
        gallery: '圖案庫',
        random: '隨機生成',
        randomTitle: '生成隨機數織',
        randomAnother: '再隨機一局',
        randomSize: '棋盤尺寸',
        randomColors: '顏色數量',
        randomDensity: '填充密度',
        densityLight: '稀疏',
        densityMedium: '適中',
        densityDense: '密集',
        generateNow: '立即生成',
        colorCountLabel: '{n} 色',
        nextPuzzle: '下一幅',
        allSizes: '全部尺寸',
        solved: '已解開',
        mystery: '未揭曉',
        fill: '塗色',
        cross: '標叉',
        undo: '復原',
        hint: '提示',
        reset: '重設',
        progress: '填色進度',
        palette: '目前畫筆顏色',
        winTitle: '圖案完成！',
        winDesc: '你成功還原了「{name}」！',
        monoRule: '同色連續段之間至少留 1 個空格。點擊或拖曳塗色，右鍵標叉。',
        colorRule: '同色段之間至少留 1 格空白，不同顏色的段可以直接相鄰。',
        settings: '數織設定',
        autoCross: '完成行列自動補叉',
        autoCrossHelp: '當某一行或列的線索全部滿足時，自動將其餘空格標為叉號。',
        dragLock: '拖曳鎖定行或列',
        dragLockHelp: '按住拖動時自動鎖定到同一行或同一列，避免塗偏。',
        helpRules: '每行左側和每列頂部的數字，按順序表示該行或該列中每段連續色塊的長度。',
        helpColor: '單色模式下，相鄰兩段之間至少有 1 個空格；多色模式下，相同顏色的兩段之間至少有 1 個空格，不同顏色的色塊可以直接緊挨在一起。',
        helpControls: '左鍵點擊或拖曳填色，再次點擊同色格擦除；右鍵或切換到「標叉」標記空白格。滾輪或雙指縮放畫布，滑鼠左右鍵同時按住或雙指拖動可平移。支援方向鍵移動、空白/Enter 塗色、X 標叉、數字鍵 1-5 切換顏色、Z 復原。',
        colorN: '顏色 {n}',
        filled: '已填色',
        crossed: '已標叉',
        blank: '空白',
        confirmReset: '清空目前畫板並重新開始這幅圖案嗎？',
    },
    en: {
        title: 'Nonogram',
        intro: 'Fill squares using row and column clues to reveal classic monochrome pixel art. Includes 30 built-in puzzles and random generation.',
        colorTitle: 'Color Nonogram',
        colorIntro: 'Paint with multiple colors to solve row and column clues and reveal vibrant pixel art. Includes 24 puzzles and random generation.',
        mono: 'Mono',
        color: 'Color',
        gallery: 'Puzzles',
        random: 'Random',
        randomTitle: 'Generate random puzzle',
        randomAnother: 'New random',
        randomSize: 'Board size',
        randomColors: 'Colors',
        randomDensity: 'Fill density',
        densityLight: 'Light',
        densityMedium: 'Medium',
        densityDense: 'Dense',
        generateNow: 'Generate',
        colorCountLabel: '{n} colors',
        nextPuzzle: 'Next',
        allSizes: 'All sizes',
        solved: 'Solved',
        mystery: 'Unsolved',
        fill: 'Fill',
        cross: 'Cross',
        undo: 'Undo',
        hint: 'Hint',
        reset: 'Reset',
        progress: 'Progress',
        palette: 'Brush color',
        winTitle: 'Picture complete!',
        winDesc: 'You revealed "{name}"!',
        monoRule: 'Leave at least 1 empty cell between runs. Click or drag to fill, right-click to cross.',
        colorRule: 'Same-color runs need at least 1 gap; different colors can touch directly.',
        settings: 'Nonogram settings',
        autoCross: 'Auto-cross finished lines',
        autoCrossHelp: 'Automatically mark remaining blank cells with crosses once a row or column matches its clues.',
        dragLock: 'Lock drag to row or column',
        dragLockHelp: 'Keep drag strokes aligned to a single row or column to prevent accidental slips.',
        helpRules: 'Numbers along each row and column list the lengths of consecutive filled blocks in order.',
        helpColor: 'In Monochrome mode, consecutive groups have at least one blank cell between them. In Color mode, same-color groups need at least one gap, while different colors may touch directly.',
        helpControls: 'Left-click or drag to fill (click again to erase). Right-click or switch to Cross to mark empty cells. Scroll or pinch to zoom; hold both left and right mouse buttons (or use two fingers) to pan. Use arrow keys, Space/Enter, X, 1–5, and Z.',
        colorN: 'Color {n}',
        filled: 'Filled',
        crossed: 'Crossed',
        blank: 'Blank',
        confirmReset: 'Clear the board and restart this puzzle?',
    },
    ja: {
        title: 'モノクロ数織',
        intro: '縦横の数字を手がかりにマスを塗りつぶしてドット絵を完成させよう。30 問の収録パズルとランダム生成に対応。',
        colorTitle: 'カラー数織',
        colorIntro: '複数の色を使い分けて数字のヒントからカラフルなドット絵を復元しよう。24 問の収録パズルとランダム生成に対応。',
        mono: 'モノクロ',
        color: 'カラー',
        gallery: 'パズル一覧',
        random: 'ランダム生成',
        randomTitle: 'ランダムパズル生成',
        randomAnother: 'もう1問生成',
        randomSize: '盤面サイズ',
        randomColors: '色数',
        randomDensity: '塗り密度',
        densityLight: '少なめ',
        densityMedium: '標準',
        densityDense: '多め',
        generateNow: '生成して開始',
        colorCountLabel: '{n} 色',
        nextPuzzle: '次の問題',
        allSizes: 'すべて',
        solved: 'クリア済み',
        mystery: '未クリア',
        fill: '塗る',
        cross: '×印',
        undo: '戻す',
        hint: 'ヒント',
        reset: 'リセット',
        progress: '進行度',
        palette: 'ペンの色',
        winTitle: '完成！',
        winDesc: '「{name}」が完成しました！',
        monoRule: '同じ色の連続するマスの間には 1 マス以上の空白が必要です。ドラッグで連続塗り、右クリックで×。',
        colorRule: '同じ色同士は 1 マス以上空けますが、異なる色同士は隣り合って塗れます。',
        settings: 'お絵かきロジック設定',
        autoCross: '完成した行・列に自動で×を付ける',
        autoCrossHelp: '数字の条件を満たした行や列の空きマスに自動で×印を付けます。',
        dragLock: 'ドラッグを縦・横に固定',
        dragLockHelp: 'ドラッグ操作を同じ行または同じ列にロックしてズレを防ぎます。',
        helpRules: '行の左と列の上にある数字は、その列に並ぶ塗りつぶしマスの連続数を順番に表しています。',
        helpColor: 'モノクロでは数字と数字の間に 1 マス以上の空白が必要です。カラーでは同じ色同士は 1 マス以上空け、違う色同士は隙間なく並べられます。',
        helpControls: '左クリック・ドラッグで塗りつぶし（同色クリックで消去）、右クリックまたは「×印」で空白マーク。ホイールやピンチ操作で拡大縮小、左右同時押しドラッグや2本指ドラッグで盤面を移動できます。矢印キー・Space/Enter・X・1〜5・Z にも対応。',
        colorN: '色 {n}',
        filled: '塗り済み',
        crossed: '×印',
        blank: '空白',
        confirmReset: '盤面をクリアして最初からやり直しますか？',
    },
};
const puzzlesEnglish = {
    // Shared labels
    category: 'Logic puzzle',
    easy: 'Easy',
    medium: 'Medium',
    hard: 'Hard',
    seed: 'Seed',
    seedPlaceholder: 'e.g. NEON42',
    shuffle: 'Random',
    start: 'Start puzzle',
    setupTitle: 'Difficulty & Seed',
    undo: 'Undo',
    hint: 'Hint',
    reset: 'Reset',
    newGame: 'New puzzle',
    pause: 'Pause',
    paused: 'Game paused',
    resume: 'Tap board to resume',
    progress: 'Progress',
    won: 'Puzzle solved!',
    wonSub: 'Every constraint satisfied in {time}.',
    errors: '{n} conflict',
    errorsPlural: '{n} conflicts',
    keys: 'Z undo · H hint · R reset · Space pause',
    // Light Up
    lightupTitle: 'Light Up',
    lightupIntro: 'Place bulbs to illuminate every white square without bulbs shining on each other.',
    lightupRules1: 'Click a white cell to place or remove a light bulb. Right-click (or use Mark mode) to place a dot showing a cell cannot hold a bulb.',
    lightupRules2: 'Every bulb illuminates its row and column until blocked by a black wall. Every white square must be lit, and no two bulbs may see each other.',
    lightupRules3: 'A numbered black wall (0–4) indicates the exact number of bulbs orthogonally adjacent to it.',
    lightupModeA: 'Bulb',
    lightupModeB: 'Mark',
    lightupStat: 'Lit',
    lightupReady: 'Illuminate the whole board',
    lightupSub: 'Left-click places a bulb; right-click marks an empty cell.',
    lightupHintPlace: 'Place a bulb on the highlighted square.',
    lightupHintRemove: 'Remove the conflicting bulb on the highlighted square.',
    lightupHintMark: 'Mark the highlighted square as empty.',
    // Tents
    tentsTitle: 'Tents',
    tentsIntro: 'Pitch one tent next to each tree so no two tents touch, matching every row and column count.',
    tentsRules1: 'Click an empty cell to pitch or remove a tent. Right-click (or use Grass mode) to mark safe grass cells.',
    tentsRules2: 'Each tree must be orthogonally paired one-to-one with a tent. Tents may never touch each other, not even diagonally.',
    tentsRules3: 'Numbers along the top and left show how many tents belong in each column and row.',
    tentsModeA: 'Tent',
    tentsModeB: 'Grass',
    tentsStat: 'Tents',
    tentsReady: 'Pair every tree with a tent',
    tentsSub: 'Left-click pitches a tent; right-click marks grass.',
    tentsHintTent: 'Pitch a tent on the highlighted square.',
    tentsHintRemove: 'Remove the misplaced tent on the highlighted square.',
    tentsHintGrass: 'Mark the highlighted square as grass.',
    // Loopy
    loopyTitle: 'Loopy',
    loopyIntro: 'Draw one single closed loop along grid edges matching every numbered cell.',
    loopyRules1: 'Click an edge between dots to draw or erase a loop segment. Right-click (or use Cross mode) to mark edges that cannot be part of the loop.',
    loopyRules2: 'The drawn segments must form a single continuous closed loop with no branches or crossings.',
    loopyRules3: 'Each number (0–3) indicates how many of its four surrounding edges belong to the loop.',
    loopyModeA: 'Line',
    loopyModeB: 'Cross',
    loopyStat: 'Edges',
    loopyReady: 'Connect one closed loop',
    loopySub: 'Left-click draws an edge; right-click crosses an edge out.',
    loopyHintLine: 'Draw the highlighted loop edge.',
    loopyHintRemove: 'Erase the incorrect highlighted edge.',
    loopyHintCross: 'Cross out the highlighted edge.',
    // Bridges
    bridgesTitle: 'Bridges',
    bridgesIntro: 'Connect all islands with horizontal and vertical bridges matching each island number.',
    bridgesRules1: 'Click between two aligned islands—or drag from one island to another—to cycle 0, 1, or 2 bridges. Right-click reduces bridges.',
    bridgesRules2: 'Bridges run strictly horizontally or vertically, cannot cross other bridges or islands, and allow at most two bridges between any pair.',
    bridgesRules3: 'Every island must have its exact required bridge count, and all islands must form a single connected network.',
    bridgesModeA: 'Add +1',
    bridgesModeB: 'Remove -1',
    bridgesStat: 'Bridges',
    bridgesReady: 'Connect all islands into one network',
    bridgesSub: 'Click a channel or drag between islands to build bridges.',
    bridgesBlocked: 'Bridges cannot cross each other.',
    bridgesDisconnected: 'All counts match, but the islands must be connected into one single network.',
    bridgesHintAdd: 'Adjust the highlighted channel to {n} bridge(s).',
    bridgesHintRemove: 'Remove extra bridge(s) on the highlighted channel.',
    // Towers
    towersTitle: 'Towers',
    towersIntro: 'Fill each row and column with tower heights 1–N matching how many towers are visible from each side.',
    towersRules1: 'Fill every row and column with the numbers 1 to N once each, representing tower heights.',
    towersRules2: 'Numbers around the edge show how many towers are visible looking from that direction—taller towers block shorter ones behind them.',
    towersRules3: 'Click a cell and use the keypad or keys 1–N to enter a height. Switch to Notes (N) to mark candidates.',
    towersModeA: 'Height',
    towersModeB: 'Notes',
    towersStat: 'Filled',
    towersReady: 'Match every skyline view',
    towersSub: 'Select a cell and enter 1–N, or toggle Notes (N).',
    towersHintFix: 'Fix the incorrect height in the highlighted cell.',
    towersHintPlace: 'Enter {n} in the highlighted cell.',
    // Unequal
    unequalTitle: 'Unequal',
    unequalIntro: 'Fill each row and column with 1–N while obeying every inequality sign between adjacent cells.',
    unequalRules1: 'Fill every row and column with the numbers 1 to N so no number repeats in a row or column.',
    unequalRules2: 'Inequality symbols (<, >, ∧, ∨) between adjacent squares point toward the smaller number.',
    unequalRules3: 'Click a cell and enter 1–N using the keypad or keyboard. Toggle Notes (N) to jot down candidates.',
    unequalModeA: 'Number',
    unequalModeB: 'Notes',
    unequalStat: 'Filled',
    unequalReady: 'Satisfy every inequality',
    unequalSub: 'Select a cell and enter 1–N, or toggle Notes (N).',
    unequalHintFix: 'Fix the incorrect number in the highlighted cell.',
    unequalHintPlace: 'Enter {n} in the highlighted cell.',
    // Calcudoku
    calcudokuTitle: 'Calcudoku',
    calcudokuIntro: 'Fill each row and column with 1–N so every bold cage hits its arithmetic target.',
    calcudokuRules1: 'Fill every row and column with the numbers 1 to N without repeating in any row or column.',
    calcudokuRules2: 'Each outlined cage shows a target number and operator (+, −, ×, ÷). Combine the numbers in that cage to match the target.',
    calcudokuRules3: 'Subtraction and division apply to 2-cell cages in either order (larger minus/divided by smaller).',
    calcudokuModeA: 'Number',
    calcudokuModeB: 'Notes',
    calcudokuStat: 'Filled',
    calcudokuReady: 'Solve every arithmetic cage',
    calcudokuSub: 'Select a cell and enter 1–N, or toggle Notes (N).',
    calcudokuHintFix: 'Fix the incorrect number in the highlighted cell.',
    calcudokuHintPlace: 'Enter {n} in the highlighted cell.',
    // Unruly
    unrulyTitle: 'Unruly',
    unrulyIntro: 'Color every square black or white with equal counts per row and column and no three in a row.',
    unrulyRules1: 'Left-click to toggle a dark tile, right-click (or switch mode) to toggle a light tile. Locked tiles with a dot cannot be changed.',
    unrulyRules2: 'Every row and every column must contain an equal number of dark and light tiles.',
    unrulyRules3: 'No three consecutive tiles of the same color may appear horizontally or vertically.',
    unrulyModeA: 'Dark',
    unrulyModeB: 'Light',
    unrulyStat: 'Filled',
    unrulyReady: 'Balance every row and column',
    unrulySub: 'Left-click places dark; right-click places light.',
    unrulyHintDark: 'Place a dark tile on the highlighted square.',
    unrulyHintLight: 'Place a light tile on the highlighted square.',
    // Mosaic
    mosaicTitle: 'Mosaic',
    mosaicIntro: 'Shade cells so every number equals the count of shaded cells in its 3×3 neighborhood.',
    mosaicRules1: 'Left-click (or drag) to shade a cell dark; right-click (or switch to Light mode) to mark a cell empty.',
    mosaicRules2: 'Each number (0–9) indicates how many dark cells exist in the 3×3 square centered on that cell (including the cell itself).',
    mosaicRules3: 'Satisfy every numbered clue to complete the mosaic.',
    mosaicModeA: 'Dark',
    mosaicModeB: 'Light',
    mosaicStat: 'Clues',
    mosaicReady: 'Match every 3×3 neighborhood count',
    mosaicSub: 'Left-click shades dark; right-click marks light.',
    mosaicHintDark: 'Shade the highlighted square dark.',
    mosaicHintLight: 'Mark the highlighted square light.',
    // Rectangles
    rectanglesTitle: 'Rectangles',
    rectanglesIntro: 'Divide the grid into rectangles so each contains one number equal to its area.',
    rectanglesRules1: 'Drag across cells to draw a rectangle; right-click (or use Erase mode) on a rectangle to remove it.',
    rectanglesRules2: 'Every cell must belong to a rectangle, rectangles may not overlap, and each rectangle must contain exactly one number.',
    rectanglesRules3: 'The area (width × height) of each rectangle must equal the number inside it.',
    rectanglesModeA: 'Draw',
    rectanglesModeB: 'Erase',
    rectanglesStat: 'Covered',
    rectanglesReady: 'Partition the grid into numbered rectangles',
    rectanglesSub: 'Drag across cells to draw a rectangle; right-click removes one.',
    rectanglesHint: 'Form the highlighted rectangle containing {n} cells.',
    // Pearl
    pearlTitle: 'Pearl',
    pearlIntro: 'Draw one single closed loop passing through every white and black pearl following their turn rules.',
    pearlRules1: 'Click between adjacent cells (or drag from cell to cell) to draw or erase loop segments; right-click marks an edge off.',
    pearlRules2: 'White pearls must be passed straight through, with a 90° turn in at least one of the two adjacent cells along the loop.',
    pearlRules3: 'Black pearls must be turned 90° on, and both legs leaving a black pearl must go straight for at least two steps.',
    pearlModeA: 'Line',
    pearlModeB: 'Cross',
    pearlStat: 'Segments',
    pearlReady: 'Thread every pearl into one closed loop',
    pearlSub: 'Click or drag between adjacent cells to draw the loop.',
    pearlHintLine: 'Draw the highlighted loop segment.',
    pearlHintRemove: 'Erase the incorrect highlighted segment.',
    // Islands
    islandsTitle: 'Islands',
    islandsIntro: 'Build one connected sea of dark walls separating numbered white islands of matching area.',
    islandsRules1: 'Left-click (or drag) to paint dark sea walls; right-click (or use Island mode) to dot confirmed white island cells.',
    islandsRules2: 'Every numbered cell belongs to a white island containing only that number, with total area equal to that number.',
    islandsRules3: 'All dark wall cells must connect orthogonally into one single sea, and no 2×2 block may be completely dark.',
    islandsModeA: 'Wall',
    islandsModeB: 'Island',
    islandsStat: 'Walls',
    islandsReady: 'Separate every island with one connected sea',
    islandsSub: 'Left-click paints dark walls; right-click marks white island cells.',
    islandsDisconnected: 'Islands match, but all dark wall cells must connect into one continuous sea.',
    islandsHintWall: 'Paint the highlighted cell as a dark wall.',
    islandsHintIsland: 'Mark the highlighted cell as part of an island.',
};
const puzzlesText = {
    en: puzzlesEnglish,
    'zh-CN': {
        category: '逻辑推理',
        easy: '简单',
        medium: '中等',
        hard: '困难',
        seed: '种子',
        seedPlaceholder: '例如 NEON42',
        shuffle: '随机',
        start: '开始挑战',
        setupTitle: '难度与种子',
        undo: '撤回',
        hint: '提示',
        reset: '重置',
        newGame: '新一局',
        pause: '暂停',
        paused: '游戏已暂停',
        resume: '点击棋盘继续',
        progress: '进度',
        won: '通关成功！',
        wonSub: '所有逻辑约束已满足，用时 {time}。',
        errors: '{n} 处冲突',
        errorsPlural: '{n} 处冲突',
        keys: 'Z 撤回 · H 提示 · R 重置 · 空格暂停',
        lightupTitle: '点灯',
        lightupIntro: '在白格放置灯泡照亮整个棋盘，灯泡不能互相照到，并满足黑墙上的数字。',
        lightupRules1: '左键点击白格放置或移除灯泡；右键（或切换到标叉模式）标记确定不放灯泡的格子。',
        lightupRules2: '每个灯泡会沿十字方向一直照亮直到撞墙。所有白格必须被照亮，且任意两个灯泡不能互相照亮。',
        lightupRules3: '带数字（0–4）的黑墙表示其上下左右相邻四格中恰好应有对应数量的灯泡。',
        lightupModeA: '灯泡',
        lightupModeB: '标叉',
        lightupStat: '已照亮',
        lightupReady: '照亮全部白格',
        lightupSub: '左键放灯泡，右键做排除标记。',
        lightupHintPlace: '在高亮的白格中放置一个灯泡。',
        lightupHintRemove: '先移除高亮格子里放错的灯泡。',
        lightupHintMark: '将高亮格子标记为空白。',
        tentsTitle: '帐篷与树',
        tentsIntro: '在每棵树旁搭建一顶帐篷，帐篷互不相邻（含对角），并满足行列总数。',
        tentsRules1: '左键点击空地搭建或移除帐篷；右键（或切换到草地模式）标记确定无帐篷的草地。',
        tentsRules2: '每棵树必须与一顶上下左右相邻的帐篷一一配对；任意两顶帐篷不能八方向相邻（含斜角）。',
        tentsRules3: '左侧与顶部的数字分别表示该行和该列应有的帐篷总数。',
        tentsModeA: '帐篷',
        tentsModeB: '草地',
        tentsStat: '帐篷',
        tentsReady: '为每棵树搭配一顶帐篷',
        tentsSub: '左键放帐篷，右键标草地。',
        tentsHintTent: '在高亮格子搭建一顶帐篷。',
        tentsHintRemove: '先移除高亮格子上放错的帐篷。',
        tentsHintGrass: '将高亮格子标记为草地。',
        loopyTitle: '数回',
        loopyIntro: '沿格点连线围成唯一一个闭合回路，使每个数字格周围的边数恰好等于该数字。',
        loopyRules1: '左键点击格点之间的边绘制或擦除回路；右键（或切换到标叉模式）排除不可能连线的边。',
        loopyRules2: '所有线段必须连成唯一一个不交叉、不分叉的完整闭合回路。',
        loopyRules3: '格子里的数字（0–3）表示它周围 4 条边中有几条属于回路。',
        loopyModeA: '连线',
        loopyModeB: '排除',
        loopyStat: '已连边',
        loopyReady: '围成唯一闭合回路',
        loopySub: '左键连边，右键打叉排除。',
        loopyHintLine: '画出高亮显示的这条边。',
        loopyHintRemove: '擦除高亮显示的错误连边。',
        loopyHintCross: '将高亮显示的边打叉排除。',
        bridgesTitle: '数桥',
        bridgesIntro: '在岛屿之间架设水平或垂直的桥梁，满足每座岛的数字且全图连为一体。',
        bridgesRules1: '点击两座同轴岛屿之间的通道（或从一岛拖向另一岛）循环架设 0 / 1 / 2 座桥；右键减少桥梁。',
        bridgesRules2: '桥梁只能水平或垂直架设，不能交叉或穿越其他岛屿，每对岛之间最多架设 2 座桥。',
        bridgesRules3: '每座岛连接的桥总数必须等于岛上数字，且所有岛屿必须通过桥梁连通为一个整体。',
        bridgesModeA: '架桥 +1',
        bridgesModeB: '拆桥 -1',
        bridgesStat: '桥梁',
        bridgesReady: '连通全部岛屿',
        bridgesSub: '点击岛间通道或在岛屿间拖拽架桥。',
        bridgesBlocked: '桥梁不能互相交叉。',
        bridgesDisconnected: '各岛数字已满足，但所有岛屿还必须连通为一个整体。',
        bridgesHintAdd: '将高亮通道调整为 {n} 座桥。',
        bridgesHintRemove: '减少高亮通道上多余的桥梁。',
        towersTitle: '摩天大楼',
        towersIntro: '在每行每列填入 1–N 的楼高，使四周能看到的摩天大楼数量与提示数字一致。',
        towersRules1: '在每行和每列各填入一次 1 至 N，每个数字代表该位置摩天大楼的高度。',
        towersRules2: '棋盘四周的数字表示从该方向往里看能看到的楼栋数——高楼会挡住后面所有更矮的楼。',
        towersRules3: '点选格子后通过下方数字键或键盘 1–N 填数；可切换到「草稿」（快捷键 N）记录候选数。',
        towersModeA: '填数',
        towersModeB: '草稿',
        towersStat: '已填',
        towersReady: '还原四周天际线视野',
        towersSub: '点选格子后输入 1–N，或按 N 切换草稿。',
        towersHintFix: '先修正高亮格子里的错误数字。',
        towersHintPlace: '在高亮格子里填入 {n}。',
        unequalTitle: '不等号',
        unequalIntro: '在每行每列填入不重复的 1–N，并满足相邻格子之间所有的大小不等号。',
        unequalRules1: '每行和每列都必须恰好填入 1 至 N 各一次，不能重复。',
        unequalRules2: '相邻格子之间的不等号（<、>、∧、∨）尖端指向较小的数字。',
        unequalRules3: '点选格子后输入 1–N，可按 N 切换草稿模式标记候选数。',
        unequalModeA: '填数',
        unequalModeB: '草稿',
        unequalStat: '已填',
        unequalReady: '满足全部大小关系',
        unequalSub: '点选格子后输入 1–N，或按 N 切换草稿。',
        unequalHintFix: '先修正高亮格子里的错误数字。',
        unequalHintPlace: '在高亮格子里填入 {n}。',
        calcudokuTitle: '算术数独',
        calcudokuIntro: '在每行每列填入不重复的 1–N，并使每个粗线分区内的数字运算结果等于角标。',
        calcudokuRules1: '每行和每列都必须恰好填入 1 至 N 各一次，数字不重复。',
        calcudokuRules2: '每个粗线分区左上角标有目标值和运算符（+、−、×、÷），分区内所有数字按该运算组合必须等于目标值。',
        calcudokuRules3: '减法与除法仅出现在两格分区中，按大数减/除小数计算，不限位置顺序。',
        calcudokuModeA: '填数',
        calcudokuModeB: '草稿',
        calcudokuStat: '已填',
        calcudokuReady: '解开所有算术分区',
        calcudokuSub: '点选格子后输入 1–N，或按 N 切换草稿。',
        calcudokuHintFix: '先修正高亮格子里的错误数字。',
        calcudokuHintPlace: '在高亮格子里填入 {n}。',
        unrulyTitle: '01 填数',
        unrulyIntro: '在棋盘中填入深浅双色，使每行每列数量相等且任意方向不出现连续三格同色。',
        unrulyRules1: '左键放置/清除深色格，右键（或切换模式）放置/清除浅色格；带圆点的开局格不可更改。',
        unrulyRules2: '每一行和每一列中，深色格与浅色格的数量必须完全相等。',
        unrulyRules3: '横向和纵向均不能出现连续三个相同颜色的格子。',
        unrulyModeA: '深色',
        unrulyModeB: '浅色',
        unrulyStat: '已填',
        unrulyReady: '平衡每行每色且禁止三连',
        unrulySub: '左键填深色，右键填浅色。',
        unrulyHintDark: '将高亮格子填为深色。',
        unrulyHintLight: '将高亮格子填为浅色。',
        mosaicTitle: '马赛克',
        mosaicIntro: '根据格子里的数字涂黑像素，使每个数字等于其周围 3×3 九宫格（含自身）内的黑格总数。',
        mosaicRules1: '左键点击或拖拽涂黑格子；右键（或切换到浅色模式）标记确定留白的浅色格。',
        mosaicRules2: '每个数字（0–9）表示以该格为中心的 3×3 区域（包含自身）里黑格的总数。',
        mosaicRules3: '满足所有数字线索即可拼出完整马赛克。',
        mosaicModeA: '涂黑',
        mosaicModeB: '留白',
        mosaicStat: '线索',
        mosaicReady: '还原每个九宫格的黑格计数',
        mosaicSub: '左键拖拽涂黑，右键标记留白。',
        mosaicHintDark: '将高亮格子涂黑。',
        mosaicHintLight: '将高亮格子标记为留白。',
        rectanglesTitle: '数方',
        rectanglesIntro: '将网格切分为互不重叠的矩形，每个矩形内恰好包含一个数字且面积等于该数字。',
        rectanglesRules1: '在棋盘上按住拖拽框选矩形；右键点击矩形（或切换到擦除模式）可移除该矩形。',
        rectanglesRules2: '所有格子都必须被矩形覆盖，矩形不能重叠，且每个矩形内部恰好包含一个数字。',
        rectanglesRules3: '每个矩形的面积（宽 × 高）必须恰好等于其中的数字。',
        rectanglesModeA: '框选',
        rectanglesModeB: '擦除',
        rectanglesStat: '已覆盖',
        rectanglesReady: '把棋盘切分成对应面积的矩形',
        rectanglesSub: '按住拖拽画矩形，右键删除已有矩形。',
        rectanglesHint: '按高亮区域框出面积为 {n} 的矩形。',
        pearlTitle: '珍珠',
        pearlIntro: '画一条唯一闭合回路穿过全部黑白珍珠，白珠直穿且邻格转弯，黑珠转弯且双臂直行。',
        pearlRules1: '点击相邻两格之间（或在相邻格间按住拖拽）画线或擦线；右键打叉排除连线。',
        pearlRules2: '白珍珠：回路必须笔直穿过白珠，且白珠前后相邻两格中至少有一格发生 90° 转弯。',
        pearlRules3: '黑珍珠：回路必须在黑珠处 90° 转弯，且转弯后的两条边必须各直行至少两格。',
        pearlModeA: '连线',
        pearlModeB: '排除',
        pearlStat: '线段',
        pearlReady: '用单一闭合回路串起所有珍珠',
        pearlSub: '点击或拖拽相邻格中心绘制回路。',
        pearlHintLine: '画出高亮显示的这段连线。',
        pearlHintRemove: '擦除高亮显示的错误连线。',
        islandsTitle: '数墙',
        islandsIntro: '涂黑海墙连成一整片且不出现 2×2 黑块，将棋盘隔成与数字面积相符的白岛。',
        islandsRules1: '左键点击或拖拽涂黑海墙；右键（或切换到白岛模式）给确定属于白岛的格子打点标记。',
        islandsRules2: '每个白格连通块（岛屿）内必须恰好含有一个数字，且该岛屿的格数等于该数字。',
        islandsRules3: '所有黑格必须上下左右连成一整片海洋，且不能出现任何 2×2 的全黑方块。',
        islandsModeA: '黑墙',
        islandsModeB: '白岛',
        islandsStat: '黑墙',
        islandsReady: '用单一连通黑海隔开所有白岛',
        islandsSub: '左键拖拽涂黑墙，右键标记白岛格。',
        islandsDisconnected: '白岛面积已满足，但所有黑墙格必须连成一整片。',
        islandsHintWall: '将高亮格子涂为黑墙。',
        islandsHintIsland: '将高亮格子标记为白岛。',
    },
    'zh-TW': {
        category: '邏輯推理',
        easy: '簡單',
        medium: '中等',
        hard: '困難',
        seed: '種子',
        seedPlaceholder: '例如 NEON42',
        shuffle: '隨機',
        start: '開始挑戰',
        setupTitle: '難度與種子',
        undo: '復原',
        hint: '提示',
        reset: '重置',
        newGame: '新一局',
        pause: '暫停',
        paused: '遊戲已暫停',
        resume: '點擊棋盤繼續',
        progress: '進度',
        won: '通關成功！',
        wonSub: '所有邏輯條件已滿足，用時 {time}。',
        errors: '{n} 處衝突',
        errorsPlural: '{n} 處衝突',
        keys: 'Z 復原 · H 提示 · R 重置 · 空白鍵暫停',
        lightupTitle: '點燈',
        lightupIntro: '在白格放置燈泡照亮整個棋盤，燈泡不能互相照到，並滿足黑牆數字。',
        lightupRules1: '左鍵點擊白格放置或移除燈泡；右鍵（或切換至標記模式）標記確定不放燈泡的格子。',
        lightupRules2: '每個燈泡會沿十字方向照亮直到撞牆。所有白格必須被照亮，且任意兩個燈泡不可互照。',
        lightupRules3: '帶數字（0–4）的黑牆代表其上下左右相鄰四格中應有的燈泡數量。',
        lightupModeA: '燈泡',
        lightupModeB: '標記',
        lightupStat: '已照亮',
        lightupReady: '照亮全部白格',
        lightupSub: '左鍵放燈泡，右鍵做排除標記。',
        lightupHintPlace: '在高亮的白格放置一個燈泡。',
        lightupHintRemove: '先移除高亮格子中放錯的燈泡。',
        lightupHintMark: '將高亮格子標記為空白。',
        tentsTitle: '帳篷與樹',
        tentsIntro: '在每棵樹旁搭起一頂帳篷，帳篷互不相鄰（含對角），並符合行列總數。',
        tentsRules1: '左鍵點擊空地搭建或移除帳篷；右鍵（或切換至草地模式）標記確定無帳篷的草地。',
        tentsRules2: '每棵樹必須與一頂上下左右相鄰的帳篷一對一配對；帳篷之間不可八方向相鄰。',
        tentsRules3: '左側與頂部的數字代表該橫列與直行應有的帳篷數量。',
        tentsModeA: '帳篷',
        tentsModeB: '草地',
        tentsStat: '帳篷',
        tentsReady: '為每棵樹搭配一頂帳篷',
        tentsSub: '左鍵放帳篷，右鍵標草地。',
        tentsHintTent: '在高亮格子搭起一頂帳篷。',
        tentsHintRemove: '先移除高亮格子上放錯的帳篷。',
        tentsHintGrass: '將高亮格子標記為草地。',
        loopyTitle: '數回',
        loopyIntro: '沿格點連線圍成唯一一個閉合迴路，使每個數字格周圍的邊數恰好等於該數字。',
        loopyRules1: '左鍵點擊格點間的邊繪製或擦除迴路；右鍵（或切換至排除模式）標記不可能連線的邊。',
        loopyRules2: '所有線段必須連成唯一一個不交叉、不分岔的完整閉合迴路。',
        loopyRules3: '格子裡的數字（0–3）表示周圍 4 條邊中有幾條屬於迴路。',
        loopyModeA: '連線',
        loopyModeB: '排除',
        loopyStat: '已連邊',
        loopyReady: '圍成唯一閉合迴路',
        loopySub: '左鍵連邊，右鍵打叉排除。',
        loopyHintLine: '畫出高亮顯示的這條邊。',
        loopyHintRemove: '擦除高亮顯示的錯誤連邊。',
        loopyHintCross: '將高亮顯示的邊打叉排除。',
        bridgesTitle: '數橋',
        bridgesIntro: '在島嶼之間架設水平或垂直橋樑，符合每座島的數字並將全圖連成一體。',
        bridgesRules1: '點擊兩座同軸島嶼間的通道（或從一島拖向另一島）循環架設 0 / 1 / 2 座橋；右鍵減少橋樑。',
        bridgesRules2: '橋樑僅可水平或垂直架設，不可交叉或穿越其他島嶼，每對島間最多 2 座橋。',
        bridgesRules3: '每座島連接的橋總數需等於島上數字，且所有島嶼必須連通為單一網路。',
        bridgesModeA: '架橋 +1',
        bridgesModeB: '拆橋 -1',
        bridgesStat: '橋樑',
        bridgesReady: '連通全部島嶼',
        bridgesSub: '點擊島間通道或在島嶼間拖曳架橋。',
        bridgesBlocked: '橋樑不可互相交叉。',
        bridgesDisconnected: '各島數字已滿足，但所有島嶼仍須連通為一體。',
        bridgesHintAdd: '將高亮通道調整為 {n} 座橋。',
        bridgesHintRemove: '減少高亮通道上多餘的橋樑。',
        towersTitle: '摩天大樓',
        towersIntro: '在每列每行填入 1–N 的樓高，使四周能看到的摩天大樓數量與提示數字一致。',
        towersRules1: '每橫列與每直行各填入一次 1 至 N，數字代表該位置大樓的高度。',
        towersRules2: '棋盤四周的數字代表從該方向往裡看可見的樓棟數——高樓會遮住後方較矮的樓。',
        towersRules3: '點選格子後透過下方數字鍵或鍵盤 1–N 填數；可切換至「草稿」（快捷鍵 N）標記候選數。',
        towersModeA: '填數',
        towersModeB: '草稿',
        towersStat: '已填',
        towersReady: '還原四周天際線視野',
        towersSub: '點選格子後輸入 1–N，或按 N 切換草稿。',
        towersHintFix: '先修正高亮格子中的錯誤數字。',
        towersHintPlace: '在高亮格子中填入 {n}。',
        unequalTitle: '不等號',
        unequalIntro: '在每列每行填入不重複的 1–N，並滿足相鄰格子間所有的大小不等號。',
        unequalRules1: '每橫列與每直行都必須恰好填入 1 至 N 各一次。',
        unequalRules2: '相鄰格子之間的不等號（<、>、∧、∨）尖端指向較小的數字。',
        unequalRules3: '點選格子後輸入 1–N，可按 N 切換草稿模式標記候選數。',
        unequalModeA: '填數',
        unequalModeB: '草稿',
        unequalStat: '已填',
        unequalReady: '滿足全部大小關係',
        unequalSub: '點選格子後輸入 1–N，或按 N 切換草稿。',
        unequalHintFix: '先修正高亮格子中的錯誤數字。',
        unequalHintPlace: '在高亮格子中填入 {n}。',
        calcudokuTitle: '算術數獨',
        calcudokuIntro: '在每列每行填入不重複的 1–N，並使每個粗線分區內的數字運算結果等於角標。',
        calcudokuRules1: '每橫列與每直行都必須恰好填入 1 至 N 各一次。',
        calcudokuRules2: '每個粗線分區左上角標有目標值與運算符（+、−、×、÷），分區內數字組合需等於目標值。',
        calcudokuRules3: '減法與除法僅出現在兩格分區中，以大數減/除小數計算，不限順序。',
        calcudokuModeA: '填數',
        calcudokuModeB: '草稿',
        calcudokuStat: '已填',
        calcudokuReady: '解開所有算術分區',
        calcudokuSub: '點選格子後輸入 1–N，或按 N 切換草稿。',
        calcudokuHintFix: '先修正高亮格子中的錯誤數字。',
        calcudokuHintPlace: '在高亮格子中填入 {n}。',
        unrulyTitle: '01 填數',
        unrulyIntro: '在棋盤中填入深淺雙色，使每列每行數量相等且任意方向不可連續三格同色。',
        unrulyRules1: '左鍵放置/清除深色格，右鍵（或切換模式）放置/清除淺色格；帶圓點的初始格不可更動。',
        unrulyRules2: '每一橫列與直行中，深色格與淺色格數量必須相等。',
        unrulyRules3: '橫向與縱向皆不可出現連續三個相同顏色的格子。',
        unrulyModeA: '深色',
        unrulyModeB: '淺色',
        unrulyStat: '已填',
        unrulyReady: '平衡每列每色且禁止三連',
        unrulySub: '左鍵填深色，右鍵填淺色。',
        unrulyHintDark: '將高亮格子填為深色。',
        unrulyHintLight: '將高亮格子填為淺色。',
        mosaicTitle: '馬賽克',
        mosaicIntro: '依數字塗黑像素，使每個數字等於其周圍 3×3 九宮格（含自身）內的黑格總數。',
        mosaicRules1: '左鍵點擊或拖曳塗黑格子；右鍵（或切換至留白模式）標記確定留白的淺色格。',
        mosaicRules2: '每個數字（0–9）代表以該格為中心的 3×3 區域（含自身）內黑格的總數。',
        mosaicRules3: '滿足所有數字線索即可完成整幅馬賽克。',
        mosaicModeA: '塗黑',
        mosaicModeB: '留白',
        mosaicStat: '線索',
        mosaicReady: '還原每個九宮格的黑格計數',
        mosaicSub: '左鍵拖曳塗黑，右鍵標記留白。',
        mosaicHintDark: '將高亮格子塗黑。',
        mosaicHintLight: '將高亮格子標記為留白。',
        rectanglesTitle: '數方',
        rectanglesIntro: '將網格切分為互不重疊的矩形，每個矩形內恰好包含一個數字且面積等於該數字。',
        rectanglesRules1: '在棋盤上按住拖曳框選矩形；右鍵點擊矩形（或切換至擦除模式）可移除該矩形。',
        rectanglesRules2: '所有格子都必須被矩形覆蓋、不可重疊，且每個矩形內部恰好包含一個數字。',
        rectanglesRules3: '每個矩形的面積（寬 × 高）必須恰好等於其中的數字。',
        rectanglesModeA: '框選',
        rectanglesModeB: '擦除',
        rectanglesStat: '已覆蓋',
        rectanglesReady: '把棋盤切分成對應面積的矩形',
        rectanglesSub: '按住拖曳畫矩形，右鍵刪除已有矩形。',
        rectanglesHint: '依高亮區域框出面積為 {n} 的矩形。',
        pearlTitle: '珍珠',
        pearlIntro: '畫一條唯一閉合迴路穿過全部黑白珍珠，白珠直穿且鄰格轉彎，黑珠轉彎且雙臂直行。',
        pearlRules1: '點擊相鄰兩格之間（或在相鄰格間按住拖曳）畫線或擦線；右鍵打叉排除連線。',
        pearlRules2: '白珍珠：迴路必須筆直穿過白珠，且白珠前後相鄰兩格中至少有一格發生 90° 轉彎。',
        pearlRules3: '黑珍珠：迴路必須在黑珠處 90° 轉彎，且轉彎後的兩條邊必須各直行至少兩格。',
        pearlModeA: '連線',
        pearlModeB: '排除',
        pearlStat: '線段',
        pearlReady: '用單一閉合迴路串起所有珍珠',
        pearlSub: '點擊或拖曳相鄰格中心繪製迴路。',
        pearlHintLine: '畫出高亮顯示的這段連線。',
        pearlHintRemove: '擦除高亮顯示的錯誤連線。',
        islandsTitle: '數牆',
        islandsIntro: '塗黑海牆連成一整片且不出現 2×2 黑塊，將棋盤隔成與數字面積相符的白島。',
        islandsRules1: '左鍵點擊或拖曳塗黑海牆；右鍵（或切換至白島模式）標記確定屬於白島的格子。',
        islandsRules2: '每個白格連通塊（島嶼）內必須恰好含有一個數字，且該島嶼的格數等於該數字。',
        islandsRules3: '所有黑格必須上下左右連成一整片海洋，且不能出現任何 2×2 的全黑方塊。',
        islandsModeA: '黑牆',
        islandsModeB: '白島',
        islandsStat: '黑牆',
        islandsReady: '用單一連通黑海隔開所有白島',
        islandsSub: '左鍵拖曳塗黑牆，右鍵標記白島格。',
        islandsDisconnected: '白島面積已滿足，但所有黑牆格必須連成一整片。',
        islandsHintWall: '將高亮格子塗為黑牆。',
        islandsHintIsland: '將高亮格子標記為白島。',
    },
    ja: {
        category: 'ロジックパズル',
        easy: '初級',
        medium: '中級',
        hard: '上級',
        seed: 'シード',
        seedPlaceholder: '例: NEON42',
        shuffle: 'ランダム',
        start: '開始する',
        setupTitle: '難易度とシード',
        undo: '戻す',
        hint: 'ヒント',
        reset: 'リセット',
        newGame: '新しい問題',
        pause: '一時停止',
        paused: '一時停止中',
        resume: '盤面をタップして再開',
        progress: '進捗',
        won: 'クリア！',
        wonSub: 'すべての条件を満たしました（{time}）。',
        errors: '矛盾 {n} 件',
        errorsPlural: '矛盾 {n} 件',
        keys: 'Z 戻す · H ヒント · R リセット · Space 一時停止',
        lightupTitle: 'ライトアップ',
        lightupIntro: '白マスに電球を置いて盤面全体を照らし、黒マスの数字を満たしましょう。',
        lightupRules1: '左クリックで電球を設置・撤去。右クリック（またはマークモード）で電球を置かない目印を付けます。',
        lightupRules2: '電球は上下左右の壁まで照らします。すべての白マスを照らし、電球同士が照らし合わないようにしてください。',
        lightupRules3: '数字（0–4）付きの黒マスは、上下左右に隣接する電球の個数を示します。',
        lightupModeA: '電球',
        lightupModeB: 'マーク',
        lightupStat: '照明',
        lightupReady: 'すべての白マスを照らそう',
        lightupSub: '左クリックで電球、右クリックで目印。',
        lightupHintPlace: 'ハイライトされたマスに電球を置きましょう。',
        lightupHintRemove: 'ハイライトされた誤った電球を外しましょう。',
        lightupHintMark: 'ハイライトされたマスに目印を付けましょう。',
        tentsTitle: 'テントと木',
        tentsIntro: '各木の隣にテントを1つずつ配置し、テント同士が接しないように行列の数を合わせましょう。',
        tentsRules1: '左クリックでテントを設置・撤去。右クリック（または草モード）で空マスに目印を付けます。',
        tentsRules2: 'すべての木は上下左右に隣接するテントと1対1で組になります。テント同士は斜めを含め接してはいけません。',
        tentsRules3: '左と上の数字は、その行・列に入るテントの個数を示します。',
        tentsModeA: 'テント',
        tentsModeB: '草地',
        tentsStat: 'テント',
        tentsReady: 'すべての木にテントを配置しよう',
        tentsSub: '左クリックでテント、右クリックで草地マーク。',
        tentsHintTent: 'ハイライトされたマスにテントを置きましょう。',
        tentsHintRemove: 'ハイライトされた誤ったテントを外しましょう。',
        tentsHintGrass: 'ハイライトされたマスを草地にマークしましょう。',
        loopyTitle: 'ルーピー',
        loopyIntro: '点と点を線でつなぎ、数字マスの辺の数を満たす1つの閉じたループを作りましょう。',
        loopyRules1: '左クリックで辺に線を引く・消す。右クリック（または×モード）で線を引かない辺をマークします。',
        loopyRules2: '線は枝分かれや交差のない、ただ1つの大きな輪にする必要があります。',
        loopyRules3: 'マスの数字（0–3）は、周囲4辺のうちループに含まれる辺の数を示します。',
        loopyModeA: '線',
        loopyModeB: '×マーク',
        loopyStat: '線数',
        loopyReady: '1つの閉じたループを作ろう',
        loopySub: '左クリックで線、右クリックで×マーク。',
        loopyHintLine: 'ハイライトされた辺に線を引きましょう。',
        loopyHintRemove: 'ハイライトされた誤った線を消しましょう。',
        loopyHintCross: 'ハイライトされた辺に×を付けましょう。',
        bridgesTitle: 'ブリッジ',
        bridgesIntro: '島同士を縦横の橋でつなぎ、すべての島の数字を満たして全体を1つにつなげましょう。',
        bridgesRules1: '島の間をクリック（または島から島へドラッグ）して橋を 0 / 1 / 2 本に切り替え。右クリックで減らします。',
        bridgesRules2: '橋は縦横のみで交差や島をまたぐことはできず、同じ島の組には最大2本まで架けられます。',
        bridgesRules3: '各島の橋の合計を数字と一致させ、すべての島を1つのネットワークにつなげてください。',
        bridgesModeA: '橋 +1',
        bridgesModeB: '橋 -1',
        bridgesStat: '橋数',
        bridgesReady: 'すべての島を1つにつなごう',
        bridgesSub: '島の間をクリックまたはドラッグして橋を架けます。',
        bridgesBlocked: '橋同士は交差できません。',
        bridgesDisconnected: '数字は合っていますが、すべての島が1つにつながっていません。',
        bridgesHintAdd: 'ハイライトされた区間の橋を {n} 本に調整しましょう。',
        bridgesHintRemove: 'ハイライトされた区間の余分な橋を外しましょう。',
        towersTitle: 'ビルディング',
        towersIntro: '各行・各列に 1–N の高さを入れ、外周の数字と同じ棟数が見えるように配置しましょう。',
        towersRules1: '各行・各列に 1 から N までの数字（ビルの高さ）を重複なく入れます。',
        towersRules2: '外周の数字はその方向から見たときに見えるビルの棟数を示します。高いビルの後ろの低いビルは隠れます。',
        towersRules3: 'マスを選択してキーパッドまたは 1–N キーで入力。メモ（N）で候補を書き込めます。',
        towersModeA: '入力',
        towersModeB: 'メモ',
        towersStat: '入力済',
        towersReady: '全方向の視界を合わせよう',
        towersSub: 'マスを選んで 1–N を入力、N でメモ切替。',
        towersHintFix: 'ハイライトされたマスの誤った数字を修正しましょう。',
        towersHintPlace: 'ハイライトされたマスに {n} を入れましょう。',
        unequalTitle: '不等号パズル',
        unequalIntro: '各行・各列に 1–N を入れ、隣り合うマス間のすべての不等号を満たしましょう。',
        unequalRules1: '各行・各列に 1 から N までの数字を重複なく入れます。',
        unequalRules2: '隣り合うマス間の不等号（<, >, ∧, ∨）は小さい数字の方を指します。',
        unequalRules3: 'マスを選択して 1–N を入力。メモ（N）で候補を書き込めます。',
        unequalModeA: '入力',
        unequalModeB: 'メモ',
        unequalStat: '入力済',
        unequalReady: 'すべての不等号を満たそう',
        unequalSub: 'マスを選んで 1–N を入力、N でメモ切替。',
        unequalHintFix: 'ハイライトされたマスの誤った数字を修正しましょう。',
        unequalHintPlace: 'ハイライトされたマスに {n} を入れましょう。',
        calcudokuTitle: '計算数独',
        calcudokuIntro: '各行・各列に 1–N を入れ、太線ブロックごとの計算結果を目標値に合わせましょう。',
        calcudokuRules1: '各行・各列に 1 から N までの数字を重複なく入れます。',
        calcudokuRules2: '太線ブロック左上の目標値と演算記号（+, −, ×, ÷）に合うように数字を入れます。',
        calcudokuRules3: '引き算と割り算は2マスブロックのみで、大きい数から小さい数を引いた（割った）結果となります。',
        calcudokuModeA: '入力',
        calcudokuModeB: 'メモ',
        calcudokuStat: '入力済',
        calcudokuReady: 'すべての計算ブロックを解こう',
        calcudokuSub: 'マスを選んで 1–N を入力、N でメモ切替。',
        calcudokuHintFix: 'ハイライトされたマスの誤った数字を修正しましょう。',
        calcudokuHintPlace: 'ハイライトされたマスに {n} を入れましょう。',
        unrulyTitle: '01 パズル',
        unrulyIntro: '各行・各列で濃淡の数が等しく、同じ色が3つ連続しないように盤面を埋めましょう。',
        unrulyRules1: '左クリックで濃色、右クリック（またはモード切替）で淡色を配置。点付きのマスは固定です。',
        unrulyRules2: 'すべての行と列で、濃色と淡色のマス数がちょうど同じになる必要があります。',
        unrulyRules3: '縦横いずれの方向にも同じ色が3マス以上連続してはいけません。',
        unrulyModeA: '濃色',
        unrulyModeB: '淡色',
        unrulyStat: '入力済',
        unrulyReady: '各行列を均等に・3連続禁止',
        unrulySub: '左クリックで濃色、右クリックで淡色。',
        unrulyHintDark: 'ハイライトされたマスに濃色を置きましょう。',
        unrulyHintLight: 'ハイライトされたマスに淡色を置きましょう。',
        mosaicTitle: 'モザイク',
        mosaicIntro: '数字が周囲 3×3（自身を含む）の黒マス数と一致するようにマスを塗りましょう。',
        mosaicRules1: '左クリック・ドラッグで黒塗り、右クリック（または白モード）で白確定の目印を付けます。',
        mosaicRules2: '数字（0–9）はそのマスを中心とする 3×3 範囲内の黒マスの合計数を示します。',
        mosaicRules3: 'すべての数字条件を満たせばクリアです。',
        mosaicModeA: '黒塗り',
        mosaicModeB: '白マーク',
        mosaicStat: '手がかり',
        mosaicReady: '3×3 の黒マス数をすべて合わせよう',
        mosaicSub: '左ドラッグで黒塗り、右クリックで白マーク。',
        mosaicHintDark: 'ハイライトされたマスを黒く塗りましょう。',
        mosaicHintLight: 'ハイライトされたマスを白くマークしましょう。',
        rectanglesTitle: '四角に切れ',
        rectanglesIntro: '各長方形に数字が1つだけ入り、面積がその数字と一致するように盤面を分割しましょう。',
        rectanglesRules1: '盤面をドラッグして長方形を作成。右クリック（または消去モード）で長方形を削除できます。',
        rectanglesRules2: 'すべてのマスを重ならない長方形で覆い、各長方形に数字が1つだけ入るようにします。',
        rectanglesRules3: '長方形の面積（縦 × 横）は中の数字と一致する必要があります。',
        rectanglesModeA: '描く',
        rectanglesModeB: '消す',
        rectanglesStat: '分割済',
        rectanglesReady: '数字と同じ面積の長方形に分けよう',
        rectanglesSub: 'ドラッグで長方形を作成、右クリックで削除。',
        rectanglesHint: 'ハイライト範囲に面積 {n} の長方形を作りましょう。',
        pearlTitle: 'パール',
        pearlIntro: '白丸は直進して前後で曲がり、黒丸は曲がって2マス直進する1つの閉じたループを描きましょう。',
        pearlRules1: '隣り合うマスの間をクリック（またはドラッグ）して線を引き、右クリックで×印を付けます。',
        pearlRules2: '白パールは直進で通過し、直前または直後のマスで必ず 90° 曲がる必要があります。',
        pearlRules3: '黒パールは必ず 90° 曲がり、出た先の2辺はそれぞれ少なくとも2マス直進する必要があります。',
        pearlModeA: '線',
        pearlModeB: '×マーク',
        pearlStat: '線数',
        pearlReady: 'すべてのパールを1つの輪でつなごう',
        pearlSub: '隣接マスをクリックまたはドラッグして線を引きます。',
        pearlHintLine: 'ハイライトされた区間を線でつなぎましょう。',
        pearlHintRemove: 'ハイライトされた誤った線を消しましょう。',
        islandsTitle: 'ぬりかべ',
        islandsIntro: '2×2 の黒塊を作らず黒マスを1つにつなぎ、数字と同じ面積の白い島を作りましょう。',
        islandsRules1: '左クリック・ドラッグで黒壁を塗り、右クリック（または島モード）で白マスの点を打ちます。',
        islandsRules2: '各白い島には数字が1つだけ入り、島のマス数がその数字と一致する必要があります。',
        islandsRules3: 'すべての黒マスは上下左右に1つにつながり、2×2 の黒塊を作ってはいけません。',
        islandsModeA: '黒壁',
        islandsModeB: '白島',
        islandsStat: '黒壁',
        islandsReady: '1つの黒い海で白い島を分けよう',
        islandsSub: '左ドラッグで黒壁、右クリックで白島マーク。',
        islandsDisconnected: '島は揃いましたが、すべての黒壁が1つにつながっていません。',
        islandsHintWall: 'ハイライトされたマスを黒壁に塗りましょう。',
        islandsHintIsland: 'ハイライトされたマスを白島にマークしましょう。',
    },
};
function get(selector) {
    const element = document.querySelector(selector);
    if (!element)
        throw new Error('Missing element ' + selector);
    return element;
}
const button = (id) => get('#' + id);
function read(key) {
    try {
        return JSON.parse(localStorage.getItem('mountain.' + key) ?? 'null');
    }
    catch {
        return null;
    }
}
function save(key, value) {
    try {
        localStorage.setItem('mountain.' + key, JSON.stringify(value));
    }
    catch {
        get('#notice').hidden = false;
        get('#notice').textContent = t.storage;
    }
}
const prefs = read('settings');
let language = isObject(prefs) ? locales.find(x => x === prefs.language) ?? 'auto' : 'auto';
const themePrefs = parseThemePrefs(prefs);
let sound = isObject(prefs) && prefs.sound === true;
let vibration = isObject(prefs) && prefs.vibration === true;
function saveSettings() {
    save('settings', {
        mode: themePrefs.mode,
        light: themePrefs.light,
        dark: themePrefs.dark,
        custom: themePrefs.custom,
        language,
        sound,
        vibration,
    });
}
let t = messages.en;
let audio;
function buzz(pattern) {
    if (!vibration || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function')
        return;
    try {
        navigator.vibrate(pattern);
    }
    catch { }
}
function vibrationPattern(frequency) {
    if (frequency >= 800)
        return [24, 40, 24, 40, 56];
    if (frequency < 220)
        return [45, 45, 65];
    return frequency < 400 ? 12 : 16;
}
function tone(frequency, delay = 0) {
    buzz(vibrationPattern(frequency));
    if (!sound || !window.AudioContext)
        return;
    audio ??= new AudioContext();
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator(), volume = audio.createGain();
    osc.frequency.value = frequency;
    volume.gain.setValueAtTime(.045, start);
    volume.gain.exponentialRampToValueAtTime(.0001, start + .24);
    osc.connect(volume).connect(audio.destination);
    osc.start(start);
    osc.stop(start + .25);
}
function label(id, value) {
    const el = get('#' + id);
    el.title = value;
    el.setAttribute('aria-label', value);
}
function renderSound() {
    get('#audio use').setAttribute('href', sound ? '#volume' : '#mute');
    button('audio').classList.toggle('muted', !sound);
    label('audio', (sound ? t.soundOff : t.soundOn) + ' (M)');
}
function toggleSound() {
    sound = !sound;
    if (!sound) {
        // Closing the context silences both active and scheduled notes.
        void audio?.close();
        audio = undefined;
    }
    else
        tone(660);
    saveSettings();
    renderSound();
}
function toggleVibration() {
    vibration = !vibration;
    if (vibration)
        buzz(18);
    else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
            navigator.vibrate(0);
        }
        catch { }
    }
    saveSettings();
}
button('audio').onclick = toggleSound;
document.addEventListener('keydown', event => {
    if (event.key.toLowerCase() !== 'm' || event.repeat || event.isComposing ||
        event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented)
        return;
    if (event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.matches('input, textarea, select')))
        return;
    event.preventDefault();
    toggleSound();
});
const dialog = get('dialog');
const content = get('#content');
function closeModal() {
    dialog.close();
    document.body.classList.remove('cover');
}
function modal(title, cover = false) {
    document.body.classList.toggle('cover', cover);
    get('#heading').textContent = title;
    content.replaceChildren();
    if (!dialog.open)
        dialog.showModal();
}
function paragraph(text) {
    const p = document.createElement('p');
    p.textContent = text;
    content.append(p);
}
function action(text, handler, active) {
    const el = document.createElement('button');
    el.textContent = text;
    el.className = active === undefined ? 'primary' : 'choice';
    if (active !== undefined)
        el.setAttribute('aria-pressed', String(active));
    if (active)
        el.insertAdjacentHTML('beforeend', '<svg><use href="#check"/></svg>');
    el.onclick = handler;
    content.append(el);
    return el;
}
button('close').onclick = closeModal;
dialog.oncancel = e => { e.preventDefault(); closeModal(); };
dialog.onclick = e => {
    const box = dialog.getBoundingClientRect();
    if (e.target === dialog && (e.clientX < box.left || e.clientX > box.right ||
        e.clientY < box.top || e.clientY > box.bottom))
        closeModal();
};
const bundleFactories = new Map();
function registerBundle(name, factory) {
    bundleFactories.set(name, factory);
}
const loadedStyles = new Map();
function loadStyle(href) {
    const existing = loadedStyles.get(href);
    if (existing)
        return existing;
    if (document.querySelector(`link[rel="stylesheet"][href="${href}"]`)) {
        const done = Promise.resolve();
        loadedStyles.set(href, done);
        return done;
    }
    const promise = new Promise((resolve, reject) => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        link.onload = () => resolve();
        link.onerror = () => {
            loadedStyles.delete(href);
            link.remove();
            reject(new Error('Failed to load stylesheet ' + href));
        };
        document.head.append(link);
    });
    loadedStyles.set(href, promise);
    return promise;
}
const loadedScripts = new Map();
function loadScript(src) {
    const existing = loadedScripts.get(src);
    if (existing)
        return existing;
    const promise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.async = false;
        script.onload = () => resolve();
        script.onerror = () => {
            loadedScripts.delete(src);
            script.remove();
            reject(new Error('Failed to load script ' + src));
        };
        document.head.append(script);
    });
    loadedScripts.set(src, promise);
    return promise;
}
function launch(entries) {
    let current;
    let currentEntry;
    let routeToken = 0;
    let activeCategory = 'all';
    const loadedGames = new Map();
    const bundlePromises = new Map();
    const lobby = get('#lobby');
    const allViews = new Set(entries.map(e => e.view));
    function categoryLabel(cat) {
        switch (cat) {
            case 'all': return t.catAll;
            case 'numbers': return t.catNumbers;
            case 'mines': return t.catMines;
            case 'shading': return t.catShading;
            case 'loops': return t.catLoops;
        }
    }
    function activeLocale() {
        return language === 'auto' ? detectLanguage(navigator.languages) : language;
    }
    async function ensureEntryLoaded(entry) {
        const cached = loadedGames.get(entry.id);
        if (cached)
            return cached;
        let pending = bundlePromises.get(entry.bundle);
        if (!pending) {
            pending = (async () => {
                await Promise.all(entry.styles.map(loadStyle));
                if (!bundleFactories.has(entry.bundle)) {
                    for (const src of entry.scripts)
                        await loadScript(src);
                }
                const factory = bundleFactories.get(entry.bundle);
                if (!factory)
                    throw new Error('Missing bundle factory ' + entry.bundle);
                for (const game of factory()) {
                    loadedGames.set(game.id, game);
                }
            })().catch(err => {
                bundlePromises.delete(entry.bundle);
                throw err;
            });
            bundlePromises.set(entry.bundle, pending);
        }
        await pending;
        const game = loadedGames.get(entry.id);
        if (!game)
            throw new Error('Game not registered in bundle: ' + entry.id);
        return game;
    }
    function listGames() {
        const locale = activeLocale();
        lobby.replaceChildren();
        const tabs = document.createElement('div');
        tabs.className = 'lobby-tabs';
        tabs.setAttribute('role', 'tablist');
        for (const cat of GAME_CATEGORIES) {
            const count = filterCatalog(entries, cat).length;
            if (cat !== 'all' && count === 0)
                continue;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'lobby-tab';
            btn.setAttribute('role', 'tab');
            btn.setAttribute('aria-selected', String(activeCategory === cat));
            const labelSpan = document.createElement('span');
            labelSpan.textContent = categoryLabel(cat);
            const badge = document.createElement('small');
            badge.textContent = String(count);
            btn.append(labelSpan, badge);
            btn.onclick = () => {
                if (activeCategory === cat)
                    return;
                activeCategory = cat;
                listGames();
            };
            tabs.append(btn);
        }
        lobby.append(tabs);
        const filtered = filterCatalog(entries, activeCategory);
        const grid = document.createElement('div');
        grid.className = 'lobby-grid';
        for (const entry of filtered) {
            const loaded = loadedGames.get(entry.id);
            const titleText = loaded ? loaded.title() : entry.titles[locale];
            const isResumable = loaded ? loaded.resumable() : entry.resumable();
            const card = document.createElement('article');
            card.className = 'feature panel';
            const copy = document.createElement('div');
            copy.className = 'copy';
            const h2 = document.createElement('h2');
            h2.textContent = titleText;
            const link = document.createElement('a');
            link.className = 'play';
            link.href = '#' + entry.id;
            link.textContent = isResumable ? t.resume : t.play;
            link.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>');
            copy.append(h2, link);
            const art = document.createElement('a');
            art.className = 'art';
            art.href = link.href;
            art.setAttribute('aria-label', titleText);
            art.tabIndex = -1;
            art.append(loaded ? loaded.preview() : entry.preview());
            card.append(copy, art);
            grid.append(card);
        }
        lobby.append(grid);
    }
    const colorScheme = window.matchMedia?.('(prefers-color-scheme: dark)');
    const systemDark = () => !!colorScheme?.matches;
    const activeMode = () => resolveThemeMode(themePrefs.mode, systemDark(), themePrefs.custom);
    function syncTheme() { applyTheme(themePrefs, systemDark()); }
    function colorName(color) {
        return isPaletteId(color) ? t[color] : color.toUpperCase();
    }
    function themeSummary() {
        if (themePrefs.mode === 'custom')
            return t.modeCustom;
        const modeLabel = themePrefs.mode === 'auto' ? t.modeAuto : themePrefs.mode === 'light' ? t.modeLight : t.modeDark;
        return modeLabel + ' · ' + colorName(themePrefs[activeMode()]);
    }
    function render() {
        const locale = activeLocale();
        t = messages[locale];
        document.documentElement.lang = locale;
        syncTheme();
        const title = current ? current.title() : currentEntry ? currentEntry.titles[locale] : t.brand;
        document.title = title;
        get('#brand').textContent = current ? current.title() : currentEntry ? currentEntry.titles[locale] : '';
        get('#language span').textContent = languages[locale];
        renderSound();
        label('language', t.language);
        label('theme', t.theme);
        label('close', t.close);
        label('back', t.home);
        label('help', t.help);
        label('settings', t.settings);
        renderUpdateBanner();
        const inGame = !!(current || currentEntry);
        button('help').hidden = !current;
        get('#back').hidden = !inGame;
        button('language').hidden = inGame;
        lobby.hidden = inGame;
        if (current)
            current.render();
        else if (!currentEntry)
            listGames();
    }
    function hideAllViews() {
        for (const id of allViews)
            get('#' + id).hidden = true;
    }
    function route() {
        const token = ++routeToken;
        closeModal();
        current?.leave();
        current = undefined;
        const hashId = location.hash.slice(1);
        const entry = entries.find(e => e.id === hashId);
        currentEntry = entry;
        const notice = get('#notice');
        if (!entry) {
            notice.hidden = true;
            hideAllViews();
            render();
            window.scrollTo(0, 0);
            return;
        }
        const cached = loadedGames.get(entry.id);
        if (cached) {
            notice.hidden = true;
            current = cached;
            const view = cached.view ?? cached.id;
            for (const id of allViews)
                get('#' + id).hidden = id !== view;
            render();
            window.scrollTo(0, 0);
            return;
        }
        hideAllViews();
        render();
        notice.textContent = t.loadingGame;
        notice.hidden = false;
        void ensureEntryLoaded(entry).then(game => {
            if (token !== routeToken)
                return;
            notice.hidden = true;
            current = game;
            const view = game.view ?? game.id;
            for (const id of allViews)
                get('#' + id).hidden = id !== view;
            render();
            window.scrollTo(0, 0);
        }).catch(() => {
            if (token !== routeToken)
                return;
            currentEntry = undefined;
            hideAllViews();
            render();
            notice.textContent = t.loadFailed;
            notice.hidden = false;
        });
    }
    function preferences() {
        saveSettings();
        closeModal();
        render();
    }
    function openLanguage() {
        modal(t.language);
        for (const lang of ['auto', ...locales]) {
            action(lang === 'auto' ? t.auto : languages[lang], () => { language = lang; preferences(); }, language === lang);
        }
    }
    function openTheme() {
        modal(t.theme);
        let editing = themePrefs.mode === 'light' ? 'light'
            : themePrefs.mode === 'dark' ? 'dark'
                : activeMode();
        const panel = document.createElement('div');
        panel.className = 'theme-panel';
        content.append(panel);
        function createPreview(labelText, badgeText) {
            const preview = document.createElement('div');
            preview.className = 'theme-preview';
            const card = document.createElement('div');
            card.className = 'theme-preview-card';
            const cells = document.createElement('div');
            cells.className = 'theme-preview-cells';
            const c1 = document.createElement('span');
            c1.textContent = '5';
            const c2 = document.createElement('span');
            c2.textContent = '9';
            const c3 = document.createElement('span');
            c3.textContent = '3';
            cells.append(c1, c2, c3);
            const pvLabel = document.createElement('span');
            pvLabel.textContent = labelText;
            card.append(cells, pvLabel);
            const pvBtn = document.createElement('span');
            pvBtn.className = 'theme-preview-btn';
            pvBtn.textContent = badgeText;
            preview.append(card, pvBtn);
            function applyPreview(tk, nextBadge) {
                preview.style.setProperty('--pv-bg', tk['--bg']);
                preview.style.setProperty('--pv-surface', tk['--surface']);
                preview.style.setProperty('--pv-border', tk['--border']);
                preview.style.setProperty('--pv-ink', tk['--ink']);
                preview.style.setProperty('--pv-deep', tk['--deep']);
                c1.style.background = tk['--wash'];
                c1.style.color = tk['--ink'];
                c2.style.background = tk['--selected'];
                c2.style.color = tk['--entry'];
                c2.style.boxShadow = 'inset 0 0 0 1.5px ' + tk['--accent'];
                c3.style.background = tk['--match'];
                c3.style.color = tk['--ink'];
                if (nextBadge !== undefined)
                    pvBtn.textContent = nextBadge;
            }
            return { preview, applyPreview };
        }
        function renderThemeDialog() {
            panel.replaceChildren();
            // 1. Appearance mode selector
            const modeSection = document.createElement('div');
            modeSection.className = 'theme-section';
            const modeTitle = document.createElement('div');
            modeTitle.className = 'theme-label';
            modeTitle.textContent = t.appearance;
            const modes = document.createElement('div');
            modes.className = 'theme-modes';
            const modeItems = [
                ['auto', t.modeAuto],
                ['light', t.modeLight],
                ['dark', t.modeDark],
                ['custom', t.modeCustom],
            ];
            for (const [m, text] of modeItems) {
                const el = document.createElement('button');
                el.textContent = text;
                el.setAttribute('aria-pressed', String(themePrefs.mode === m));
                el.onclick = () => {
                    themePrefs.mode = m;
                    if (m === 'light' || m === 'dark')
                        editing = m;
                    else if (m === 'auto')
                        editing = systemDark() ? 'dark' : 'light';
                    saveSettings();
                    syncTheme();
                    renderThemeDialog();
                };
                modes.append(el);
            }
            modeSection.append(modeTitle, modes);
            // 2a. Custom multi-color editor
            if (themePrefs.mode === 'custom') {
                const customSection = document.createElement('div');
                customSection.className = 'theme-section';
                const header = document.createElement('div');
                header.className = 'theme-label-row';
                const heading = document.createElement('span');
                heading.className = 'theme-label';
                heading.textContent = t.modeCustom;
                const resetBtn = document.createElement('button');
                resetBtn.className = 'theme-reset';
                resetBtn.textContent = t.resetColors;
                resetBtn.onclick = () => {
                    themePrefs.custom = { ...defaultCustomColors };
                    saveSettings();
                    syncTheme();
                    renderThemeDialog();
                };
                header.append(heading, resetBtn);
                const { preview, applyPreview } = createPreview(t.modeCustom, t.theme);
                const grid = document.createElement('div');
                grid.className = 'custom-color-grid';
                const customFields = [
                    ['bg', t.customBg],
                    ['surface', t.customSurface],
                    ['ink', t.customInk],
                    ['accent', t.customAccent],
                    ['selected', t.customSelected],
                    ['grid', t.customGrid],
                ];
                for (const [key, labelText] of customFields) {
                    const item = document.createElement('label');
                    item.className = 'custom-color-item';
                    const chip = document.createElement('span');
                    chip.className = 'custom-color-chip';
                    chip.style.background = themePrefs.custom[key];
                    const meta = document.createElement('span');
                    meta.className = 'custom-color-meta';
                    const name = document.createElement('b');
                    name.textContent = labelText;
                    const hex = document.createElement('small');
                    hex.textContent = themePrefs.custom[key].toUpperCase();
                    meta.append(name, hex);
                    const input = document.createElement('input');
                    input.type = 'color';
                    input.value = themePrefs.custom[key];
                    input.setAttribute('aria-label', labelText);
                    input.oninput = () => {
                        const next = input.value.toLowerCase();
                        themePrefs.custom[key] = next;
                        chip.style.background = next;
                        hex.textContent = next.toUpperCase();
                        saveSettings();
                        syncTheme();
                        applyPreview(customTokens(themePrefs.custom));
                    };
                    item.append(chip, meta, input);
                    grid.append(item);
                }
                applyPreview(customTokens(themePrefs.custom));
                customSection.append(header, grid, preview);
                panel.append(modeSection, customSection);
                return;
            }
            // 2b. Default palette picker (auto: Light/Dark tabs; light/dark: single Default color header)
            const colorSection = document.createElement('div');
            colorSection.className = 'theme-section';
            let activeDot = null;
            if (themePrefs.mode === 'auto') {
                const tabs = document.createElement('div');
                tabs.className = 'theme-tabs';
                for (const target of ['light', 'dark']) {
                    const tab = document.createElement('button');
                    tab.setAttribute('aria-pressed', String(editing === target));
                    const dot = document.createElement('span');
                    dot.className = 'theme-dot';
                    dot.style.background = resolveColorHex(themePrefs[target]);
                    if (editing === target)
                        activeDot = dot;
                    tab.append(dot, target === 'light' ? t.lightDefault : t.darkDefault);
                    tab.onclick = () => {
                        editing = target;
                        renderThemeDialog();
                    };
                    tabs.append(tab);
                }
                colorSection.append(tabs);
            }
            else {
                editing = themePrefs.mode;
                const header = document.createElement('div');
                header.className = 'theme-label-row';
                const title = document.createElement('span');
                title.className = 'theme-label theme-label-with-dot';
                const dot = document.createElement('span');
                dot.className = 'theme-dot';
                dot.style.background = resolveColorHex(themePrefs[editing]);
                activeDot = dot;
                title.append(dot, t.defaultColor);
                header.append(title);
                colorSection.append(header);
            }
            const grid = document.createElement('div');
            grid.className = 'palette-grid';
            const currentColor = themePrefs[editing];
            for (const id of paletteIds) {
                const selected = currentColor === id;
                const item = document.createElement('button');
                item.className = 'palette-item';
                item.setAttribute('aria-pressed', String(selected));
                const swatch = document.createElement('span');
                swatch.className = 'palette-swatch';
                swatch.style.background = paletteHex[id];
                if (selected)
                    swatch.innerHTML = '<svg><use href="#check"/></svg>';
                const name = document.createElement('span');
                name.textContent = t[id];
                item.append(swatch, name);
                item.onclick = () => {
                    themePrefs[editing] = id;
                    saveSettings();
                    syncTheme();
                    renderThemeDialog();
                };
                grid.append(item);
            }
            // Custom single-accent color picker item
            const isCustom = !isPaletteId(currentColor);
            const customItem = document.createElement('button');
            customItem.className = 'palette-item palette-custom';
            customItem.setAttribute('aria-pressed', String(isCustom));
            const customSwatch = document.createElement('span');
            customSwatch.className = isCustom ? 'palette-swatch' : 'palette-swatch rainbow';
            if (isCustom) {
                customSwatch.style.background = resolveColorHex(currentColor);
                customSwatch.innerHTML = '<svg><use href="#check"/></svg>';
            }
            const customLabel = document.createElement('span');
            customLabel.textContent = isCustom ? currentColor.toUpperCase() : t.customColor;
            const picker = document.createElement('input');
            picker.type = 'color';
            picker.value = resolveColorHex(currentColor);
            picker.setAttribute('aria-label', t.customColor);
            const previewLabel = themePrefs.mode === 'auto'
                ? (editing === 'light' ? t.lightDefault : t.darkDefault)
                : t.defaultColor;
            const { preview, applyPreview } = createPreview(previewLabel, colorName(themePrefs[editing]));
            picker.oninput = () => {
                themePrefs[editing] = picker.value.toLowerCase();
                saveSettings();
                syncTheme();
                customItem.setAttribute('aria-pressed', 'true');
                customSwatch.className = 'palette-swatch';
                customSwatch.style.background = picker.value;
                customSwatch.innerHTML = '<svg><use href="#check"/></svg>';
                customLabel.textContent = picker.value.toUpperCase();
                for (const el of grid.querySelectorAll('.palette-item:not(.palette-custom)')) {
                    el.setAttribute('aria-pressed', 'false');
                    el.querySelector('.palette-swatch')?.replaceChildren();
                }
                if (activeDot)
                    activeDot.style.background = picker.value;
                applyPreview(paletteTokens(themePrefs[editing], editing), colorName(themePrefs[editing]));
            };
            customItem.append(customSwatch, customLabel, picker);
            grid.append(customItem);
            applyPreview(paletteTokens(themePrefs[editing], editing), colorName(themePrefs[editing]));
            colorSection.append(grid, preview);
            panel.append(modeSection, colorSection);
        }
        renderThemeDialog();
    }
    function openSettings() {
        modal(t.settings);
        if (current?.settings) {
            current.settings(content);
            const divider = document.createElement('hr');
            divider.className = 'settings-divider';
            content.append(divider);
        }
        const menu = document.createElement('div');
        menu.className = 'settings-menu';
        function item(icon, text, handler, detail) {
            const el = document.createElement('button');
            el.className = 'choice';
            el.innerHTML = '<svg><use href="#' + icon + '"/></svg>';
            const name = document.createElement('span');
            name.textContent = text;
            el.append(name);
            if (detail) {
                const sub = document.createElement('small');
                sub.textContent = detail;
                el.append(sub);
            }
            el.onclick = handler;
            menu.append(el);
            return el;
        }
        if (current)
            item('backIcon', t.home, () => { closeModal(); location.hash = ''; });
        const soundBtn = item(sound ? 'volume' : 'mute', sound ? t.soundOff : t.soundOn, () => {
            toggleSound();
            soundBtn.querySelector('use').setAttribute('href', sound ? '#volume' : '#mute');
            soundBtn.querySelector('span').textContent = sound ? t.soundOff : t.soundOn;
        });
        const vibBtn = item('vibrateIcon', t.vibration, () => {
            toggleVibration();
            vibBtn.setAttribute('aria-pressed', String(vibration));
            vibBtn.querySelector('small').textContent = vibration ? t.on : t.off;
        }, vibration ? t.on : t.off);
        vibBtn.setAttribute('aria-pressed', String(vibration));
        if (current)
            item('question', t.help, () => current?.help());
        const locale = language === 'auto' ? detectLanguage(navigator.languages) : language;
        item('palette', t.theme, openTheme, themeSummary());
        if (!current)
            item('globe', t.language, openLanguage, languages[locale]);
        content.append(menu);
    }
    const updateBanner = get('#updateBanner');
    const updateText = get('#updateBanner span');
    const updateApply = button('updateApply');
    const updateDismiss = button('updateDismiss');
    let pendingVersion = null;
    let dismissedVersion = null;
    function renderUpdateBanner() {
        updateText.textContent = t.updateReady;
        updateApply.textContent = t.updateNow;
        label('updateDismiss', t.close);
        updateBanner.hidden = !pendingVersion || pendingVersion === dismissedVersion;
    }
    updateApply.onclick = () => {
        const next = pendingVersion ?? String(Date.now());
        const url = new URL(location.href);
        url.searchParams.set('_v', next);
        location.replace(url.toString());
    };
    updateDismiss.onclick = () => {
        dismissedVersion = pendingVersion;
        updateBanner.hidden = true;
    };
    function setupVersionCheck() {
        const cleanUrl = new URL(location.href);
        if (cleanUrl.searchParams.has('_v')) {
            cleanUrl.searchParams.delete('_v');
            history.replaceState(null, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
        }
        const currentVersion = document.querySelector('meta[name="app-version"]')?.content.trim() ?? '';
        if (!currentVersion)
            return;
        let checking = false;
        let lastChecked = 0;
        const check = async (force = false) => {
            if (checking || document.hidden)
                return;
            const now = Date.now();
            if (!force && now - lastChecked < 60_000)
                return;
            checking = true;
            lastChecked = now;
            try {
                const res = await fetch('version.json?t=' + now, { cache: 'no-store' });
                if (!res.ok)
                    return;
                const data = await res.json();
                const remote = isObject(data) && typeof data.version === 'string' ? data.version.trim() : '';
                if (remote && remote !== currentVersion) {
                    pendingVersion = remote;
                    renderUpdateBanner();
                }
            }
            catch {
                // Ignore transient offline or network failures.
            }
            finally {
                checking = false;
            }
        };
        window.setTimeout(() => { void check(true); }, 3000);
        window.setInterval(() => { void check(false); }, 5 * 60_000);
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden)
                void check(false);
        });
    }
    button('language').onclick = openLanguage;
    button('theme').onclick = openTheme;
    button('settings').onclick = openSettings;
    button('help').onclick = () => current?.help();
    window.addEventListener('languagechange', () => { if (language === 'auto') {
        closeModal();
        render();
    } });
    colorScheme?.addEventListener?.('change', () => { if (themePrefs.mode === 'auto')
        syncTheme(); });
    window.addEventListener('hashchange', route);
    setupVersionCheck();
    route();
}
const puzzleShell = (() => {
    let active = null;
    let altMode = false;
    let paused = false;
    let lastTick = performance.now();
    let bannerText = null;
    let rafId = 0;
    let canvasW = 480;
    let canvasH = 480;
    const root = () => get('#puzzleView');
    const canvas = () => get('#pzCanvas');
    const board = () => get('#pzBoard');
    const tx = () => puzzlesText[document.documentElement.lang in puzzlesText
        ? document.documentElement.lang : 'en'];
    function readColors() {
        const cs = getComputedStyle(document.documentElement);
        const val = (name, fb) => cs.getPropertyValue(name).trim() || fb;
        return {
            dark: document.body.dataset.mode === 'dark',
            bg: val('--bg', '#f4f6f8'),
            surface: val('--surface', '#ffffff'),
            ink: val('--ink', '#1e293b'),
            muted: val('--muted', '#64748b'),
            line: val('--line', '#cbd5e1'),
            accent: val('--accent', '#2563eb'),
            wash: val('--wash', '#dbeafe'),
            key: val('--key', '#e2e8f0'),
        };
    }
    function formatTime(ms) {
        const sec = Math.max(0, Math.floor(ms / 1000));
        const m = String(Math.floor(sec / 60)).padStart(2, '0');
        const s = String(sec % 60).padStart(2, '0');
        return `${m}:${s}`;
    }
    function sizeCanvas() {
        const host = board();
        const rect = host.getBoundingClientRect();
        const side = Math.max(220, Math.floor(Math.min(rect.width || 480, rect.height || rect.width || 480)));
        canvasW = side;
        canvasH = side;
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const cv = canvas();
        cv.style.width = side + 'px';
        cv.style.height = side + 'px';
        const targetW = Math.round(side * dpr);
        const targetH = Math.round(side * dpr);
        if (cv.width !== targetW || cv.height !== targetH) {
            cv.width = targetW;
            cv.height = targetH;
        }
    }
    function drawNow() {
        if (!active)
            return;
        sizeCanvas();
        const cv = canvas();
        const ctx = cv.getContext('2d');
        if (!ctx)
            return;
        const dpr = cv.width / canvasW;
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, canvasW, canvasH);
        active.draw(ctx, canvasW, canvasH, readColors(), performance.now());
        ctx.restore();
    }
    function renderUI() {
        if (!active)
            return;
        const m = tx();
        const info = active.getInfo(m);
        const [modeA, modeB] = active.modeLabels(m);
        root().classList.toggle('paused', paused);
        const diffLabel = info.difficulty === 'easy' ? m.easy : info.difficulty === 'medium' ? m.medium : m.hard;
        get('#pzSetup span').textContent = `${diffLabel} · ${info.seed}`;
        button('pzUndo').disabled = !info.canUndo || paused;
        label('pzUndo', m.undo);
        label('pzHint', m.hint);
        label('pzReset', m.reset);
        label('pzPause', m.pause);
        get('#pzStatLabel').textContent = info.statLabel;
        get('#pzStatValue').textContent = info.statValue;
        const errBox = get('#pzErrBox');
        errBox.hidden = info.errorCount === 0;
        errBox.classList.toggle('has-error', info.errorCount > 0);
        get('#pzErrValue').textContent = (info.errorCount === 1 ? m.errors : m.errorsPlural).replace('{n}', String(info.errorCount));
        get('#pzTime').textContent = formatTime(active.getElapsed());
        const msgH = get('#puzzleView .pz-message h2');
        const msgP = get('#puzzleView .pz-message p');
        if (paused) {
            msgH.textContent = m.paused;
            msgP.textContent = m.resume;
        }
        else if (info.won) {
            msgH.textContent = m.won;
            msgP.textContent = m.wonSub.replace('{time}', formatTime(active.getElapsed()));
        }
        else if (bannerText) {
            msgH.textContent = info.title;
            msgP.textContent = bannerText;
        }
        else {
            msgH.textContent = info.title;
            msgP.textContent = info.subtitle;
        }
        const pct = info.progressTotal > 0 ? Math.min(100, Math.round((info.progressDone / info.progressTotal) * 100)) : 0;
        get('#pzProgressLabel').textContent = m.progress;
        get('#pzProgressPct').textContent = `${pct}%`;
        const prog = get('#pzProgress');
        prog.max = Math.max(1, info.progressTotal);
        prog.value = Math.min(info.progressDone, prog.max);
        const btnA = button('pzModeA');
        const btnB = button('pzModeB');
        btnA.textContent = modeA;
        btnB.textContent = modeB;
        btnA.setAttribute('aria-pressed', String(!altMode));
        btnB.setAttribute('aria-pressed', String(altMode));
        const padEl = get('#pzNumpad');
        const maxDigit = active.numberPad ? active.numberPad() : 0;
        padEl.hidden = maxDigit <= 0;
        if (maxDigit > 0) {
            padEl.replaceChildren();
            for (let d = 1; d <= maxDigit; d++) {
                const b = document.createElement('button');
                b.type = 'button';
                b.textContent = String(d);
                b.onclick = () => triggerDigit(d);
                padEl.append(b);
            }
            const erase = document.createElement('button');
            erase.type = 'button';
            erase.className = 'pz-erase';
            erase.textContent = '✕';
            erase.onclick = () => triggerDigit(0);
            padEl.append(erase);
        }
        get('#pzNew span').textContent = m.newGame;
        get('#pzFloatNew span').textContent = m.newGame;
        const overlay = get('#pzOverlay');
        overlay.hidden = !info.won;
        if (info.won) {
            get('#pzOutcome').textContent = `${m.won} ${formatTime(active.getElapsed())}`;
        }
        drawNow();
    }
    function tick(now) {
        if (!active) {
            rafId = 0;
            return;
        }
        const info = active.getInfo(tx());
        if (!paused && !info.won && active.resumable()) {
            const dt = Math.min(1000, Math.max(0, now - lastTick));
            active.setElapsed(active.getElapsed() + dt);
            get('#pzTime').textContent = formatTime(active.getElapsed());
        }
        lastTick = now;
        drawNow();
        rafId = requestAnimationFrame(tick);
    }
    function startLoop() {
        lastTick = performance.now();
        if (!rafId)
            rafId = requestAnimationFrame(tick);
    }
    function stopLoop() {
        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
        }
    }
    function openSetup() {
        if (!active)
            return;
        const ctrl = active;
        const m = tx();
        const info = ctrl.getInfo(m);
        let chosenDiff = info.difficulty;
        modal(m.setupTitle);
        const form = document.createElement('div');
        form.className = 'pz-setup-form';
        const diffRow = document.createElement('div');
        diffRow.className = 'pz-diff-row';
        const diffButtons = [];
        for (const d of PuzzleCore.DIFFICULTIES) {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = d === 'easy' ? m.easy : d === 'medium' ? m.medium : m.hard;
            b.setAttribute('aria-pressed', String(d === chosenDiff));
            b.onclick = () => {
                chosenDiff = d;
                for (let i = 0; i < diffButtons.length; i++) {
                    diffButtons[i].setAttribute('aria-pressed', String(PuzzleCore.DIFFICULTIES[i] === chosenDiff));
                }
            };
            diffButtons.push(b);
            diffRow.append(b);
        }
        const seedRow = document.createElement('div');
        seedRow.className = 'pz-seed-row';
        const input = document.createElement('input');
        input.value = info.seed;
        input.placeholder = m.seedPlaceholder;
        input.setAttribute('aria-label', m.seed);
        const shuf = document.createElement('button');
        shuf.type = 'button';
        shuf.textContent = m.shuffle;
        shuf.onclick = () => { input.value = PuzzleCore.randomSeed(); };
        seedRow.append(input, shuf);
        const startBtn = document.createElement('button');
        startBtn.type = 'button';
        startBtn.className = 'primary';
        startBtn.textContent = m.start;
        startBtn.onclick = () => {
            paused = false;
            bannerText = null;
            ctrl.newGame(chosenDiff, input.value.trim() || undefined);
            ctrl.setElapsed(0);
            ctrl.persist();
            closeModal();
            renderUI();
        };
        form.append(diffRow, seedRow, startBtn);
        content.append(form);
    }
    function triggerDigit(digit) {
        if (!active || paused || !active.onDigit)
            return;
        const wasWon = active.getInfo(tx()).won;
        bannerText = null;
        if (active.onDigit(digit, altMode)) {
            active.persist();
            const nowWon = active.getInfo(tx()).won;
            if (nowWon && !wasWon) {
                tone(523, 0);
                tone(659, 0.08);
                tone(784, 0.16);
                tone(1047, 0.25);
            }
            else {
                tone(digit === 0 ? 300 : altMode ? 360 : 500);
            }
            renderUI();
        }
    }
    function pointerCoords(ev) {
        const rect = canvas().getBoundingClientRect();
        return [ev.clientX - rect.left, ev.clientY - rect.top];
    }
    let wired = false;
    function wireEvents() {
        if (wired)
            return;
        wired = true;
        const cv = canvas();
        cv.addEventListener('contextmenu', e => e.preventDefault());
        cv.addEventListener('pointerdown', ev => {
            if (!active)
                return;
            if (paused) {
                paused = false;
                lastTick = performance.now();
                renderUI();
                return;
            }
            if (ev.button !== 0 && ev.button !== 2)
                return;
            ev.preventDefault();
            cv.setPointerCapture(ev.pointerId);
            const [x, y] = pointerCoords(ev);
            const wasWon = active.getInfo(tx()).won;
            bannerText = null;
            const changed = active.onPointerDown(x, y, ev.button, altMode, canvasW, canvasH);
            if (changed) {
                active.persist();
                const nowWon = active.getInfo(tx()).won;
                if (nowWon && !wasWon) {
                    tone(523, 0);
                    tone(659, 0.08);
                    tone(784, 0.16);
                    tone(1047, 0.25);
                }
                else {
                    tone(ev.button === 2 || altMode ? 320 : 480);
                }
                renderUI();
            }
            else {
                drawNow();
            }
        });
        cv.addEventListener('pointermove', ev => {
            if (!active || paused || !active.onPointerMove)
                return;
            const [x, y] = pointerCoords(ev);
            const changed = active.onPointerMove(x, y, ev.buttons, altMode, canvasW, canvasH);
            if (changed) {
                active.persist();
                renderUI();
            }
            else {
                drawNow();
            }
        });
        cv.addEventListener('pointerup', ev => {
            if (!active || paused || !active.onPointerUp)
                return;
            const [x, y] = pointerCoords(ev);
            const wasWon = active.getInfo(tx()).won;
            const changed = active.onPointerUp(x, y, ev.button, altMode, canvasW, canvasH);
            if (changed) {
                active.persist();
                const nowWon = active.getInfo(tx()).won;
                if (nowWon && !wasWon) {
                    tone(523, 0);
                    tone(659, 0.08);
                    tone(784, 0.16);
                    tone(1047, 0.25);
                }
                else {
                    tone(480);
                }
                renderUI();
            }
        });
        cv.addEventListener('pointerleave', () => {
            active?.onPointerLeave?.();
            drawNow();
        });
        get('#pzWindow').addEventListener('click', () => {
            if (active && paused) {
                paused = false;
                lastTick = performance.now();
                renderUI();
            }
        });
        button('pzSetup').onclick = openSetup;
        button('pzUndo').onclick = () => {
            if (!active || paused)
                return;
            bannerText = null;
            if (active.undo()) {
                tone(340);
                active.persist();
                renderUI();
            }
        };
        button('pzHint').onclick = () => {
            if (!active || paused)
                return;
            const msg = active.hint(tx());
            if (msg) {
                bannerText = msg;
                tone(660);
                renderUI();
            }
        };
        button('pzReset').onclick = () => {
            if (!active)
                return;
            paused = false;
            bannerText = null;
            active.reset();
            active.setElapsed(0);
            active.persist();
            tone(300);
            renderUI();
        };
        button('pzPause').onclick = () => {
            if (!active)
                return;
            if (active.getInfo(tx()).won)
                return;
            paused = !paused;
            lastTick = performance.now();
            renderUI();
        };
        button('pzModeA').onclick = () => {
            altMode = false;
            renderUI();
        };
        button('pzModeB').onclick = () => {
            altMode = true;
            renderUI();
        };
        const startFresh = () => {
            if (!active)
                return;
            const diff = active.getInfo(tx()).difficulty;
            paused = false;
            bannerText = null;
            active.newGame(diff);
            active.setElapsed(0);
            active.persist();
            tone(540);
            renderUI();
        };
        button('pzNew').onclick = startFresh;
        button('pzFloatNew').onclick = startFresh;
        document.addEventListener('keydown', ev => {
            if (!active || dialog.open)
                return;
            if (ev.target instanceof HTMLElement &&
                (ev.target.isContentEditable || ev.target.matches('input, textarea, select')))
                return;
            if (ev.ctrlKey || ev.metaKey || ev.altKey)
                return;
            const k = ev.key.toLowerCase();
            if (k === 'z') {
                ev.preventDefault();
                button('pzUndo').click();
            }
            else if (k === 'h') {
                ev.preventDefault();
                button('pzHint').click();
            }
            else if (k === 'r') {
                ev.preventDefault();
                button('pzReset').click();
            }
            else if (k === ' ') {
                ev.preventDefault();
                button('pzPause').click();
            }
            else if (k >= '1' && k <= '9' && active.numberPad && Number(k) <= active.numberPad()) {
                ev.preventDefault();
                triggerDigit(Number(k));
            }
            else if ((k === 'backspace' || k === 'delete' || k === '0') && active.onDigit) {
                ev.preventDefault();
                triggerDigit(0);
            }
            else if (k === 'n' && active.numberPad && active.numberPad() > 0) {
                ev.preventDefault();
                altMode = !altMode;
                renderUI();
            }
            else if (active.onArrow) {
                if (k === 'arrowup') {
                    ev.preventDefault();
                    if (active.onArrow(-1, 0))
                        drawNow();
                }
                else if (k === 'arrowdown') {
                    ev.preventDefault();
                    if (active.onArrow(1, 0))
                        drawNow();
                }
                else if (k === 'arrowleft') {
                    ev.preventDefault();
                    if (active.onArrow(0, -1))
                        drawNow();
                }
                else if (k === 'arrowright') {
                    ev.preventDefault();
                    if (active.onArrow(0, 1))
                        drawNow();
                }
            }
        });
        window.addEventListener('resize', () => {
            if (active)
                drawNow();
        });
    }
    function register(controller) {
        wireEvents();
        return {
            id: controller.id,
            view: 'puzzleView',
            title: () => controller.title(tx()),
            category: () => tx().category,
            description: () => controller.intro(tx()),
            preview: () => controller.preview(),
            resumable: () => controller.resumable(),
            render: () => {
                active = controller;
                paused = false;
                bannerText = null;
                altMode = false;
                renderUI();
                startLoop();
            },
            leave: () => {
                if (active === controller) {
                    controller.clearTransient?.();
                    controller.persist();
                    active = null;
                    stopLoop();
                }
            },
            help: () => {
                const m = tx();
                modal(controller.title(m));
                for (const p of controller.rules(m))
                    paragraph(p);
                paragraph(m.keys);
            },
        };
    }
    function setBanner(msg) {
        bannerText = msg;
    }
    function svgPreview(inner) {
        const wrap = document.createElement('div');
        wrap.className = 'pz-preview-wrap';
        wrap.innerHTML = `<svg viewBox="0 0 120 120" class="pz-preview" aria-hidden="true">${inner}</svg>`;
        return wrap;
    }
    return { register, setBanner, svgPreview };
})();
function lightupGame() {
    const storageKey = 'puzzle.lightup.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? LightUp.Game.restore(savedObj.game) : null;
    let game = restored ?? new LightUp.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let hoverIdx = -1;
    let hintIdx = -1;
    let hintAt = 0;
    function persist() {
        save(storageKey, { game: game.toJSON(), elapsed });
    }
    function layout(width, height) {
        const pad = 12;
        const cell = Math.floor(Math.min((width - pad * 2) / game.puzzle.width, (height - pad * 2) / game.puzzle.height));
        const bw = cell * game.puzzle.width;
        const bh = cell * game.puzzle.height;
        const ox = Math.floor((width - bw) / 2);
        const oy = Math.floor((height - bh) / 2);
        return { cell, bw, bh, ox, oy };
    }
    function hitCell(x, y, width, height) {
        const { cell, ox, oy } = layout(width, height);
        const c = Math.floor((x - ox) / cell);
        const r = Math.floor((y - oy) / cell);
        if (r < 0 || r >= game.puzzle.height || c < 0 || c >= game.puzzle.width)
            return -1;
        return r * game.puzzle.width + c;
    }
    function drawBulb(ctx, cx, cy, r, conflict, dark) {
        ctx.save();
        // Glow halo
        const grad = ctx.createRadialGradient(cx, cy - r * 0.08, r * 0.1, cx, cy, r * 1.15);
        if (conflict) {
            grad.addColorStop(0, 'rgba(239, 68, 68, 0.55)');
            grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        }
        else {
            grad.addColorStop(0, dark ? 'rgba(250, 204, 21, 0.45)' : 'rgba(245, 158, 11, 0.42)');
            grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
        ctx.fill();
        // Bulb glass
        ctx.fillStyle = conflict ? '#ef4444' : '#f5b82e';
        ctx.strokeStyle = conflict ? '#991b1b' : '#b45309';
        ctx.lineWidth = Math.max(1.5, r * 0.11);
        ctx.beginPath();
        ctx.arc(cx, cy - r * 0.1, r * 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Highlight glint
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.arc(cx - r * 0.18, cy - r * 0.28, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
        // Socket base
        ctx.fillStyle = dark ? '#94a3b8' : '#475569';
        const bw = r * 0.46;
        const bh = r * 0.22;
        ctx.beginPath();
        ctx.roundRect(cx - bw / 2, cy + r * 0.42, bw, bh, 2);
        ctx.fill();
        ctx.restore();
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <rect x="0" y="0" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="30" y="0" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="60" y="0" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="90" y="0" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="0" y="30" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="0" y="60" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="60" y="60" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="90" y="60" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="30" y="30" width="30" height="30" fill="#25323d"/>
      <rect x="90" y="90" width="30" height="30" fill="#25323d"/>
      <text x="45" y="51" text-anchor="middle" font-size="18" font-weight="700" fill="#f8fafc">2</text>
      <text x="105" y="111" text-anchor="middle" font-size="18" font-weight="700" fill="#f8fafc">1</text>
      <circle cx="15" cy="15" r="8.5" fill="#f5b82e" stroke="#b45309" stroke-width="1.6"/>
      <circle cx="75" cy="75" r="8.5" fill="#f5b82e" stroke="#b45309" stroke-width="1.6"/>
      <path d="M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120" stroke="var(--line)" stroke-width="1.4"/>
    `);
    }
    return puzzleShell.register({
        id: 'lightup',
        title: tx => tx.lightupTitle,
        intro: tx => tx.lightupIntro,
        rules: tx => [tx.lightupRules1, tx.lightupRules2, tx.lightupRules3],
        modeLabels: tx => [tx.lightupModeA, tx.lightupModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.lightupStat,
                statValue: `${st.litCount}/${st.whiteCount}`,
                errorCount: st.errorCount,
                progressDone: st.litCount,
                progressTotal: st.whiteCount,
                title: tx.lightupReady,
                subtitle: tx.lightupSub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new LightUp.Game(diff, seed);
            hintIdx = -1;
        },
        reset: () => {
            game.reset();
            hintIdx = -1;
        },
        undo: () => {
            hintIdx = -1;
            return game.undo();
        },
        hint: tx => {
            const h = game.hint();
            if (!h)
                return null;
            hintIdx = h.index;
            hintAt = performance.now();
            return h.action === 'remove'
                ? tx.lightupHintRemove
                : h.action === 'place'
                    ? tx.lightupHintPlace
                    : tx.lightupHintMark;
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, bw, bh, ox, oy } = layout(width, height);
            const st = game.status;
            const { width: w, height: h, cells } = game.puzzle;
            // Board background
            ctx.fillStyle = colors.surface;
            ctx.beginPath();
            ctx.roundRect(ox, oy, bw, bh, 8);
            ctx.fill();
            const litFill = colors.dark ? 'rgba(250, 204, 21, 0.22)' : 'rgba(251, 191, 36, 0.28)';
            const wallFill = colors.dark ? '#1e293b' : '#26323d';
            const wallTextDefault = '#f8fafc';
            const wallTextOk = '#4ade80';
            const wallTextErr = '#f87171';
            for (let r = 0; r < h; r++) {
                for (let c = 0; c < w; c++) {
                    const idx = r * w + c;
                    const x = ox + c * cell;
                    const y = oy + r * cell;
                    const def = cells[idx];
                    if (def !== -2) {
                        ctx.fillStyle = wallFill;
                        ctx.fillRect(x, y, cell, cell);
                        if (def >= 0) {
                            const ws = st.wallState[idx];
                            ctx.fillStyle = ws === 2 ? wallTextErr : ws === 1 ? wallTextOk : wallTextDefault;
                            ctx.font = `700 ${Math.round(cell * 0.52)}px system-ui, sans-serif`;
                            ctx.textAlign = 'center';
                            ctx.textBaseline = 'middle';
                            ctx.fillText(String(def), x + cell / 2, y + cell / 2 + 1);
                        }
                        continue;
                    }
                    if (st.lit[idx]) {
                        ctx.fillStyle = litFill;
                        ctx.fillRect(x, y, cell, cell);
                    }
                    if (idx === hoverIdx && !game.won) {
                        ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    const mark = game.marks[idx];
                    if (mark === 1) {
                        drawBulb(ctx, x + cell / 2, y + cell / 2, cell * 0.38, st.bulbConflict[idx], colors.dark);
                    }
                    else if (mark === 2) {
                        ctx.fillStyle = colors.muted;
                        ctx.beginPath();
                        ctx.arc(x + cell / 2, y + cell / 2, Math.max(2.5, cell * 0.1), 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            }
            // Grid lines
            ctx.strokeStyle = colors.line;
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let r = 0; r <= h; r++) {
                const y = oy + r * cell + 0.5;
                ctx.moveTo(ox, y);
                ctx.lineTo(ox + bw, y);
            }
            for (let c = 0; c <= w; c++) {
                const x = ox + c * cell + 0.5;
                ctx.moveTo(x, oy);
                ctx.lineTo(x, oy + bh);
            }
            ctx.stroke();
            // Outer border
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 2;
            ctx.strokeRect(ox, oy, bw, bh);
            // Hint pulse
            if (hintIdx >= 0 && now - hintAt < 6000) {
                const hr = Math.floor(hintIdx / w);
                const hc = hintIdx % w;
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 180);
                ctx.save();
                ctx.strokeStyle = colors.accent;
                ctx.lineWidth = 3 + pulse * 1.5;
                ctx.strokeRect(ox + hc * cell + 2, oy + hr * cell + 2, cell - 4, cell - 4);
                ctx.restore();
            }
        },
        onPointerDown: (x, y, button, altMode, width, height) => {
            if (game.won)
                return false;
            const idx = hitCell(x, y, width, height);
            if (idx < 0 || game.puzzle.cells[idx] !== -2)
                return false;
            hintIdx = -1;
            const useCross = button === 2 || altMode;
            return useCross ? game.toggleCross(idx) : game.toggleBulb(idx);
        },
        onPointerMove: (x, y, _buttons, _altMode, width, height) => {
            hoverIdx = hitCell(x, y, width, height);
            return false;
        },
        onPointerLeave: () => { hoverIdx = -1; },
        clearTransient: () => { hoverIdx = -1; hintIdx = -1; },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    });
}
registerBundle('lightup', () => [lightupGame()]);
function tentsGame() {
    const storageKey = 'puzzle.tents.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Tents.Game.restore(savedObj.game) : null;
    let game = restored ?? new Tents.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let hoverIdx = -1;
    let hintIdx = -1;
    let hintAt = 0;
    let dragMark = null;
    function persist() {
        save(storageKey, { game: game.toJSON(), elapsed });
    }
    function layout(width, height) {
        const pad = 10;
        const cols = game.puzzle.width + 1;
        const rows = game.puzzle.height + 1;
        const cell = Math.floor(Math.min((width - pad * 2) / cols, (height - pad * 2) / rows));
        const totalW = cell * cols;
        const totalH = cell * rows;
        const ox = Math.floor((width - totalW) / 2);
        const oy = Math.floor((height - totalH) / 2);
        return { cell, ox, oy, gx: ox + cell, gy: oy + cell, gw: cell * game.puzzle.width, gh: cell * game.puzzle.height };
    }
    function hitCell(x, y, width, height) {
        const { cell, gx, gy } = layout(width, height);
        const c = Math.floor((x - gx) / cell);
        const r = Math.floor((y - gy) / cell);
        if (r < 0 || r >= game.puzzle.height || c < 0 || c >= game.puzzle.width)
            return -1;
        return r * game.puzzle.width + c;
    }
    function drawTree(ctx, cx, cy, s) {
        ctx.save();
        // Trunk
        ctx.fillStyle = '#8b5a2b';
        ctx.fillRect(cx - s * 0.1, cy + s * 0.16, s * 0.2, s * 0.24);
        // Canopy layers
        ctx.fillStyle = '#2e8b57';
        ctx.beginPath();
        ctx.moveTo(cx, cy - s * 0.4);
        ctx.lineTo(cx + s * 0.34, cy + s * 0.22);
        ctx.lineTo(cx - s * 0.34, cy + s * 0.22);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#3ca36b';
        ctx.beginPath();
        ctx.moveTo(cx, cy - s * 0.42);
        ctx.lineTo(cx + s * 0.26, cy + s * 0.02);
        ctx.lineTo(cx - s * 0.26, cy + s * 0.02);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
    function drawTent(ctx, cx, cy, s, conflict) {
        ctx.save();
        ctx.fillStyle = conflict ? '#ef4444' : '#e06d3b';
        ctx.strokeStyle = conflict ? '#991b1b' : '#9a3412';
        ctx.lineWidth = Math.max(1.4, s * 0.05);
        ctx.beginPath();
        ctx.moveTo(cx, cy - s * 0.34);
        ctx.lineTo(cx + s * 0.36, cy + s * 0.3);
        ctx.lineTo(cx - s * 0.36, cy + s * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Door flap
        ctx.fillStyle = conflict ? '#7f1d1d' : '#5c2410';
        ctx.beginPath();
        ctx.moveTo(cx, cy - s * 0.02);
        ctx.lineTo(cx + s * 0.12, cy + s * 0.3);
        ctx.lineTo(cx - s * 0.12, cy + s * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <text x="43" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">1</text>
      <text x="69" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">0</text>
      <text x="95" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">1</text>
      <text x="19" y="45" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">1</text>
      <text x="19" y="71" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">0</text>
      <text x="19" y="97" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">1</text>
      <rect x="30" y="28" width="78" height="78" rx="6" fill="var(--surface)" stroke="var(--line)" stroke-width="2"/>
      <rect x="30" y="54" width="26" height="26" fill="rgba(46,139,87,0.16)"/>
      <rect x="56" y="28" width="26" height="26" fill="rgba(46,139,87,0.16)"/>
      <path d="M56 28v78M82 28v78M30 54h78M30 80h78" stroke="var(--line)" stroke-width="1.2"/>
      <polygon points="43,33 52,49 34,49" fill="#e06d3b"/>
      <polygon points="69,59 78,74 60,74" fill="#2e8b57"/>
      <polygon points="95,85 104,101 86,101" fill="#e06d3b"/>
      <polygon points="69,85 78,100 60,100" fill="#2e8b57"/>
    `);
    }
    return puzzleShell.register({
        id: 'tents',
        title: tx => tx.tentsTitle,
        intro: tx => tx.tentsIntro,
        rules: tx => [tx.tentsRules1, tx.tentsRules2, tx.tentsRules3],
        modeLabels: tx => [tx.tentsModeA, tx.tentsModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.tentsStat,
                statValue: `${st.tentCount}/${st.treeCount}`,
                errorCount: st.errorCount,
                progressDone: Math.min(st.tentCount, st.treeCount),
                progressTotal: st.treeCount,
                title: tx.tentsReady,
                subtitle: tx.tentsSub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Tents.Game(diff, seed);
            hintIdx = -1;
        },
        reset: () => {
            game.reset();
            hintIdx = -1;
        },
        undo: () => {
            hintIdx = -1;
            return game.undo();
        },
        hint: tx => {
            const h = game.hint();
            if (!h)
                return null;
            hintIdx = h.index;
            hintAt = performance.now();
            return h.action === 'remove'
                ? tx.tentsHintRemove
                : h.action === 'tent'
                    ? tx.tentsHintTent
                    : tx.tentsHintGrass;
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, ox, oy, gx, gy, gw, gh } = layout(width, height);
            const st = game.status;
            const { width: w, height: h, trees, rowClues, colClues } = game.puzzle;
            // Clues along left and top
            ctx.font = `700 ${Math.round(cell * 0.44)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            for (let r = 0; r < h; r++) {
                const rs = st.rowState[r];
                ctx.fillStyle = rs === 2 ? '#ef4444' : rs === 1 ? colors.muted : colors.ink;
                ctx.globalAlpha = rs === 1 ? 0.5 : 1;
                ctx.fillText(String(rowClues[r]), ox + cell * 0.5, gy + (r + 0.5) * cell);
            }
            for (let c = 0; c < w; c++) {
                const cs = st.colState[c];
                ctx.fillStyle = cs === 2 ? '#ef4444' : cs === 1 ? colors.muted : colors.ink;
                ctx.globalAlpha = cs === 1 ? 0.5 : 1;
                ctx.fillText(String(colClues[c]), gx + (c + 0.5) * cell, oy + cell * 0.5);
            }
            ctx.globalAlpha = 1;
            // Grid background
            ctx.fillStyle = colors.surface;
            ctx.beginPath();
            ctx.roundRect(gx, gy, gw, gh, 8);
            ctx.fill();
            const grassFill = colors.dark ? 'rgba(52, 211, 153, 0.16)' : 'rgba(16, 185, 129, 0.18)';
            for (let r = 0; r < h; r++) {
                for (let c = 0; c < w; c++) {
                    const idx = r * w + c;
                    const x = gx + c * cell;
                    const y = gy + r * cell;
                    if (game.marks[idx] === 2) {
                        ctx.fillStyle = grassFill;
                        ctx.fillRect(x, y, cell, cell);
                    }
                    if (idx === hoverIdx && !trees[idx] && !game.won) {
                        ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    if (trees[idx]) {
                        drawTree(ctx, x + cell / 2, y + cell / 2, cell);
                    }
                    else if (game.marks[idx] === 1) {
                        if (st.tentConflict[idx]) {
                            ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
                            ctx.fillRect(x, y, cell, cell);
                        }
                        drawTent(ctx, x + cell / 2, y + cell / 2, cell, st.tentConflict[idx]);
                    }
                }
            }
            // Grid lines
            ctx.strokeStyle = colors.line;
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let r = 0; r <= h; r++) {
                const y = gy + r * cell + 0.5;
                ctx.moveTo(gx, y);
                ctx.lineTo(gx + gw, y);
            }
            for (let c = 0; c <= w; c++) {
                const x = gx + c * cell + 0.5;
                ctx.moveTo(x, gy);
                ctx.lineTo(x, gy + gh);
            }
            ctx.stroke();
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 2;
            ctx.strokeRect(gx, gy, gw, gh);
            // Hint pulse
            if (hintIdx >= 0 && now - hintAt < 6000) {
                const hr = Math.floor(hintIdx / w);
                const hc = hintIdx % w;
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 180);
                ctx.save();
                ctx.strokeStyle = colors.accent;
                ctx.lineWidth = 3 + pulse * 1.5;
                ctx.strokeRect(gx + hc * cell + 2, gy + hr * cell + 2, cell - 4, cell - 4);
                ctx.restore();
            }
        },
        onPointerDown: (x, y, button, altMode, width, height) => {
            if (game.won)
                return false;
            const idx = hitCell(x, y, width, height);
            if (idx < 0 || game.puzzle.trees[idx])
                return false;
            hintIdx = -1;
            const useGrass = button === 2 || altMode;
            if (useGrass) {
                const next = game.marks[idx] === 2 ? 0 : 2;
                dragMark = next;
                return game.setMark(idx, next);
            }
            dragMark = null;
            return game.toggleTent(idx);
        },
        onPointerMove: (x, y, buttons, _altMode, width, height) => {
            const idx = hitCell(x, y, width, height);
            hoverIdx = idx;
            if (dragMark !== null && buttons !== 0 && !game.won && idx >= 0 && !game.puzzle.trees[idx]) {
                return game.setMark(idx, dragMark);
            }
            return false;
        },
        onPointerUp: () => {
            dragMark = null;
            return false;
        },
        onPointerLeave: () => {
            hoverIdx = -1;
            dragMark = null;
        },
        clearTransient: () => { hoverIdx = -1; hintIdx = -1; dragMark = null; },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    });
}
registerBundle('tents', () => [tentsGame()]);
function loopyGame() {
    const storageKey = 'puzzle.loopy.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Loopy.Game.restore(savedObj.game) : null;
    let game = restored ?? new Loopy.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let hoverEdge = -1;
    let hintEdge = -1;
    let hintAt = 0;
    function persist() {
        save(storageKey, { game: game.toJSON(), elapsed });
    }
    function layout(width, height) {
        const pad = 22;
        const cell = Math.floor(Math.min((width - pad * 2) / game.puzzle.width, (height - pad * 2) / game.puzzle.height));
        const bw = cell * game.puzzle.width;
        const bh = cell * game.puzzle.height;
        const ox = Math.floor((width - bw) / 2);
        const oy = Math.floor((height - bh) / 2);
        return { cell, bw, bh, ox, oy };
    }
    function edgeSegment(edge, cell, ox, oy) {
        const { width: w, height: h } = game.puzzle;
        const hc = Loopy.hEdgeCount(w, h);
        if (edge < hc) {
            const r = Math.floor(edge / w);
            const c = edge % w;
            return [ox + c * cell, oy + r * cell, ox + (c + 1) * cell, oy + r * cell];
        }
        const idx = edge - hc;
        const vw = w + 1;
        const r = Math.floor(idx / vw);
        const c = idx % vw;
        return [ox + c * cell, oy + r * cell, ox + c * cell, oy + (r + 1) * cell];
    }
    function hitEdge(x, y, width, height) {
        const { cell, ox, oy } = layout(width, height);
        const { width: w, height: h } = game.puzzle;
        const total = Loopy.totalEdgeCount(w, h);
        const maxDist = Math.max(12, cell * 0.34);
        let best = -1;
        let bestD = maxDist;
        for (let e = 0; e < total; e++) {
            const [x1, y1, x2, y2] = edgeSegment(e, cell, ox, oy);
            // Distance to segment interior (avoid picking corner ambiguity)
            const dx = x2 - x1;
            const dy = y2 - y1;
            const len2 = dx * dx + dy * dy;
            const t = Math.max(0.12, Math.min(0.88, ((x - x1) * dx + (y - y1) * dy) / len2));
            const px = x1 + t * dx;
            const py = y1 + t * dy;
            const d = Math.hypot(x - px, y - py);
            if (d < bestD) {
                bestD = d;
                best = e;
            }
        }
        return best;
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <path d="M20 20h80v80H20z M46.7 20v80 M73.3 20v80 M20 46.7h80 M20 73.3h80" stroke="var(--line)" stroke-width="1.2" stroke-dasharray="2 3" fill="none"/>
      <path d="M20 20 L73.3 20 L73.3 46.7 L100 46.7 L100 100 L46.7 100 L46.7 73.3 L20 73.3 Z" fill="none" stroke="var(--accent)" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>
      <text x="33.3" y="39" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">2</text>
      <text x="60" y="39" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">2</text>
      <text x="86.7" y="66" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">2</text>
      <text x="60" y="92" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">2</text>
      <text x="86.7" y="39" text-anchor="middle" font-size="15" font-weight="700" fill="var(--muted)">1</text>
      <g fill="var(--ink)">
        <circle cx="20" cy="20" r="3"/><circle cx="46.7" cy="20" r="3"/><circle cx="73.3" cy="20" r="3"/><circle cx="100" cy="20" r="3"/>
        <circle cx="20" cy="46.7" r="3"/><circle cx="46.7" cy="46.7" r="3"/><circle cx="73.3" cy="46.7" r="3"/><circle cx="100" cy="46.7" r="3"/>
        <circle cx="20" cy="73.3" r="3"/><circle cx="46.7" cy="73.3" r="3"/><circle cx="73.3" cy="73.3" r="3"/><circle cx="100" cy="73.3" r="3"/>
        <circle cx="20" cy="100" r="3"/><circle cx="46.7" cy="100" r="3"/><circle cx="73.3" cy="100" r="3"/><circle cx="100" cy="100" r="3"/>
      </g>
    `);
    }
    return puzzleShell.register({
        id: 'loopy',
        title: tx => tx.loopyTitle,
        intro: tx => tx.loopyIntro,
        rules: tx => [tx.loopyRules1, tx.loopyRules2, tx.loopyRules3],
        modeLabels: tx => [tx.loopyModeA, tx.loopyModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.loopyStat,
                statValue: `${st.lineCount}/${st.targetLines}`,
                errorCount: st.errorCount,
                progressDone: Math.min(st.lineCount, st.targetLines),
                progressTotal: st.targetLines,
                title: tx.loopyReady,
                subtitle: tx.loopySub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Loopy.Game(diff, seed);
            hintEdge = -1;
        },
        reset: () => {
            game.reset();
            hintEdge = -1;
        },
        undo: () => {
            hintEdge = -1;
            return game.undo();
        },
        hint: tx => {
            const h = game.hint();
            if (!h)
                return null;
            hintEdge = h.edge;
            hintAt = performance.now();
            return h.action === 'remove'
                ? tx.loopyHintRemove
                : h.action === 'line'
                    ? tx.loopyHintLine
                    : tx.loopyHintCross;
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, ox, oy } = layout(width, height);
            const { width: w, height: h, clues } = game.puzzle;
            const st = game.status;
            const total = Loopy.totalEdgeCount(w, h);
            // Subtle dashed base grid
            ctx.save();
            ctx.strokeStyle = colors.line;
            ctx.globalAlpha = colors.dark ? 0.38 : 0.55;
            ctx.lineWidth = 1.2;
            ctx.setLineDash([3, 4]);
            ctx.beginPath();
            for (let e = 0; e < total; e++) {
                if (game.edges[e] !== 0)
                    continue;
                const [x1, y1, x2, y2] = edgeSegment(e, cell, ox, oy);
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
            }
            ctx.stroke();
            ctx.restore();
            // Hovered edge preview
            if (hoverEdge >= 0 && !game.won) {
                const [x1, y1, x2, y2] = edgeSegment(hoverEdge, cell, ox, oy);
                ctx.save();
                ctx.strokeStyle = colors.accent;
                ctx.globalAlpha = 0.35;
                ctx.lineWidth = Math.max(6, cell * 0.16);
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
                ctx.restore();
            }
            // Drawn loop lines & crosses
            ctx.lineCap = 'round';
            for (let e = 0; e < total; e++) {
                const mark = game.edges[e];
                if (mark === 0)
                    continue;
                const [x1, y1, x2, y2] = edgeSegment(e, cell, ox, oy);
                if (mark === 1) {
                    ctx.strokeStyle = game.won ? '#10b981' : colors.accent;
                    ctx.lineWidth = Math.max(3.6, cell * 0.11);
                    ctx.beginPath();
                    ctx.moveTo(x1, y1);
                    ctx.lineTo(x2, y2);
                    ctx.stroke();
                }
                else if (mark === 2) {
                    const mx = (x1 + x2) / 2;
                    const my = (y1 + y2) / 2;
                    const r = Math.max(3.2, cell * 0.1);
                    ctx.strokeStyle = colors.muted;
                    ctx.globalAlpha = 0.7;
                    ctx.lineWidth = 1.8;
                    ctx.beginPath();
                    ctx.moveTo(mx - r, my - r);
                    ctx.lineTo(mx + r, my + r);
                    ctx.moveTo(mx + r, my - r);
                    ctx.lineTo(mx - r, my + r);
                    ctx.stroke();
                    ctx.globalAlpha = 1;
                }
            }
            // Hint pulse edge
            if (hintEdge >= 0 && now - hintAt < 6000) {
                const [x1, y1, x2, y2] = edgeSegment(hintEdge, cell, ox, oy);
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
                ctx.save();
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = Math.max(5, cell * 0.14) + pulse * 3;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
                ctx.restore();
            }
            // Cell clues
            ctx.font = `700 ${Math.round(cell * 0.48)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            for (let r = 0; r < h; r++) {
                for (let c = 0; c < w; c++) {
                    const ci = r * w + c;
                    const clue = clues[ci];
                    if (clue === -1)
                        continue;
                    const cs = st.clueState[ci];
                    ctx.fillStyle = cs === 2 ? '#ef4444' : cs === 1 ? colors.muted : colors.ink;
                    ctx.globalAlpha = cs === 1 ? 0.45 : 1;
                    ctx.fillText(String(clue), ox + (c + 0.5) * cell, oy + (r + 0.5) * cell + 1);
                }
            }
            ctx.globalAlpha = 1;
            // Grid dots (vertices)
            const vw = w + 1;
            const dotR = Math.max(2.8, cell * 0.08);
            for (let r = 0; r <= h; r++) {
                for (let c = 0; c <= w; c++) {
                    const vi = r * vw + c;
                    const err = st.vertexError[vi];
                    ctx.fillStyle = err ? '#ef4444' : colors.ink;
                    ctx.beginPath();
                    ctx.arc(ox + c * cell, oy + r * cell, err ? dotR * 1.45 : dotR, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        },
        onPointerDown: (x, y, button, altMode, width, height) => {
            if (game.won)
                return false;
            const e = hitEdge(x, y, width, height);
            if (e < 0)
                return false;
            hintEdge = -1;
            const useCross = button === 2 || altMode;
            return useCross ? game.toggleCross(e) : game.toggleLine(e);
        },
        onPointerMove: (x, y, _buttons, _altMode, width, height) => {
            hoverEdge = hitEdge(x, y, width, height);
            return false;
        },
        onPointerLeave: () => { hoverEdge = -1; },
        clearTransient: () => { hoverEdge = -1; hintEdge = -1; },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    });
}
registerBundle('loopy', () => [loopyGame()]);
function bridgesGame() {
    const storageKey = 'puzzle.bridges.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Bridges.Game.restore(savedObj.game) : null;
    let game = restored ?? new Bridges.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let hoverEdge = -1;
    let dragFromIsland = -1;
    let dragX = 0;
    let dragY = 0;
    let hintEdge = -1;
    let hintAt = 0;
    function persist() {
        save(storageKey, { game: game.toJSON(), elapsed });
    }
    function layout(width, height) {
        const pad = 26;
        const w = game.puzzle.width;
        const h = game.puzzle.height;
        const step = Math.floor(Math.min((width - pad * 2) / Math.max(1, w - 1), (height - pad * 2) / Math.max(1, h - 1)));
        const bw = step * (w - 1);
        const bh = step * (h - 1);
        const ox = Math.floor((width - bw) / 2);
        const oy = Math.floor((height - bh) / 2);
        const radius = Math.max(11, Math.min(22, step * 0.36));
        return { step, ox, oy, radius };
    }
    function islandCenter(id, step, ox, oy) {
        const isl = game.puzzle.islands[id];
        return [ox + isl.c * step, oy + isl.r * step];
    }
    function hitIsland(x, y, width, height) {
        const { step, ox, oy, radius } = layout(width, height);
        const limit = radius * 1.25;
        for (const isl of game.puzzle.islands) {
            const [ix, iy] = islandCenter(isl.id, step, ox, oy);
            if (Math.hypot(x - ix, y - iy) <= limit)
                return isl.id;
        }
        return -1;
    }
    function hitChannel(x, y, width, height) {
        const { step, ox, oy, radius } = layout(width, height);
        const maxD = Math.max(13, step * 0.32);
        let best = -1;
        let bestD = maxD;
        for (const edge of game.puzzle.edges) {
            const [x1, y1] = islandCenter(edge.a, step, ox, oy);
            const [x2, y2] = islandCenter(edge.b, step, ox, oy);
            const dx = x2 - x1;
            const dy = y2 - y1;
            const len = Math.hypot(dx, dy);
            if (len < 1)
                continue;
            const proj = ((x - x1) * dx + (y - y1) * dy) / len;
            if (proj < radius * 0.6 || proj > len - radius * 0.6)
                continue;
            const px = x1 + (dx / len) * proj;
            const py = y1 + (dy / len) * proj;
            const d = Math.hypot(x - px, y - py);
            if (d < bestD) {
                bestD = d;
                best = edge.id;
            }
        }
        return best;
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <line x1="28" y1="28" x2="92" y2="28" stroke="var(--accent)" stroke-width="2.8"/>
      <line x1="28" y1="35" x2="92" y2="35" stroke="var(--accent)" stroke-width="2.8"/>
      <line x1="28" y1="31.5" x2="28" y2="88.5" stroke="var(--accent)" stroke-width="3.2"/>
      <line x1="92" y1="31.5" x2="92" y2="88.5" stroke="var(--accent)" stroke-width="3.2"/>
      <line x1="28" y1="88.5" x2="92" y2="88.5" stroke="var(--accent)" stroke-width="3.2"/>
      <circle cx="28" cy="31.5" r="14.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.4"/>
      <circle cx="92" cy="31.5" r="14.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.4"/>
      <circle cx="28" cy="88.5" r="14.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.4"/>
      <circle cx="92" cy="88.5" r="14.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.4"/>
      <text x="28" y="37" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">3</text>
      <text x="92" y="37" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">3</text>
      <text x="28" y="94" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">2</text>
      <text x="92" y="94" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">2</text>
    `);
    }
    return puzzleShell.register({
        id: 'bridges',
        title: tx => tx.bridgesTitle,
        intro: tx => tx.bridgesIntro,
        rules: tx => [tx.bridgesRules1, tx.bridgesRules2, tx.bridgesRules3],
        modeLabels: tx => [tx.bridgesModeA, tx.bridgesModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            const allSat = st.islandState.every(s => s === 1);
            const subtitle = allSat && !st.connected && st.errorCount === 0
                ? tx.bridgesDisconnected
                : tx.bridgesSub;
            return {
                statLabel: tx.bridgesStat,
                statValue: `${st.totalBridges}/${st.targetBridges}`,
                errorCount: st.errorCount,
                progressDone: Math.min(st.totalBridges, st.targetBridges),
                progressTotal: st.targetBridges,
                title: tx.bridgesReady,
                subtitle,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Bridges.Game(diff, seed);
            hintEdge = -1;
            dragFromIsland = -1;
        },
        reset: () => {
            game.reset();
            hintEdge = -1;
            dragFromIsland = -1;
        },
        undo: () => {
            hintEdge = -1;
            return game.undo();
        },
        hint: tx => {
            const h = game.hint();
            if (!h)
                return null;
            hintEdge = h.edgeId;
            hintAt = performance.now();
            return h.target < game.bridges[h.edgeId]
                ? tx.bridgesHintRemove
                : tx.bridgesHintAdd.replace('{n}', String(h.target));
        },
        draw: (ctx, width, height, colors, now) => {
            const { step, ox, oy, radius } = layout(width, height);
            const st = game.status;
            // Subtle guide grid dots
            ctx.fillStyle = colors.line;
            ctx.globalAlpha = colors.dark ? 0.25 : 0.4;
            for (let r = 0; r < game.puzzle.height; r++) {
                for (let c = 0; c < game.puzzle.width; c++) {
                    ctx.beginPath();
                    ctx.arc(ox + c * step, oy + r * step, 1.5, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            ctx.globalAlpha = 1;
            // Hover channel preview
            if (hoverEdge >= 0 && !game.won && !game.isBlocked(hoverEdge)) {
                const edge = game.puzzle.edges[hoverEdge];
                const [x1, y1] = islandCenter(edge.a, step, ox, oy);
                const [x2, y2] = islandCenter(edge.b, step, ox, oy);
                ctx.save();
                ctx.strokeStyle = colors.accent;
                ctx.globalAlpha = 0.24;
                ctx.lineWidth = Math.max(8, radius * 0.65);
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
                ctx.restore();
            }
            // Active drag rubber-band
            if (dragFromIsland >= 0 && !game.won) {
                const [x1, y1] = islandCenter(dragFromIsland, step, ox, oy);
                ctx.save();
                ctx.strokeStyle = colors.accent;
                ctx.globalAlpha = 0.5;
                ctx.lineWidth = 3;
                ctx.setLineDash([5, 4]);
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(dragX, dragY);
                ctx.stroke();
                ctx.restore();
            }
            // Built bridges
            for (const edge of game.puzzle.edges) {
                const cnt = game.bridges[edge.id];
                if (cnt === 0)
                    continue;
                const [x1, y1] = islandCenter(edge.a, step, ox, oy);
                const [x2, y2] = islandCenter(edge.b, step, ox, oy);
                ctx.strokeStyle = game.won ? '#10b981' : colors.accent;
                ctx.lineWidth = Math.max(2.6, radius * 0.18);
                ctx.lineCap = 'round';
                if (cnt === 1) {
                    ctx.beginPath();
                    ctx.moveTo(x1, y1);
                    ctx.lineTo(x2, y2);
                    ctx.stroke();
                }
                else {
                    const offset = Math.max(3.2, radius * 0.22);
                    const nx = edge.dir === 'h' ? 0 : offset;
                    const ny = edge.dir === 'h' ? offset : 0;
                    ctx.beginPath();
                    ctx.moveTo(x1 - nx, y1 - ny);
                    ctx.lineTo(x2 - nx, y2 - ny);
                    ctx.moveTo(x1 + nx, y1 + ny);
                    ctx.lineTo(x2 + nx, y2 + ny);
                    ctx.stroke();
                }
            }
            // Hint pulse channel
            if (hintEdge >= 0 && now - hintAt < 6000) {
                const edge = game.puzzle.edges[hintEdge];
                const [x1, y1] = islandCenter(edge.a, step, ox, oy);
                const [x2, y2] = islandCenter(edge.b, step, ox, oy);
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
                ctx.save();
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = 5 + pulse * 3;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
                ctx.restore();
            }
            // Islands
            ctx.font = `700 ${Math.round(radius * 1.05)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            for (const isl of game.puzzle.islands) {
                const [ix, iy] = islandCenter(isl.id, step, ox, oy);
                const state = st.islandState[isl.id];
                const isDragSrc = dragFromIsland === isl.id;
                ctx.fillStyle = state === 1
                    ? (colors.dark ? '#14532d' : '#dcfce7')
                    : state === 2
                        ? (colors.dark ? '#7f1d1d' : '#fee2e2')
                        : colors.surface;
                ctx.strokeStyle = isDragSrc
                    ? colors.accent
                    : state === 1
                        ? '#16a34a'
                        : state === 2
                            ? '#ef4444'
                            : colors.ink;
                ctx.lineWidth = isDragSrc ? 3 : 2.2;
                ctx.beginPath();
                ctx.arc(ix, iy, radius, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = state === 2 ? '#ef4444' : state === 1 ? (colors.dark ? '#86efac' : '#15803d') : colors.ink;
                ctx.fillText(String(isl.req), ix, iy + 1);
            }
        },
        onPointerDown: (x, y, button, altMode, width, height) => {
            if (game.won)
                return false;
            hintEdge = -1;
            const isl = hitIsland(x, y, width, height);
            if (isl >= 0) {
                dragFromIsland = isl;
                dragX = x;
                dragY = y;
                return false;
            }
            const ch = hitChannel(x, y, width, height);
            if (ch < 0)
                return false;
            const dir = button === 2 || altMode ? -1 : 1;
            const res = game.cycleEdge(ch, dir);
            if (res === 'blocked') {
                const loc = document.documentElement.lang in puzzlesText
                    ? document.documentElement.lang : 'en';
                puzzleShell.setBanner(puzzlesText[loc].bridgesBlocked);
                tone(180);
                return false;
            }
            return res === 'ok';
        },
        onPointerMove: (x, y, _buttons, _altMode, width, height) => {
            if (dragFromIsland >= 0) {
                dragX = x;
                dragY = y;
                return false;
            }
            hoverEdge = hitChannel(x, y, width, height);
            return false;
        },
        onPointerUp: (x, y, button, altMode, width, height) => {
            if (dragFromIsland < 0)
                return false;
            const from = dragFromIsland;
            dragFromIsland = -1;
            const to = hitIsland(x, y, width, height);
            if (to < 0 || to === from)
                return false;
            const eid = game.findEdge(from, to);
            if (eid < 0)
                return false;
            const dir = button === 2 || altMode ? -1 : 1;
            const res = game.cycleEdge(eid, dir);
            if (res === 'blocked') {
                const loc = document.documentElement.lang in puzzlesText
                    ? document.documentElement.lang : 'en';
                puzzleShell.setBanner(puzzlesText[loc].bridgesBlocked);
                tone(180);
                return false;
            }
            return res === 'ok';
        },
        onPointerLeave: () => {
            hoverEdge = -1;
            dragFromIsland = -1;
        },
        clearTransient: () => { hoverEdge = -1; dragFromIsland = -1; hintEdge = -1; },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    });
}
registerBundle('bridges', () => [bridgesGame()]);
function towersGame() {
    const storageKey = 'puzzle.towers.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Towers.Game.restore(savedObj.game) : null;
    let game = restored ?? new Towers.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let selected = 0;
    let hintIdx = -1;
    let hintAt = 0;
    function persist() {
        save(storageKey, { game: game.toJSON(), elapsed });
    }
    function layout(width, height) {
        const pad = 10;
        const total = game.puzzle.size + 2;
        const cell = Math.floor(Math.min((width - pad * 2) / total, (height - pad * 2) / total));
        const full = cell * total;
        const ox = Math.floor((width - full) / 2);
        const oy = Math.floor((height - full) / 2);
        return { cell, ox, oy, gx: ox + cell, gy: oy + cell, gw: cell * game.puzzle.size };
    }
    function hitCell(x, y, width, height) {
        const { cell, gx, gy } = layout(width, height);
        const c = Math.floor((x - gx) / cell);
        const r = Math.floor((y - gy) / cell);
        if (r < 0 || r >= game.puzzle.size || c < 0 || c >= game.puzzle.size)
            return -1;
        return r * game.puzzle.size + c;
    }
    function drawNotes(ctx, mask, n, x, y, cell, color) {
        if (mask === 0)
            return;
        const cols = n <= 4 ? 2 : 3;
        const rows = Math.ceil(n / cols);
        ctx.fillStyle = color;
        ctx.font = `600 ${Math.max(9, Math.round(cell * 0.24))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let d = 1; d <= n; d++) {
            if (!(mask & (1 << d)))
                continue;
            const idx = d - 1;
            const cr = Math.floor(idx / cols);
            const cc = idx % cols;
            const cx = x + ((cc + 0.5) / cols) * cell;
            const cy = y + ((cr + 0.5) / rows) * cell;
            ctx.fillText(String(d), cx, cy);
        }
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <g font-size="11" font-weight="700" text-anchor="middle" fill="var(--muted)" font-family="system-ui,sans-serif">
        <text x="40" y="18">2</text><text x="60" y="18">1</text><text x="80" y="18">3</text>
        <text x="18" y="44">2</text><text x="18" y="64">3</text><text x="18" y="84">1</text>
        <text x="102" y="44">2</text><text x="102" y="84">2</text>
      </g>
      <rect x="28" y="26" width="64" height="64" rx="5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2"/>
      <path d="M49.3 26v64M70.7 26v64M28 47.3h64M28 68.7h64" stroke="var(--line)" stroke-width="1.2"/>
      <g font-size="15" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
        <text x="38.7" y="42">2</text><text x="60" y="42" fill="var(--accent)">3</text><text x="81.3" y="42">1</text>
        <text x="38.7" y="63">1</text><text x="60" y="63">2</text><text x="81.3" y="63">3</text>
        <text x="38.7" y="85">3</text><text x="60" y="85">1</text><text x="81.3" y="85">2</text>
      </g>
    `);
    }
    return puzzleShell.register({
        id: 'towers',
        title: tx => tx.towersTitle,
        intro: tx => tx.towersIntro,
        rules: tx => [tx.towersRules1, tx.towersRules2, tx.towersRules3],
        modeLabels: tx => [tx.towersModeA, tx.towersModeB],
        preview,
        resumable: () => !game.won && game.started,
        numberPad: () => game.puzzle.size,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.towersStat,
                statValue: `${st.filledCount}/${st.totalCells}`,
                errorCount: st.errorCount,
                progressDone: st.filledCount,
                progressTotal: st.totalCells,
                title: tx.towersReady,
                subtitle: tx.towersSub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Towers.Game(diff, seed);
            selected = 0;
            hintIdx = -1;
        },
        reset: () => {
            game.reset();
            hintIdx = -1;
        },
        undo: () => {
            hintIdx = -1;
            return game.undo();
        },
        hint: tx => {
            const h = game.hint();
            if (!h)
                return null;
            selected = h.index;
            hintIdx = h.index;
            hintAt = performance.now();
            return h.fix ? tx.towersHintFix : tx.towersHintPlace.replace('{n}', String(h.value));
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, ox, oy, gx, gy, gw } = layout(width, height);
            const n = game.puzzle.size;
            const st = game.status;
            // Perimeter clues
            ctx.font = `700 ${Math.round(cell * 0.42)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const drawEdgeClue = (val, state, cx, cy) => {
                if (val <= 0)
                    return;
                ctx.fillStyle = state === 2 ? '#ef4444' : state === 1 ? colors.muted : colors.ink;
                ctx.globalAlpha = state === 1 ? 0.45 : 1;
                ctx.fillText(String(val), cx, cy);
            };
            for (let i = 0; i < n; i++) {
                drawEdgeClue(game.puzzle.top[i], st.topState[i], gx + (i + 0.5) * cell, oy + cell * 0.52);
                drawEdgeClue(game.puzzle.bottom[i], st.bottomState[i], gx + (i + 0.5) * cell, gy + gw + cell * 0.48);
                drawEdgeClue(game.puzzle.left[i], st.leftState[i], ox + cell * 0.52, gy + (i + 0.5) * cell);
                drawEdgeClue(game.puzzle.right[i], st.rightState[i], gx + gw + cell * 0.48, gy + (i + 0.5) * cell);
            }
            ctx.globalAlpha = 1;
            // Grid background
            ctx.fillStyle = colors.surface;
            ctx.fillRect(gx, gy, gw, gw);
            const selR = Math.floor(selected / n);
            const selC = selected % n;
            const selVal = game.values[selected];
            for (let r = 0; r < n; r++) {
                for (let c = 0; c < n; c++) {
                    const idx = r * n + c;
                    const x = gx + c * cell;
                    const y = gy + r * cell;
                    const v = game.values[idx];
                    const isGiven = game.puzzle.givens[idx] > 0;
                    if (idx === selected && !game.won) {
                        ctx.fillStyle = colors.wash;
                        ctx.fillRect(x, y, cell, cell);
                    }
                    else if ((r === selR || c === selC) && !game.won) {
                        ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.025)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    else if (selVal > 0 && v === selVal && !game.won) {
                        ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    if (st.cellError[idx]) {
                        ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    if (v > 0) {
                        ctx.fillStyle = st.cellError[idx] ? '#ef4444' : isGiven ? colors.ink : colors.accent;
                        ctx.font = `${isGiven ? 800 : 600} ${Math.round(cell * 0.52)}px system-ui, sans-serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(String(v), x + cell / 2, y + cell / 2 + 1);
                    }
                    else {
                        drawNotes(ctx, game.notes[idx], n, x, y, cell, colors.muted);
                    }
                }
            }
            // Grid lines
            ctx.strokeStyle = colors.line;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            for (let i = 1; i < n; i++) {
                ctx.moveTo(gx, gy + i * cell + 0.5);
                ctx.lineTo(gx + gw, gy + i * cell + 0.5);
                ctx.moveTo(gx + i * cell + 0.5, gy);
                ctx.lineTo(gx + i * cell + 0.5, gy + gw);
            }
            ctx.stroke();
            // Selected outline
            if (!game.won && selected >= 0) {
                ctx.strokeStyle = colors.accent;
                ctx.lineWidth = 2.5;
                ctx.strokeRect(gx + selC * cell + 1.5, gy + selR * cell + 1.5, cell - 3, cell - 3);
            }
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 2.2;
            ctx.strokeRect(gx, gy, gw, gw);
            // Hint pulse
            if (hintIdx >= 0 && now - hintAt < 6000) {
                const hr = Math.floor(hintIdx / n);
                const hc = hintIdx % n;
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
                ctx.save();
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = 3 + pulse * 2;
                ctx.strokeRect(gx + hc * cell + 2, gy + hr * cell + 2, cell - 4, cell - 4);
                ctx.restore();
            }
        },
        onPointerDown: (x, y, button, _altMode, width, height) => {
            const idx = hitCell(x, y, width, height);
            if (idx < 0)
                return false;
            selected = idx;
            hintIdx = -1;
            if (button === 2 && !game.won) {
                return game.setValue(idx, 0);
            }
            return false;
        },
        onDigit: (digit, altMode) => {
            if (game.won || selected < 0)
                return false;
            hintIdx = -1;
            if (digit === 0)
                return game.setValue(selected, 0);
            return altMode ? game.toggleNote(selected, digit) : game.setValue(selected, digit);
        },
        onArrow: (dr, dc) => {
            const n = game.puzzle.size;
            const r = (Math.floor(selected / n) + dr + n) % n;
            const c = (selected % n + dc + n) % n;
            selected = r * n + c;
            return true;
        },
        clearTransient: () => { hintIdx = -1; },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    });
}
registerBundle('towers', () => [towersGame()]);
function unequalGame() {
    const storageKey = 'puzzle.unequal.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Unequal.Game.restore(savedObj.game) : null;
    let game = restored ?? new Unequal.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let selected = 0;
    let hintIdx = -1;
    let hintAt = 0;
    function persist() {
        save(storageKey, { game: game.toJSON(), elapsed });
    }
    function layout(width, height) {
        const n = game.puzzle.size;
        const pad = 16;
        const avail = Math.min(width, height) - pad * 2;
        const gap = Math.max(12, Math.floor(avail / (n * 4.2)));
        const cell = Math.floor((avail - gap * (n - 1)) / n);
        const total = cell * n + gap * (n - 1);
        const ox = Math.floor((width - total) / 2);
        const oy = Math.floor((height - total) / 2);
        return { cell, gap, step: cell + gap, ox, oy };
    }
    function hitCell(x, y, width, height) {
        const { cell, step, ox, oy } = layout(width, height);
        const n = game.puzzle.size;
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                const cx = ox + c * step;
                const cy = oy + r * step;
                if (x >= cx && x <= cx + cell && y >= cy && y <= cy + cell)
                    return r * n + c;
            }
        }
        return -1;
    }
    function drawChevron(ctx, cx, cy, r, dir, color) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(2.2, r * 0.36);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        if (dir === 'left') { // '<'
            ctx.moveTo(cx + r * 0.6, cy - r * 0.8);
            ctx.lineTo(cx - r * 0.6, cy);
            ctx.lineTo(cx + r * 0.6, cy + r * 0.8);
        }
        else if (dir === 'right') { // '>'
            ctx.moveTo(cx - r * 0.6, cy - r * 0.8);
            ctx.lineTo(cx + r * 0.6, cy);
            ctx.lineTo(cx - r * 0.6, cy + r * 0.8);
        }
        else if (dir === 'up') { // '^'
            ctx.moveTo(cx - r * 0.8, cy + r * 0.6);
            ctx.lineTo(cx, cy - r * 0.6);
            ctx.lineTo(cx + r * 0.8, cy + r * 0.6);
        }
        else { // 'v'
            ctx.moveTo(cx - r * 0.8, cy - r * 0.6);
            ctx.lineTo(cx, cy + r * 0.6);
            ctx.lineTo(cx + r * 0.8, cy - r * 0.6);
        }
        ctx.stroke();
        ctx.restore();
    }
    function drawNotes(ctx, mask, n, x, y, cell, color) {
        if (mask === 0)
            return;
        const cols = n <= 4 ? 2 : 3;
        const rows = Math.ceil(n / cols);
        ctx.fillStyle = color;
        ctx.font = `600 ${Math.max(9, Math.round(cell * 0.25))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let d = 1; d <= n; d++) {
            if (!(mask & (1 << d)))
                continue;
            const idx = d - 1;
            const cr = Math.floor(idx / cols);
            const cc = idx % cols;
            ctx.fillText(String(d), x + ((cc + 0.5) / cols) * cell, y + ((cr + 0.5) / rows) * cell);
        }
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <g fill="var(--surface)" stroke="var(--line)" stroke-width="1.8">
        <rect x="12" y="12" width="26" height="26" rx="5"/><rect x="47" y="12" width="26" height="26" rx="5"/><rect x="82" y="12" width="26" height="26" rx="5"/>
        <rect x="12" y="47" width="26" height="26" rx="5"/><rect x="47" y="47" width="26" height="26" rx="5"/><rect x="82" y="47" width="26" height="26" rx="5"/>
        <rect x="12" y="82" width="26" height="26" rx="5"/><rect x="47" y="82" width="26" height="26" rx="5"/><rect x="82" y="82" width="26" height="26" rx="5"/>
      </g>
      <g fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M40 21l4 4-4 4"/><path d="M79 21l-4 4 4 4"/><path d="M21 41l4 4 4-4"/><path d="M56 79l4-4 4 4"/>
      </g>
      <g font-size="14" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
        <text x="25" y="30">3</text><text x="60" y="30" fill="var(--accent)">1</text><text x="95" y="30">2</text>
        <text x="60" y="65">3</text><text x="95" y="100">1</text>
      </g>
    `);
    }
    return puzzleShell.register({
        id: 'unequal',
        title: tx => tx.unequalTitle,
        intro: tx => tx.unequalIntro,
        rules: tx => [tx.unequalRules1, tx.unequalRules2, tx.unequalRules3],
        modeLabels: tx => [tx.unequalModeA, tx.unequalModeB],
        preview,
        resumable: () => !game.won && game.started,
        numberPad: () => game.puzzle.size,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.unequalStat,
                statValue: `${st.filledCount}/${st.totalCells}`,
                errorCount: st.errorCount,
                progressDone: st.filledCount,
                progressTotal: st.totalCells,
                title: tx.unequalReady,
                subtitle: tx.unequalSub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Unequal.Game(diff, seed);
            selected = 0;
            hintIdx = -1;
        },
        reset: () => {
            game.reset();
            hintIdx = -1;
        },
        undo: () => {
            hintIdx = -1;
            return game.undo();
        },
        hint: tx => {
            const h = game.hint();
            if (!h)
                return null;
            selected = h.index;
            hintIdx = h.index;
            hintAt = performance.now();
            return h.fix ? tx.unequalHintFix : tx.unequalHintPlace.replace('{n}', String(h.value));
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, gap, step, ox, oy } = layout(width, height);
            const n = game.puzzle.size;
            const st = game.status;
            const selR = Math.floor(selected / n);
            const selC = selected % n;
            const selVal = game.values[selected];
            // Cells
            for (let r = 0; r < n; r++) {
                for (let c = 0; c < n; c++) {
                    const idx = r * n + c;
                    const x = ox + c * step;
                    const y = oy + r * step;
                    const v = game.values[idx];
                    const isGiven = game.puzzle.givens[idx] > 0;
                    ctx.fillStyle = st.cellError[idx]
                        ? 'rgba(239, 68, 68, 0.22)'
                        : idx === selected && !game.won
                            ? colors.wash
                            : selVal > 0 && v === selVal && !game.won
                                ? (colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)')
                                : (r === selR || c === selC) && !game.won
                                    ? (colors.dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.025)')
                                    : colors.surface;
                    ctx.beginPath();
                    ctx.roundRect(x, y, cell, cell, 7);
                    ctx.fill();
                    ctx.strokeStyle = idx === selected && !game.won
                        ? colors.accent
                        : st.cellError[idx]
                            ? '#ef4444'
                            : colors.line;
                    ctx.lineWidth = idx === selected && !game.won ? 2.5 : 1.5;
                    ctx.stroke();
                    if (v > 0) {
                        ctx.fillStyle = st.cellError[idx] ? '#ef4444' : isGiven ? colors.ink : colors.accent;
                        ctx.font = `${isGiven ? 800 : 600} ${Math.round(cell * 0.54)}px system-ui, sans-serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(String(v), x + cell / 2, y + cell / 2 + 1);
                    }
                    else {
                        drawNotes(ctx, game.notes[idx], n, x, y, cell, colors.muted);
                    }
                }
            }
            // Inequality signs
            const signR = Math.max(4.5, gap * 0.34);
            for (let r = 0; r < n; r++) {
                for (let c = 0; c < n - 1; c++) {
                    const i = r * (n - 1) + c;
                    const s = game.puzzle.hSigns[i];
                    if (s === 0)
                        continue;
                    const a = game.values[r * n + c];
                    const b = game.values[r * n + c + 1];
                    const err = st.hError[i];
                    const sat = a > 0 && b > 0 && !err;
                    const col = err ? '#ef4444' : sat ? colors.muted : colors.ink;
                    drawChevron(ctx, ox + c * step + cell + gap / 2, oy + r * step + cell / 2, signR, s === -1 ? 'left' : 'right', col);
                }
            }
            for (let r = 0; r < n - 1; r++) {
                for (let c = 0; c < n; c++) {
                    const i = r * n + c;
                    const s = game.puzzle.vSigns[i];
                    if (s === 0)
                        continue;
                    const a = game.values[r * n + c];
                    const b = game.values[(r + 1) * n + c];
                    const err = st.vError[i];
                    const sat = a > 0 && b > 0 && !err;
                    const col = err ? '#ef4444' : sat ? colors.muted : colors.ink;
                    drawChevron(ctx, ox + c * step + cell / 2, oy + r * step + cell + gap / 2, signR, s === -1 ? 'up' : 'down', col);
                }
            }
            // Hint pulse
            if (hintIdx >= 0 && now - hintAt < 6000) {
                const hr = Math.floor(hintIdx / n);
                const hc = hintIdx % n;
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
                ctx.save();
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = 3 + pulse * 2;
                ctx.beginPath();
                ctx.roundRect(ox + hc * step + 1, oy + hr * step + 1, cell - 2, cell - 2, 7);
                ctx.stroke();
                ctx.restore();
            }
        },
        onPointerDown: (x, y, button, _altMode, width, height) => {
            const idx = hitCell(x, y, width, height);
            if (idx < 0)
                return false;
            selected = idx;
            hintIdx = -1;
            if (button === 2 && !game.won)
                return game.setValue(idx, 0);
            return false;
        },
        onDigit: (digit, altMode) => {
            if (game.won || selected < 0)
                return false;
            hintIdx = -1;
            if (digit === 0)
                return game.setValue(selected, 0);
            return altMode ? game.toggleNote(selected, digit) : game.setValue(selected, digit);
        },
        onArrow: (dr, dc) => {
            const n = game.puzzle.size;
            const r = (Math.floor(selected / n) + dr + n) % n;
            const c = (selected % n + dc + n) % n;
            selected = r * n + c;
            return true;
        },
        clearTransient: () => { hintIdx = -1; },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    });
}
registerBundle('unequal', () => [unequalGame()]);
function calcudokuGame() {
    const storageKey = 'puzzle.calcudoku.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Calcudoku.Game.restore(savedObj.game) : null;
    let game = restored ?? new Calcudoku.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let selected = 0;
    let hintIdx = -1;
    let hintAt = 0;
    function persist() {
        save(storageKey, { game: game.toJSON(), elapsed });
    }
    function layout(width, height) {
        const pad = 14;
        const n = game.puzzle.size;
        const cell = Math.floor((Math.min(width, height) - pad * 2) / n);
        const bw = cell * n;
        const ox = Math.floor((width - bw) / 2);
        const oy = Math.floor((height - bw) / 2);
        return { cell, bw, ox, oy };
    }
    function hitCell(x, y, width, height) {
        const { cell, ox, oy } = layout(width, height);
        const n = game.puzzle.size;
        const c = Math.floor((x - ox) / cell);
        const r = Math.floor((y - oy) / cell);
        if (r < 0 || r >= n || c < 0 || c >= n)
            return -1;
        return r * n + c;
    }
    function drawNotes(ctx, mask, n, x, y, cell, color) {
        if (mask === 0)
            return;
        const cols = n <= 4 ? 2 : 3;
        const rows = Math.ceil(n / cols);
        ctx.fillStyle = color;
        ctx.font = `600 ${Math.max(9, Math.round(cell * 0.2))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const topOff = cell * 0.26;
        const usableH = cell - topOff - 4;
        for (let d = 1; d <= n; d++) {
            if (!(mask & (1 << d)))
                continue;
            const idx = d - 1;
            const cr = Math.floor(idx / cols);
            const cc = idx % cols;
            ctx.fillText(String(d), x + ((cc + 0.5) / cols) * cell, y + topOff + ((cr + 0.5) / rows) * usableH);
        }
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <rect x="0" y="0" width="80" height="40" fill="var(--wash)" opacity="0.5"/>
      <rect x="80" y="0" width="40" height="80" fill="var(--match)" opacity="0.45"/>
      <rect x="0" y="40" width="40" height="80" fill="var(--match)" opacity="0.45"/>
      <rect x="40" y="80" width="80" height="40" fill="var(--wash)" opacity="0.5"/>
      <path d="M40 0v120M80 0v120M0 40h120M0 80h120" stroke="var(--line)" stroke-width="1"/>
      <path d="M80 0v80H40V40H0 M40 40v80 M40 80h80" fill="none" stroke="var(--ink)" stroke-width="2.8"/>
      <g font-size="11" font-weight="700" fill="var(--accent)" font-family="system-ui,sans-serif">
        <text x="6" y="14">5+</text><text x="86" y="14">6×</text><text x="6" y="54">1−</text><text x="46" y="54">2</text><text x="46" y="94">3+</text>
      </g>
      <g font-size="17" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
        <text x="20" y="32">2</text><text x="60" y="32">3</text><text x="100" y="32">1</text>
        <text x="60" y="72">2</text>
      </g>
    `);
    }
    return puzzleShell.register({
        id: 'calcudoku',
        title: tx => tx.calcudokuTitle,
        intro: tx => tx.calcudokuIntro,
        rules: tx => [tx.calcudokuRules1, tx.calcudokuRules2, tx.calcudokuRules3],
        modeLabels: tx => [tx.calcudokuModeA, tx.calcudokuModeB],
        preview,
        resumable: () => !game.won && game.started,
        numberPad: () => game.puzzle.size,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.calcudokuStat,
                statValue: `${st.filledCount}/${st.totalCells}`,
                errorCount: st.errorCount,
                progressDone: st.filledCount,
                progressTotal: st.totalCells,
                title: tx.calcudokuReady,
                subtitle: tx.calcudokuSub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Calcudoku.Game(diff, seed);
            selected = 0;
            hintIdx = -1;
        },
        reset: () => {
            game.reset();
            hintIdx = -1;
        },
        undo: () => {
            hintIdx = -1;
            return game.undo();
        },
        hint: tx => {
            const h = game.hint();
            if (!h)
                return null;
            selected = h.index;
            hintIdx = h.index;
            hintAt = performance.now();
            return h.fix ? tx.calcudokuHintFix : tx.calcudokuHintPlace.replace('{n}', String(h.value));
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, bw, ox, oy } = layout(width, height);
            const n = game.puzzle.size;
            const st = game.status;
            const selR = Math.floor(selected / n);
            const selC = selected % n;
            const selVal = game.values[selected];
            ctx.fillStyle = colors.surface;
            ctx.fillRect(ox, oy, bw, bw);
            // Cell backgrounds & numbers
            for (let r = 0; r < n; r++) {
                for (let c = 0; c < n; c++) {
                    const idx = r * n + c;
                    const x = ox + c * cell;
                    const y = oy + r * cell;
                    const cageId = game.puzzle.cellCage[idx];
                    const cageErr = st.cageState[cageId] === 2;
                    const v = game.values[idx];
                    if (cageErr || st.cellError[idx]) {
                        ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    else if (idx === selected && !game.won) {
                        ctx.fillStyle = colors.wash;
                        ctx.fillRect(x, y, cell, cell);
                    }
                    else if (selVal > 0 && v === selVal && !game.won) {
                        ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    else if ((r === selR || c === selC) && !game.won) {
                        ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.025)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    if (v > 0) {
                        ctx.fillStyle = st.cellError[idx] || cageErr ? '#ef4444' : colors.accent;
                        ctx.font = `700 ${Math.round(cell * 0.48)}px system-ui, sans-serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(String(v), x + cell / 2, y + cell * 0.58);
                    }
                    else {
                        drawNotes(ctx, game.notes[idx], n, x, y, cell, colors.muted);
                    }
                }
            }
            // Thin internal grid lines
            ctx.strokeStyle = colors.line;
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let i = 1; i < n; i++) {
                ctx.moveTo(ox, oy + i * cell + 0.5);
                ctx.lineTo(ox + bw, oy + i * cell + 0.5);
                ctx.moveTo(ox + i * cell + 0.5, oy);
                ctx.lineTo(ox + i * cell + 0.5, oy + bw);
            }
            ctx.stroke();
            // Bold cage borders
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            for (let r = 0; r < n; r++) {
                for (let c = 0; c < n; c++) {
                    const id = game.puzzle.cellCage[r * n + c];
                    const x = ox + c * cell;
                    const y = oy + r * cell;
                    if (c + 1 < n && game.puzzle.cellCage[r * n + c + 1] !== id) {
                        ctx.moveTo(x + cell, y);
                        ctx.lineTo(x + cell, y + cell);
                    }
                    if (r + 1 < n && game.puzzle.cellCage[(r + 1) * n + c] !== id) {
                        ctx.moveTo(x, y + cell);
                        ctx.lineTo(x + cell, y + cell);
                    }
                }
            }
            ctx.stroke();
            ctx.strokeRect(ox, oy, bw, bw);
            // Cage target labels
            ctx.font = `700 ${Math.max(10, Math.round(cell * 0.22))}px system-ui, sans-serif`;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            for (const cage of game.puzzle.cages) {
                const first = cage.cells[0];
                const r = Math.floor(first / n);
                const c = first % n;
                const cst = st.cageState[cage.id];
                ctx.fillStyle = cst === 2 ? '#ef4444' : cst === 1 ? colors.muted : colors.ink;
                ctx.globalAlpha = cst === 1 ? 0.5 : 1;
                ctx.fillText(Calcudoku.cageLabel(cage), ox + c * cell + 5, oy + r * cell + 4);
            }
            ctx.globalAlpha = 1;
            // Selected outline
            if (!game.won && selected >= 0) {
                ctx.strokeStyle = colors.accent;
                ctx.lineWidth = 2.4;
                ctx.strokeRect(ox + selC * cell + 2, oy + selR * cell + 2, cell - 4, cell - 4);
            }
            // Hint pulse
            if (hintIdx >= 0 && now - hintAt < 6000) {
                const hr = Math.floor(hintIdx / n);
                const hc = hintIdx % n;
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
                ctx.save();
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = 3 + pulse * 2;
                ctx.strokeRect(ox + hc * cell + 2, oy + hr * cell + 2, cell - 4, cell - 4);
                ctx.restore();
            }
        },
        onPointerDown: (x, y, button, _altMode, width, height) => {
            const idx = hitCell(x, y, width, height);
            if (idx < 0)
                return false;
            selected = idx;
            hintIdx = -1;
            if (button === 2 && !game.won)
                return game.setValue(idx, 0);
            return false;
        },
        onDigit: (digit, altMode) => {
            if (game.won || selected < 0)
                return false;
            hintIdx = -1;
            if (digit === 0)
                return game.setValue(selected, 0);
            return altMode ? game.toggleNote(selected, digit) : game.setValue(selected, digit);
        },
        onArrow: (dr, dc) => {
            const n = game.puzzle.size;
            const r = (Math.floor(selected / n) + dr + n) % n;
            const c = (selected % n + dc + n) % n;
            selected = r * n + c;
            return true;
        },
        clearTransient: () => { hintIdx = -1; },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    });
}
registerBundle('calcudoku', () => [calcudokuGame()]);
function unrulyGame() {
    const storageKey = 'puzzle.unruly.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Unruly.Game.restore(savedObj.game) : null;
    let game = restored ?? new Unruly.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let hoverIdx = -1;
    let hintIdx = -1;
    let hintAt = 0;
    function persist() {
        save(storageKey, { game: game.toJSON(), elapsed });
    }
    function layout(width, height) {
        const pad = 12;
        const n = game.puzzle.size;
        const cell = Math.floor((Math.min(width, height) - pad * 2) / n);
        const bw = cell * n;
        const ox = Math.floor((width - bw) / 2);
        const oy = Math.floor((height - bw) / 2);
        return { cell, bw, ox, oy };
    }
    function hitCell(x, y, width, height) {
        const { cell, ox, oy } = layout(width, height);
        const n = game.puzzle.size;
        const c = Math.floor((x - ox) / cell);
        const r = Math.floor((y - oy) / cell);
        if (r < 0 || r >= n || c < 0 || c >= n)
            return -1;
        return r * n + c;
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <rect x="4" y="4" width="26" height="26" rx="5" fill="#25323d"/><rect x="34" y="4" width="26" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/>
      <rect x="64" y="4" width="26" height="26" rx="5" fill="#25323d"/><rect x="94" y="4" width="22" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/>
      <rect x="4" y="34" width="26" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/><rect x="34" y="34" width="26" height="26" rx="5" fill="#25323d"/>
      <rect x="64" y="34" width="26" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/><rect x="94" y="34" width="22" height="26" rx="5" fill="#25323d"/>
      <rect x="4" y="64" width="26" height="26" rx="5" fill="#25323d"/><rect x="34" y="64" width="26" height="26" rx="5" fill="#25323d"/>
      <rect x="64" y="64" width="26" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/><rect x="94" y="64" width="22" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/>
      <rect x="4" y="94" width="26" height="22" rx="5" fill="#f3efe4" stroke="var(--line)"/><rect x="34" y="94" width="26" height="22" rx="5" fill="#f3efe4" stroke="var(--line)"/>
      <rect x="64" y="94" width="26" height="22" rx="5" fill="#25323d"/><rect x="94" y="94" width="22" height="22" rx="5" fill="#25323d"/>
      <circle cx="17" cy="17" r="3" fill="rgba(255,255,255,0.65)"/><circle cx="47" cy="47" r="3" fill="rgba(255,255,255,0.65)"/>
      <circle cx="77" cy="47" r="3" fill="rgba(37,50,61,0.5)"/>
    `);
    }
    return puzzleShell.register({
        id: 'unruly',
        title: tx => tx.unrulyTitle,
        intro: tx => tx.unrulyIntro,
        rules: tx => [tx.unrulyRules1, tx.unrulyRules2, tx.unrulyRules3],
        modeLabels: tx => [tx.unrulyModeA, tx.unrulyModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.unrulyStat,
                statValue: `${st.filledCount}/${st.totalCells}`,
                errorCount: st.errorCount,
                progressDone: st.filledCount,
                progressTotal: st.totalCells,
                title: tx.unrulyReady,
                subtitle: tx.unrulySub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Unruly.Game(diff, seed);
            hintIdx = -1;
        },
        reset: () => {
            game.reset();
            hintIdx = -1;
        },
        undo: () => {
            hintIdx = -1;
            return game.undo();
        },
        hint: tx => {
            const h = game.hint();
            if (!h)
                return null;
            hintIdx = h.index;
            hintAt = performance.now();
            return h.tile === 1 ? tx.unrulyHintDark : tx.unrulyHintLight;
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, bw, ox, oy } = layout(width, height);
            const n = game.puzzle.size;
            const st = game.status;
            ctx.fillStyle = colors.dark ? '#17202a' : '#e5eaf0';
            ctx.beginPath();
            ctx.roundRect(ox - 2, oy - 2, bw + 4, bw + 4, 10);
            ctx.fill();
            const darkTile = colors.dark ? '#0f172a' : '#25323d';
            const lightTile = colors.dark ? '#e2e8f0' : '#ffffff';
            const pad = Math.max(2, Math.round(cell * 0.07));
            for (let r = 0; r < n; r++) {
                for (let c = 0; c < n; c++) {
                    const idx = r * n + c;
                    const x = ox + c * cell;
                    const y = oy + r * cell;
                    const tile = game.tiles[idx];
                    const locked = game.puzzle.givens[idx] > 0;
                    const err = st.cellError[idx];
                    const tx = x + pad;
                    const ty = y + pad;
                    const ts = cell - pad * 2;
                    const rad = Math.max(4, Math.round(cell * 0.14));
                    if (tile === 0) {
                        ctx.fillStyle = idx === hoverIdx && !game.won
                            ? (colors.dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.06)')
                            : (colors.dark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.55)');
                        ctx.beginPath();
                        ctx.roundRect(tx, ty, ts, ts, rad);
                        ctx.fill();
                        ctx.strokeStyle = colors.line;
                        ctx.lineWidth = 1;
                        ctx.stroke();
                    }
                    else {
                        ctx.fillStyle = tile === 1 ? darkTile : lightTile;
                        ctx.beginPath();
                        ctx.roundRect(tx, ty, ts, ts, rad);
                        ctx.fill();
                        ctx.strokeStyle = err ? '#ef4444' : (tile === 1 ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.22)');
                        ctx.lineWidth = err ? 2.6 : 1.2;
                        ctx.stroke();
                        if (locked) {
                            ctx.fillStyle = tile === 1 ? 'rgba(255,255,255,0.55)' : 'rgba(37,50,61,0.45)';
                            ctx.beginPath();
                            ctx.arc(x + cell / 2, y + cell / 2, Math.max(2.5, cell * 0.09), 0, Math.PI * 2);
                            ctx.fill();
                        }
                    }
                }
            }
            // Hint pulse
            if (hintIdx >= 0 && now - hintAt < 6000) {
                const hr = Math.floor(hintIdx / n);
                const hc = hintIdx % n;
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
                ctx.save();
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = 3 + pulse * 2;
                ctx.beginPath();
                ctx.roundRect(ox + hc * cell + 2, oy + hr * cell + 2, cell - 4, cell - 4, 6);
                ctx.stroke();
                ctx.restore();
            }
        },
        onPointerDown: (x, y, button, altMode, width, height) => {
            if (game.won)
                return false;
            const idx = hitCell(x, y, width, height);
            if (idx < 0 || game.puzzle.givens[idx] > 0)
                return false;
            hintIdx = -1;
            const useLight = button === 2 || altMode;
            return game.toggleTile(idx, useLight ? 2 : 1);
        },
        onPointerMove: (x, y, _buttons, _altMode, width, height) => {
            hoverIdx = hitCell(x, y, width, height);
            return false;
        },
        onPointerLeave: () => { hoverIdx = -1; },
        clearTransient: () => { hoverIdx = -1; hintIdx = -1; },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    });
}
registerBundle('unruly', () => [unrulyGame()]);
function minesGame() {
    const key = 'mines.v1';
    const prefsKey = 'mines.prefs.v1';
    const root = get('#mines');
    const board = get('#mineBoard');
    const viewport = get('#mineWindow');
    const canvas = get('#mineCanvas');
    const ctx = canvas.getContext('2d');
    const timer = get('#mines time');
    const progress = get('#mines progress');
    const text = () => mineText[document.documentElement.lang];
    const saved = read(key);
    const savedPrefs = read(prefsKey);
    let tapFlag = isObject(savedPrefs)
        ? (typeof savedPrefs.tapFlag === 'boolean' ? savedPrefs.tapFlag : savedPrefs.swapButtons === true)
        : false;
    let animations = !isObject(savedPrefs) || savedPrefs.animations !== false;
    const savePrefs = () => save(prefsKey, { tapFlag, animations });
    const isDesktopLayout = () => window.matchMedia('(min-width: 861px)').matches;
    const defaultTile = 38;
    const defaultMarking = () => tapFlag;
    const restored = isObject(saved) && Mines.Game.restore(saved.game);
    const restoredConfig = !restored && isObject(saved) && isObject(saved.config)
        && (saved.config.mode === 'normal' || saved.config.mode === 'expert')
        && Mines.isValidSide(saved.config.side)
        && Mines.levels.includes(saved.config.level)
        ? saved.config
        : undefined;
    let game = restored
        || (restoredConfig ? Mines.create(restoredConfig.mode, restoredConfig.side, restoredConfig.level) : Mines.create('normal'));
    let elapsed = restored && typeof saved.elapsed === 'number' && Number.isFinite(saved.elapsed)
        ? Math.max(0, saved.elapsed) : 0;
    let last = performance.now();
    let paused = false;
    let gameEpoch = 0;
    let largeSaveTimer = 0;
    let largeDbPromise;
    function openLargeDB() {
        if (largeDbPromise)
            return largeDbPromise;
        if (typeof indexedDB === 'undefined')
            return Promise.resolve(null);
        largeDbPromise = new Promise(resolve => {
            try {
                const req = indexedDB.open('mountain.games', 1);
                req.onupgradeneeded = () => {
                    const db = req.result;
                    if (!db.objectStoreNames.contains('saves'))
                        db.createObjectStore('saves');
                };
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => resolve(null);
            }
            catch {
                resolve(null);
            }
        });
        return largeDbPromise;
    }
    function writeLargeDB(record) {
        void openLargeDB().then(db => {
            if (!db)
                return;
            try {
                const tx = db.transaction('saves', 'readwrite');
                const store = tx.objectStore('saves');
                if (record)
                    store.put(record, 'mines.large.v1');
                else
                    store.delete('mines.large.v1');
            }
            catch { /* ignore quota or private mode errors */ }
        });
    }
    function scheduleLargeSave(immediate = false) {
        if (largeSaveTimer) {
            clearTimeout(largeSaveTimer);
            largeSaveTimer = 0;
        }
        const flush = () => {
            if (game instanceof Mines.LargeGame && !game.over && (game.openCount || game.flagCount)) {
                writeLargeDB({ snapshot: game.snapshot(), elapsed });
            }
            else {
                writeLargeDB(null);
            }
        };
        if (immediate)
            flush();
        else
            largeSaveTimer = window.setTimeout(() => { largeSaveTimer = 0; flush(); }, 250);
    }
    if (restoredConfig && restoredConfig.side > Mines.maxNoGuessSide) {
        const startEpoch = gameEpoch;
        void openLargeDB().then(db => {
            if (!db)
                return;
            try {
                const tx = db.transaction('saves', 'readonly');
                const req = tx.objectStore('saves').get('mines.large.v1');
                req.onsuccess = () => {
                    if (gameEpoch !== startEpoch || game.openCount || game.flagCount)
                        return;
                    const rec = req.result;
                    if (!isObject(rec))
                        return;
                    const loaded = Mines.LargeGame.restoreSnapshot(rec.snapshot);
                    if (!loaded || loaded.board.side !== restoredConfig.side ||
                        loaded.board.level !== restoredConfig.level || loaded.mode !== restoredConfig.mode)
                        return;
                    game = loaded;
                    elapsed = typeof rec.elapsed === 'number' && Number.isFinite(rec.elapsed) ? Math.max(0, rec.elapsed) : 0;
                    last = performance.now();
                    render();
                };
            }
            catch { /* ignore */ }
        });
    }
    let marking = defaultMarking();
    let zoom = 1;
    let targetZoom = 1;
    let zoomFrame = 0;
    let zoomLast = 0;
    let zoomX;
    let zoomY;
    let canvasFrame = 0;
    let hoverTile = -1;
    let showFocus = false;
    let tapTile = -1;
    let tapX = 0;
    let tapY = 0;
    let suppressClickUntil = 0;
    let suppressMouseUntil = 0;
    let downTile = -1;
    let downButton = -1;
    let downX = 0;
    let downY = 0;
    let dragX = 0;
    let dragY = 0;
    let dragging = false;
    const dragThreshold = 12;
    const animItems = new Map();
    let shakeStart = 0;
    let winStart = 0;
    let highlightCells = [];
    let highlightStart = 0;
    let detailVis = 1;
    let lastCanvasTime = performance.now();
    let focus = restored && typeof saved.focus === 'number' && saved.focus >= 0 && saved.focus < game.cellCount
        ? saved.focus : restored ? restored.open.values().next().value ?? 0 : 0;
    const resumable = () => !game.over && !!(game.openCount || game.flagCount);
    function persist(immediate = false) {
        if (game instanceof Mines.Game) {
            save(key, game.over ? { game: game.fresh(), elapsed: 0 } : { game, elapsed, focus });
            scheduleLargeSave(true);
        }
        else {
            save(key, { config: { mode: game.mode, side: game.board.side, level: game.board.level } });
            scheduleLargeSave(immediate);
        }
    }
    function showTime() {
        const seconds = Math.floor(elapsed / 1000);
        timer.textContent = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
    }
    function setPaused(next) {
        if (paused === next)
            return;
        tick();
        paused = next;
        last = performance.now();
        root.classList.toggle('paused', paused);
        button('minePause').setAttribute('aria-pressed', String(paused));
        label('minePause', paused ? t.resume : t.pause);
        if (paused) {
            stopPan();
            resetMouseState();
        }
    }
    function tick() {
        const now = performance.now();
        if (game.openCount && !game.over && !paused && !root.hidden && !document.hidden && !dialog.open) {
            elapsed += now - last;
            showTime();
        }
        last = now;
    }
    window.setInterval(tick, 500);
    document.addEventListener('visibilitychange', () => {
        last = performance.now();
        if (!root.hidden)
            persist(true);
    });
    window.addEventListener('pagehide', () => { if (!root.hidden)
        persist(true); });
    function canAnimate() {
        return animations && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    function move(i, flag) {
        if (game.over || paused || dialog.open || i < 0 || i >= game.cellCount)
            return;
        tick();
        focus = i;
        const animate = canAnimate();
        const wasOpen = game.isOpen(i);
        const domGame = game instanceof Mines.Game ? game : undefined;
        const prevOpen = animate && domGame ? new Set(domGame.open) : undefined;
        const prevFlagged = game.isFlag(i);
        const prevWon = game.won;
        const prevHit = game.hit;
        const before = game.openCount, flags = game.flagCount;
        if (flag && !wasOpen && game.openCount > 0)
            game.flag(i);
        else
            game.reveal(i);
        if (wasOpen && game.openCount === before && !game.over) {
            const { side } = game.board;
            const x = i % side, y = Math.floor(i / side);
            const around = [];
            for (let r = Math.max(0, y - 1); r <= Math.min(side - 1, y + 1); r++) {
                for (let c = Math.max(0, x - 1); c <= Math.min(side - 1, x + 1); c++) {
                    const j = r * side + c;
                    if (j !== i && !game.isOpen(j) && !game.isFlag(j))
                        around.push(j);
                }
            }
            if (around.length) {
                highlightCells = around;
                highlightStart = performance.now();
            }
        }
        if (animate) {
            const now = performance.now();
            const { side } = game.board;
            const ox = i % side, oy = Math.floor(i / side);
            if (domGame && prevOpen) {
                for (const cell of domGame.open) {
                    if (!prevOpen.has(cell)) {
                        const dist = Math.hypot((cell % side) - ox, Math.floor(cell / side) - oy);
                        animItems.set(cell, { kind: 'reveal', start: now + Math.min(180, Math.round(dist * 16)), duration: 180 });
                    }
                }
            }
            else if (game instanceof Mines.LargeGame && game.lastOpened.length) {
                for (const cell of game.lastOpened) {
                    const dist = Math.hypot((cell % side) - ox, Math.floor(cell / side) - oy);
                    animItems.set(cell, { kind: 'reveal', start: now + Math.min(180, Math.round(dist * 16)), duration: 180 });
                }
                game.lastOpened = [];
            }
            if (!prevFlagged && game.isFlag(i)) {
                animItems.set(i, { kind: 'flag', start: now, duration: 200 });
            }
            if (prevHit < 0 && game.hit >= 0) {
                shakeStart = now;
                animItems.set(game.hit, { kind: 'hit', start: now, duration: 240 });
            }
            if (!prevWon && game.won)
                winStart = now;
        }
        if (game.hit >= 0)
            tone(135);
        else if (game.won) {
            tone(660);
            tone(880, .13);
        }
        else if (game.openCount !== before)
            tone(520);
        else if (game.flagCount !== flags)
            tone(360);
        render();
        persist();
    }
    function tileAtPoint(clientX, clientY) {
        const bRect = board.getBoundingClientRect();
        if (clientX < bRect.left || clientX >= bRect.right || clientY < bRect.top || clientY >= bRect.bottom)
            return -1;
        const { side } = game.board;
        const col = Math.floor((clientX - bRect.left) / (bRect.width / side));
        const row = Math.floor((clientY - bRect.top) / (bRect.height / side));
        if (col < 0 || col >= side || row < 0 || row >= side)
            return -1;
        return row * side + col;
    }
    function tileIndex(event) {
        return tileAtPoint(event.clientX, event.clientY);
    }
    function resetMouseState() {
        dragging = false;
        downTile = downButton = -1;
        viewport.classList.remove('dragging');
    }
    viewport.oncontextmenu = event => event.preventDefault();
    document.addEventListener('contextmenu', event => {
        if (!root.hidden)
            event.preventDefault();
    });
    viewport.addEventListener('mousedown', event => {
        if (performance.now() < suppressMouseUntil)
            return;
        if (event.button !== 0 && event.button !== 2)
            return;
        if (paused) {
            setPaused(false);
            suppressClickUntil = performance.now() + 150;
            return;
        }
        downButton = event.button;
        downTile = tileIndex(event);
        downX = dragX = event.clientX;
        downY = dragY = event.clientY;
        dragging = false;
    });
    window.addEventListener('mousemove', event => {
        if (downButton >= 0) {
            const mask = downButton === 0 ? 1 : 2;
            if (!(event.buttons & mask)) {
                resetMouseState();
                return;
            }
            if (!dragging) {
                if (Math.hypot(event.clientX - downX, event.clientY - downY) < dragThreshold)
                    return;
                dragging = true;
                downTile = -1;
                viewport.classList.add('dragging');
            }
            viewport.scrollLeft -= event.clientX - dragX;
            viewport.scrollTop -= event.clientY - dragY;
            dragX = event.clientX;
            dragY = event.clientY;
            return;
        }
        if (!root.hidden && !dialog.open) {
            const next = tileAtPoint(event.clientX, event.clientY);
            if (next !== hoverTile) {
                hoverTile = next;
                scheduleCanvas();
            }
        }
    });
    viewport.addEventListener('mouseleave', () => {
        if (hoverTile !== -1) {
            hoverTile = -1;
            scheduleCanvas();
        }
    });
    window.addEventListener('mouseup', event => {
        if (performance.now() < suppressMouseUntil)
            return;
        if (event.button !== downButton)
            return;
        const wasDragging = dragging;
        const pressedTile = downTile;
        const pressedButton = downButton;
        resetMouseState();
        if (wasDragging) {
            suppressClickUntil = performance.now() + 120;
            return;
        }
        if (pressedTile >= 0) {
            suppressClickUntil = performance.now() + 120;
            if (tileIndex(event) === pressedTile) {
                showFocus = false;
                move(pressedTile, pressedButton === 2 ? !tapFlag : marking);
            }
        }
    });
    const heldDirs = new Set();
    let panFrame = 0;
    let panLast = 0;
    function stopPan() {
        heldDirs.clear();
        if (panFrame) {
            cancelAnimationFrame(panFrame);
            panFrame = 0;
        }
    }
    function stepPan(now) {
        if (!heldDirs.size || root.hidden || dialog.open) {
            stopPan();
            return;
        }
        const dt = Math.min(0.05, (now - panLast) / 1000);
        panLast = now;
        const dx = (heldDirs.has('right') ? 1 : 0) - (heldDirs.has('left') ? 1 : 0);
        const dy = (heldDirs.has('down') ? 1 : 0) - (heldDirs.has('up') ? 1 : 0);
        const speed = 560;
        if (dx)
            viewport.scrollLeft += dx * speed * dt;
        if (dy)
            viewport.scrollTop += dy * speed * dt;
        panFrame = requestAnimationFrame(stepPan);
    }
    function moveFocus(dir) {
        const delta = { left: -1, right: 1, up: -game.board.side, down: game.board.side }[dir];
        focus = (focus + delta + game.cellCount) % game.cellCount;
        showFocus = true;
        scheduleCanvas();
    }
    const keyToDir = {
        w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down',
        a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right'
    };
    document.addEventListener('keydown', event => {
        if (root.hidden || dialog.open || event.altKey || event.metaKey || event.ctrlKey || event.isComposing)
            return;
        if (event.target instanceof HTMLElement &&
            (event.target.isContentEditable || event.target.matches('input, textarea, select')))
            return;
        const key = event.key.toLowerCase();
        if (paused) {
            if (key === ' ' || key === 'enter' || key === 'escape') {
                event.preventDefault();
                setPaused(false);
            }
            return;
        }
        if (key === 'q') {
            event.preventDefault();
            applyZoom(targetZoom / 1.2);
            return;
        }
        if (key === 'e') {
            event.preventDefault();
            applyZoom(targetZoom * 1.2);
            return;
        }
        if (key === 'f') {
            event.preventDefault();
            move(focus, true);
            return;
        }
        if ((key === 'enter' || key === ' ') && showFocus && event.target === board) {
            event.preventDefault();
            move(focus, marking);
            return;
        }
        const dir = keyToDir[key];
        if (!dir)
            return;
        event.preventDefault();
        const canScroll = viewport.scrollWidth > viewport.clientWidth + 1 ||
            viewport.scrollHeight > viewport.clientHeight + 1;
        if (canScroll) {
            heldDirs.add(dir);
            if (!panFrame) {
                panLast = performance.now();
                panFrame = requestAnimationFrame(stepPan);
            }
        }
        else {
            moveFocus(dir);
        }
    });
    document.addEventListener('keyup', event => {
        const dir = keyToDir[event.key.toLowerCase()];
        if (dir)
            heldDirs.delete(dir);
    });
    window.addEventListener('blur', () => { resetMouseState(); stopPan(); });
    function centerViewport() {
        viewport.scrollLeft = Math.max(0, (board.offsetWidth - viewport.clientWidth) / 2);
        viewport.scrollTop = Math.max(0, (board.offsetHeight - viewport.clientHeight) / 2);
    }
    function reset(mode, side = game.board.side, level = game.board.level) {
        closeModal();
        setPaused(false);
        gameEpoch++;
        game = Mines.create(mode, side, level);
        elapsed = focus = 0;
        hoverTile = -1;
        showFocus = false;
        animItems.clear();
        highlightCells = [];
        highlightStart = 0;
        shakeStart = winStart = 0;
        marking = defaultMarking();
        stopZoom();
        zoom = targetZoom = 1;
        board.classList.remove('zoomed');
        board.style.removeProperty('--zoom');
        persist(true);
        render();
        centerViewport();
        scheduleCanvas();
    }
    function start(mode) {
        if (!resumable())
            return reset(mode);
        modal(t.newGame + ' · ' + text()[mode]);
        paragraph(t.confirm);
        action(t.start, () => reset(mode));
        action(t.cancel, closeModal, false);
    }
    function describe(side, level) {
        const mines = Mines.mineCount(side, level);
        const density = (100 * mines / (side * side)).toFixed(1);
        return [side + '×' + side, text().mines.replace('{n}', String(mines)), text().density + ' ' + density + '%'].join(' · ');
    }
    function configure() {
        const m = text();
        let { side, level } = game.board;
        modal(m.setup);
        function options(title, values, select) {
            const group = document.createElement('fieldset');
            const legend = document.createElement('legend');
            legend.textContent = title;
            group.className = 'mine-options';
            group.append(legend);
            content.append(group);
            return values.map((value, i) => {
                const el = document.createElement('button');
                el.textContent = value;
                el.append(document.createElement('small'));
                el.onclick = () => { select(i); update(); };
                group.append(el);
                return el;
            });
        }
        const sizes = options(m.size, m.sizes, i => { side = Mines.sizes[i]; customInput.value = String(side); });
        const customRow = document.createElement('label');
        customRow.className = 'mine-custom-size';
        const customInput = document.createElement('input');
        customInput.type = 'number';
        customInput.min = String(Mines.minSide);
        customInput.max = String(Mines.maxSide);
        customInput.step = '1';
        customInput.inputMode = 'numeric';
        customInput.value = String(side);
        customInput.oninput = () => {
            const n = Math.floor(customInput.valueAsNumber);
            if (Number.isFinite(n) && n >= Mines.minSide && n <= Mines.maxSide) {
                side = n;
                update();
            }
        };
        customInput.onblur = () => {
            const n = Math.floor(customInput.valueAsNumber);
            side = Number.isFinite(n) ? Math.min(Mines.maxSide, Math.max(Mines.minSide, n)) : game.board.side;
            customInput.value = String(side);
            update();
        };
        customRow.append(m.customSize, customInput);
        content.append(customRow);
        const levels = options(t.difficulty, Mines.levels.map(l => t[l]), i => { level = Mines.levels[i]; });
        const summary = document.createElement('p');
        summary.className = 'mine-summary';
        summary.setAttribute('aria-live', 'polite');
        const largeNote = document.createElement('p');
        largeNote.className = 'mine-large-note';
        largeNote.textContent = m.largeNote;
        content.append(summary, largeNote);
        function update() {
            sizes.forEach((el, i) => {
                const n = Mines.sizes[i];
                el.setAttribute('aria-pressed', String(n === side));
                el.querySelector('small').textContent = n + '×' + n;
            });
            levels.forEach((el, i) => {
                const l = Mines.levels[i];
                el.setAttribute('aria-pressed', String(l === level));
                el.querySelector('small').textContent = m.mines.replace('{n}', String(Mines.mineCount(side, l)));
            });
            summary.textContent = describe(side, level);
            largeNote.hidden = side <= Mines.maxNoGuessSide;
        }
        update();
        if (resumable())
            paragraph(t.confirm);
        action(t.start + ' · ' + m[game.mode], () => {
            const n = Math.floor(customInput.valueAsNumber);
            if (Number.isFinite(n))
                side = Math.min(Mines.maxSide, Math.max(Mines.minSide, n));
            reset(game.mode, side, level);
        });
    }
    button('mineNew').onclick = configure;
    button('mineRestart').onclick = button('mineFloatRestart').onclick = () => reset(game.mode, game.board.side, game.board.level);
    function minZoom() {
        if (!isDesktopLayout())
            return 1;
        const fit = Math.min(viewport.clientWidth || 320, viewport.clientHeight || 320) / (game.board.side * defaultTile);
        return Math.min(1, Math.max(game.board.side > Mines.maxNoGuessSide ? 0.12 : 0.35, fit));
    }
    function maxZoom() {
        if (isDesktopLayout())
            return 3;
        const width = viewport.clientWidth || 320;
        return Math.min(game.board.side > Mines.maxNoGuessSide ? 80 : 6, Math.max(3, (game.board.side * 48) / width));
    }
    function stopZoom() {
        if (zoomFrame) {
            cancelAnimationFrame(zoomFrame);
            zoomFrame = 0;
        }
    }
    function setZoomImmediate(next, clientX, clientY) {
        if (Math.abs(next - zoom) < 0.0005 && (next === 1) === (zoom === 1))
            return;
        const vRect = viewport.getBoundingClientRect();
        const bRect = board.getBoundingClientRect();
        const px = clientX !== undefined ? clientX : vRect.left + viewport.clientWidth / 2;
        const py = clientY !== undefined ? clientY : vRect.top + viewport.clientHeight / 2;
        const ox = px - vRect.left;
        const oy = py - vRect.top;
        const rx = bRect.width > 0 ? (px - bRect.left) / bRect.width : 0.5;
        const ry = bRect.height > 0 ? (py - bRect.top) / bRect.height : 0.5;
        zoom = next;
        const zoomed = isDesktopLayout() ? Math.abs(zoom - 1) > 0.001 : zoom > 1;
        board.classList.toggle('zoomed', zoomed);
        if (zoom === 1)
            board.style.removeProperty('--zoom');
        else
            board.style.setProperty('--zoom', zoom.toFixed(4));
        if (!isDesktopLayout() && zoom === 1) {
            viewport.scrollTo(0, 0);
        }
        else {
            viewport.scrollLeft = rx * board.offsetWidth - ox;
            viewport.scrollTop = ry * board.offsetHeight - oy;
        }
        scheduleCanvas();
    }
    function stepZoom(now) {
        const dt = Math.min(0.05, (now - zoomLast) / 1000);
        zoomLast = now;
        const diff = targetZoom - zoom;
        if (Math.abs(diff) < 0.002 || !animations || root.hidden) {
            setZoomImmediate(targetZoom, zoomX, zoomY);
            zoomFrame = 0;
            return;
        }
        setZoomImmediate(zoom + diff * (1 - Math.exp(-18 * dt)), zoomX, zoomY);
        zoomFrame = requestAnimationFrame(stepZoom);
    }
    function applyZoom(next, clientX, clientY, immediate = false) {
        const low = minZoom();
        const clamped = Math.min(maxZoom(), Math.max(low, next));
        const target = Math.abs(clamped - 1) < 0.02 ? 1 : clamped;
        targetZoom = target;
        zoomX = clientX;
        zoomY = clientY;
        if (immediate || !animations || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            stopZoom();
            setZoomImmediate(target, clientX, clientY);
            return;
        }
        if (!zoomFrame) {
            zoomLast = performance.now();
            zoomFrame = requestAnimationFrame(stepZoom);
        }
    }
    viewport.addEventListener('wheel', event => {
        if (dialog.open)
            return;
        event.preventDefault();
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1;
        const delta = event.deltaY * unit;
        if (!delta)
            return;
        const factor = Math.min(1.35, Math.max(0.74, Math.exp(-delta * 0.002)));
        applyZoom(targetZoom * factor, event.clientX, event.clientY);
    }, { passive: false });
    let pinchDist = 0;
    let pinchZoom = 1;
    const touchDist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    viewport.addEventListener('touchstart', event => {
        suppressMouseUntil = performance.now() + 600;
        if (paused) {
            setPaused(false);
            suppressClickUntil = performance.now() + 200;
            return;
        }
        if (event.touches.length === 2) {
            stopZoom();
            tapTile = -1;
            pinchDist = touchDist(event.touches[0], event.touches[1]);
            pinchZoom = zoom;
        }
        else if (event.touches.length === 1) {
            const t0 = event.touches[0];
            tapTile = tileAtPoint(t0.clientX, t0.clientY);
            tapX = t0.clientX;
            tapY = t0.clientY;
        }
    }, { passive: true });
    viewport.addEventListener('touchmove', event => {
        if (event.touches.length === 2 && pinchDist > 0) {
            event.preventDefault();
            const t0 = event.touches[0], t1 = event.touches[1];
            const dist = touchDist(t0, t1);
            applyZoom(pinchZoom * (dist / pinchDist), (t0.clientX + t1.clientX) / 2, (t0.clientY + t1.clientY) / 2, true);
            suppressClickUntil = performance.now() + 300;
        }
        else if (tapTile >= 0 && event.touches.length === 1) {
            const t0 = event.touches[0];
            if (Math.hypot(t0.clientX - tapX, t0.clientY - tapY) > 14)
                tapTile = -1;
        }
    }, { passive: false });
    viewport.addEventListener('touchend', event => {
        if (pinchDist > 0 && event.touches.length < 2) {
            pinchDist = 0;
            suppressClickUntil = performance.now() + 300;
        }
        else if (tapTile >= 0 && event.touches.length === 0) {
            const i = tapTile;
            tapTile = -1;
            if (performance.now() >= suppressClickUntil) {
                showFocus = false;
                move(i, marking);
            }
        }
    }, { passive: true });
    viewport.addEventListener('touchcancel', () => { pinchDist = 0; tapTile = -1; }, { passive: true });
    viewport.addEventListener('scroll', () => scheduleCanvas(), { passive: true });
    window.addEventListener('resize', () => { if (!root.hidden)
        scheduleCanvas(); });
    function scheduleCanvas() {
        if (canvasFrame || root.hidden)
            return;
        canvasFrame = requestAnimationFrame(now => {
            canvasFrame = 0;
            drawCanvas(now);
        });
    }
    function fillRounded(c, x, y, w, h, r) {
        if (r <= 0.5) {
            c.fillRect(x, y, w, h);
            return;
        }
        c.beginPath();
        c.roundRect(x, y, w, h, r);
        c.fill();
    }
    function drawCanvas(now = performance.now()) {
        if (!ctx || root.hidden)
            return;
        const w = viewport.clientWidth;
        const h = viewport.clientHeight;
        if (!w || !h)
            return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.style.left = viewport.offsetLeft + 'px';
        canvas.style.top = viewport.offsetTop + 'px';
        canvas.style.width = w + 'px';
        canvas.style.height = h + 'px';
        const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
        if (canvas.width !== pw || canvas.height !== ph) {
            canvas.width = pw;
            canvas.height = ph;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        const vRect = viewport.getBoundingClientRect();
        const bRect = board.getBoundingClientRect();
        const { side } = game.board;
        if (!bRect.width)
            return;
        const animate = canAnimate();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastCanvasTime) / 1000));
        lastCanvasTime = now;
        let shakeOffset = 0;
        let needsMore = false;
        if (animate && shakeStart > 0) {
            const tShake = (now - shakeStart) / 280;
            if (tShake < 1) {
                shakeOffset = Math.sin(tShake * Math.PI * 5) * (1 - tShake) * 6;
                needsMore = true;
            }
            else
                shakeStart = 0;
        }
        else
            shakeStart = 0;
        const winElapsed = animate && winStart > 0 ? now - winStart : -1;
        if (winElapsed >= 0 && winElapsed < 650)
            needsMore = true;
        else
            winStart = 0;
        let highlightAlpha = 0;
        if (highlightStart > 0 && highlightCells.length) {
            const dur = animate ? 160 : 100;
            const p = (now - highlightStart) / dur;
            if (p < 1) {
                highlightAlpha = animate ? Math.sin(p * Math.PI) : 0.7;
                needsMore = true;
            }
            else {
                highlightStart = 0;
                highlightCells = [];
            }
        }
        const pitch = bRect.width / side;
        const rawDetail = pitch <= 9 ? 0 : pitch >= 15 ? 1 : (pitch - 9) / 6;
        const targetDetail = rawDetail * rawDetail * (3 - 2 * rawDetail);
        if (!animate) {
            detailVis = targetDetail;
        }
        else if (Math.abs(targetDetail - detailVis) > 0.004) {
            detailVis += (targetDetail - detailVis) * (1 - Math.exp(-16 * dt));
            needsMore = true;
        }
        else {
            detailVis = targetDetail;
        }
        const ox = bRect.left - vRect.left + shakeOffset;
        const oy = bRect.top - vRect.top;
        const c0 = Math.max(0, Math.floor(-ox / pitch));
        const c1 = Math.min(side - 1, Math.ceil((w - ox) / pitch));
        const r0 = Math.max(0, Math.floor(-oy / pitch));
        const r1 = Math.min(side - 1, Math.ceil((h - oy) / pitch));
        const style = getComputedStyle(document.body);
        const cMatch = style.getPropertyValue('--match').trim() || '#c2e7d4';
        const cSelected = style.getPropertyValue('--selected').trim() || '#99dbbe';
        const cSurface = style.getPropertyValue('--surface').trim() || '#fffffc';
        const cLine = style.getPropertyValue('--line').trim() || '#acc2b9';
        const cPink = style.getPropertyValue('--pink').trim() || '#ffe4db';
        const cRed = style.getPropertyValue('--red').trim() || '#d14e4a';
        const cAccent = style.getPropertyValue('--accent').trim() || '#18765f';
        const cInk = style.getPropertyValue('--ink').trim() || '#1a3934';
        const dark = document.body.dataset.mode === 'dark';
        const numColors = dark
            ? ['', '#91caff', '#92edc3', '#ffa591', '#d8b6ff', '#ffbed4', '#7beaf5', cInk, cInk]
            : ['', '#2866bd', '#137750', '#c14730', '#7351b5', '#973750', '#04748b', cInk, cInk];
        const gap = pitch >= 10 ? 1 : 0;
        const radius = pitch >= 14 ? Math.min(4, pitch * 0.09) : 0;
        const lost = game.hit >= 0;
        const bx = Math.max(0, ox), by = Math.max(0, oy);
        const bx2 = Math.min(w, ox + bRect.width), by2 = Math.min(h, oy + bRect.height);
        if (bx2 > bx && by2 > by) {
            ctx.fillStyle = cLine;
            ctx.globalAlpha = 0.55;
            ctx.fillRect(bx, by, bx2 - bx, by2 - by);
            ctx.globalAlpha = 1;
        }
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const fontSize = Math.max(7, Math.floor(pitch * 0.52));
        ctx.font = '700 ' + fontSize + 'px "Segoe UI",system-ui,sans-serif';
        for (const [k, item] of animItems) {
            if (!animate || now >= item.start + item.duration)
                animItems.delete(k);
        }
        if (animItems.size > 0)
            needsMore = true;
        for (let r = r0; r <= r1; r++) {
            const y = oy + r * pitch;
            const row = r * side;
            for (let c = c0; c <= c1; c++) {
                const i = row + c;
                const x = ox + c * pitch;
                const open = game.isOpen(i);
                const flag = game.isFlag(i);
                const mine = lost && game.isMine(i);
                const wrong = lost && flag && !mine;
                const size = Math.max(1, pitch - gap);
                const cx = x + size / 2, cy = y + size / 2;
                const anim = animate ? animItems.get(i) : undefined;
                let tileScale = 1, tileAlpha = 1, iconScale = 1;
                if (anim) {
                    const p = Math.min(1, Math.max(0, (now - anim.start) / anim.duration));
                    if (anim.kind === 'reveal') {
                        if (now < anim.start) {
                            // Still waiting for wave delay: draw covered tile before popping open.
                            ctx.fillStyle = cMatch;
                            fillRounded(ctx, x, y, size, size, radius);
                            continue;
                        }
                        const ease = 1 - Math.pow(1 - p, 3);
                        tileScale = 0.84 + 0.16 * ease;
                        tileAlpha = 0.4 + 0.6 * ease;
                    }
                    else if (anim.kind === 'flag') {
                        iconScale = p < 0.65 ? 0.35 + (p / 0.65) * 0.8 : 1.15 - ((p - 0.65) / 0.35) * 0.15;
                    }
                    else if (anim.kind === 'hit') {
                        tileScale = p < 0.45 ? 0.84 + (p / 0.45) * 0.24 : 1.08 - ((p - 0.45) / 0.55) * 0.08;
                    }
                }
                if (winElapsed >= 0 && flag) {
                    const delay = Math.min(260, (r + c) * 12);
                    const p = (winElapsed - delay) / 340;
                    if (p > 0 && p < 1)
                        iconScale = 1 + Math.sin(p * Math.PI) * 0.18;
                }
                const isCovered = !open && !mine && !wrong;
                if (tileScale !== 1 || tileAlpha !== 1) {
                    ctx.save();
                    ctx.globalAlpha = tileAlpha;
                    ctx.translate(cx, cy);
                    ctx.scale(tileScale, tileScale);
                    ctx.translate(-cx, -cy);
                }
                if (i === game.hit)
                    ctx.fillStyle = '#e45a45';
                else if (wrong)
                    ctx.fillStyle = cPink;
                else if (open || mine)
                    ctx.fillStyle = cSurface;
                else
                    ctx.fillStyle = i === hoverTile && !game.over ? cSelected : cMatch;
                fillRounded(ctx, x, y, size, size, isCovered ? radius : 0);
                if (flag && !wrong && detailVis < 0.999) {
                    ctx.save();
                    ctx.globalAlpha = tileAlpha * (1 - detailVis) * 0.42;
                    ctx.fillStyle = '#f76145';
                    fillRounded(ctx, x, y, size, size, radius);
                    ctx.restore();
                }
                else if (open && !mine && detailVis < 0.999) {
                    const n = game.clue(i);
                    if (n > 0) {
                        ctx.save();
                        ctx.globalAlpha = tileAlpha * (1 - detailVis) * 0.45;
                        ctx.fillStyle = numColors[n] || cInk;
                        ctx.fillRect(x, y, size, size);
                        ctx.restore();
                    }
                }
                if (detailVis > 0.01) {
                    const dScale = iconScale * (0.68 + 0.32 * detailVis);
                    const needTransform = dScale !== 1 || detailVis < 0.999;
                    if (needTransform) {
                        ctx.save();
                        ctx.globalAlpha = tileAlpha * detailVis;
                        if (dScale !== 1) {
                            ctx.translate(cx, cy);
                            ctx.scale(dScale, dScale);
                            ctx.translate(-cx, -cy);
                        }
                    }
                    if (wrong) {
                        const s = size * 0.24;
                        ctx.strokeStyle = cRed;
                        ctx.lineWidth = Math.max(1.5, size * 0.08);
                        ctx.lineCap = 'round';
                        ctx.beginPath();
                        ctx.moveTo(cx - s, cy - s);
                        ctx.lineTo(cx + s, cy + s);
                        ctx.moveTo(cx + s, cy - s);
                        ctx.lineTo(cx - s, cy + s);
                        ctx.stroke();
                    }
                    else if (flag) {
                        const s = size * 0.28;
                        ctx.strokeStyle = cInk;
                        ctx.lineWidth = Math.max(1.5, size * 0.08);
                        ctx.lineCap = 'round';
                        ctx.beginPath();
                        ctx.moveTo(cx - s * 0.2, cy + s);
                        ctx.lineTo(cx - s * 0.2, cy - s);
                        ctx.moveTo(cx - s * 0.85, cy + s);
                        ctx.lineTo(cx + s * 0.85, cy + s);
                        ctx.stroke();
                        ctx.fillStyle = '#f76145';
                        ctx.beginPath();
                        ctx.moveTo(cx - s * 0.1, cy - s);
                        ctx.lineTo(cx + s, cy - s * 0.42);
                        ctx.lineTo(cx - s * 0.1, cy + s * 0.16);
                        ctx.closePath();
                        ctx.fill();
                    }
                    else if (mine) {
                        const mColor = i === game.hit ? '#ffffff' : cInk;
                        const mr = size * 0.22;
                        const spike = size * 0.32;
                        ctx.strokeStyle = mColor;
                        ctx.lineWidth = Math.max(1.4, size * 0.075);
                        ctx.lineCap = 'round';
                        ctx.beginPath();
                        ctx.moveTo(cx - spike, cy);
                        ctx.lineTo(cx + spike, cy);
                        ctx.moveTo(cx, cy - spike);
                        ctx.lineTo(cx, cy + spike);
                        const ds = spike * 0.72;
                        ctx.moveTo(cx - ds, cy - ds);
                        ctx.lineTo(cx + ds, cy + ds);
                        ctx.moveTo(cx + ds, cy - ds);
                        ctx.lineTo(cx - ds, cy + ds);
                        ctx.stroke();
                        ctx.fillStyle = mColor;
                        ctx.beginPath();
                        ctx.arc(cx, cy, mr, 0, Math.PI * 2);
                        ctx.fill();
                        if (size >= 16) {
                            ctx.fillStyle = i === game.hit ? '#e45a45' : cSurface;
                            ctx.beginPath();
                            ctx.arc(cx - mr * 0.35, cy - mr * 0.35, mr * 0.24, 0, Math.PI * 2);
                            ctx.fill();
                        }
                    }
                    else if (open) {
                        const n = game.clue(i);
                        if (n > 0) {
                            ctx.fillStyle = numColors[n] || cInk;
                            ctx.fillText(String(n), cx, cy + size * 0.03);
                        }
                    }
                    if (needTransform)
                        ctx.restore();
                }
                if (tileScale !== 1 || tileAlpha !== 1)
                    ctx.restore();
                if (highlightAlpha > 0 && highlightCells.includes(i) && isCovered) {
                    ctx.save();
                    ctx.globalAlpha = 0.28 * highlightAlpha;
                    ctx.fillStyle = cAccent;
                    fillRounded(ctx, x, y, size, size, radius);
                    ctx.globalAlpha = 0.85 * highlightAlpha;
                    ctx.strokeStyle = cAccent;
                    ctx.lineWidth = Math.max(1.5, Math.min(2.5, size * 0.07));
                    if (radius > 0.5) {
                        ctx.beginPath();
                        ctx.roundRect(x + 1, y + 1, Math.max(1, size - 2), Math.max(1, size - 2), Math.max(0, radius - 0.5));
                        ctx.stroke();
                    }
                    else {
                        ctx.strokeRect(x + 1, y + 1, Math.max(1, size - 2), Math.max(1, size - 2));
                    }
                    ctx.restore();
                }
                if (showFocus && i === focus) {
                    ctx.strokeStyle = cAccent;
                    ctx.lineWidth = 2;
                    ctx.strokeRect(x + 1, y + 1, Math.max(1, size - 2), Math.max(1, size - 2));
                }
            }
        }
        if (needsMore)
            scheduleCanvas();
    }
    function renderSettings(container) {
        const m = text();
        const box = document.createElement('div');
        box.className = 'mine-pref';
        const modeHeading = document.createElement('div');
        modeHeading.className = 'mine-pref-title';
        modeHeading.textContent = m.modeTitle;
        const modeGroup = document.createElement('div');
        modeGroup.className = 'record-filter';
        const normalBtn = document.createElement('button');
        const expertBtn = document.createElement('button');
        normalBtn.textContent = m.normal;
        expertBtn.textContent = m.expert;
        function syncMode() {
            normalBtn.setAttribute('aria-pressed', String(game.mode === 'normal'));
            expertBtn.setAttribute('aria-pressed', String(game.mode === 'expert'));
        }
        normalBtn.onclick = () => { if (game.mode !== 'normal')
            start('normal'); };
        expertBtn.onclick = () => { if (game.mode !== 'expert')
            start('expert'); };
        syncMode();
        modeGroup.append(normalBtn, expertBtn);
        const modeDivider = document.createElement('hr');
        modeDivider.className = 'settings-divider';
        box.append(modeHeading, modeGroup, modeDivider);
        const heading = document.createElement('div');
        heading.className = 'mine-pref-title';
        heading.textContent = m.tapAction;
        const group = document.createElement('div');
        group.className = 'record-filter';
        const digBtn = document.createElement('button');
        const flagBtn = document.createElement('button');
        digBtn.textContent = m.dig;
        flagBtn.textContent = m.flag;
        const tapHelp = document.createElement('small');
        function sync() {
            digBtn.setAttribute('aria-pressed', String(!tapFlag));
            flagBtn.setAttribute('aria-pressed', String(tapFlag));
            tapHelp.textContent = m.tapHelp
                .replace('{l}', tapFlag ? m.flag : m.dig)
                .replace('{r}', tapFlag ? m.dig : m.flag);
        }
        digBtn.onclick = () => { tapFlag = false; marking = false; savePrefs(); sync(); render(); };
        flagBtn.onclick = () => { tapFlag = true; marking = true; savePrefs(); sync(); render(); };
        sync();
        group.append(digBtn, flagBtn);
        box.append(heading, group, tapHelp);
        const animDivider = document.createElement('hr');
        animDivider.className = 'settings-divider';
        const animToggle = document.createElement('label');
        const animInput = document.createElement('input');
        animInput.type = 'checkbox';
        animInput.checked = animations;
        animInput.onchange = () => {
            animations = animInput.checked;
            savePrefs();
            render();
        };
        animToggle.append(m.animations, animInput);
        const animHelp = document.createElement('small');
        animHelp.textContent = m.animHelp;
        box.append(animDivider, animToggle, animHelp);
        container.append(box);
    }
    button('mineOptions').onclick = () => {
        modal(text().settings);
        renderSettings(content);
    };
    button('mineNormal').onclick = () => { if (game.mode !== 'normal')
        start('normal'); };
    button('mineExpert').onclick = () => { if (game.mode !== 'expert')
        start('expert'); };
    button('mineDig').onclick = () => { marking = false; render(); };
    button('mineFlag').onclick = () => { marking = true; render(); };
    button('minePause').onclick = () => {
        if (!game.openCount || game.over)
            return;
        setPaused(!paused);
    };
    function drawTile(tile, n, icon) {
        tile.className = 'mine-tile' + (n === undefined ? ' covered' : '');
        if (n)
            tile.dataset.n = String(n);
        else
            delete tile.dataset.n;
        if (icon)
            tile.innerHTML = '<svg aria-hidden="true"><use href="#' + icon + '"/></svg>';
        else
            tile.textContent = n ? String(n) : '';
    }
    function render() {
        const m = text();
        const { side, level } = game.board;
        root.classList.toggle('no-anim', !animations);
        board.style.setProperty('--side', String(side));
        const colon = document.documentElement.lang === 'en' ? ': ' : '：';
        get('#mineSetup span').textContent = t.difficulty + colon + side + '×' + side + ' · ' + t[level];
        label('mineRestart', m.restart);
        label('mineOptions', m.settings);
        const lost = game.hit >= 0;
        const expert = game.mode === 'expert';
        const remaining = game.board.total - game.flagCount;
        showTime();
        label('mineBoard', m.title);
        label('minePause', paused ? t.resume : t.pause);
        button('minePause').setAttribute('aria-pressed', String(paused));
        button('minePause').disabled = !game.openCount || game.over;
        button('mineNormal').textContent = m.normal;
        button('mineExpert').textContent = m.expert;
        button('mineNormal').setAttribute('aria-pressed', String(!expert));
        button('mineExpert').setAttribute('aria-pressed', String(expert));
        get('.mine-count b').textContent = String(remaining);
        get('.mine-count span').textContent = m.flags;
        get('.mine-count').title = m.flags;
        const statusText = game.won ? m.win : game.guessed ? m.guess : lost ? m.loss :
            game.openCount ? m.playing : m.ready;
        get('.mine-message').classList.toggle('lost', lost);
        get('.mine-message h2').textContent = statusText;
        get('.mine-message p').textContent = game.won ? m.result : game.guessed ? m.changed : lost ? m.exploded :
            expert ? m.expertRule : m.normalRule;
        const overlay = get('#mineOverlay');
        overlay.hidden = !game.over;
        overlay.classList.toggle('lost', lost);
        get('#mineOutcome').textContent = statusText;
        get('#mineFloatRestart span').textContent = m.restart;
        progress.max = game.cellCount - game.board.total;
        progress.value = game.openCount;
        progress.setAttribute('aria-label', m.progress);
        get('.mine-progress span').textContent = m.progress;
        get('.mine-progress b').textContent = progress.value + ' / ' + progress.max;
        get('#mineDig span').textContent = m.dig;
        get('#mineFlag span').textContent = m.flag;
        button('mineDig').setAttribute('aria-pressed', String(!marking));
        button('mineFlag').setAttribute('aria-pressed', String(marking));
        button('mineDig').disabled = button('mineFlag').disabled = game.over;
        get('#mineNew span').textContent = t.newGame;
        scheduleCanvas();
    }
    function preview() {
        const sample = document.createElement('div');
        sample.className = 'preview mine-preview';
        sample.setAttribute('aria-hidden', 'true');
        for (const value of ['..1F..', '.1112.', '.2001F', 'F21011', '..2110', '...F10'].join('')) {
            const tile = document.createElement('span');
            drawTile(tile, /\d/.test(value) ? Number(value) : undefined, value === 'F' ? 'pennant' : undefined);
            sample.append(tile);
        }
        return sample;
    }
    return {
        id: 'mines', title: () => text().title, category: () => t.category, description: () => text().intro,
        preview, resumable,
        render: () => {
            last = performance.now();
            render();
            if (!viewport.scrollLeft && !viewport.scrollTop) {
                requestAnimationFrame(() => { centerViewport(); scheduleCanvas(); });
            }
        },
        leave: () => { setPaused(false); stopPan(); stopZoom(); resetMouseState(); tick(); persist(true); if (game.over)
            start(game.mode); },
        help: () => {
            modal(t.help);
            const m = text();
            function section(title, items) {
                const wrap = document.createElement('div');
                wrap.className = 'mine-help-section';
                const h3 = document.createElement('h3');
                h3.textContent = title;
                wrap.append(h3);
                for (const line of items) {
                    const p = document.createElement('p');
                    p.textContent = line;
                    wrap.append(p);
                }
                content.append(wrap);
            }
            section(m.gameplayTitle, [m.rules, m.modes]);
            section(m.controlsTitle, [m.controls, m.keyControls]);
        },
        settings: renderSettings
    };
}
registerBundle('mines', () => [minesGame()]);
function hexcellsGame() {
    const key = 'hexcells.v1';
    const prefsKey = 'hexcells.prefs.v1';
    const BASE_R = 24;
    const DRAW_R = 22.0;
    const MARGIN = 14;
    const SQRT3 = Math.sqrt(3);
    const root = get('#hexcells');
    const board = get('#hexBoard');
    const viewport = get('#hexWindow');
    const canvas = get('#hexCanvas');
    const ctx = canvas.getContext('2d');
    const timer = get('#hexcells time');
    const progress = get('#hexcells progress');
    const text = () => hexcellsText[document.documentElement.lang];
    const saved = read(key);
    const savedPrefs = read(prefsKey);
    let tapBlack = isObject(savedPrefs) && typeof savedPrefs.tapBlack === 'boolean'
        ? savedPrefs.tapBlack : (isObject(savedPrefs) && savedPrefs.swapButtons === true);
    let autoReveal = !isObject(savedPrefs) || savedPrefs.autoReveal !== false;
    let autoDim = !isObject(savedPrefs) || savedPrefs.autoDim !== false;
    let animations = !isObject(savedPrefs) || savedPrefs.animations !== false;
    const savePrefs = () => save(prefsKey, { tapBlack, autoReveal, autoDim, animations });
    const isMobileUI = () => window.matchMedia('(pointer: coarse), (max-width: 860px)').matches;
    const isDesktopLayout = () => window.matchMedia('(min-width: 861px)').matches;
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Hexcells.Game.restore(savedObj.game) : null;
    let game = restored ?? new Hexcells.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let last = performance.now();
    let modeBlack = tapBlack;
    let zoom = 1;
    let paused = false;
    const overlay = get('#hexOverlay');
    const outcomeEl = get('#hexOutcome');
    const tooltip = get('#hexTooltip');
    const paper = get('#hexcells .paper');
    // Interactive highlight, hover & animation state
    let activeNeighborCell = -1;
    let activeFlowerCell = -1;
    let activeLineId = -1;
    let activeHint = null;
    let hoverKind = '';
    let hoverId = -1;
    let focusCell = 0;
    let wrongFlashCell = -1;
    let wrongFlashStart = 0;
    const revealAnims = new Map();
    let introAnimStart = 0;
    let winAnimStart = 0;
    let winOrigin = 0;
    let highlightAnimStart = 0;
    let entered = false;
    let rafId = 0;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const animEnabled = () => animations && !reducedMotion?.matches;
    // Mouse & touch gesture state (mirrors mines-ui.ts)
    let suppressClickUntil = 0;
    let suppressMouseUntil = 0;
    let downKind = '';
    let downId = -1;
    let downButton = -1;
    let leftDown = false;
    let rightDown = false;
    let bothDragging = false;
    let dragX = 0;
    let dragY = 0;
    let geomKey = '';
    let cellCenters = [];
    let lineGeoms = [];
    let bounds = { minX: 0, minY: 0, width: 320, height: 320 };
    let currentScale = 1;
    const resumable = () => !game.won && game.started;
    function persist() {
        save(key, { game: game.toJSON(), elapsed });
    }
    function showTime() {
        const seconds = Math.floor(elapsed / 1000);
        timer.textContent = [Math.floor(seconds / 60), seconds % 60]
            .map(n => String(n).padStart(2, '0')).join(':');
    }
    function tick() {
        const now = performance.now();
        if (game.started && !game.won && !paused && !root.hidden && !document.hidden && !dialog.open) {
            elapsed += now - last;
            showTime();
        }
        last = now;
    }
    window.setInterval(tick, 500);
    document.addEventListener('visibilitychange', () => {
        last = performance.now();
        if (!root.hidden)
            persist();
    });
    window.addEventListener('pagehide', () => { if (!root.hidden)
        persist(); });
    // ---- Geometry & Coordinate Mapping ----
    function ensureGeometry() {
        const puzzle = game.puzzle;
        const pKey = puzzle.difficulty + ':' + puzzle.seed;
        if (geomKey === pKey)
            return;
        geomKey = pKey;
        cellCenters = [];
        lineGeoms = [];
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const c of puzzle.cells) {
            const p = Hexcells.axialToPixel(c.q, c.r, BASE_R);
            cellCenters.push(p);
            if (p.x - BASE_R < minX)
                minX = p.x - BASE_R;
            if (p.x + BASE_R > maxX)
                maxX = p.x + BASE_R;
            if (p.y - BASE_R < minY)
                minY = p.y - BASE_R;
            if (p.y + BASE_R > maxY)
                maxY = p.y + BASE_R;
        }
        for (const line of puzzle.lines) {
            const p = Hexcells.axialToPixel(line.q, line.r, BASE_R);
            const first = cellCenters[line.cells[0]];
            const lx = first.x + (p.x - first.x) * 0.84;
            const ly = first.y + (p.y - first.y) * 0.84;
            const angle = Math.atan2(first.y - ly, first.x - lx);
            lineGeoms.push({ id: line.id, x: lx, y: ly, angle });
            const pad = 20;
            if (lx - pad < minX)
                minX = lx - pad;
            if (lx + pad > maxX)
                maxX = lx + pad;
            if (ly - pad < minY)
                minY = ly - pad;
            if (ly + pad > maxY)
                maxY = ly + pad;
        }
        bounds = {
            minX: minX - MARGIN,
            minY: minY - MARGIN,
            width: Math.max(120, maxX - minX + MARGIN * 2),
            height: Math.max(120, maxY - minY + MARGIN * 2),
        };
    }
    function computeScale() {
        ensureGeometry();
        if (isDesktopLayout()) {
            return zoom;
        }
        const vw = viewport.clientWidth || 320;
        const vh = viewport.clientHeight || 320;
        const fit = Math.min(1, vw / bounds.width, vh / bounds.height);
        return fit * zoom;
    }
    function syncCanvasSize() {
        ensureGeometry();
        currentScale = computeScale();
        const cssW = Math.max(1, Math.round(bounds.width * currentScale));
        const cssH = Math.max(1, Math.round(bounds.height * currentScale));
        board.style.width = cssW + 'px';
        board.style.height = cssH + 'px';
        const dpr = Math.min(3, window.devicePixelRatio || 1);
        const pxW = Math.max(1, Math.round(cssW * dpr));
        const pxH = Math.max(1, Math.round(cssH * dpr));
        if (canvas.width !== pxW || canvas.height !== pxH) {
            canvas.width = pxW;
            canvas.height = pxH;
        }
    }
    function hitTestClient(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0)
            return { kind: '', id: -1 };
        const wx = ((clientX - rect.left) / rect.width) * bounds.width + bounds.minX;
        const wy = ((clientY - rect.top) / rect.height) * bounds.height + bounds.minY;
        // 1. Check line clues first (small circular hit targets outside cells)
        for (const lg of lineGeoms) {
            const dx = wx - lg.x;
            const dy = wy - lg.y;
            if (dx * dx + dy * dy <= 18 * 18) {
                return { kind: 'line', id: lg.id };
            }
        }
        // 2. Exact flat-top hexagon hit test
        const halfH = (SQRT3 / 2) * DRAW_R;
        for (let i = 0; i < cellCenters.length; i++) {
            const c = cellCenters[i];
            const dx = Math.abs(wx - c.x);
            const dy = Math.abs(wy - c.y);
            if (dy <= halfH && dx <= DRAW_R && dx + dy / SQRT3 <= DRAW_R) {
                return { kind: 'cell', id: i };
            }
        }
        return { kind: '', id: -1 };
    }
    // ---- High-DPI Canvas Renderer ----
    function hexPath(cx, cy, r) {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const a = (Math.PI / 3) * i;
            const x = cx + r * Math.cos(a);
            const y = cy + r * Math.sin(a);
            if (i === 0)
                ctx.moveTo(x, y);
            else
                ctx.lineTo(x, y);
        }
        ctx.closePath();
    }
    function scheduleDraw() {
        if (rafId)
            return;
        rafId = requestAnimationFrame(now => {
            rafId = 0;
            draw(now);
        });
    }
    function draw(now = performance.now()) {
        if (root.hidden)
            return;
        syncCanvasSize();
        const dpr = canvas.width / Math.max(1, board.offsetWidth || bounds.width * currentScale);
        const s = dpr * currentScale;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(s, 0, 0, s, -bounds.minX * s, -bounds.minY * s);
        const cs = getComputedStyle(root);
        const bodyCs = getComputedStyle(document.body);
        const colOrange = cs.getPropertyValue('--hex-orange').trim() || '#f0a524';
        const colOrangeHover = cs.getPropertyValue('--hex-orange-hover').trim() || '#f7b944';
        const colOrangeStroke = cs.getPropertyValue('--hex-orange-stroke').trim() || '#c78110';
        const colBlue = cs.getPropertyValue('--hex-blue').trim() || '#189ee6';
        const colBlueStroke = cs.getPropertyValue('--hex-blue-stroke').trim() || '#0d7bb8';
        const colBlack = cs.getPropertyValue('--hex-black').trim() || '#34434b';
        const colBlackStroke = cs.getPropertyValue('--hex-black-stroke').trim() || '#243036';
        const colInk = bodyCs.getPropertyValue('--ink').trim() || '#1b2c28';
        const colMuted = bodyCs.getPropertyValue('--muted').trim() || '#5c706a';
        const colAccent = bodyCs.getPropertyValue('--accent').trim() || '#18765f';
        const colRed = bodyCs.getPropertyValue('--red').trim() || '#d14343';
        const puzzle = game.puzzle;
        const useAnim = animEnabled();
        let needsMoreFrames = false;
        // Expire wrong flash after 600ms
        const wrongAge = wrongFlashCell >= 0 ? now - wrongFlashStart : Infinity;
        if (wrongFlashCell >= 0 && wrongAge >= 600) {
            wrongFlashCell = -1;
            updateMessage();
        }
        else if (wrongFlashCell >= 0) {
            needsMoreFrames = true;
        }
        // Subtle whole-board recoil on mistake
        let boardShakeX = 0;
        if (useAnim && wrongFlashCell >= 0 && wrongAge < 220) {
            const decay = 1 - wrongAge / 220;
            boardShakeX = Math.sin((wrongAge / 220) * Math.PI * 3) * 2.2 * decay;
            needsMoreFrames = true;
        }
        if (boardShakeX) {
            ctx.translate(boardShakeX, 0);
        }
        // Highlight sets
        const regionSet = new Set();
        if (activeNeighborCell >= 0) {
            for (const nb of game.topo.neighbors[activeNeighborCell])
                regionSet.add(nb.id);
        }
        if (activeFlowerCell >= 0) {
            for (const id of game.topo.flowers[activeFlowerCell])
                regionSet.add(id);
        }
        if (activeLineId >= 0) {
            const line = puzzle.lines[activeLineId];
            if (line)
                for (const id of line.cells)
                    regionSet.add(id);
        }
        const hintSourceCells = new Set(activeHint?.sourceCells ?? []);
        const hintSourceLines = new Set(activeHint?.sourceLines ?? []);
        // Highlight fade-in factor
        let hlAlpha = 1;
        if (useAnim && (activeNeighborCell >= 0 || activeFlowerCell >= 0 || activeLineId >= 0) && highlightAnimStart > 0) {
            const dt = now - highlightAnimStart;
            if (dt < 180) {
                hlAlpha = dt / 180;
                needsMoreFrames = true;
            }
        }
        // 1. Line guide rays behind cells
        const guideLines = [];
        if (activeLineId >= 0)
            guideLines.push(activeLineId);
        for (const lid of hintSourceLines) {
            if (!guideLines.includes(lid))
                guideLines.push(lid);
        }
        if (guideLines.length > 0) {
            ctx.save();
            ctx.strokeStyle = colBlue;
            ctx.globalAlpha = 0.24 * hlAlpha;
            ctx.lineWidth = 12;
            ctx.lineCap = 'round';
            for (const lid of guideLines) {
                const line = puzzle.lines[lid];
                if (!line || line.cells.length === 0)
                    continue;
                const p0 = cellCenters[line.cells[0]];
                const p1 = cellCenters[line.cells[line.cells.length - 1]];
                const px = p0.x + (p1.x - p0.x) * (0.25 + 0.75 * hlAlpha);
                const py = p0.y + (p1.y - p0.y) * (0.25 + 0.75 * hlAlpha);
                ctx.beginPath();
                ctx.moveTo(p0.x, p0.y);
                ctx.lineTo(px, py);
                ctx.stroke();
            }
            ctx.restore();
        }
        // Collect post-cell ripple effects so they render cleanly above neighbors
        const ripples = [];
        // 2. Draw hex cells
        ctx.lineJoin = 'round';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const winOriginCell = puzzle.cells[winOrigin] ?? puzzle.cells[0];
        let introActive = false;
        let winActive = false;
        for (const c of puzzle.cells) {
            const p = cellCenters[c.id];
            const state = game.stateOf(c.id);
            const isDimmed = game.dimmedCells.has(c.id) || (autoDim && game.isCellClueComplete(c.id));
            const isHovered = hoverKind === 'cell' && hoverId === c.id;
            const isWrong = wrongFlashCell === c.id;
            let scaleCell = 1;
            let cellAlpha = 1;
            let offsetX = 0;
            let flashAlpha = 0;
            // Board intro wave
            if (useAnim && introAnimStart > 0) {
                const dist = Hexcells.hexDist(c, { q: 0, r: 0 });
                const delay = dist * 34 + (c.id % 5) * 8;
                const dt = now - introAnimStart - delay;
                if (dt < 0) {
                    scaleCell = 0.01;
                    cellAlpha = 0;
                    introActive = true;
                    needsMoreFrames = true;
                }
                else if (dt < 240) {
                    const k = dt / 240;
                    // Ease-out back
                    const inv = 1 - k;
                    scaleCell = 1 - inv * inv * inv * 0.42 + Math.sin(k * Math.PI) * 0.05;
                    cellAlpha = Math.min(1, k * 1.4);
                    introActive = true;
                    needsMoreFrames = true;
                }
            }
            // Per-cell reveal pop + ripple + subtle white sheen
            const rev = revealAnims.get(c.id);
            if (rev) {
                const dt = now - rev.start;
                if (!useAnim || dt >= 340) {
                    revealAnims.delete(c.id);
                }
                else if (dt < 0) {
                    needsMoreFrames = true;
                }
                else {
                    if (dt < 220) {
                        const k = dt / 220;
                        scaleCell *= k < 0.55
                            ? 0.78 + (k / 0.55) * 0.29
                            : 1.07 - ((k - 0.55) / 0.45) * 0.07;
                        flashAlpha = (1 - k) * (rev.kind === 'blue' ? 0.36 : 0.18);
                    }
                    ripples.push({
                        x: p.x,
                        y: p.y,
                        progress: dt / 340,
                        color: rev.kind === 'blue' ? colBlue : colBlackStroke,
                        maxGrow: rev.kind === 'blue' ? 11 : 7,
                    });
                    needsMoreFrames = true;
                }
            }
            // Wrong cell damped shake
            if (useAnim && isWrong && wrongAge < 300) {
                const decay = 1 - wrongAge / 300;
                offsetX = Math.sin((wrongAge / 300) * Math.PI * 5) * 4.5 * decay;
            }
            // Win cascade wave radiating from final clicked cell
            if (useAnim && winAnimStart > 0 && winOriginCell) {
                const dist = Hexcells.hexDist(c, winOriginCell);
                const delay = dist * 55;
                const dt = now - winAnimStart - delay;
                if (dt < 0) {
                    winActive = true;
                    needsMoreFrames = true;
                }
                else if (dt < 440) {
                    const k = dt / 440;
                    scaleCell *= 1 + Math.sin(k * Math.PI) * (c.isBlue ? 0.13 : 0.06);
                    if (c.isBlue) {
                        flashAlpha = Math.max(flashAlpha, Math.sin(k * Math.PI) * 0.35);
                        if (dt < 380) {
                            ripples.push({
                                x: p.x,
                                y: p.y,
                                progress: dt / 380,
                                color: colBlue,
                                maxGrow: 10,
                            });
                        }
                    }
                    winActive = true;
                    needsMoreFrames = true;
                }
            }
            let fill = colOrange;
            let stroke = colOrangeStroke;
            const lineW = 1.9;
            if (state === 'hidden') {
                fill = isHovered ? colOrangeHover : colOrange;
                stroke = colOrangeStroke;
            }
            else if (state === 'blue') {
                fill = colBlue;
                stroke = colBlueStroke;
            }
            else {
                fill = colBlack;
                stroke = colBlackStroke;
            }
            ctx.save();
            ctx.globalAlpha = cellAlpha;
            ctx.translate(p.x + offsetX, p.y);
            if (scaleCell !== 1)
                ctx.scale(scaleCell, scaleCell);
            hexPath(0, 0, DRAW_R);
            ctx.fillStyle = fill;
            ctx.fill();
            ctx.lineWidth = lineW;
            ctx.strokeStyle = stroke;
            ctx.stroke();
            // Smooth red overlay on mistake (fades out gracefully)
            if (isWrong) {
                const redAlpha = Math.max(0, 1 - wrongAge / 600);
                ctx.save();
                ctx.globalAlpha = cellAlpha * redAlpha;
                hexPath(0, 0, DRAW_R);
                ctx.fillStyle = colRed;
                ctx.fill();
                ctx.lineWidth = 2.4;
                ctx.strokeStyle = '#a7281e';
                ctx.stroke();
                ctx.restore();
            }
            // Brief specular sheen on reveal / win
            if (flashAlpha > 0.01) {
                ctx.save();
                ctx.globalAlpha = cellAlpha * flashAlpha;
                hexPath(0, 0, DRAW_R - 0.5);
                ctx.fillStyle = '#ffffff';
                ctx.fill();
                ctx.restore();
            }
            // Highlight overlays
            if (isHovered && state !== 'hidden' && ((state === 'black' && c.neighborClue) || (state === 'blue' && c.flowerClue !== null))) {
                ctx.save();
                ctx.globalAlpha = cellAlpha * 0.65;
                hexPath(0, 0, DRAW_R - 1);
                ctx.lineWidth = 2.4;
                ctx.strokeStyle = '#ffffff';
                ctx.stroke();
                ctx.restore();
            }
            if (regionSet.has(c.id)) {
                ctx.save();
                ctx.globalAlpha = cellAlpha * hlAlpha;
                hexPath(0, 0, DRAW_R - 1.2);
                ctx.lineWidth = 2.6;
                ctx.strokeStyle = '#ffffff';
                ctx.stroke();
                ctx.restore();
            }
            if (activeFlowerCell === c.id || activeNeighborCell === c.id) {
                hexPath(0, 0, DRAW_R - 1);
                ctx.lineWidth = 3;
                ctx.strokeStyle = '#ffffff';
                ctx.stroke();
            }
            if (hintSourceCells.has(c.id)) {
                hexPath(0, 0, DRAW_R - 1);
                ctx.lineWidth = 3.2;
                ctx.strokeStyle = colAccent;
                ctx.stroke();
            }
            if (activeHint && activeHint.cellId === c.id) {
                const pulse = useAnim ? 0.5 + 0.5 * Math.sin(now * 0.0065) : 1;
                if (useAnim)
                    needsMoreFrames = true;
                hexPath(0, 0, DRAW_R - 0.8);
                ctx.lineWidth = 3.2 + pulse * 1.1;
                ctx.strokeStyle = activeHint.action === 'blue' ? colBlue : colInk;
                ctx.stroke();
                // Outer breathing pulse ring
                if (useAnim) {
                    ctx.save();
                    ctx.globalAlpha = (1 - pulse) * 0.55;
                    hexPath(0, 0, DRAW_R + 1.5 + pulse * 5.5);
                    ctx.lineWidth = 2;
                    ctx.strokeStyle = activeHint.action === 'blue' ? colBlue : colAccent;
                    ctx.stroke();
                    ctx.restore();
                }
            }
            // Flower ring & cell clue text
            if (state === 'blue' && c.flowerClue !== null) {
                ctx.save();
                ctx.globalAlpha = isDimmed ? 0.28 : 0.55;
                ctx.setLineDash([3, 2.5]);
                hexPath(0, 0, DRAW_R - 4.4);
                ctx.lineWidth = 1.4;
                ctx.strokeStyle = '#ffffff';
                ctx.stroke();
                ctx.restore();
                ctx.save();
                ctx.globalAlpha = isDimmed ? 0.34 : 1;
                ctx.fillStyle = '#ffffff';
                ctx.font = '700 14.5px "Segoe UI", system-ui, sans-serif';
                ctx.fillText(String(c.flowerClue), 0, 0.5);
                ctx.restore();
            }
            else if (state === 'black') {
                ctx.save();
                if (c.neighborClue) {
                    const labelTxt = Hexcells.formatClue(c.neighborClue.count, c.neighborClue.kind);
                    ctx.globalAlpha = isDimmed ? 0.32 : 1;
                    ctx.fillStyle = '#ffffff';
                    ctx.font = (c.neighborClue.kind !== 'plain' ? '700 12.5px' : '700 14.5px') + ' "Segoe UI", system-ui, sans-serif';
                    ctx.fillText(labelTxt, 0, 0.5);
                }
                else {
                    ctx.globalAlpha = 0.28;
                    ctx.fillStyle = '#ffffff';
                    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
                    ctx.fillText('?', 0, 0.5);
                }
                ctx.restore();
            }
            ctx.restore();
        }
        // 3. Draw expanding hex ripples on top of cells
        if (ripples.length > 0) {
            ctx.save();
            for (const rp of ripples) {
                const ease = 1 - Math.pow(1 - rp.progress, 2);
                ctx.globalAlpha = (1 - rp.progress) * 0.65;
                ctx.lineWidth = Math.max(0.8, 2.6 * (1 - rp.progress));
                ctx.strokeStyle = rp.color;
                hexPath(rp.x, rp.y, DRAW_R + ease * rp.maxGrow);
                ctx.stroke();
            }
            ctx.restore();
        }
        // 4. Draw edge line clues
        for (let i = 0; i < puzzle.lines.length; i++) {
            const line = puzzle.lines[i];
            const lg = lineGeoms[i];
            const isDimmed = game.dimmedLines.has(line.id) || (autoDim && game.isLineComplete(line.id));
            const isActive = activeLineId === line.id || hintSourceLines.has(line.id);
            const isHovered = hoverKind === 'line' && hoverId === line.id;
            ctx.save();
            ctx.globalAlpha = isDimmed ? 0.28 : 1;
            const clueColor = isActive ? colBlue : isHovered ? colAccent : colInk;
            const arrowColor = isActive ? colBlue : isHovered ? colAccent : colMuted;
            // Direction arrow
            const ax = lg.x + Math.cos(lg.angle) * 13.5;
            const ay = lg.y + Math.sin(lg.angle) * 13.5;
            const tipX = ax + Math.cos(lg.angle) * 4.2;
            const tipY = ay + Math.sin(lg.angle) * 4.2;
            const baseX = ax - Math.cos(lg.angle) * 2.4;
            const baseY = ay - Math.sin(lg.angle) * 2.4;
            const px = -Math.sin(lg.angle) * 3.6;
            const py = Math.cos(lg.angle) * 3.6;
            ctx.beginPath();
            ctx.moveTo(tipX, tipY);
            ctx.lineTo(baseX + px, baseY + py);
            ctx.lineTo(baseX - px, baseY - py);
            ctx.closePath();
            ctx.fillStyle = arrowColor;
            ctx.fill();
            // Line clue text
            ctx.fillStyle = clueColor;
            ctx.font = '700 13.5px "Segoe UI", system-ui, sans-serif';
            ctx.fillText(Hexcells.formatClue(line.count, line.kind), lg.x, lg.y + 0.5);
            ctx.restore();
        }
        if (introAnimStart > 0 && !introActive)
            introAnimStart = 0;
        if (winAnimStart > 0 && !winActive)
            winAnimStart = 0;
        if (needsMoreFrames)
            scheduleDraw();
    }
    // ---- Hover Tooltip for Clues ----
    function hideTooltip() {
        tooltip.hidden = true;
    }
    function clueTooltipText(kind, id) {
        if (id < 0 || !kind)
            return '';
        const h = text();
        const fill = (tpl, n, found) => tpl.replace(/\{n\}/g, String(n)).replace(/\{found\}/g, String(found));
        if (kind === 'line') {
            const line = game.puzzle.lines[id];
            if (!line)
                return '';
            let found = 0;
            for (const cid of line.cells) {
                if (game.revealed.has(cid) && game.puzzle.cells[cid].isBlue)
                    found++;
            }
            const tpl = line.kind === 'contiguous' ? h.tipLineContig
                : line.kind === 'separated' ? h.tipLineSep
                    : h.tipLinePlain;
            return fill(tpl, line.count, found);
        }
        const cell = game.puzzle.cells[id];
        if (!cell || !game.revealed.has(id))
            return '';
        if (cell.isBlue) {
            if (cell.flowerClue === null)
                return '';
            let found = 0;
            for (const fid of game.topo.flowers[id]) {
                if (game.revealed.has(fid) && game.puzzle.cells[fid].isBlue)
                    found++;
            }
            return fill(h.tipFlower, cell.flowerClue, found);
        }
        if (!cell.neighborClue)
            return h.tipNeighborBlank;
        let found = 0;
        for (const nb of game.topo.neighbors[id]) {
            if (game.revealed.has(nb.id) && game.puzzle.cells[nb.id].isBlue)
                found++;
        }
        const tpl = cell.neighborClue.kind === 'contiguous' ? h.tipNeighborContig
            : cell.neighborClue.kind === 'separated' ? h.tipNeighborSep
                : h.tipNeighborPlain;
        return fill(tpl, cell.neighborClue.count, found);
    }
    function updateTooltip(clientX, clientY) {
        if (root.hidden || dialog.open || paused || bothDragging || isMobileUI()) {
            hideTooltip();
            return;
        }
        const msg = clueTooltipText(hoverKind, hoverId);
        if (!msg) {
            hideTooltip();
            return;
        }
        tooltip.textContent = msg;
        tooltip.hidden = false;
        const pRect = paper.getBoundingClientRect();
        const rawX = clientX - pRect.left;
        const rawY = clientY - pRect.top;
        const tipW = tooltip.offsetWidth || 220;
        const tipH = tooltip.offsetHeight || 40;
        const pad = 12;
        const clampedX = Math.max(tipW / 2 + pad, Math.min(pRect.width - tipW / 2 - pad, rawX));
        const placeBelow = rawY - tipH - 18 < 6;
        tooltip.classList.toggle('below', placeBelow);
        tooltip.style.left = clampedX.toFixed(1) + 'px';
        tooltip.style.top = (placeBelow ? rawY + 18 : rawY - 14).toFixed(1) + 'px';
    }
    // ---- Player Actions ----
    function clearFeedback() {
        activeHint = null;
        wrongFlashCell = -1;
    }
    function actOnCell(id, asBlack) {
        if (paused) {
            setPaused(false);
            return;
        }
        if (game.won || dialog.open)
            return;
        tick();
        focusCell = id;
        const cell = game.puzzle.cells[id];
        if (!cell)
            return;
        if (game.revealed.has(id)) {
            if (asBlack) {
                if ((!cell.isBlue && cell.neighborClue) || (cell.isBlue && cell.flowerClue !== null)) {
                    game.toggleDimCell(id);
                    tone(320);
                    scheduleDraw();
                    persist();
                }
            }
            else if (cell.isBlue && cell.flowerClue !== null) {
                activeNeighborCell = -1;
                activeLineId = -1;
                activeFlowerCell = activeFlowerCell === id ? -1 : id;
                highlightAnimStart = performance.now();
                tone(440);
                scheduleDraw();
            }
            else if (!cell.isBlue && cell.neighborClue) {
                activeFlowerCell = -1;
                activeLineId = -1;
                activeNeighborCell = activeNeighborCell === id ? -1 : id;
                highlightAnimStart = performance.now();
                tone(440);
                scheduleDraw();
            }
            return;
        }
        clearFeedback();
        const prevWon = game.won;
        const res = game.act(id, asBlack ? 'black' : 'blue');
        if (res === 'ok') {
            const now = performance.now();
            const extraOpened = autoReveal ? game.autoRevealSatisfied() : [];
            if (animEnabled()) {
                revealAnims.set(id, { start: now, kind: asBlack ? 'black' : 'blue' });
                for (let i = 0; i < extraOpened.length; i++) {
                    revealAnims.set(extraOpened[i], { start: now + (i + 1) * 28, kind: 'black' });
                }
                if (!prevWon && game.won) {
                    winAnimStart = now;
                    winOrigin = id;
                }
            }
            if (game.won) {
                activeNeighborCell = -1;
                activeFlowerCell = -1;
                activeLineId = -1;
                tone(660);
                tone(880, 0.13);
            }
            else {
                tone(asBlack ? 420 : 560);
            }
        }
        else if (res === 'wrong') {
            wrongFlashCell = id;
            wrongFlashStart = performance.now();
            tone(160);
        }
        render();
        persist();
    }
    function actOnLine(lineId, secondary) {
        if (paused) {
            setPaused(false);
            return;
        }
        if (dialog.open)
            return;
        const line = game.puzzle.lines[lineId];
        if (!line)
            return;
        if (secondary) {
            game.toggleDimLine(lineId);
            tone(320);
            scheduleDraw();
            persist();
        }
        else {
            activeNeighborCell = -1;
            activeFlowerCell = -1;
            activeLineId = activeLineId === lineId ? -1 : lineId;
            highlightAnimStart = performance.now();
            tone(440);
            scheduleDraw();
        }
    }
    // ---- Mouse & Touch Controls (mirrors mines-ui.ts) ----
    function resetMouseState() {
        leftDown = rightDown = bothDragging = false;
        downKind = '';
        downId = downButton = -1;
        viewport.classList.remove('dragging');
    }
    root.oncontextmenu = event => event.preventDefault();
    viewport.addEventListener('mousedown', event => {
        if (paused) {
            event.preventDefault();
            setPaused(false);
            suppressClickUntil = performance.now() + 200;
            return;
        }
        if (performance.now() < suppressMouseUntil)
            return;
        if (event.button === 0)
            leftDown = true;
        else if (event.button === 2)
            rightDown = true;
        else
            return;
        if (leftDown && rightDown) {
            bothDragging = true;
            downKind = '';
            downId = downButton = -1;
            dragX = event.clientX;
            dragY = event.clientY;
            viewport.classList.add('dragging');
            event.preventDefault();
            return;
        }
        if (!bothDragging) {
            const hit = hitTestClient(event.clientX, event.clientY);
            downKind = hit.kind;
            downId = hit.id;
            downButton = event.button;
        }
    });
    window.addEventListener('mousemove', event => {
        if (bothDragging) {
            hideTooltip();
            if ((event.buttons & 3) !== 3) {
                viewport.classList.remove('dragging');
                return;
            }
            viewport.scrollLeft -= event.clientX - dragX;
            viewport.scrollTop -= event.clientY - dragY;
            dragX = event.clientX;
            dragY = event.clientY;
            return;
        }
        if (root.hidden || dialog.open)
            return;
        const hit = event.target === canvas ? hitTestClient(event.clientX, event.clientY) : { kind: '', id: -1 };
        if (hit.kind !== hoverKind || hit.id !== hoverId) {
            hoverKind = hit.kind;
            hoverId = hit.id;
            const clickable = hit.kind === 'line' || (hit.kind === 'cell' && (!game.revealed.has(hit.id) ||
                (game.puzzle.cells[hit.id].isBlue && game.puzzle.cells[hit.id].flowerClue !== null) ||
                (!game.puzzle.cells[hit.id].isBlue && game.puzzle.cells[hit.id].neighborClue !== null)));
            canvas.style.cursor = clickable ? 'pointer' : 'default';
            scheduleDraw();
        }
        updateTooltip(event.clientX, event.clientY);
    });
    canvas.addEventListener('mouseleave', () => {
        hideTooltip();
        if (hoverId >= 0) {
            hoverKind = '';
            hoverId = -1;
            canvas.style.cursor = 'default';
            scheduleDraw();
        }
    });
    window.addEventListener('mouseup', event => {
        if (performance.now() < suppressMouseUntil)
            return;
        if (event.button !== 0 && event.button !== 2)
            return;
        const wasDragging = bothDragging;
        const pressedKind = downKind;
        const pressedId = downId;
        const pressedButton = downButton;
        if (event.button === 0)
            leftDown = false;
        else
            rightDown = false;
        downKind = '';
        downId = downButton = -1;
        viewport.classList.remove('dragging');
        if (wasDragging) {
            suppressClickUntil = performance.now() + 120;
            if (!leftDown && !rightDown)
                bothDragging = false;
            return;
        }
        if (pressedId >= 0 && pressedButton === event.button) {
            suppressClickUntil = performance.now() + 120;
            const nowHit = hitTestClient(event.clientX, event.clientY);
            if (nowHit.kind === pressedKind && nowHit.id === pressedId) {
                if (pressedKind === 'cell') {
                    const isRight = pressedButton === 2;
                    const cell = game.puzzle.cells[pressedId];
                    if (cell && game.revealed.has(pressedId)) {
                        actOnCell(pressedId, isRight);
                    }
                    else {
                        const asBlack = isRight ? !tapBlack : modeBlack;
                        actOnCell(pressedId, asBlack);
                    }
                }
                else if (pressedKind === 'line') {
                    actOnLine(pressedId, pressedButton === 2);
                }
            }
        }
        else if (pressedId < 0 && event.target === canvas && (activeNeighborCell >= 0 || activeFlowerCell >= 0 || activeLineId >= 0)) {
            activeNeighborCell = -1;
            activeFlowerCell = -1;
            activeLineId = -1;
            scheduleDraw();
        }
    });
    // Tap/click fallback for touch screens
    canvas.addEventListener('click', event => {
        if (performance.now() < suppressClickUntil)
            return;
        const hit = hitTestClient(event.clientX, event.clientY);
        if (hit.kind === 'cell') {
            const cell = game.puzzle.cells[hit.id];
            if (cell && game.revealed.has(hit.id))
                actOnCell(hit.id, false);
            else
                actOnCell(hit.id, modeBlack);
        }
        else if (hit.kind === 'line') {
            actOnLine(hit.id, false);
        }
        else if (activeNeighborCell >= 0 || activeFlowerCell >= 0 || activeLineId >= 0) {
            activeNeighborCell = -1;
            activeFlowerCell = -1;
            activeLineId = -1;
            scheduleDraw();
        }
    });
    // ---- Keyboard Pan & Controls (mirrors mines-ui.ts) ----
    const heldDirs = new Set();
    let panFrame = 0;
    let panLast = 0;
    function stopPan() {
        heldDirs.clear();
        if (panFrame) {
            cancelAnimationFrame(panFrame);
            panFrame = 0;
        }
    }
    function stepPan(now) {
        if (!heldDirs.size || root.hidden || dialog.open) {
            stopPan();
            return;
        }
        const dt = Math.min(0.05, (now - panLast) / 1000);
        panLast = now;
        const dx = (heldDirs.has('right') ? 1 : 0) - (heldDirs.has('left') ? 1 : 0);
        const dy = (heldDirs.has('down') ? 1 : 0) - (heldDirs.has('up') ? 1 : 0);
        const speed = 560;
        if (dx)
            viewport.scrollLeft += dx * speed * dt;
        if (dy)
            viewport.scrollTop += dy * speed * dt;
        panFrame = requestAnimationFrame(stepPan);
    }
    function moveFocus(dir) {
        if (!cellCenters.length)
            return;
        const cur = cellCenters[focusCell] ?? cellCenters[0];
        const vx = dir === 'right' ? 1 : dir === 'left' ? -1 : 0;
        const vy = dir === 'down' ? 1 : dir === 'up' ? -1 : 0;
        let best = -1;
        let bestScore = Infinity;
        for (let i = 0; i < cellCenters.length; i++) {
            if (i === focusCell)
                continue;
            const p = cellCenters[i];
            const dx = p.x - cur.x;
            const dy = p.y - cur.y;
            const proj = dx * vx + dy * vy;
            if (proj <= 4)
                continue;
            const perp = Math.abs(dx * vy - dy * vx);
            const score = proj + perp * 2.2;
            if (score < bestScore) {
                bestScore = score;
                best = i;
            }
        }
        if (best >= 0) {
            focusCell = best;
            hoverKind = 'cell';
            hoverId = best;
            scheduleDraw();
        }
    }
    const keyToDir = {
        w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down',
        a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right',
    };
    document.addEventListener('keydown', event => {
        if (root.hidden || dialog.open || event.altKey || event.metaKey || event.ctrlKey || event.isComposing)
            return;
        if (event.target instanceof HTMLElement &&
            (event.target.isContentEditable || event.target.matches('input, textarea, select')))
            return;
        const k = event.key.toLowerCase();
        if (k === 'q') {
            event.preventDefault();
            applyZoom(zoom / 1.2);
            return;
        }
        if (k === 'e') {
            event.preventDefault();
            applyZoom(zoom * 1.2);
            return;
        }
        if (k === 'h') {
            event.preventDefault();
            triggerHint();
            return;
        }
        if (k === 'enter' && focusCell >= 0) {
            event.preventDefault();
            actOnCell(focusCell, modeBlack);
            return;
        }
        if (k === 'f' && focusCell >= 0) {
            event.preventDefault();
            actOnCell(focusCell, !modeBlack);
            return;
        }
        const dir = keyToDir[k];
        if (!dir)
            return;
        event.preventDefault();
        const canScroll = viewport.scrollWidth > viewport.clientWidth + 1 ||
            viewport.scrollHeight > viewport.clientHeight + 1;
        if (canScroll) {
            heldDirs.add(dir);
            if (!panFrame) {
                panLast = performance.now();
                panFrame = requestAnimationFrame(stepPan);
            }
        }
        else {
            moveFocus(dir);
        }
    });
    document.addEventListener('keyup', event => {
        const dir = keyToDir[event.key.toLowerCase()];
        if (dir)
            heldDirs.delete(dir);
    });
    window.addEventListener('blur', () => { resetMouseState(); stopPan(); });
    window.addEventListener('resize', () => { if (!root.hidden)
        scheduleDraw(); });
    // ---- Zoom & Pinch (mirrors mines-ui.ts) ----
    function minZoom() {
        if (!isDesktopLayout())
            return 1;
        ensureGeometry();
        const fit = Math.min((viewport.clientWidth || 320) / bounds.width, (viewport.clientHeight || 320) / bounds.height);
        return Math.min(1, Math.max(0.45, fit));
    }
    function maxZoom() {
        return isDesktopLayout() ? 3 : 3.5;
    }
    function applyZoom(next, clientX, clientY) {
        const clamped = Math.min(maxZoom(), Math.max(minZoom(), next));
        const target = Math.abs(clamped - 1) < 0.02 ? 1 : clamped;
        if (Math.abs(target - zoom) < 0.001 && (target === 1) === (zoom === 1))
            return;
        const vRect = viewport.getBoundingClientRect();
        const bRect = board.getBoundingClientRect();
        const px = clientX !== undefined ? clientX : vRect.left + viewport.clientWidth / 2;
        const py = clientY !== undefined ? clientY : vRect.top + viewport.clientHeight / 2;
        const ox = px - vRect.left;
        const oy = py - vRect.top;
        const rx = bRect.width > 0 ? (px - bRect.left) / bRect.width : 0.5;
        const ry = bRect.height > 0 ? (py - bRect.top) / bRect.height : 0.5;
        zoom = target;
        syncCanvasSize();
        if (!isDesktopLayout() && zoom === 1) {
            viewport.scrollTo(0, 0);
        }
        else {
            viewport.scrollLeft = rx * board.offsetWidth - ox;
            viewport.scrollTop = ry * board.offsetHeight - oy;
        }
        scheduleDraw();
    }
    viewport.addEventListener('wheel', event => {
        if (dialog.open)
            return;
        event.preventDefault();
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1;
        const delta = event.deltaY * unit;
        if (!delta)
            return;
        const factor = Math.min(1.35, Math.max(0.74, Math.exp(-delta * 0.002)));
        applyZoom(zoom * factor, event.clientX, event.clientY);
    }, { passive: false });
    let pinchDist = 0;
    let pinchZoom = 1;
    const touchDist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    viewport.addEventListener('touchstart', event => {
        suppressMouseUntil = performance.now() + 600;
        if (event.touches.length === 2) {
            pinchDist = touchDist(event.touches[0], event.touches[1]);
            pinchZoom = zoom;
        }
    }, { passive: true });
    viewport.addEventListener('touchmove', event => {
        if (event.touches.length === 2 && pinchDist > 0) {
            event.preventDefault();
            const t0 = event.touches[0], t1 = event.touches[1];
            const dist = touchDist(t0, t1);
            applyZoom(pinchZoom * (dist / pinchDist), (t0.clientX + t1.clientX) / 2, (t0.clientY + t1.clientY) / 2);
            suppressClickUntil = performance.now() + 300;
        }
    }, { passive: false });
    viewport.addEventListener('touchend', event => {
        if (pinchDist > 0 && event.touches.length < 2) {
            pinchDist = 0;
            suppressClickUntil = performance.now() + 300;
        }
    }, { passive: true });
    viewport.addEventListener('touchcancel', () => { pinchDist = 0; }, { passive: true });
    function setPaused(next) {
        if (next && (!game.started || game.won))
            return;
        tick();
        paused = next;
        root.classList.toggle('paused', paused);
        label('hexPause', paused ? t.resume : t.pause);
        button('hexPause').setAttribute('aria-pressed', String(paused));
    }
    // ---- Hint, Setup, Settings & Help Dialogs ----
    function triggerHint() {
        if (paused)
            setPaused(false);
        if (game.won || dialog.open)
            return;
        tick();
        const d = game.hint();
        if (!d)
            return;
        activeHint = d;
        activeNeighborCell = -1;
        activeFlowerCell = -1;
        activeLineId = -1;
        focusCell = d.cellId;
        tone(620);
        render();
        persist();
    }
    function startNew(difficulty, seed) {
        closeModal();
        setPaused(false);
        clearFeedback();
        activeNeighborCell = -1;
        activeFlowerCell = -1;
        activeLineId = -1;
        revealAnims.clear();
        winAnimStart = 0;
        introAnimStart = animEnabled() ? performance.now() : 0;
        hoverKind = '';
        hoverId = -1;
        game = new Hexcells.Game(difficulty, seed);
        elapsed = 0;
        focusCell = 0;
        modeBlack = tapBlack;
        zoom = 1;
        viewport.scrollTo(0, 0);
        persist();
        render();
    }
    function configure() {
        const h = text();
        let chosenDiff = game.puzzle.difficulty;
        let chosenSeed = Hexcells.randomSeed();
        modal(h.setup);
        const group = document.createElement('fieldset');
        const legend = document.createElement('legend');
        legend.textContent = t.difficulty;
        group.className = 'mine-options';
        group.append(legend);
        content.append(group);
        const diffBtns = Hexcells.DIFFICULTIES.map(d => {
            const el = document.createElement('button');
            el.textContent = t[d];
            el.onclick = () => { chosenDiff = d; sync(); };
            group.append(el);
            return el;
        });
        const seedLabel = document.createElement('div');
        seedLabel.className = 'mine-pref-title';
        seedLabel.textContent = h.seed;
        const seedRow = document.createElement('div');
        seedRow.className = 'hex-seed-row';
        const seedInput = document.createElement('input');
        seedInput.type = 'text';
        seedInput.maxLength = 16;
        seedInput.value = chosenSeed;
        seedInput.setAttribute('aria-label', h.seed);
        seedInput.oninput = () => { chosenSeed = seedInput.value; };
        const shuffleBtn = document.createElement('button');
        shuffleBtn.type = 'button';
        shuffleBtn.textContent = h.randomSeed;
        shuffleBtn.onclick = () => {
            chosenSeed = Hexcells.randomSeed();
            seedInput.value = chosenSeed;
        };
        seedRow.append(seedInput, shuffleBtn);
        content.append(seedLabel, seedRow);
        const summary = document.createElement('p');
        summary.className = 'mine-summary';
        summary.textContent = h.summary
            .replace('{cells}', String(game.puzzle.cells.length))
            .replace('{blue}', String(game.puzzle.totalBlue))
            .replace('{lines}', String(game.puzzle.lines.length));
        content.append(summary);
        function sync() {
            diffBtns.forEach((el, idx) => {
                el.setAttribute('aria-pressed', String(Hexcells.DIFFICULTIES[idx] === chosenDiff));
            });
        }
        sync();
        if (resumable())
            paragraph(t.confirm);
        action(t.start, () => startNew(chosenDiff, chosenSeed));
        if (game.started) {
            action(h.reset, () => {
                closeModal();
                clearFeedback();
                activeFlowerCell = -1;
                activeLineId = -1;
                game.reset();
                elapsed = 0;
                persist();
                render();
            }, false);
        }
    }
    function renderSettings(container) {
        const h = text();
        const box = document.createElement('div');
        box.className = 'mine-pref';
        const heading = document.createElement('div');
        heading.className = 'mine-pref-title';
        heading.textContent = h.tapAction;
        const group = document.createElement('div');
        group.className = 'record-filter';
        const blueBtn = document.createElement('button');
        const blackBtn = document.createElement('button');
        blueBtn.textContent = h.blue;
        blackBtn.textContent = h.black;
        function syncTap() {
            blueBtn.setAttribute('aria-pressed', String(!tapBlack));
            blackBtn.setAttribute('aria-pressed', String(tapBlack));
            tapHelp.textContent = h.tapHelp
                .replace('{l}', tapBlack ? h.black : h.blue)
                .replace('{r}', tapBlack ? h.blue : h.black);
        }
        blueBtn.onclick = () => { tapBlack = false; modeBlack = false; savePrefs(); syncTap(); render(); };
        blackBtn.onclick = () => { tapBlack = true; modeBlack = true; savePrefs(); syncTap(); render(); };
        group.append(blueBtn, blackBtn);
        const tapHelp = document.createElement('small');
        syncTap();
        box.append(heading, group, tapHelp);
        const revealDivider = document.createElement('hr');
        revealDivider.className = 'settings-divider';
        const revealToggle = document.createElement('label');
        const revealInput = document.createElement('input');
        revealInput.type = 'checkbox';
        revealInput.checked = autoReveal;
        revealInput.onchange = () => {
            autoReveal = revealInput.checked;
            savePrefs();
            if (autoReveal && !game.won) {
                const prevWon = game.won;
                const opened = game.autoRevealSatisfied();
                if (opened.length > 0) {
                    const now = performance.now();
                    if (animEnabled()) {
                        for (let i = 0; i < opened.length; i++) {
                            revealAnims.set(opened[i], { start: now + i * 28, kind: 'black' });
                        }
                        if (!prevWon && game.won) {
                            winAnimStart = now;
                            winOrigin = opened[opened.length - 1];
                        }
                    }
                    if (game.won) {
                        tone(660);
                        tone(880, 0.13);
                    }
                    else
                        tone(420);
                    persist();
                    render();
                }
            }
        };
        revealToggle.append(h.autoReveal, revealInput);
        const revealHelp = document.createElement('small');
        revealHelp.textContent = h.autoRevealHelp;
        box.append(revealDivider, revealToggle, revealHelp);
        const dimDivider = document.createElement('hr');
        dimDivider.className = 'settings-divider';
        const dimToggle = document.createElement('label');
        const dimInput = document.createElement('input');
        dimInput.type = 'checkbox';
        dimInput.checked = autoDim;
        dimInput.onchange = () => {
            autoDim = dimInput.checked;
            savePrefs();
            scheduleDraw();
        };
        dimToggle.append(h.autoDim, dimInput);
        const dimHelp = document.createElement('small');
        dimHelp.textContent = h.autoDimHelp;
        box.append(dimDivider, dimToggle, dimHelp);
        const animDivider = document.createElement('hr');
        animDivider.className = 'settings-divider';
        const animToggle = document.createElement('label');
        const animInput = document.createElement('input');
        animInput.type = 'checkbox';
        animInput.checked = animations;
        animInput.onchange = () => {
            animations = animInput.checked;
            savePrefs();
            render();
        };
        animToggle.append(h.animations, animInput);
        const animHelp = document.createElement('small');
        animHelp.textContent = h.animHelp;
        box.append(animDivider, animToggle, animHelp);
        container.append(box);
    }
    function resetCurrent() {
        if (!game.started)
            return;
        closeModal();
        setPaused(false);
        clearFeedback();
        activeNeighborCell = -1;
        activeFlowerCell = -1;
        activeLineId = -1;
        revealAnims.clear();
        winAnimStart = 0;
        introAnimStart = animEnabled() ? performance.now() : 0;
        game.reset();
        elapsed = 0;
        persist();
        render();
    }
    button('hexSetup').onclick = button('hexNew').onclick = button('hexFloatNew').onclick = configure;
    button('hexHint').onclick = triggerHint;
    button('hexRestart').onclick = resetCurrent;
    button('hexOptions').onclick = () => {
        modal(text().settings);
        renderSettings(content);
    };
    button('hexBlue').onclick = () => { modeBlack = false; render(); };
    button('hexBlack').onclick = () => { modeBlack = true; render(); };
    button('hexPause').onclick = () => setPaused(!paused);
    function hintMessage(d) {
        const h = text();
        const act = d.action === 'blue' ? h.actionBlue : h.actionBlack;
        const tpl = d.source === 'neighbor' ? h.hintNeighbor
            : d.source === 'flower' ? h.hintFlower
                : d.source === 'line' ? h.hintLine
                    : d.source === 'remaining' ? h.hintRemaining
                        : h.hintCoupled;
        return tpl.replace('{action}', act);
    }
    function updateMessage() {
        const h = text();
        const msg = get('.hex-message');
        const heading = get('.hex-message h2');
        const note = get('.hex-message p');
        msg.classList.toggle('err', wrongFlashCell >= 0);
        if (game.won) {
            const winText = game.mistakes === 0
                ? h.win
                : h.winWithMistakes.replace('{n}', String(game.mistakes));
            heading.textContent = winText;
            note.textContent = h.summary
                .replace('{cells}', String(game.puzzle.cells.length))
                .replace('{blue}', String(game.puzzle.totalBlue))
                .replace('{lines}', String(game.puzzle.lines.length));
            outcomeEl.textContent = winText;
            overlay.classList.remove('hint-only');
            overlay.hidden = false;
        }
        else if (wrongFlashCell >= 0) {
            heading.textContent = h.wrongMove;
            note.textContent = h.rules;
            overlay.hidden = true;
        }
        else if (activeHint) {
            const msgText = hintMessage(activeHint);
            heading.textContent = h.hint;
            note.textContent = msgText;
            outcomeEl.textContent = msgText;
            overlay.classList.add('hint-only');
            overlay.hidden = !isDesktopLayout();
        }
        else if (!game.started) {
            heading.textContent = h.ready;
            note.textContent = h.rules;
            overlay.hidden = true;
        }
        else {
            heading.textContent = h.playing;
            note.textContent = h.summary
                .replace('{cells}', String(game.puzzle.cells.length))
                .replace('{blue}', String(game.puzzle.totalBlue))
                .replace('{lines}', String(game.puzzle.lines.length));
            overlay.hidden = true;
        }
    }
    function render() {
        const h = text();
        canvas.setAttribute('aria-label', h.board);
        root.classList.toggle('no-anim', !animations);
        root.classList.toggle('paused', paused);
        get('#hexSetup span').textContent = t[game.puzzle.difficulty] + ' · ' + game.puzzle.seed;
        label('hexSetup', h.setup);
        label('hexHint', h.hint + ' (H)');
        button('hexHint').disabled = game.won;
        label('hexRestart', h.reset);
        button('hexRestart').disabled = !game.started;
        label('hexOptions', h.settings);
        get('#hexRemaining').textContent = String(game.remainingBlue);
        get('#hexRemainingLabel').textContent = h.remaining;
        const errEl = get('#hexMistakes');
        errEl.textContent = String(game.mistakes);
        errEl.classList.toggle('has-err', game.mistakes > 0);
        get('#hexMistakesLabel').textContent = h.mistakes;
        get('#hexBlue span').textContent = h.blue;
        get('#hexBlack span').textContent = h.black;
        button('hexBlue').setAttribute('aria-pressed', String(!modeBlack));
        button('hexBlack').setAttribute('aria-pressed', String(modeBlack));
        get('#hexNew span').textContent = t.newGame;
        get('#hexFloatNew span').textContent = t.newGame;
        label('hexPause', paused ? t.resume : t.pause);
        button('hexPause').disabled = !game.started || game.won;
        updateMessage();
        get('.hex-progress span').textContent = h.progress;
        get('.hex-progress b').textContent = game.progressCount + ' / ' + game.progressTotal;
        progress.max = game.progressTotal;
        progress.value = game.progressCount;
        showTime();
        scheduleDraw();
    }
    function preview() {
        const wrap = document.createElement('div');
        wrap.className = 'preview hex-preview';
        wrap.setAttribute('aria-hidden', 'true');
        const c = document.createElement('canvas');
        c.width = 240;
        c.height = 220;
        const pctx = c.getContext('2d');
        if (pctx) {
            pctx.translate(120, 110);
            pctx.lineJoin = 'round';
            pctx.textAlign = 'center';
            pctx.textBaseline = 'middle';
            const items = [
                { q: 0, r: 0, fill: '#34434b', stroke: '#243036', text: '{3}' },
                { q: 1, r: -1, fill: '#189ee6', stroke: '#0d7bb8' },
                { q: 1, r: 0, fill: '#189ee6', stroke: '#0d7bb8', text: '2' },
                { q: 0, r: 1, fill: '#189ee6', stroke: '#0d7bb8' },
                { q: -1, r: 1, fill: '#f0a524', stroke: '#c78110' },
                { q: -1, r: 0, fill: '#34434b', stroke: '#243036', text: '1' },
                { q: 0, r: -1, fill: '#f0a524', stroke: '#c78110' },
            ];
            for (const item of items) {
                const pt = Hexcells.axialToPixel(item.q, item.r, 34);
                pctx.beginPath();
                for (let i = 0; i < 6; i++) {
                    const a = (Math.PI / 3) * i;
                    const x = pt.x + 30.5 * Math.cos(a);
                    const y = pt.y + 30.5 * Math.sin(a);
                    if (i === 0)
                        pctx.moveTo(x, y);
                    else
                        pctx.lineTo(x, y);
                }
                pctx.closePath();
                pctx.fillStyle = item.fill;
                pctx.fill();
                pctx.lineWidth = 2.6;
                pctx.strokeStyle = item.stroke;
                pctx.stroke();
                if (item.text) {
                    pctx.fillStyle = '#ffffff';
                    pctx.font = (item.text.length > 1 ? '700 17px' : '700 20px') + ' "Segoe UI", system-ui, sans-serif';
                    pctx.fillText(item.text, pt.x, pt.y + 1);
                }
            }
        }
        wrap.append(c);
        return wrap;
    }
    return {
        id: 'hexcells',
        title: () => text().title,
        category: () => t.category,
        description: () => text().intro,
        preview,
        resumable,
        render() {
            last = performance.now();
            if (!entered) {
                entered = true;
                if (animEnabled())
                    introAnimStart = performance.now();
            }
            render();
        },
        leave() {
            entered = false;
            hideTooltip();
            tick();
            resetMouseState();
            stopPan();
            if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = 0;
            }
            persist();
        },
        help() {
            const h = text();
            modal(t.help);
            const sec1 = document.createElement('section');
            sec1.className = 'mine-help-section';
            const h1 = document.createElement('h3');
            h1.textContent = h.gameplayTitle;
            const p1 = document.createElement('p');
            p1.textContent = h.rules;
            const p2 = document.createElement('p');
            p2.textContent = h.clueTypes;
            sec1.append(h1, p1, p2);
            const sec2 = document.createElement('section');
            sec2.className = 'mine-help-section';
            const h2 = document.createElement('h3');
            h2.textContent = h.controlsTitle;
            const p3 = document.createElement('p');
            p3.textContent = h.controls;
            const p4 = document.createElement('p');
            p4.textContent = h.keyControls;
            sec2.append(h2, p3, p4);
            content.append(sec1, sec2);
        },
        settings: renderSettings,
    };
}
registerBundle('hexcells', () => [hexcellsGame()]);
function nonogramGames() {
    const modeKeys = {
        mono: 'nonogram.mono.v1',
        color: 'nonogram.color.v1',
    };
    const legacyKey = 'nonogram.v1';
    const prefsKey = 'nonogram.prefs.v1';
    const solvedKey = 'nonogram.solved.v1';
    const root = get('#nonogram');
    const board = get('#nonoBoard');
    const canvas = get('#nonoCanvas');
    const ctx = canvas.getContext('2d');
    const overlay = get('#nonoOverlay');
    const progress = get('#nonogram progress');
    const paletteWrap = get('#nonoPaletteWrap');
    const paletteEl = get('#nonoPalette');
    const locale = () => document.documentElement.lang;
    const text = () => nonogramText[locale()];
    const savedPrefs = read(prefsKey);
    let autoCross = !isObject(savedPrefs) || savedPrefs.autoCross !== false;
    let dragLock = !isObject(savedPrefs) || savedPrefs.dragLock !== false;
    const savePrefs = () => save(prefsKey, { autoCross, dragLock });
    const savedSolved = read(solvedKey);
    const solvedIds = new Set(Array.isArray(savedSolved) ? savedSolved.filter((x) => typeof x === 'string') : []);
    const saveSolved = () => save(solvedKey, [...solvedIds]);
    const puzzlesOf = (mode) => Nonogram.PUZZLES.filter(p => p.mode === mode);
    function loadSlot(mode) {
        const raw = read(modeKeys[mode]) ?? read(legacyKey);
        const restored = isObject(raw) ? Nonogram.Game.restore(raw.game, Nonogram.findPuzzle) : null;
        const valid = restored && restored.puzzle.mode === mode ? restored : null;
        const game = valid ?? new Nonogram.Game(puzzlesOf(mode)[0]);
        return {
            game,
            randSize: game.puzzle.size,
            randColors: mode === 'color' ? Math.max(2, game.puzzle.palette.length) : 1,
            randDensity: Nonogram.parseRandomId(game.puzzle.id)?.density ?? 'medium',
        };
    }
    const slots = {
        mono: loadSlot('mono'),
        color: loadSlot('color'),
    };
    let currentMode = 'mono';
    let game = slots.mono.game;
    let tool = 'fill';
    let activeColor = 1;
    let focusRow = 0;
    let focusCol = 0;
    let keyboardFocus = false;
    let hoverRow = -1;
    let hoverCol = -1;
    // Hint pulse animation state
    let hintCell = -1;
    let hintUntil = 0;
    // Canvas layout metrics in CSS pixels
    let layout = {
        cssW: 400,
        cssH: 400,
        clueW: 96,
        clueH: 96,
        gridX: 96,
        gridY: 96,
        cell: 30,
        totalW: 246,
        totalH: 246,
    };
    // Viewport zoom & pan state
    const MIN_ZOOM = 1;
    const MAX_ZOOM = 3;
    let zoom = 1;
    let panX = 0;
    let panY = 0;
    // Mouse chord (left + right button) pan state
    let mousePanning = false;
    let chordCooldown = false;
    let panLastX = 0;
    let panLastY = 0;
    // Mobile two-finger pinch zoom & pan state
    const activeTouches = new Map();
    let pinchActive = false;
    let pinchCooldown = false;
    let pinchDist = 0;
    let pinchMidX = 0;
    let pinchMidY = 0;
    // Drag painting state
    let dragging = false;
    let dragPointerId = -1;
    let dragValue = 0;
    let dragStartR = -1;
    let dragStartC = -1;
    let dragAxis = 'none';
    let dragEdits = new Map();
    let dragOriginCells = [];
    function resetViewport() {
        zoom = 1;
        panX = 0;
        panY = 0;
        mousePanning = false;
        chordCooldown = false;
        pinchActive = false;
        pinchCooldown = false;
        activeTouches.clear();
        canvas.classList.remove('panning');
    }
    const slot = () => slots[currentMode];
    function contrastInk(hex) {
        const clean = hex.replace('#', '');
        const r = parseInt(clean.slice(0, 2), 16) || 0;
        const g = parseInt(clean.slice(2, 4), 16) || 0;
        const b = parseInt(clean.slice(4, 6), 16) || 0;
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        return lum > 0.62 ? '#16201d' : '#ffffff';
    }
    function persist(mode = currentMode) {
        save(modeKeys[mode], { game: slots[mode].game.toJSON() });
    }
    window.addEventListener('pagehide', () => { if (!root.hidden)
        persist(); });
    function selectPuzzle(puzzle) {
        closeModal();
        const s = slot();
        game = s.game = new Nonogram.Game(puzzle);
        activeColor = 1;
        tool = 'fill';
        focusRow = focusCol = 0;
        hoverRow = hoverCol = -1;
        hintCell = -1;
        resetViewport();
        persist();
        render();
    }
    function nextPuzzleInMode(mode) {
        const list = puzzlesOf(mode);
        const curIdx = list.findIndex(p => p.id === slots[mode].game.puzzle.id);
        for (let offset = 1; offset <= list.length; offset++) {
            const candidate = list[(curIdx + offset) % list.length];
            if (!solvedIds.has(candidate.id))
                return candidate;
        }
        return list[(curIdx + 1) % list.length];
    }
    function onWin() {
        if (!Nonogram.isRandomPuzzle(game.puzzle.id)) {
            solvedIds.add(game.puzzle.id);
            saveSolved();
        }
        tone(523.25, 0);
        tone(659.25, 0.1);
        tone(783.99, 0.2);
        tone(1046.5, 0.32);
    }
    // ---------------------------------------------------------------------------
    // Canvas rendering
    // ---------------------------------------------------------------------------
    function roundRectPath(x, y, w, h, r) {
        const rr = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + rr, y);
        ctx.arcTo(x + w, y, x + w, y + h, rr);
        ctx.arcTo(x + w, y + h, x, y + h, rr);
        ctx.arcTo(x, y + h, x, y, rr);
        ctx.arcTo(x, y, x + w, y, rr);
        ctx.closePath();
    }
    function readThemeTokens() {
        const cs = getComputedStyle(document.body);
        const v = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;
        const dark = document.body.dataset.mode === 'dark';
        return {
            dark,
            surface: v('--surface', dark ? '#1b2024' : '#ffffff'),
            key: v('--key', dark ? '#242b30' : '#eff5f2'),
            wash: v('--wash', dark ? '#223632' : '#e8f3ee'),
            accent: v('--accent', '#18765f'),
            deep: v('--deep', '#125e4c'),
            ink: v('--ink', dark ? '#eef3f1' : '#1b2c28'),
            muted: v('--muted', dark ? '#98aaa4' : '#5c706a'),
            grid: v('--grid', dark ? '#7e938c' : '#374c46'),
            line: v('--line', dark ? '#3a4642' : '#bdc9c4'),
        };
    }
    function computeLayout(cssW, cssH) {
        const n = game.width;
        const maxRowClues = Math.max(1, ...game.rowClues.map(c => c.length));
        const maxColClues = Math.max(1, ...game.colClues.map(c => c.length));
        const pad = 4;
        const usable = Math.max(120, Math.min(cssW, cssH) - pad * 2);
        // Cap per-cell size so small/medium boards stay compact and crisp (comparable to Minesweeper's 38px tiles)
        const maxCell = n <= 5 ? 44 : n <= 10 ? 34 : 28;
        const clueScale = 0.66;
        const rowUnits = Math.max(2.1, maxRowClues * clueScale + 0.35);
        const colUnits = Math.max(2.1, maxColClues * clueScale + 0.35);
        const fitCell = Math.min(usable / (n + rowUnits), usable / (n + colUnits));
        const cell = Math.max(12, Math.floor(Math.min(maxCell, fitCell)));
        const clueW = Math.floor(rowUnits * cell);
        const clueH = Math.floor(colUnits * cell);
        const gridW = cell * n;
        const gridH = cell * n;
        const totalW = clueW + gridW;
        const totalH = clueH + gridH;
        const offsetX = Math.floor((cssW - totalW) / 2);
        const offsetY = Math.floor((cssH - totalH) / 2);
        layout = {
            cssW,
            cssH,
            clueW,
            clueH,
            gridX: offsetX + clueW,
            gridY: offsetY + clueH,
            cell,
            totalW,
            totalH,
        };
    }
    function clampPan() {
        if (zoom <= MIN_ZOOM + 0.001) {
            zoom = MIN_ZOOM;
            panX = 0;
            panY = 0;
            return;
        }
        const scaledW = layout.totalW * zoom;
        const scaledH = layout.totalH * zoom;
        const maxX = Math.max(Math.abs(layout.cssW - scaledW) * 0.45, (scaledW - layout.cssW) / 2 + 48);
        const maxY = Math.max(Math.abs(layout.cssH - scaledH) * 0.45, (scaledH - layout.cssH) / 2 + 48);
        panX = Math.max(-maxX, Math.min(maxX, panX));
        panY = Math.max(-maxY, Math.min(maxY, panY));
    }
    function screenToBoard(screenX, screenY) {
        const cx = layout.cssW / 2;
        const cy = layout.cssH / 2;
        return {
            x: (screenX - cx - panX) / zoom + cx,
            y: (screenY - cy - panY) / zoom + cy,
        };
    }
    function zoomAt(nextZoom, screenX, screenY) {
        const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoom));
        const pt = screenToBoard(screenX, screenY);
        const cx = layout.cssW / 2;
        const cy = layout.cssH / 2;
        zoom = clamped;
        panX = screenX - cx - (pt.x - cx) * zoom;
        panY = screenY - cy - (pt.y - cy) * zoom;
        clampPan();
        drawCanvas();
    }
    function drawCanvas() {
        if (root.hidden)
            return;
        const rect = board.getBoundingClientRect();
        const cssW = Math.floor(rect.width);
        const cssH = Math.floor(rect.height);
        if (cssW < 40 || cssH < 40)
            return;
        const dpr = window.devicePixelRatio || 1;
        const pxW = Math.round(cssW * dpr);
        const pxH = Math.round(cssH * dpr);
        if (canvas.width !== pxW || canvas.height !== pxH) {
            canvas.width = pxW;
            canvas.height = pxH;
        }
        computeLayout(cssW, cssH);
        clampPan();
        const { clueW, clueH, gridX, gridY, cell } = layout;
        const n = game.width;
        const gridW = cell * n;
        const gridH = cell * n;
        const leftX = gridX - clueW;
        const topY = gridY - clueH;
        const tk = readThemeTokens();
        const m = text();
        const isColor = currentMode === 'color';
        const activeR = !game.won ? (hoverRow >= 0 ? hoverRow : (keyboardFocus ? focusRow : -1)) : -1;
        const activeC = !game.won ? (hoverCol >= 0 ? hoverCol : (keyboardFocus ? focusCol : -1)) : -1;
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, cssW, cssH);
        // Apply viewport zoom & pan centered on canvas
        if (zoom !== 1 || panX !== 0 || panY !== 0) {
            ctx.translate(cssW / 2 + panX, cssH / 2 + panY);
            ctx.scale(zoom, zoom);
            ctx.translate(-cssW / 2, -cssH / 2);
        }
        // Outer rounded board backdrop
        ctx.save();
        roundRectPath(leftX, topY, clueW + gridW, clueH + gridH, 10);
        ctx.clip();
        // Base backgrounds
        ctx.fillStyle = tk.key;
        ctx.fillRect(leftX, topY, clueW + gridW, clueH + gridH);
        ctx.fillStyle = tk.surface;
        ctx.fillRect(gridX, gridY, gridW, gridH);
        // Active row / col highlight bands
        if (activeR >= 0) {
            ctx.fillStyle = tk.wash;
            ctx.fillRect(leftX, gridY + activeR * cell, clueW + gridW, cell);
        }
        if (activeC >= 0) {
            ctx.fillStyle = tk.wash;
            ctx.fillRect(gridX + activeC * cell, topY, cell, clueH + gridH);
        }
        // Corner info (size + mode)
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const cornerCx = leftX + clueW / 2;
        const cornerCy = topY + clueH / 2;
        ctx.fillStyle = tk.accent;
        ctx.font = `700 ${Math.max(11, Math.min(18, Math.floor(clueW * 0.19)))}px "Segoe UI", system-ui, sans-serif`;
        ctx.fillText(`${n}×${n}`, cornerCx, cornerCy - Math.min(10, clueH * 0.1));
        ctx.fillStyle = tk.muted;
        ctx.font = `600 ${Math.max(10, Math.min(13, Math.floor(clueW * 0.13)))}px "Segoe UI", system-ui, sans-serif`;
        ctx.fillText(isColor ? m.color : m.mono, cornerCx, cornerCy + Math.min(11, clueH * 0.12));
        // Row & column clue numbers
        const monoFill = tk.dark ? tk.accent : tk.deep;
        const numFontSize = Math.max(9, Math.min(15, Math.floor(cell * 0.44)));
        const drawStrike = (cx, cy, halfW, color) => {
            ctx.save();
            ctx.globalAlpha = 0.88;
            ctx.strokeStyle = color;
            ctx.lineWidth = Math.max(1.6, numFontSize * 0.14);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cx - halfW, cy);
            ctx.lineTo(cx + halfW, cy);
            ctx.stroke();
            ctx.restore();
        };
        // Column clues
        for (let c = 0; c < n; c++) {
            const clues = game.colClues[c];
            const status = game.colStatus(c);
            const cx = gridX + c * cell + cell / 2;
            const count = Math.max(1, clues.length);
            const slotH = Math.min(cell * 0.72, (clueH - 8) / count);
            const badgeW = Math.min(cell - 4, Math.max(numFontSize + 5, slotH * 0.92));
            const badgeH = Math.min(slotH - 2, badgeW);
            if (clues.length === 0) {
                const cy = gridY - slotH / 2 - 2;
                ctx.globalAlpha = status.complete ? 0.42 : 0.7;
                ctx.fillStyle = tk.muted;
                ctx.font = `600 ${numFontSize}px "Segoe UI", system-ui, sans-serif`;
                ctx.fillText('0', cx, cy);
                ctx.globalAlpha = 1;
                if (status.complete)
                    drawStrike(cx, cy, Math.max(5, numFontSize * 0.46), tk.muted);
            }
            else {
                for (let k = 0; k < clues.length; k++) {
                    const clue = clues[k];
                    const idxFromBottom = clues.length - 1 - k;
                    const cy = gridY - 4 - idxFromBottom * slotH - slotH / 2;
                    const matched = status.complete || status.flags[k];
                    const fontSize = Math.min(numFontSize, Math.floor(badgeH * 0.85));
                    const textStr = String(clue.count);
                    ctx.globalAlpha = matched ? 0.42 : 1;
                    let strikeColor = tk.ink;
                    if (isColor) {
                        const hex = game.puzzle.palette[clue.color - 1].hex;
                        ctx.fillStyle = hex;
                        roundRectPath(cx - badgeW / 2, cy - badgeH / 2, badgeW, badgeH, 4);
                        ctx.fill();
                        strikeColor = contrastInk(hex);
                        ctx.fillStyle = strikeColor;
                    }
                    else {
                        ctx.fillStyle = tk.ink;
                    }
                    ctx.font = `700 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
                    ctx.fillText(textStr, cx, cy + 0.5);
                    ctx.globalAlpha = 1;
                    if (matched) {
                        const halfW = isColor
                            ? Math.max(5, badgeW * 0.42)
                            : Math.max(5, Math.min(cell * 0.36, ctx.measureText(textStr).width * 0.65 + 2));
                        drawStrike(cx, cy + 0.5, halfW, strikeColor);
                    }
                }
            }
        }
        // Row clues
        for (let r = 0; r < n; r++) {
            const clues = game.rowClues[r];
            const status = game.rowStatus(r);
            const cy = gridY + r * cell + cell / 2;
            const count = Math.max(1, clues.length);
            const slotW = Math.min(cell * 0.72, (clueW - 8) / count);
            const badgeH = Math.min(cell - 4, Math.max(numFontSize + 5, slotW * 0.92));
            const badgeW = Math.min(slotW - 2, badgeH);
            if (clues.length === 0) {
                const cx = gridX - slotW / 2 - 2;
                ctx.globalAlpha = status.complete ? 0.42 : 0.7;
                ctx.fillStyle = tk.muted;
                ctx.font = `600 ${numFontSize}px "Segoe UI", system-ui, sans-serif`;
                ctx.fillText('0', cx, cy + 0.5);
                ctx.globalAlpha = 1;
                if (status.complete)
                    drawStrike(cx, cy + 0.5, Math.max(5, numFontSize * 0.46), tk.muted);
            }
            else {
                for (let k = 0; k < clues.length; k++) {
                    const clue = clues[k];
                    const idxFromRight = clues.length - 1 - k;
                    const cx = gridX - 4 - idxFromRight * slotW - slotW / 2;
                    const matched = status.complete || status.flags[k];
                    const fontSize = Math.min(numFontSize, Math.floor(badgeW * 0.85));
                    const textStr = String(clue.count);
                    ctx.globalAlpha = matched ? 0.42 : 1;
                    let strikeColor = tk.ink;
                    if (isColor) {
                        const hex = game.puzzle.palette[clue.color - 1].hex;
                        ctx.fillStyle = hex;
                        roundRectPath(cx - badgeW / 2, cy - badgeH / 2, badgeW, badgeH, 4);
                        ctx.fill();
                        strikeColor = contrastInk(hex);
                        ctx.fillStyle = strikeColor;
                    }
                    else {
                        ctx.fillStyle = tk.ink;
                    }
                    ctx.font = `700 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
                    ctx.fillText(textStr, cx, cy + 0.5);
                    ctx.globalAlpha = 1;
                    if (matched) {
                        const halfW = isColor
                            ? Math.max(5, badgeW * 0.42)
                            : Math.max(5, Math.min(slotW * 0.44, ctx.measureText(textStr).width * 0.65 + 2));
                        drawStrike(cx, cy + 0.5, halfW, strikeColor);
                    }
                }
            }
        }
        // Cells (filled pixels & crosses)
        const now = performance.now();
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                const idx = game.index(r, c);
                const val = game.cells[idx];
                const x = gridX + c * cell;
                const y = gridY + r * cell;
                if (val > 0) {
                    ctx.fillStyle = isColor ? (game.puzzle.palette[val - 1]?.hex ?? monoFill) : monoFill;
                    if (game.won) {
                        ctx.fillRect(x, y, cell + 0.4, cell + 0.4);
                    }
                    else {
                        const inset = cell >= 20 ? 1.5 : 0.75;
                        roundRectPath(x + inset, y + inset, cell - inset * 2, cell - inset * 2, Math.min(4, cell * 0.14));
                        ctx.fill();
                    }
                }
                else if (val === Nonogram.CROSS && !game.won) {
                    const padX = cell * 0.28;
                    ctx.strokeStyle = tk.muted;
                    ctx.globalAlpha = 0.72;
                    ctx.lineWidth = Math.max(1.5, cell * 0.075);
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.moveTo(x + padX, y + padX);
                    ctx.lineTo(x + cell - padX, y + cell - padX);
                    ctx.moveTo(x + cell - padX, y + padX);
                    ctx.lineTo(x + padX, y + cell - padX);
                    ctx.stroke();
                    ctx.globalAlpha = 1;
                }
                // Hint highlight pulse
                if (idx === hintCell && now < hintUntil) {
                    const alpha = Math.max(0, (hintUntil - now) / 700);
                    ctx.strokeStyle = '#f5c418';
                    ctx.globalAlpha = alpha;
                    ctx.lineWidth = 3;
                    ctx.strokeRect(x + 2, y + 2, cell - 4, cell - 4);
                    ctx.globalAlpha = 1;
                }
            }
        }
        // Grid & clue divider lines (hidden on win inside grid for crisp pixel art reveal)
        for (let i = 1; i < n; i++) {
            const major = i % 5 === 0;
            const x = gridX + i * cell + 0.5;
            const y = gridY + i * cell + 0.5;
            // Clue strip dividers
            ctx.strokeStyle = major ? tk.grid : tk.line;
            ctx.lineWidth = major ? 1.8 : 0.8;
            ctx.beginPath();
            ctx.moveTo(x, topY);
            ctx.lineTo(x, gridY);
            ctx.moveTo(leftX, y);
            ctx.lineTo(gridX, y);
            ctx.stroke();
            // Main grid lines
            if (!game.won) {
                ctx.strokeStyle = major ? tk.grid : tk.line;
                ctx.lineWidth = major ? 2 : 0.9;
                ctx.beginPath();
                ctx.moveTo(x, gridY);
                ctx.lineTo(x, gridY + gridH);
                ctx.moveTo(gridX, y);
                ctx.lineTo(gridX + gridW, y);
                ctx.stroke();
            }
        }
        // Bold axes separating clues from grid
        ctx.strokeStyle = game.won ? tk.accent : tk.grid;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(gridX, topY);
        ctx.lineTo(gridX, gridY + gridH);
        ctx.moveTo(leftX, gridY);
        ctx.lineTo(gridX + gridW, gridY);
        ctx.stroke();
        // Keyboard focus ring
        if (keyboardFocus && !game.won) {
            const fx = gridX + focusCol * cell;
            const fy = gridY + focusRow * cell;
            ctx.strokeStyle = tk.accent;
            ctx.lineWidth = 2.5;
            ctx.strokeRect(fx + 1.5, fy + 1.5, cell - 3, cell - 3);
        }
        ctx.restore(); // end clip
        // Outer border stroke
        ctx.strokeStyle = game.won ? tk.accent : tk.grid;
        ctx.lineWidth = 2;
        roundRectPath(leftX + 1, topY + 1, clueW + gridW - 2, clueH + gridH - 2, 10);
        ctx.stroke();
        ctx.restore();
        if (hintCell >= 0 && now < hintUntil) {
            requestAnimationFrame(drawCanvas);
        }
    }
    // ---------------------------------------------------------------------------
    // Pointer & keyboard interaction on canvas
    // ---------------------------------------------------------------------------
    function hitTest(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        const pt = screenToBoard(clientX - rect.left, clientY - rect.top);
        const c = Math.floor((pt.x - layout.gridX) / layout.cell);
        const r = Math.floor((pt.y - layout.gridY) / layout.cell);
        if (r < 0 || r >= game.height || c < 0 || c >= game.width)
            return null;
        return { r, c };
    }
    function cancelDrag() {
        if (!dragging)
            return;
        dragging = false;
        dragPointerId = -1;
        for (let i = 0; i < dragOriginCells.length; i++)
            game.cells[i] = dragOriginCells[i];
        dragEdits.clear();
        drawCanvas();
    }
    function paintCellDuringDrag(r, c) {
        if (dragLock && dragAxis === 'none' && (r !== dragStartR || c !== dragStartC)) {
            dragAxis = Math.abs(r - dragStartR) >= Math.abs(c - dragStartC) ? 'col' : 'row';
        }
        const targetR = dragAxis === 'row' ? dragStartR : r;
        const targetC = dragAxis === 'col' ? dragStartC : c;
        const idx = game.index(targetR, targetC);
        hoverRow = targetR;
        hoverCol = targetC;
        if (dragEdits.get(idx) === dragValue) {
            drawCanvas();
            return;
        }
        dragEdits.set(idx, dragValue);
        game.cells[idx] = dragValue;
        drawCanvas();
    }
    function commitDrag() {
        if (!dragging)
            return;
        dragging = false;
        dragPointerId = -1;
        if (dragEdits.size === 0)
            return;
        for (let i = 0; i < dragOriginCells.length; i++)
            game.cells[i] = dragOriginCells[i];
        const batch = [...dragEdits.entries()].map(([index, value]) => ({ index, value }));
        dragEdits.clear();
        const wasWon = game.won;
        const changes = game.applyBatch(batch, autoCross);
        if (changes.length > 0) {
            if (game.won && !wasWon)
                onWin();
            else
                tone(dragValue === Nonogram.CROSS ? 340 : dragValue === Nonogram.EMPTY ? 280 : 520);
            persist();
        }
        render();
    }
    function readPinchMetrics() {
        const pts = [...activeTouches.values()];
        const a = pts[0];
        const b = pts[1];
        return {
            dist: Math.hypot(b.x - a.x, b.y - a.y),
            midX: (a.x + b.x) / 2,
            midY: (a.y + b.y) / 2,
        };
    }
    // Wheel zoom (desktop & trackpad pinch)
    canvas.addEventListener('wheel', e => {
        if (dialog.open)
            return;
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.008 : 0.0016));
        zoomAt(zoom * factor, e.clientX - rect.left, e.clientY - rect.top);
    }, { passive: false });
    canvas.oncontextmenu = e => e.preventDefault();
    canvas.onpointerdown = e => {
        if (dialog.open)
            return;
        // Mobile touch tracking for 2-finger pinch zoom & pan
        if (e.pointerType === 'touch') {
            activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
            canvas.setPointerCapture?.(e.pointerId);
            if (activeTouches.size >= 2) {
                cancelDrag();
                pinchActive = true;
                pinchCooldown = true;
                const m = readPinchMetrics();
                pinchDist = m.dist;
                pinchMidX = m.midX;
                pinchMidY = m.midY;
                return;
            }
            if (pinchCooldown)
                return;
        }
        // Desktop mouse: left + right buttons pressed simultaneously => pan mode
        if (e.pointerType === 'mouse' && (e.buttons & 3) === 3) {
            e.preventDefault();
            cancelDrag();
            mousePanning = true;
            chordCooldown = true;
            panLastX = e.clientX;
            panLastY = e.clientY;
            canvas.classList.add('panning');
            canvas.setPointerCapture?.(e.pointerId);
            return;
        }
        if (e.pointerType === 'mouse' && chordCooldown)
            return;
        if (game.won)
            return;
        if (e.button !== 0 && e.button !== 2)
            return;
        const hit = hitTest(e.clientX, e.clientY);
        if (!hit)
            return;
        e.preventDefault();
        keyboardFocus = false;
        focusRow = hit.r;
        focusCol = hit.c;
        const idx = game.index(hit.r, hit.c);
        const cur = game.cells[idx];
        const isCrossAction = e.button === 2 || tool === 'cross';
        if (isCrossAction) {
            dragValue = cur === Nonogram.CROSS ? Nonogram.EMPTY : Nonogram.CROSS;
        }
        else {
            const targetColor = currentMode === 'mono' ? 1 : activeColor;
            dragValue = cur === targetColor ? Nonogram.EMPTY : targetColor;
        }
        dragging = true;
        dragPointerId = e.pointerId;
        dragStartR = hit.r;
        dragStartC = hit.c;
        dragAxis = 'none';
        dragOriginCells = [...game.cells];
        dragEdits.clear();
        canvas.setPointerCapture?.(e.pointerId);
        paintCellDuringDrag(hit.r, hit.c);
    };
    canvas.onpointermove = e => {
        // Handle active two-finger pinch zoom & pan
        if (e.pointerType === 'touch' && activeTouches.has(e.pointerId)) {
            activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (pinchActive && activeTouches.size >= 2) {
                const m = readPinchMetrics();
                const rect = canvas.getBoundingClientRect();
                panX += m.midX - pinchMidX;
                panY += m.midY - pinchMidY;
                if (pinchDist > 8 && m.dist > 8) {
                    zoomAt(zoom * (m.dist / pinchDist), m.midX - rect.left, m.midY - rect.top);
                }
                else {
                    clampPan();
                    drawCanvas();
                }
                pinchDist = m.dist;
                pinchMidX = m.midX;
                pinchMidY = m.midY;
                return;
            }
            if (pinchCooldown)
                return;
        }
        // Handle desktop left + right mouse chord pan
        if (e.pointerType === 'mouse') {
            if ((e.buttons & 3) === 3) {
                if (!mousePanning) {
                    cancelDrag();
                    mousePanning = true;
                    chordCooldown = true;
                    panLastX = e.clientX;
                    panLastY = e.clientY;
                    canvas.classList.add('panning');
                }
                else {
                    panX += e.clientX - panLastX;
                    panY += e.clientY - panLastY;
                    panLastX = e.clientX;
                    panLastY = e.clientY;
                    clampPan();
                    drawCanvas();
                }
                return;
            }
            if (mousePanning) {
                mousePanning = false;
                canvas.classList.remove('panning');
            }
            if (chordCooldown) {
                if (e.buttons === 0)
                    chordCooldown = false;
                return;
            }
        }
        const hit = hitTest(e.clientX, e.clientY);
        if (dragging && e.pointerId === dragPointerId) {
            if (hit)
                paintCellDuringDrag(hit.r, hit.c);
            return;
        }
        const nr = hit ? hit.r : -1;
        const nc = hit ? hit.c : -1;
        if (nr !== hoverRow || nc !== hoverCol) {
            hoverRow = nr;
            hoverCol = nc;
            drawCanvas();
        }
    };
    function endPointer(e) {
        if (e.pointerType === 'touch') {
            activeTouches.delete(e.pointerId);
            if (activeTouches.size < 2)
                pinchActive = false;
            if (activeTouches.size === 0)
                pinchCooldown = false;
        }
        if (e.pointerType === 'mouse') {
            if (mousePanning && (e.buttons & 3) !== 3) {
                mousePanning = false;
                canvas.classList.remove('panning');
            }
            if (chordCooldown && e.buttons === 0)
                chordCooldown = false;
        }
        if (dragging && e.pointerId === dragPointerId)
            commitDrag();
    }
    canvas.onpointerup = endPointer;
    canvas.onpointercancel = e => {
        if (dragging && e.pointerId === dragPointerId)
            cancelDrag();
        endPointer(e);
    };
    canvas.onpointerleave = () => {
        if (!dragging && !mousePanning && (hoverRow !== -1 || hoverCol !== -1)) {
            hoverRow = hoverCol = -1;
            drawCanvas();
        }
    };
    canvas.onfocus = () => { keyboardFocus = true; drawCanvas(); };
    canvas.onblur = () => { keyboardFocus = false; drawCanvas(); };
    canvas.onkeydown = e => {
        if (e.altKey || e.metaKey || e.ctrlKey || dialog.open)
            return;
        const key = e.key.toLowerCase();
        const w = game.width;
        const h = game.height;
        keyboardFocus = true;
        if (key === 'arrowleft')
            focusCol = (focusCol - 1 + w) % w;
        else if (key === 'arrowright')
            focusCol = (focusCol + 1) % w;
        else if (key === 'arrowup')
            focusRow = (focusRow - 1 + h) % h;
        else if (key === 'arrowdown')
            focusRow = (focusRow + 1) % h;
        else if (key === ' ' || key === 'enter') {
            e.preventDefault();
            if (game.won)
                return;
            const idx = game.index(focusRow, focusCol);
            const target = tool === 'cross' ? Nonogram.CROSS : (currentMode === 'mono' ? 1 : activeColor);
            const next = game.cells[idx] === target ? Nonogram.EMPTY : target;
            const wasWon = game.won;
            if (game.setCell(idx, next, autoCross).length > 0) {
                if (game.won && !wasWon)
                    onWin();
                else
                    tone(next === Nonogram.CROSS ? 340 : 520);
                persist();
                render();
            }
            return;
        }
        else if (key === 'x') {
            e.preventDefault();
            if (game.won)
                return;
            const idx = game.index(focusRow, focusCol);
            const next = game.cells[idx] === Nonogram.CROSS ? Nonogram.EMPTY : Nonogram.CROSS;
            if (game.setCell(idx, next, autoCross).length > 0) {
                tone(340);
                persist();
                render();
            }
            return;
        }
        else if (key === 'z') {
            e.preventDefault();
            doUndo();
            return;
        }
        else if (key >= '1' && key <= '9') {
            const colorIdx = Number(key);
            if (currentMode === 'color' && colorIdx <= game.puzzle.palette.length) {
                e.preventDefault();
                activeColor = colorIdx;
                tool = 'fill';
                render();
            }
            return;
        }
        else {
            return;
        }
        e.preventDefault();
        drawCanvas();
    };
    // Redraw automatically on resize or theme change
    if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(() => { if (!root.hidden)
            drawCanvas(); }).observe(board);
    }
    if (typeof MutationObserver !== 'undefined') {
        new MutationObserver(() => { if (!root.hidden)
            drawCanvas(); }).observe(document.body, {
            attributes: true,
            attributeFilter: ['style', 'data-mode'],
        });
    }
    // ---------------------------------------------------------------------------
    // Actions, dialogs, and controls
    // ---------------------------------------------------------------------------
    function doUndo() {
        if (game.undo()) {
            tone(300);
            persist();
            render();
        }
    }
    function doHint() {
        if (game.won)
            return;
        const wasWon = game.won;
        const res = game.hint(autoCross);
        if (!res)
            return;
        hintCell = res.index;
        hintUntil = performance.now() + 700;
        if (game.won && !wasWon)
            onWin();
        else
            tone(680);
        persist();
        render();
    }
    function doReset() {
        if (!game.hasProgress())
            return;
        modal(text().reset);
        paragraph(text().confirmReset);
        action(text().reset, () => {
            closeModal();
            game.reset();
            hintCell = -1;
            persist();
            render();
        });
        action(t.cancel, closeModal, false);
    }
    function renderPalette() {
        const isColor = currentMode === 'color';
        paletteWrap.hidden = !isColor;
        if (!isColor)
            return;
        get('#nonoPaletteLabel').textContent = text().palette;
        paletteEl.replaceChildren();
        game.puzzle.palette.forEach((c, idx) => {
            const colorNum = idx + 1;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'nono-swatch';
            btn.style.background = c.hex;
            btn.style.color = contrastInk(c.hex);
            btn.textContent = String(colorNum);
            btn.setAttribute('aria-pressed', String(tool === 'fill' && activeColor === colorNum));
            btn.setAttribute('aria-label', text().colorN.replace('{n}', String(colorNum)));
            btn.onclick = () => {
                activeColor = colorNum;
                tool = 'fill';
                render();
            };
            paletteEl.append(btn);
        });
    }
    function buildMiniArt(puzzle) {
        const box = document.createElement('div');
        box.className = 'nono-thumb';
        if (!solvedIds.has(puzzle.id)) {
            const q = document.createElement('span');
            q.className = 'nono-thumb-q';
            q.textContent = '?';
            box.append(q);
            return box;
        }
        const grid = document.createElement('div');
        grid.className = 'nono-thumb-grid';
        grid.style.setProperty('--n', String(puzzle.size));
        const decoded = Nonogram.decodeGrid(puzzle);
        for (const v of decoded) {
            const px = document.createElement('span');
            if (v > 0) {
                px.style.background = puzzle.mode === 'mono' ? 'var(--deep)' : puzzle.palette[v - 1].hex;
            }
            grid.append(px);
        }
        box.append(grid);
        return box;
    }
    function openGallery() {
        const m = text();
        const modePuzzles = puzzlesOf(currentMode);
        const modeSolvedCount = modePuzzles.filter(p => solvedIds.has(p.id)).length;
        modal(m.gallery + ' · ' + (currentMode === 'color' ? m.colorTitle : m.title));
        let filterSize = 0;
        const wrap = document.createElement('div');
        wrap.className = 'nono-gallery';
        content.append(wrap);
        function drawGallery() {
            wrap.replaceChildren();
            const top = document.createElement('div');
            top.className = 'nono-gallery-top';
            const sizeFilters = document.createElement('div');
            sizeFilters.className = 'nono-filters';
            const sizes = [0, 5, 10, 15];
            for (const sz of sizes) {
                const b = document.createElement('button');
                b.textContent = sz === 0 ? m.allSizes : `${sz}×${sz}`;
                b.setAttribute('aria-pressed', String(filterSize === sz));
                b.onclick = () => { filterSize = sz; drawGallery(); };
                sizeFilters.append(b);
            }
            const stats = document.createElement('span');
            stats.className = 'nono-gallery-stats';
            stats.textContent = `${m.solved} ${modeSolvedCount} / ${modePuzzles.length}`;
            top.append(sizeFilters, stats);
            const grid = document.createElement('div');
            grid.className = 'nono-gallery-grid';
            const list = modePuzzles.filter(p => filterSize === 0 || p.size === filterSize);
            const loc = locale();
            for (const p of list) {
                const solved = solvedIds.has(p.id);
                const card = document.createElement('button');
                card.className = 'nono-card' + (p.id === game.puzzle.id ? ' current' : '') + (solved ? ' solved' : '');
                card.append(buildMiniArt(p));
                const name = document.createElement('span');
                name.className = 'nono-card-name';
                name.textContent = solved ? p.names[loc] : `${m.mystery} #${modePuzzles.indexOf(p) + 1}`;
                const meta = document.createElement('span');
                meta.className = 'nono-card-meta';
                meta.textContent = `${p.size}×${p.size}`;
                if (p.mode === 'color') {
                    const dots = document.createElement('span');
                    dots.className = 'nono-dots';
                    for (const col of p.palette) {
                        const dot = document.createElement('i');
                        dot.style.background = col.hex;
                        dots.append(dot);
                    }
                    meta.append(dots);
                }
                card.append(name, meta);
                if (solved) {
                    const badge = document.createElement('span');
                    badge.className = 'nono-solved-badge';
                    badge.innerHTML = '<svg><use href="#check"/></svg>';
                    card.append(badge);
                }
                card.onclick = () => selectPuzzle(p);
                grid.append(card);
            }
            wrap.append(top, grid);
        }
        drawGallery();
    }
    function renderSettings(container) {
        const m = text();
        const box = document.createElement('div');
        box.className = 'mine-pref';
        const makeToggle = (labelText, helpText, checked, onChange) => {
            const row = document.createElement('label');
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.checked = checked;
            input.onchange = () => { onChange(input.checked); savePrefs(); };
            row.append(labelText, input);
            const help = document.createElement('small');
            help.textContent = helpText;
            box.append(row, help);
        };
        makeToggle(m.autoCross, m.autoCrossHelp, autoCross, v => { autoCross = v; });
        makeToggle(m.dragLock, m.dragLockHelp, dragLock, v => { dragLock = v; });
        container.append(box);
    }
    function startRandom(size = slot().randSize, colorCount = slot().randColors, density = slot().randDensity) {
        const s = slot();
        s.randSize = size;
        if (currentMode === 'color')
            s.randColors = colorCount;
        s.randDensity = density;
        const puzzle = Nonogram.generateRandomPuzzle({
            mode: currentMode,
            size,
            colorCount: currentMode === 'color' ? colorCount : 1,
            density,
        });
        selectPuzzle(puzzle);
    }
    function openRandomDialog() {
        const m = text();
        const s = slot();
        modal(m.randomTitle);
        let pickSize = s.randSize;
        let pickColors = s.randColors;
        let pickDensity = s.randDensity;
        const form = document.createElement('div');
        form.className = 'nono-rand-form';
        content.append(form);
        function drawForm() {
            form.replaceChildren();
            const addGroup = (labelText, items, current, onPick) => {
                const group = document.createElement('div');
                group.className = 'nono-rand-group';
                const lbl = document.createElement('div');
                lbl.className = 'nono-rand-label';
                lbl.textContent = labelText;
                const row = document.createElement('div');
                row.className = 'nono-rand-options';
                for (const it of items) {
                    const b = document.createElement('button');
                    b.type = 'button';
                    b.textContent = it.label;
                    b.setAttribute('aria-pressed', String(it.value === current));
                    b.onclick = () => { onPick(it.value); drawForm(); };
                    row.append(b);
                }
                group.append(lbl, row);
                form.append(group);
            };
            addGroup(m.randomSize, [
                { value: 5, label: '5×5' },
                { value: 10, label: '10×10' },
                { value: 15, label: '15×15' },
            ], pickSize, v => { pickSize = v; });
            if (currentMode === 'color') {
                addGroup(m.randomColors, [2, 3, 4, 5].map(n => ({ value: n, label: m.colorCountLabel.replace('{n}', String(n)) })), pickColors, v => { pickColors = v; });
            }
            addGroup(m.randomDensity, [
                { value: 'light', label: m.densityLight },
                { value: 'medium', label: m.densityMedium },
                { value: 'dense', label: m.densityDense },
            ], pickDensity, v => { pickDensity = v; });
            const go = document.createElement('button');
            go.type = 'button';
            go.className = 'primary';
            go.textContent = m.generateNow;
            go.onclick = () => startRandom(pickSize, pickColors, pickDensity);
            form.append(go);
        }
        drawForm();
    }
    function goNext() {
        if (Nonogram.isRandomPuzzle(game.puzzle.id))
            startRandom();
        else
            selectPuzzle(nextPuzzleInMode(currentMode));
    }
    button('nonoPicker').onclick = openGallery;
    button('nonoRandomBtn').onclick = openRandomDialog;
    button('nonoNext').onclick = goNext;
    button('nonoFloatNext').onclick = goNext;
    button('nonoFill').onclick = () => { tool = 'fill'; render(); };
    button('nonoCross').onclick = () => { tool = 'cross'; render(); };
    button('nonoUndo').onclick = doUndo;
    button('nonoHint').onclick = doHint;
    button('nonoReset').onclick = doReset;
    button('nonoOptions').onclick = () => {
        modal(text().settings);
        renderSettings(content);
    };
    function render() {
        const m = text();
        const loc = locale();
        const p = game.puzzle;
        const isColor = currentMode === 'color';
        const isRandom = Nonogram.isRandomPuzzle(p.id);
        const modePuzzles = puzzlesOf(currentMode);
        const modeSolvedCount = modePuzzles.filter(item => solvedIds.has(item.id)).length;
        const puzzleIndex = modePuzzles.indexOf(p) + 1;
        const isSolved = game.won || solvedIds.has(p.id);
        const nextLabel = isRandom ? m.randomAnother : m.nextPuzzle;
        const puzzleName = (isRandom || isSolved) ? p.names[loc] : `${m.mystery} #${puzzleIndex}`;
        const filled = game.filledCount();
        get('#nonoPicker span').textContent = `${puzzleName} · ${p.size}×${p.size}`;
        button('nonoPicker').title = `${m.gallery} (${modeSolvedCount}/${modePuzzles.length})`;
        get('#nonoCountText').textContent = `${filled} / ${game.totalColored}`;
        get('#nonoCountLabel').textContent = m.progress;
        canvas.setAttribute('aria-label', isColor ? m.colorTitle : m.title);
        label('nonoUndo', m.undo);
        label('nonoHint', m.hint);
        label('nonoReset', m.reset);
        label('nonoOptions', m.settings);
        get('.nono-message h2').textContent = game.won ? m.winTitle : (isColor ? m.color : m.mono) + ` · ${p.size}×${p.size}`;
        get('.nono-message p').textContent = game.won
            ? m.winDesc.replace('{name}', p.names[loc])
            : (isColor ? m.colorRule : m.monoRule);
        progress.max = Math.max(1, game.totalColored);
        progress.value = Math.min(game.totalColored, filled);
        get('.nono-progress span').textContent = m.progress;
        get('.nono-progress b').textContent = `${filled} / ${game.totalColored}`;
        get('#nonoFill span').textContent = m.fill;
        get('#nonoCross span').textContent = m.cross;
        button('nonoFill').setAttribute('aria-pressed', String(tool === 'fill'));
        button('nonoCross').setAttribute('aria-pressed', String(tool === 'cross'));
        button('nonoFill').disabled = button('nonoCross').disabled = game.won;
        button('nonoUndo').disabled = game.history.length === 0;
        button('nonoHint').disabled = game.won;
        button('nonoReset').disabled = !game.hasProgress();
        get('#nonoRandomBtn span').textContent = m.random;
        get('#nonoNext span').textContent = nextLabel;
        // Floating win overlay
        overlay.hidden = !game.won;
        if (game.won) {
            get('#nonoOutcome').textContent = m.winDesc.replace('{name}', p.names[loc]);
            get('#nonoFloatNext span').textContent = nextLabel;
        }
        renderPalette();
        drawCanvas();
    }
    function preview(mode) {
        const sample = document.createElement('div');
        sample.className = 'preview nono-preview';
        sample.setAttribute('aria-hidden', 'true');
        if (mode === 'mono') {
            const art = [
                '.#.#.',
                '#####',
                '#####',
                '.###.',
                '..#..',
            ].join('');
            for (const ch of art) {
                const cell = document.createElement('span');
                if (ch === '#')
                    cell.className = 'mono-px';
                sample.append(cell);
            }
        }
        else {
            const art = [
                '.R.R.',
                'RRRRR',
                'YYYYY',
                '.BBB.',
                '..P..',
            ].join('');
            const colors = { R: '#e5484d', Y: '#f5c418', B: '#2b7de9', P: '#8e4ec6' };
            for (const ch of art) {
                const cell = document.createElement('span');
                if (colors[ch])
                    cell.style.background = colors[ch];
                sample.append(cell);
            }
        }
        return sample;
    }
    const variants = [
        { id: 'nonogram', mode: 'mono' },
        { id: 'nonogram-color', mode: 'color' },
    ];
    return variants.map(({ id, mode }) => ({
        id,
        view: 'nonogram',
        title: () => mode === 'color' ? text().colorTitle : text().title,
        category: () => t.category,
        description: () => mode === 'color' ? text().colorIntro : text().intro,
        preview: () => preview(mode),
        resumable: () => !slots[mode].game.won && slots[mode].game.hasProgress(),
        render: () => {
            currentMode = mode;
            game = slots[mode].game;
            activeColor = 1;
            tool = 'fill';
            focusRow = focusCol = 0;
            hoverRow = hoverCol = -1;
            hintCell = -1;
            resetViewport();
            render();
            requestAnimationFrame(drawCanvas);
        },
        leave: () => { persist(mode); },
        help: () => {
            modal(t.help);
            const m = text();
            [m.helpRules, m.helpColor, m.helpControls].forEach(paragraph);
        },
        settings: renderSettings,
    }));
}
registerBundle('nonogram', nonogramGames);
function sudokuStandings() {
    const storageKey = 'sudoku.records.v1';
    let records = SudokuRecords.restore(read(storageKey));
    const persist = () => save(storageKey, records);
    window.addEventListener('storage', e => {
        if (e.key === 'mountain.' + storageKey)
            records = SudokuRecords.restore(read(storageKey));
    });
    function settings(back) {
        modal(t.recordSettings);
        const form = document.createElement('form');
        form.className = 'record-settings';
        const flag = document.createElement('input');
        flag.type = 'checkbox';
        flag.checked = records.autoAssist;
        const toggle = document.createElement('label');
        toggle.append(t.autoAssist, flag);
        const help = document.createElement('small');
        help.textContent = t.assistRule;
        const limit = document.createElement('input');
        limit.type = 'number';
        limit.min = '1';
        limit.max = '100';
        limit.required = true;
        limit.inputMode = 'numeric';
        limit.value = String(records.capacity);
        const capacity = document.createElement('label');
        capacity.append(t.keepBest, limit);
        const note = document.createElement('small');
        note.textContent = t.limitHelp;
        const submit = document.createElement('button');
        submit.className = 'primary';
        submit.textContent = t.saveRecords;
        form.append(toggle, help, capacity, note, submit);
        form.onsubmit = e => {
            e.preventDefault();
            if (!records.setCapacity(limit.valueAsNumber))
                return;
            records.autoAssist = flag.checked;
            persist();
            back();
        };
        content.append(form);
        action(t.cancel, back).className = 'cancel-reset';
    }
    function show(game, level = difficultyOf(game.entry), assisted = game.assisted) {
        const variant = variantOf(game.entry);
        modal(t.standings);
        const header = document.createElement('div');
        header.className = 'row record-header';
        const options = document.createElement('button');
        options.innerHTML = '<svg><use href="#sliders"/></svg>';
        options.append(t.recordSettings);
        options.onclick = () => settings(() => show(game, level, assisted));
        header.append(variant === 'sudoku' ? t.title : t.jigsaw, options);
        content.append(header);
        function filters(items, current, name, select) {
            const group = document.createElement('div');
            group.className = 'record-filter';
            for (const item of items) {
                const choice = document.createElement('button');
                choice.textContent = name(item);
                choice.setAttribute('aria-pressed', String(item === current));
                choice.onclick = () => select(item);
                group.append(choice);
            }
            content.append(group);
        }
        filters([0, 1, 2], level, l => [t.easy, t.medium, t.hard][l], l => show(game, l, assisted));
        filters([false, true], assisted, a => a ? t.aidedWin : t.clearWin, a => show(game, level, a));
        const board = records.standings(variant, level, assisted);
        const summary = document.createElement('div');
        summary.className = 'row record-summary';
        const top = document.createElement('b');
        top.textContent = 'TOP ' + records.capacity;
        summary.append(t.completed.replace('{n}', String(board.count)), top);
        content.append(summary);
        if (!board.best.length) {
            paragraph(t.noWins);
            return;
        }
        const wrap = document.createElement('div');
        wrap.className = 'record-list';
        const table = document.createElement('table');
        const heading = table.createTHead().insertRow();
        for (const text of [t.rank, t.time, t.seed, t.finishedOn]) {
            const th = document.createElement('th');
            th.textContent = text;
            heading.append(th);
        }
        const body = table.createTBody();
        const dates = new Intl.DateTimeFormat(document.documentElement.lang, { year: 'numeric', month: '2-digit', day: '2-digit' });
        board.best.forEach((entry, index) => {
            const row = body.insertRow();
            row.insertCell().textContent = String(index + 1);
            row.insertCell().textContent = formatDuration(entry.elapsed, true);
            row.insertCell().textContent = entry.seed;
            const date = row.insertCell();
            date.textContent = dates.format(entry.finishedAt);
            date.title = new Date(entry.finishedAt).toLocaleString(document.documentElement.lang);
        });
        wrap.append(table);
        content.append(wrap);
    }
    function finish(game) {
        const entry = records.finish(game);
        if (entry)
            persist();
        return entry;
    }
    return { show, finish, autoAssist: () => records.autoAssist };
}
// Draw the same boundaries on the live board and the lobby thumbnail.
function drawRegions(target, regions) {
    if (target.dataset.regions === regions)
        return;
    target.querySelector('.region-lines')?.remove();
    target.classList.toggle('jigsaw', !!regions);
    if (!regions) {
        delete target.dataset.regions;
        return;
    }
    target.dataset.regions = regions;
    let lines = '';
    for (let i = 0; i < 81; i++) {
        const x = Sudoku.col(i), y = Sudoku.row(i);
        if (x < 8 && regions[i] !== regions[i + 1])
            lines += `M${x + 1} ${y}v1`;
        if (y < 8 && regions[i] !== regions[i + 9])
            lines += `M${x} ${y + 1}h1`;
    }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'region-lines');
    svg.setAttribute('viewBox', '0 0 9 9');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', lines);
    svg.append(path);
    target.append(svg);
}
function sudokuGames() {
    const standings = sudokuStandings();
    const levels = ['easy', 'medium', 'hard'];
    const root = get('#sudoku');
    const board = get('#board');
    const pad = get('#pad');
    const colorsBar = get('#colors');
    const reason = get('#reason');
    const timer = get('#sudoku time');
    const variants = ['sudoku', 'jigsaw'];
    function loadGame(id) {
        return Session.restore(read(id + '.v1'), id) ?? Session.fresh(1, undefined, id);
    }
    const sessions = { sudoku: loadGame('sudoku'), jigsaw: loadGame('jigsaw') };
    let variant = 'sudoku';
    let game = sessions[variant];
    let suggestion = null;
    let alternatives = [];
    let stage = 0;
    let highlightedNote = 0;
    let lastNoteClick = null;
    function selectedCell() {
        return suggestion && suggestion.type !== 'elimination' && stage === 2 ? suggestion.i : game.step.selected;
    }
    let active = false;
    let last = performance.now();
    const persist = () => save(variant + '.v1', game);
    const level = () => difficultyOf(game.entry);
    const clockText = () => formatDuration(game.elapsed);
    function tick() {
        const now = performance.now();
        if (!root.hidden && game.started && !game.won && !dialog.open && !document.hidden) {
            game.elapsed += now - last;
            timer.textContent = clockText();
        }
        last = now;
    }
    window.setInterval(tick, 500);
    dialog.addEventListener('beforetoggle', tick);
    document.addEventListener('visibilitychange', () => {
        last = performance.now();
        if (active && document.hidden)
            persist();
    });
    window.addEventListener('pagehide', () => { if (active)
        persist(); });
    function locationText(i) {
        const at = t.at.replace('{r}', String(Sudoku.row(i) + 1)).replace('{c}', String(Sudoku.col(i) + 1));
        return variant === 'sudoku' ? at : at + ' · ' + t.region.replace('{g}', String(game.rules.box(i) + 1));
    }
    const cells = Array.from({ length: 81 }, (_, i) => {
        const cell = document.createElement('button');
        cell.onclick = event => {
            const noteEl = event.target?.closest('[data-note]');
            const note = noteEl ? Number(noteEl.dataset.note) : 0;
            select(i, note);
        };
        board.append(cell);
        return cell;
    });
    const keys = Sudoku.digits.map(n => {
        const el = document.createElement('button');
        el.innerHTML = n + '<small></small>';
        el.onclick = () => input(n);
        pad.append(el);
        return el;
    });
    const colorKeys = ['colorAmber', 'colorBlue', 'colorPink', 'colorGreen', 'colorPurple', 'colorOrange'];
    const colorSwatches = colorKeys.map((_, idx) => {
        const color = idx + 1;
        const el = document.createElement('button');
        el.className = 'color-swatch mark-' + color;
        el.onclick = () => paintCell(game.colorAt(selectedCell()) === color ? 0 : color);
        colorsBar.append(el);
        return el;
    });
    const clearColorBtn = document.createElement('button');
    clearColorBtn.className = 'color-clear';
    clearColorBtn.innerHTML = '<svg><use href="#cross"/></svg>';
    clearColorBtn.onclick = () => paintCell(0);
    const clearAllColorsBtn = document.createElement('button');
    clearAllColorsBtn.className = 'color-clear-all';
    clearAllColorsBtn.onclick = () => {
        tick();
        if (!game.clearColors())
            return;
        suggestion = null;
        tone(310);
        render();
        persist();
    };
    colorsBar.append(clearColorBtn, clearAllColorsBtn);
    function paintCell(color) {
        tick();
        if (!game.setColor(color, selectedCell()))
            return;
        suggestion = null;
        tone(color ? 520 : 310);
        render();
        persist();
    }
    function select(i, note = 0) {
        tick();
        const hadHint = !!suggestion;
        suggestion = null;
        const validNote = note && !game.step.values[i] && (game.step.notes[i] & (1 << note)) ? note : 0;
        const now = performance.now();
        if (!hadHint && validNote && lastNoteClick && lastNoteClick.i === i && lastNoteClick.note === validNote && now - lastNoteClick.at <= 400) {
            lastNoteClick = null;
            highlightedNote = 0;
            game.step.selected = i;
            input(validNote, false, true);
            return;
        }
        lastNoteClick = validNote ? { i, note: validNote, at: now } : null;
        highlightedNote = !hadHint && game.step.selected === i && validNote && highlightedNote === validNote ? 0 : validNote;
        game.step.selected = i;
        game.started = true;
        render();
        persist();
    }
    function input(n, automatic = false, forceValue = false) {
        tick();
        lastNoteClick = null;
        const previous = game.step.selected;
        game.step.selected = selectedCell();
        if (!game.input(n, automatic, forceValue)) {
            game.step.selected = previous;
            return;
        }
        suggestion = null;
        tone(!n ? 310 : game.step.values[game.step.selected] === 0 ? 500 :
            game.solution[game.step.selected] !== n ? 185 : 630);
        const finish = game.won ? standings.finish(game) : undefined;
        render();
        persist();
        if (game.won) {
            tone(840, .13);
            modal(t.won);
            const rank = finish?.rank ? ' · ' + t.rank + ' #' + finish.rank : '';
            paragraph((game.assisted ? t.aidedWin : t.clearWin) + ' · ' + t[levels[level()]] + rank);
            paragraph(t.time + '  ' + formatDuration(game.elapsed, true));
            showSeed();
            paragraph(ratingText());
            action(t.standings, () => standings.show(game)).className = 'cancel-reset';
            action(t.newGame, chooseGame);
        }
    }
    function renderHint(frame) {
        const tr = hintLanguage(t);
        get('#reason b').textContent = frame.name;
        get('#reason small').textContent = (stage + 1) + ' / ' + frame.steps;
        get('#reason strong').textContent = frame.heading;
        get('#reason p').textContent = frame.explanation;
        get('.hint-detail').scrollTop = 0;
        button('switchHint').hidden = stage !== 0 || alternatives.length < 2;
        button('switchHint').textContent = tr(hintLabels.choose);
        button('hintBack').hidden = stage === 0;
        button('hintBack').textContent = tr(hintLabels.back);
        button('advance').hidden = !frame.next;
        button('advance').textContent = frame.next;
        button('apply').hidden = !frame.apply;
        button('apply').textContent = frame.apply;
    }
    function render() {
        const { notes, values } = game.step;
        const selected = selectedCell();
        if (highlightedNote && (values[selected] || !(notes[selected] & (1 << highlightedNote)))) {
            highlightedNote = 0;
        }
        const activeDigit = values[selected] || highlightedNote;
        const frame = suggestion && hintFrame(suggestion, stage, t, locationText);
        const pattern = frame?.pattern;
        drawRegions(board, game.entry[4]);
        label('board', variant === 'jigsaw' ? t.jigsaw : t.board);
        label('difficulty', t.difficulty + ' · ' + t[levels[level()]]);
        label('pause', t.pause);
        label('records', t.standings);
        get('#records span').textContent = t.records;
        button('records').classList.toggle('assisted', game.assisted);
        label('dismiss', t.close);
        label('ratings', t.ratings + ' · ' + ratingText());
        get('#difficulty span').textContent = t[levels[level()]];
        timer.textContent = clockText();
        const names = ratingNames();
        const scores = ratingValues(game.entry);
        const stats = get('#ratings');
        stats.replaceChildren(...names.map((name, i) => {
            const column = document.createElement('span');
            const value = document.createElement('b');
            value.textContent = scores[i];
            column.append(name, value);
            return column;
        }));
        for (const id of ['notes', 'autoNotes', 'undo', 'erase', 'hint', 'newGame', 'reset'])
            get('#' + id + ' span').textContent = t[id];
        button('autoNotes').title = t.autoHelp;
        button('autoNotes').disabled = notes.every((mask, i) => mask === game.candidateMask(i));
        for (const [i, cell] of cells.entries()) {
            const n = values[i];
            const fixed = game.clues[i];
            const classes = ['cell'];
            const main = pattern?.primary.includes(i), other = pattern?.secondary.includes(i);
            const removed = pattern?.removals.filter(r => r.i === i).map(r => r.n) ?? [];
            if (main)
                classes.push('hint-main');
            if (other)
                classes.push('hint-other');
            if (removed.length)
                classes.push('hint-remove');
            if (variant === 'jigsaw') {
                classes.push('region-' + game.rules.box(i));
                if (game.rules.box(i) === game.rules.box(selected))
                    classes.push('same-region');
            }
            const markColor = game.colorAt(i);
            if (!pattern && markColor)
                classes.push('cell-marked', 'mark-' + markColor);
            if (!pattern && game.rules.peers[selected].includes(i))
                classes.push('peer');
            if (!pattern && n && activeDigit === n)
                classes.push('match');
            if (!pattern && selected === i)
                classes.push('selected');
            if (!fixed && n)
                classes.push(n === game.solution[i] ? 'entered' : 'bad');
            cell.className = classes.join(' ');
            cell.tabIndex = i === selected ? 0 : -1;
            cell.setAttribute('aria-pressed', String(i === selected));
            let description = n ? String(n) + (fixed ? ' ' + t.fixed : n === game.solution[i] ? '' : ' ' + t.error) : t.blank;
            const display = main || other || removed.length ? game.candidateMask(i) : notes[i];
            if (display) {
                const marked = Sudoku.bits[display];
                cell.innerHTML = '<span class="pencil">' + marked.map(num => {
                    const mark = removed.includes(num) ? 'strike' :
                        (main || other) && pattern?.digits.includes(num) ? 'focus-digit' :
                            !pattern && activeDigit === num ? 'match-digit' : '';
                    return '<span class="' + mark + '" data-note="' + num + '" style="grid-area:' + (1 + Math.floor((num - 1) / 3)) + '/' + (1 + (num - 1) % 3) + '">' + num + '</span>';
                }).join('') + '</span>';
                description = t.notes + ' ' + marked.join(', ');
                if (removed.length)
                    description += ' · ' + hintLanguage(t)(hintLabels.remove) + ' ' + removed.join(', ');
            }
            else
                cell.textContent = n ? String(n) : '';
            cell.setAttribute('aria-label', locationText(i) + ' · ' + description);
        }
        for (const n of Sudoku.digits) {
            const el = keys[n - 1];
            const count = 9 - values.filter((v, i) => v === n && v === game.solution[i]).length;
            el.querySelector('small').textContent = String(count);
            el.setAttribute('aria-label', n + ' · ' + t.left + ' ' + count);
            el.classList.toggle('marked', game.pencil && !!(notes[selected] & (1 << n)));
            el.disabled = game.won || (!count && !game.pencil);
        }
        const selectedColor = game.colorAt(selected);
        colorsBar.setAttribute('aria-label', t.cellColor);
        colorSwatches.forEach((el, idx) => {
            const color = idx + 1;
            const name = t[colorKeys[idx]];
            el.setAttribute('aria-label', name);
            el.title = name;
            el.setAttribute('aria-pressed', String(selectedColor === color));
            el.disabled = game.won;
        });
        clearColorBtn.setAttribute('aria-label', t.clearCellColor);
        clearColorBtn.title = t.clearCellColor;
        clearColorBtn.disabled = game.won || !selectedColor;
        clearAllColorsBtn.textContent = t.clearAllColors;
        clearAllColorsBtn.setAttribute('aria-label', t.clearAllColors);
        clearAllColorsBtn.title = t.clearAllColors;
        clearAllColorsBtn.disabled = game.won || !game.hasColors();
        colorsBar.hidden = !!suggestion;
        pad.classList.toggle('notes', game.pencil);
        button('undo').disabled = !game.history.length;
        button('erase').disabled = !!game.clues[selected] || !(values[selected] || notes[selected]) || game.won;
        button('hint').disabled = button('notes').disabled = button('pause').disabled = game.won;
        button('notes').setAttribute('aria-pressed', String(game.pencil));
        button('hint').setAttribute('aria-pressed', String(!!suggestion));
        reason.hidden = !suggestion;
        pad.hidden = !!suggestion;
        if (frame)
            renderHint(frame);
    }
    function ratingNames() {
        return variant === 'sudoku' ? ['SE', 'HoDoKu', 'ratepuzzle'] : [t.singlesCount, t.hiddenCount, t.trialsCount];
    }
    function ratingValues(entry) {
        return [entry.length === 4 ? entry[1].toFixed(1) : String(entry[1]), String(entry[2]), String(entry[3])];
    }
    function ratingText() {
        const scores = ratingValues(game.entry);
        return ratingNames().map((name, i) => name + ' ' + scores[i]).join(' · ');
    }
    function showSeed() {
        const row = document.createElement('div');
        row.className = 'current-seed';
        const code = document.createElement('code');
        code.textContent = game.seed;
        row.append(t.currentSeed, code);
        content.append(row);
    }
    function startPuzzle(next) {
        game = sessions[variant] = next;
        suggestion = null;
        highlightedNote = 0;
        lastNoteClick = null;
        last = performance.now();
        closeModal();
        render();
        persist();
    }
    function chooseGame() {
        modal(t.newGame);
        showSeed();
        const candidates = [0, 1, 2].map(i => Session.fresh(i, game.entry));
        const ratings = document.createElement('div');
        ratings.className = 'puzzle-options';
        const header = document.createElement('div');
        for (const title of [t.difficulty, ...ratingNames()]) {
            const label = document.createElement('span');
            label.textContent = title;
            header.append(label);
        }
        ratings.append(header);
        content.append(ratings);
        let next = candidates[level()];
        const visibleChoice = (i) => difficultyOf(next.entry) === i ? next : candidates[i];
        const field = document.createElement('input');
        field.id = 'seed';
        field.type = 'text';
        field.autocomplete = 'off';
        field.spellcheck = false;
        field.autocapitalize = 'off';
        field.onfocus = () => field.select();
        const options = candidates.map((_, i) => {
            const el = document.createElement('button');
            el.onclick = () => selectPuzzle(visibleChoice(i));
            ratings.append(el);
            return el;
        });
        function selectPuzzle(puzzle, editing = false) {
            next = puzzle;
            if (!editing)
                field.value = puzzle.seed;
            field.placeholder = puzzle.seed;
            options.forEach((el, i) => {
                const choice = visibleChoice(i);
                el.setAttribute('aria-pressed', String(next === choice));
                el.replaceChildren();
                for (const value of [t[levels[difficultyOf(choice.entry)]], ...ratingValues(choice.entry)]) {
                    const span = document.createElement('span');
                    span.textContent = String(value);
                    el.append(span);
                }
            });
        }
        selectPuzzle(next);
        const seedRow = document.createElement('div');
        seedRow.className = 'seed-row';
        const caption = document.createElement('label');
        caption.htmlFor = field.id;
        caption.textContent = t.seed;
        const shuffle = document.createElement('button');
        shuffle.textContent = t.shuffle;
        shuffle.onclick = () => {
            const index = difficultyOf(next.entry);
            for (const i of [0, 1, 2])
                candidates[i] = Session.fresh(i, visibleChoice(i).entry);
            selectPuzzle(candidates[index]);
        };
        seedRow.append(caption, field, shuffle);
        content.append(seedRow);
        const help = document.createElement('small');
        help.id = 'seed-help';
        help.textContent = t.seedHelp;
        field.setAttribute('aria-describedby', help.id);
        content.append(help);
        field.oninput = () => {
            const entered = Session.fromSeed(field.value, variant);
            selectPuzzle(entered ?? candidates[difficultyOf(next.entry)], true);
        };
        if (game.history.length && !game.won)
            paragraph(t.confirm);
        const start = action(t.start, () => startPuzzle(next));
        field.onkeydown = e => {
            if (e.key === 'Enter' && !e.isComposing)
                start.click();
        };
    }
    button('newGame').onclick = button('difficulty').onclick = chooseGame;
    button('reset').onclick = () => {
        modal(t.restart);
        showSeed();
        paragraph(t.resetHelp);
        action(t.restart, () => startPuzzle(game.reset()));
        const cancel = action(t.cancel, closeModal);
        cancel.className = 'cancel-reset';
    };
    button('records').onclick = () => standings.show(game);
    button('ratings').onclick = () => {
        modal(t.ratings);
        showSeed();
        paragraph(ratingText());
        paragraph(variant === 'jigsaw' ? t.jigsawScoring : t.scoring);
    };
    button('pause').onclick = () => {
        modal(t.paused, true);
        paragraph(t.time + '  ' + clockText());
        action(t.resume, closeModal);
    };
    button('notes').onclick = () => {
        suggestion = null;
        game.pencil = !game.pencil;
        render();
        persist();
    };
    button('autoNotes').onclick = () => {
        tick();
        if (!game.autoNotes(standings.autoAssist()))
            return;
        suggestion = null;
        tone(540);
        render();
        persist();
    };
    button('hint').onclick = button('advance').onclick = () => {
        if (!suggestion) {
            tick();
            alternatives = game.requestHints();
            persist();
            suggestion = alternatives[0] ?? null;
            stage = 0;
        }
        else if (stage + 1 < hintSteps(suggestion))
            stage++;
        else
            return;
        render();
    };
    button('switchHint').onclick = () => {
        const tr = hintLanguage(t);
        modal(tr(hintLabels.choose));
        for (const h of alternatives) {
            action(tr(hintNames[methodOf(h)]), () => {
                suggestion = h;
                stage = 0;
                closeModal();
                render();
            }, h === suggestion);
        }
    };
    button('hintBack').onclick = () => {
        if (stage > 0)
            stage--;
        render();
    };
    button('dismiss').onclick = () => { suggestion = null; render(); };
    button('apply').onclick = () => {
        if (!suggestion || stage + 1 !== hintSteps(suggestion))
            return;
        if (suggestion.type !== 'elimination') {
            input(suggestion.type === 'error' ? 0 : suggestion.n, true);
            return;
        }
        tick();
        if (game.applyElimination(suggestion)) {
            suggestion = null;
            tone(540);
            render();
            persist();
        }
    };
    button('undo').onclick = () => {
        suggestion = null;
        game.undo();
        render();
        persist();
    };
    button('erase').onclick = () => input(0);
    document.addEventListener('keydown', event => {
        if (root.hidden || dialog.open || event.altKey || event.isComposing)
            return;
        const k = event.key.toLowerCase();
        if ((event.ctrlKey || event.metaKey) && (k !== 'z' || event.shiftKey))
            return;
        const i = selectedCell();
        const digit = Sudoku.digits.find(n => String(n) === k);
        if (k.startsWith('arrow')) {
            const offset = k === 'arrowup' ? -9 : k === 'arrowdown' ? 9 : k === 'arrowleft' ? -1 : 1;
            select((i + offset + 81) % 81);
            cells[game.step.selected].focus();
        }
        else if (digit)
            input(digit);
        else if (k === 'delete' || k === 'backspace' || k === '0')
            input(0);
        else if (k === 'z')
            button('undo').click();
        else if (k === 'n')
            button('notes').click();
        else if (k === 'h' && !event.repeat)
            button('hint').click();
        else if (k === 'escape' && suggestion)
            button('dismiss').click();
        else if (k === ' ' && (!event.target || !(event.target instanceof HTMLButtonElement) ||
            board.contains(event.target) || !event.target.matches(':focus-visible')))
            button('pause').click();
        else
            return;
        event.preventDefault();
    });
    function preview(session) {
        const sample = document.createElement('div');
        sample.className = 'preview';
        sample.setAttribute('aria-hidden', 'true');
        const puzzle = session.won ? session.clues : session.step.values;
        const map = session.entry[4];
        puzzle.forEach((n, i) => {
            const cell = document.createElement('span');
            cell.className = map ? 'cell region-' + map[i] :
                'cell' + (i === 40 ? ' selected' : Sudoku.peers[40].includes(i) ? ' peer' : '');
            cell.textContent = n ? String(n) : '';
            sample.append(cell);
        });
        drawRegions(sample, map);
        return sample;
    }
    return variants.map(id => ({
        id, view: 'sudoku', title: () => id === 'jigsaw' ? t.jigsaw : t.title, category: () => t.category,
        description: () => id === 'jigsaw' ? t.jigsawIntro : t.intro,
        resumable: () => sessions[id].started && !sessions[id].won,
        preview: () => preview(sessions[id]),
        render: () => {
            variant = id;
            game = sessions[id];
            highlightedNote = 0;
            lastNoteClick = null;
            if (!active && game.won) {
                game = sessions[id] = Session.fresh(level(), game.entry);
                persist();
            }
            active = true;
            last = performance.now();
            render();
        },
        leave: () => { tick(); active = false; suggestion = null; highlightedNote = 0; lastNoteClick = null; persist(); },
        help: () => {
            modal(t.help);
            const jigsaw = id === 'jigsaw';
            [jigsaw ? t.jigsawRules : t.rules, t.pencil, t.autoHelp, hintLanguage(t)(hintLabels.help), jigsaw ? t.jigsawScoring : t.scoring, t.keys].forEach(paragraph);
        }
    }));
}
registerBundle('sudoku', sudokuGames);
launch(createCatalog());
