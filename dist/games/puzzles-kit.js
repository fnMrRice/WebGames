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
        const cs = getComputedStyle(document.body);
        const dark = document.body.dataset.mode === 'dark';
        const val = (name, fb) => cs.getPropertyValue(name).trim() || fb;
        return {
            dark,
            bg: val('--bg', dark ? '#111619' : '#f4f6f8'),
            surface: val('--surface', dark ? '#1b2228' : '#ffffff'),
            ink: val('--ink', dark ? '#e6edf3' : '#1e293b'),
            muted: val('--muted', dark ? '#8b99a8' : '#64748b'),
            line: val('--line', dark ? '#34414e' : '#cbd5e1'),
            accent: val('--accent', dark ? '#60a5fa' : '#2563eb'),
            wash: val('--wash', dark ? '#1e3248' : '#dbeafe'),
            key: val('--key', dark ? '#25303a' : '#e2e8f0'),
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
            launch: (opts) => {
                const m = tx();
                const currentInfo = controller.getInfo(m);
                const diff = opts.difficulty ?? currentInfo.difficulty;
                if (opts.difficulty !== undefined || opts.seed !== undefined || opts.fresh) {
                    controller.newGame(diff, opts.seed);
                    controller.setElapsed(0);
                    controller.persist();
                }
            },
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
