"use strict";
// --- src/puzzle-core.ts ---
"use strict";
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

// --- src/puzzles-i18n.ts ---
"use strict";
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
    },
};

// --- src/puzzle-shell.ts ---
"use strict";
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
