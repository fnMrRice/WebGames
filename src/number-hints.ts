// Small finite-domain puzzles. Each clue returns the values it can still
// support at each cell, in cell order. Bit (d - 1) represents digit d.
namespace NumberHints {
  export interface Rule {
    cells: readonly number[];
    label: string;
    supports: (masks: readonly number[]) => { allowed: number[]; example?: string; detail?: (k: number) => string };
  }

  export type Kind = 'rule' | 'contradiction' | 'choice';

  export interface Move {
    kind: Kind;
    index: number;
    value: number;
    fix: boolean;
    reason: string;
  }

  export function coord(i: number, w: number): string {
    return `R${Math.floor(i / w) + 1}C${i % w + 1}`;
  }

  export function bit(d: number): number { return 1 << (d - 1); }

  export function digits(mask: number): number[] {
    const result: number[] = [];
    for (let d = 1; mask; d++, mask >>>= 1) if (mask & 1) result.push(d);
    return result;
  }

  export function tuples(length: number, mask: number, distinct: boolean): number[][] {
    const rows: number[][] = [];
    const row: number[] = [];
    function visit(left: number): void {
      if (row.length === length) { rows.push(row.slice()); return; }
      for (const d of digits(left)) {
        row.push(d);
        visit(distinct ? left ^ bit(d) : left);
        row.pop();
      }
    }
    visit(mask);
    return rows;
  }

  export function table(
    cells: readonly number[], label: string, choices: readonly number[][],
    symbol: (d: number) => string = String,
  ): Rule {
    return {
      cells, label,
      supports(masks) {
        const allowed = cells.map(() => 0);
        let count = 0;
        const examples: string[] = [];
        outer: for (const row of choices) {
          for (let k = 0; k < cells.length; k++) {
            if (!(bit(row[k]!) & masks[cells[k]!]!)) continue outer;
          }
          for (let k = 0; k < cells.length; k++) allowed[k]! |= bit(row[k]!);
          if (++count <= 2) examples.push(row.map(symbol).join(''));
        }
        if (count <= 2) return { allowed, example: examples.join(' / ') };
        const common = allowed.map(mask => mask & (mask - 1) ? '□' : symbol(digits(mask)[0]!));
        const fixed = common.some(d => d !== '□') ? ' ' + common.join('') : '';
        const countLabel = hintText(`${count} 种排列`, `${count} 種排列`, `${count} arrangements`, `${count} 通り`);
        return { allowed, example: countLabel + fixed };
      },
    };
  }

  export function lines(n: number, make: (
    cells: number[], name: string, row: boolean, k: number,
  ) => Rule): Rule[] {
    const result: Rule[] = [];
    for (const row of [true, false]) {
      for (let k = 0; k < n; k++) {
        const cells = Array.from({ length: n }, (_, j) => row ? k * n + j : j * n + k);
        result.push(make(cells, (row ? 'R' : 'C') + (k + 1), row, k));
      }
    }
    return result;
  }

  export function distinct(n: number): string {
    return hintText(`1–${n} 不重复`, `1–${n} 不重複`, `1–${n}, no repeats`, `1–${n} は重複不可`);
  }

  export function conclude(
    index: number, w: number, previous: number, value: number, evidence: string, forced: boolean,
    symbol: (d: number) => string = String, contradiction = false,
  ): Move {
    const cell = coord(index, w);
    const change = previous ? `${symbol(previous)} → ${symbol(value)}` : symbol(value);
    const title = forced
      ? previous ? hintText('修正', '修正', 'Correction', '修正') : hintText('只剩', '只剩', 'Only possibility', '残る候補')
      : hintText('可行示例，未证明唯一', '可行範例，未證明唯一', 'One completion, uniqueness unproven', '解の一例（一意性は未確認）');
    const kind: Kind = !forced ? 'choice' : contradiction ? 'contradiction' : 'rule';
    return { index, value, fix: previous !== 0, kind, reason: `${evidence}\n${title} → ${cell} = ${change}` };
  }

  interface Step {
    text: string;
    parents: Step[];
  }

  interface Trace {
    w: number;
    all: number;
    display: (mask: number) => string;
    steps: (Step | undefined)[];
  }

  function explainStep(step?: Step): string[] {
    const lines = new Set<string>();
    const seen = new Set<Step>();
    function visit(s: Step): void {
      if (seen.has(s)) return;
      seen.add(s);
      s.parents.forEach(visit);
      lines.add(s.text);
    }
    if (step) visit(step);
    return [...lines];
  }

  // A line may contain several previously narrowed cells. Relax their masks
  // one at a time to omit any premises that are unnecessary for this step.
  function reduction(
    trace: Trace, rule: Rule, earlier: (Step | undefined)[], previous: number[],
    k: number, before: number, after: number,
  ): Step {
    const { w, all, display } = trace;
    const i = rule.cells[k]!;
    const inputs = previous.slice();
    inputs[i] = all;
    const parents: Step[] = [];
    for (const j of rule.cells) {
      const parent = earlier[j];
      if (!parent || i === j) continue;
      inputs[j] = all;
      if ((rule.supports(inputs).allowed[k]! & before) !== after) {
        inputs[j] = previous[j]!;
        parents.push(parent);
      }
    }
    const { allowed, example, detail } = rule.supports(inputs);
    const note = detail?.(k) ?? example;
    const clue = rule.label + (note ? ` (${note})` : '');
    let candidates = display(after);
    const prior = trace.steps[i];
    if (allowed[k] !== after && prior) {
      parents.push(prior);
      candidates = `${display(before)} ∩ ${display(allowed[k]!)} = ${display(after)}`;
    }
    return { text: `${clue} → ${coord(i, w)} ∈ ${candidates}`, parents };
  }

  // In explanation mode read all rules from one snapshot per round, so that
  // independent clues can be shown before deductions that depend on them.
  // Search can instead apply reductions immediately.
  function narrow(rules: Rule[], masks: number[], trace?: Trace): string | null {
    let changed: boolean;
    do {
      changed = false;
      const previous = trace ? masks.slice() : masks;
      const earlier = trace?.steps.slice();
      for (const rule of rules) {
        const { allowed } = rule.supports(previous);
        for (let k = 0; k < rule.cells.length; k++) {
          const i = rule.cells[k]!;
          const before = masks[i]!;
          const after = before & allowed[k]!;
          if (!after) return rule.label;
          if (before === after) continue;
          if (trace && earlier) trace.steps[i] = reduction(trace, rule, earlier, previous, k, before, after);
          masks[i] = after;
          changed = true;
        }
      }
    } while (changed);
    return null;
  }

  function smallest(masks: number[]): number {
    let index = -1;
    let best = Infinity;
    for (let i = 0; i < masks.length; i++) {
      const mask = masks[i]!;
      if (!(mask & (mask - 1))) continue;
      const count = digits(mask).length;
      if (count < best) { best = count; index = i; }
    }
    return index;
  }

  export function explain(
    w: number, maxDigit: number, values: readonly number[], rules: Rule[], principle: string,
    givens: readonly number[] = [], symbol: (d: number) => string = String,
  ): Move | null {
    const all = (1 << maxDigit) - 1;
    const display = (mask: number): string => `{${digits(mask).map(symbol).join(',')}}`;
    // Membership in a clue identifies playable cells even when the puzzle
    // contains no answers, e.g. dark squares in Cross Sums or mirrors.
    const active = new Set(rules.flatMap(rule => rule.cells));
    const start = values.map((v, i) => !active.has(i) ? 0 : v ? bit(v) : all);
    let fix = -1;

    // Bounded lookahead. A cutoff never counts as a contradiction. If a board
    // has another valid solution, respect it rather than "correcting" the player.
    let nodes = 400;
    function search(masks: number[], depth = 0): number[] | string | null {
      if (--nodes < 0) return null;
      const conflict = narrow(rules, masks);
      if (conflict) return conflict;
      const i = smallest(masks);
      if (i < 0) return masks.map(m => m ? digits(m)[0]! : 0);
      const failures: string[] = [];
      for (const d of digits(masks[i]!)) {
        const next = masks.slice();
        next[i] = bit(d);
        const result = search(next, depth + 1);
        if (typeof result !== 'string') return result;
        if (depth === 0) failures.push(`${symbol(d)} × ${result}`);
      }
      if (depth === 0) return `${coord(i, w)} [${failures.join(', ')}]`;
      return hintText('所有分支均矛盾', '所有分支均矛盾', 'all branches conflict', '全分岐で矛盾');
    }
    // First establish that the player's entries are jointly extendable.
    // Rebuild from visible givens only after an actual contradiction.
    const current = search(start.slice());
    if (current === null) return null;
    let witness: number[];
    if (typeof current === 'string') {
      const base = start.map((mask, i) => !mask ? 0 : givens[i] ? bit(givens[i]!) : all);
      const rebuilt = search(base);
      if (!Array.isArray(rebuilt)) return null;
      witness = rebuilt;
      fix = values.findIndex((v, i) => active.has(i) && v && v !== witness[i]);
      if (fix < 0) return null;
      values.forEach((v, i) => { if (active.has(i) && v !== witness[i]) start[i] = all; });
    } else witness = current;
    if (fix < 0 && !start.includes(all)) return null;
    const masks = start.slice();
    const steps: (Step | undefined)[] = [];
    if (narrow(rules, masks, { w, all, steps, display })) return null;
    // Prefer the shortest proof, usually a single local clue. An incorrect
    // player entry still takes priority over filling another blank.
    let index = fix;
    let best = Infinity;
    if (fix < 0) {
      masks.forEach((mask, i) => {
        if (start[i] !== all || (mask & (mask - 1))) return;
        const length = explainStep(steps[i]).join('\n').length;
        if (length < best) { best = length; index = i; }
      });
    }
    if (index < 0) index = smallest(masks);
    if (index < 0) return null;
    const candidates = digits(masks[index]!);
    const value = candidates.length === 1 ? candidates[0]! : witness[index]!;
    const lines = [principle];
    if (typeof current === 'string') lines.unshift(hintText(
      '现有填写矛盾。从题目线索重新推导。', '現有填寫矛盾。從題目線索重新推導。',
      'The entries conflict. Rebuild from the clues.', '記入に矛盾があります。手掛かりから再計算します。') + ' × ' + current);
    if (steps[index]) lines.push(...explainStep(steps[index]));
    else {
      const rule = rules.find(r => r.cells.includes(index))!;
      lines.push(`${rule.label} → ${coord(index, w)} ∈ ${display(masks[index]!)}`);
    }
    let forced = true;
    for (const d of digits(masks[index]! & ~bit(value))) {
      const trial = masks.slice();
      trial[index] = bit(d);
      const result = search(trial);
      if (typeof result !== 'string') { forced = false; break; }
      lines.push(`${coord(index, w)} = ${symbol(d)} → × ${result}`);
    }
    return conclude(index, w, values[index]!, value, lines.join('\n'), forced, symbol, candidates.length > 1);
  }
}
