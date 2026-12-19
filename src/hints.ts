// Each translation follows the locale order in i18n.ts.
type HintCopy = readonly [simplified: string, traditional: string, english: string, japanese: string];
type HintMethod = Technique | Hint['type'];
const hintNames: Record<HintMethod, HintCopy> = {
  single: ['唯一候选数','唯一候選數','Naked single','唯一の候補'],
  row: ['行唯一位置','橫列唯一位置','Hidden single in a row','行の隠れシングル'],
  col: ['列唯一位置','直行唯一位置','Hidden single in a column','列の隠れシングル'],
  box: ['宫唯一位置','宮唯一位置','Hidden single in a region','ブロックの隠れシングル'],
  trial: ['反证法','反證法','Contradiction','背理法'],
  error: ['检查填数','檢查填數','Check an entry','入力の確認'],
  pointing: ['区块排除 · 宫指向行列','區塊排除 · 宮指向行列','Pointing','ブロックから行・列へ'],
  claiming: ['区块排除 · 行列指向宫','區塊排除 · 行列指向宮','Claiming','行・列からブロックへ'],
  nakedPair: ['显性数对','顯性數對','Naked pair','裸のペア'],
  nakedTriple: ['显性三数组','顯性三數組','Naked triple','裸のトリプル'],
  nakedQuad: ['显性四数组','顯性四數組','Naked quad','裸のクアッド'],
  hiddenPair: ['隐性数对','隱性數對','Hidden pair','隠れペア'],
  hiddenTriple: ['隐性三数组','隱性三數組','Hidden triple','隠れトリプル'],
  hiddenQuad: ['隐性四数组','隱性四數組','Hidden quad','隠れクアッド'],
  xWing: ['矩形删除 · X-Wing','矩形刪除 · X-Wing','X-Wing','X-Wing'],
  swordfish: ['剑鱼','劍魚','Swordfish','ソードフィッシュ'],
  jellyfish: ['水母','水母','Jellyfish','ジェリーフィッシュ'],
  skyscraper: ['摩天楼','摩天樓','Skyscraper','スカイスクレーパー'],
  kite: ['双线风筝','雙線風箏','Two-string kite','二本の糸の凧'],
  xyWing: ['XY 翼 · XY-Wing','XY 翼 · XY-Wing','XY-Wing','XY-Wing'],
  xyzWing: ['XYZ 翼 · XYZ-Wing','XYZ 翼 · XYZ-Wing','XYZ-Wing','XYZ-Wing'],
  wWing: ['W 翼 · W-Wing','W 翼 · W-Wing','W-Wing','W-Wing'],
  colorTrap: ['简单染色 · 异色夹击','簡單染色 · 異色夾擊','Color trap','異色の挟み撃ち'],
  colorWrap: ['简单染色 · 同色矛盾','簡單染色 · 同色矛盾','Color wrap','同色の矛盾'],
  rectangle: ['唯一矩形 · 一型','唯一矩形 · 一型','Unique rectangle type 1','ユニーク矩形 タイプ1'],
};

const nakedRule: HintCopy = [
  '同一行、列或宫里，几格的候选数合起来恰好和格数一样多。其他格不能再用这些数。',
  '同一橫列、直行或宮裡，幾格的候選數合起來恰好和格數一樣多。其他格不能再用這些數。',
  'In one row, column or region, a group has exactly as many candidates as cells. Those digits are reserved for the group.',
  '同じ行・列・ブロック内で、いくつかのマスの候補の種類がマスの数と一致します。他のマスからその候補を消せます。'
];
const hiddenRule: HintCopy = [
  '同一行、列或宫里，几个数字只能出现在同样多的格子里。这些格里的其他候选数都可以排除。',
  '同一橫列、直行或宮裡，幾個數字只能出現在同樣多的格子裡。這些格裡的其他候選數都可以排除。',
  'In one row, column or region, several digits fit only in a matching number of cells. Remove other candidates from those cells.',
  '同じ行・列・ブロック内で、いくつかの数字が同数のマスに限定されます。そのマスの他の候補を消せます。'
];
function fishRule(size: string, en: string, ja: string): HintCopy {
  return [
    '某数在' + size + '行里只落在同样的' + size + '列。这几列的其他位置就不能填它。行列也可对调。',
    '某數在' + size + '橫列裡只落在相同的' + size + '直行。這幾直行的其他位置就不能填它。行列也可對調。',
    'In ' + en + ' rows, one digit is confined to ' + en + ' columns. Eliminate it elsewhere in those columns. Rows and columns can swap.',
    'ある数字の候補が' + ja + '行で' + ja + '列に限られます。その列の他のマスから消せます。行と列を入れ替えても同様です。'
  ];
}
const hintRules: Record<HintMethod, HintCopy> = {
  single: ['找一个只剩一个候选数的空格。','找一個只剩一個候選數的空格。','Look for a cell with only one candidate.','候補が一つだけ残るマスを探しましょう。'],
  row: ['有一行里，某个数字只剩一个可填的位置。','有一橫列裡，某個數字只剩一個可填的位置。','In one row, a digit fits in just one cell.','ある行で、ある数字が入る場所は一つだけです。'],
  col: ['有一列里，某个数字只剩一个可填的位置。','有一直行裡，某個數字只剩一個可填的位置。','In one column, a digit fits in just one cell.','ある列で、ある数字が入る場所は一つだけです。'],
  box: ['有一宫里，某个数字只剩一个可填的位置。','有一宮裡，某個數字只剩一個可填的位置。','In one region, a digit fits in just one cell.','あるブロックで、ある数字が入る場所は一つだけです。'],
  trial: ['从候选数最少的空格开始，逐一试填，排除会导致无解的数字。','從候選數最少的空格開始，逐一試填，排除會導致無解的數字。','Test the options in a cell with the fewest candidates. Discard any that lead to a contradiction.','候補の少ないマスで順に数字を試し、矛盾する候補を除きます。'],
  error: ['有个已填的数字会让题目无解，先检查一下。','有個已填的數字會讓題目無解，先檢查一下。','An entered digit prevents a solution. Check your entries first.','解がなくなる入力があります。まず入力を確認しましょう。'],
  pointing: ['某数在一宫内只出现在同一行或列。沿这条线，可以排除宫外的这个数。','某數在一宮內只出現在同一橫列或直行。沿這條線，可排除宮外的這個數。','A region confines a digit to one row or column. Remove it from the rest of that line.','ブロック内の候補が一行か一列に限られたら、その行か列のブロック外から消せます。'],
  claiming: ['某数在一行或一列里只能落在同一宫。这个宫内的其他位置不能再填它。','某數在一橫列或一直行裡只能落在同一宮。這個宮內的其他位置不能再填它。','A row or column confines a digit to one region. Eliminate it elsewhere in that region.','行か列の候補が一つのブロックに限られたら、ブロック内の他のマスから消せます。'],
  nakedPair: nakedRule, nakedTriple: nakedRule, nakedQuad: nakedRule,
  hiddenPair: hiddenRule, hiddenTriple: hiddenRule, hiddenQuad: hiddenRule,
  xWing: fishRule('两','two','二'), swordfish: fishRule('三','three','三'), jellyfish: fishRule('四','four','四'),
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
  colorTrap: ['沿同一数字的强链交替染色。其中一种颜色必定成立，能同时看到两色的链外格不能填这个数。','沿同一數字的強鏈交替染色。其中一種顏色必定成立，同時看見兩色的鏈外格不能填這個數。','Alternate colors along strong links for one digit. One color is true, so any outside cell seeing both colors loses that digit.','一つの数字の強リンクを交互に色分けします。どちらかが真なので、両色が見える鎖の外のマスから消せます。'],
  colorWrap: ['沿同一数字的强链交替染色。若同色两格在同一行、列或宫内，这一整种颜色都不能成立。','沿同一數字的強鏈交替染色。若同色兩格在同一橫列、直行或宮內，這一整種顏色都不能成立。','Alternate colors along strong links. If two cells of one color share a row, column or region, the entire color is false.','強リンクを交互に色分けします。同色の二マスが行・列・ブロックを共有すると、その色はすべて偽です。'],
  rectangle: ['跨两宫的矩形有三个角只剩相同的数对。若第四角也填这两个数之一，交换后会出现第二解，所以第四角要排除这两个数。','跨兩宮的矩形有三個角只剩相同的數對。若第四角也填這兩個數之一，交換後會出現第二解，所以第四角要排除這兩個數。','Three corners across two regions have the same pair. Using either at the fourth would allow a second solution by swapping the pair. Remove both there.','二ブロックにまたがる矩形の三隅が同じペアです。残る隅にもペアの数字を使うと入れ替えて別解ができるため、両方消せます。']
};

const hintLabels = {
  choose: ['换个思路','換個思路','Other methods','別の解き方'],
  back: ['上一步','上一步','Back','前へ'],
  digit: ['看数字','看數字','Show digits','数字を見る'],
  position: ['看位置','看位置','Show cells','位置を見る'],
  targets: ['看排除项','看排除項','Show removals','消せる候補'],
  remove: ['排除候选','排除候選','Eliminate','候補を消す'],
  focus: ['关注数字','留意數字','Look for','注目する数字'],
  support: ['关键格中的相关候选','關鍵格中的相關候選','Relevant candidates in the pattern','注目するマスと候補'],
  help: [
    '点提示或按 H，依次查看方法、数字和位置。可在第一步换个思路。红色划线表示可排除的候选数，点确认按钮才会修改棋盘。按 Esc 关闭提示。',
    '點提示或按 H，依序查看方法、數字和位置。可在第一步換個思路。紅色劃線表示可排除的候選數，按確認按鈕才會修改棋盤。按 Esc 關閉提示。',
    'Choose Hint or press H to reveal the method, digits and cells in turn. Choose another method at the first step. Red strikes mark possible removals. Only the final action changes the grid. Esc closes the hint.',
    'ヒントまたは H で解き方、数字、位置を順に表示します。最初の段階で別の解き方も選べます。赤い取り消し線は消せる候補です。最後の操作で盤面に反映し、Esc で閉じます。'
  ]
} satisfies Record<string,HintCopy>;

function hintLanguage(t: Messages) {
  const index = locales.findIndex(locale => messages[locale] === t);
  return (copy: HintCopy) => copy[index] ?? copy[2];
}
function methodOf(h: Deduction) {
  return h.type === 'elimination' ? h.method : h.type;
}
function hintSteps(h: Deduction) {
  return h.type === 'elimination' ? 4 : 3;
}
function cellRef(i: number) {
  return 'R' + (Sudoku.row(i)+1) + 'C' + (Sudoku.col(i)+1);
}

// Show only candidates involved in the pattern. In particular, a hidden
// subset may have other candidates that should be struck only on the last step.
function patternEvidence(h: Elimination) {
  return [h.primary, h.secondary].filter(group => group.length).map(group =>
    group.map(i => {
      const digits = h.digits.filter(n => (h.candidates[i]! & (1 << n)) &&
        !(h.method === 'wWing' && group === h.secondary && n === h.removals[0]!.n));
      return cellRef(i) + ' [' + digits.join(', ') + ']';
    }).join(' · '),
  ).join('  /  ');
}

// Construct only the revealed information, including for assistive technology.
function hintFrame(h: Deduction, stage: number, t: Messages, at: (i:number) => string) {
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
  if (h.type === 'elimination' && pattern) {
    explanation = tr(hintLabels.support) + ' · ' + patternEvidence(h) + '  —  ' + explanation;
    if (last) {
      const groups = new Map<number, Digit[]>();
      for (const {i,n} of pattern.removals) {
        if (!groups.has(i)) groups.set(i,[]);
        groups.get(i)!.push(n);
      }
      heading = tr(hintLabels.remove) + '  × ' + pattern.removals.length;
      explanation += '  ⇒  ' + [...groups].map(([i,ns]) => cellRef(i) + ' − ' + ns.join(', ')).join(' · ');
      apply = tr(hintLabels.remove);
    }
  } else if (h.type !== 'elimination' && last) {
    heading = at(h.i);
    explanation = t[`${h.type}Text`].replaceAll('{n}',String(h.n))
      .replace('{g}', 'group' in h ? String(h.group) : '')
      .replace('{x}', h.type === 'trial' ? h.rejected.join(' / ') : '');
    apply = h.type === 'error' ? t.clear : t.fill.replace('{n}',String(h.n));
  }
  const next = last ? '' : tr(stage === 0 ? hintLabels.digit : stage === 1 ? hintLabels.position : hintLabels.targets);
  return { name, steps, heading, explanation, position, pattern, apply, next };
}
