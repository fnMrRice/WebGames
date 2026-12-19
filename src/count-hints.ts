/** A rule counts selected candidates. Marks are 0 undecided, 1 in, 2 out.
 * Non-contiguous counts matter at loop vertices, where degree one is illegal. */
namespace CountHints {
  interface Rule { label: string; ids: number[]; allowed: number[] }
  interface Step { rule: Rule; yes: number; free: number[]; on: boolean; parents: Step[] }
  export interface Hint { index: number; on: boolean; reason: string; kind: 'rule' | 'contradiction' | 'example' }
  interface Search {
    rules: string;
    check: (assumption: {index:number; on:boolean}) => {count:number; truncated:boolean};
  }
  export const cell = (w: number, i: number) => `R${Math.floor(i / w) + 1}C${i % w + 1}`;
  export const ids = (n: number) => Array.from({length:n}, (_, i) => i);
  export const cells = (w: number, h: number) => ids(w * h).map(i => cell(w, i));
  export const example = () => hintText('参考解示例，尚未证明这步唯一。', '參考解範例，尚未證明這步唯一。',
    'One reference solution. This move is not proven necessary.', '参考解の一例です。この手が必須とは限りません。');
  const choice = (on: boolean) => on ? hintText('选中', '選取', 'select', '選択') : hintText('排除', '排除', 'exclude', '除外');

  function amounts(rule: Rule) {
    const a = rule.allowed;
    if (a.length < 2 || !a.every((v,i) => v === a[0]! + i)) return a.join('/');
    if (a[0] === 0) return '≤' + a[a.length-1];
    if (a[a.length-1] === rule.ids.length) return '≥' + a[0];
    return a[0] + '–' + a[a.length-1];
  }

  function counts(rule: Rule, yes: number, left: number) {
    const need = amounts(rule);
    return rule.label.trimEnd() + hintText(`需选 ${need}，已选 ${yes}，未定 ${left}`, `需選 ${need}，已選 ${yes}，未定 ${left}`,
      ` needs ${need}, with ${yes} selected and ${left} open`, `は必要数 ${need}、選択済み ${yes}、未定 ${left}`);
  }

  function explain(steps: Step[], names: string[]): string {
    const lines = new Set<string>();
    const seen = new Set<Step>();
    function visit(step: Step) {
      if (seen.has(step)) return;
      seen.add(step);
      step.parents.forEach(visit);
      const result = step.on ? hintText('剩余全选', '剩餘全選', 'select all remaining', '残りをすべて選択')
        : hintText('剩余全排除', '剩餘全排除', 'exclude all remaining', '残りをすべて除外');
      const where = step.free.length <= 3 && !steps.includes(step) ? ' (' + step.free.map(i => names[i]).join(', ') + ')' : '';
      lines.add(counts(step.rule, step.yes, step.free.length) + ' → ' + result + where);
    }
    steps.forEach(visit);
    return Array.from(lines).join('\n');
  }

  export class Model {
    private readonly rules: Rule[] = [];
    constructor(readonly names: string[], readonly marks: readonly number[], readonly solution: readonly boolean[]) {}

    add(label: string, group: number[], allowed: number | number[]) {
      this.rules.push({label, ids: group, allowed: typeof allowed === 'number' ? [allowed] : allowed});
    }

    // The propagation engine never reads the reference solution.
    private propagate(state: number[]) {
      const proofs = new Map<number, Step>();
      for (let changed = true; changed;) {
        changed = false;
        for (const rule of this.rules) {
          const free = rule.ids.filter(i => state[i] === 0);
          const yes = rule.ids.filter(i => state[i] === 1).length;
          const possible = rule.allowed.filter(n => n >= yes && n <= yes + free.length);
          if (possible.length > 1) continue;
          const parents = [...new Set(rule.ids.flatMap(i => proofs.get(i) ?? []))];
          if (!possible.length) return {proofs, conflict: {rule, yes, free, parents}};
          if (!free.length || (possible[0] !== yes && possible[0] !== yes + free.length)) continue;
          const step = {rule, yes, free, parents, on: possible[0] !== yes};
          for (const i of free) {
            state[i] = step.on ? 1 : 2;
            proofs.set(i, step);
          }
          changed = true;
        }
      }
      return {proofs, conflict: null};
    }

    /** Prefer deductions the player can actually enter. When a mark disagrees with
     * the reference, retry from clues alone before suggesting any correction. */
    choose(eligible: (i: number, on: boolean) => boolean, search?: Search): Hint | null {
      const target = (i: number) => this.solution[i] ? 1 : 2;
      const differs = (i: number) => this.marks[i] !== 0 && this.marks[i] !== target(i);
      const candidates = ids(this.names.length).filter(i => this.marks[i] !== target(i) && eligible(i, this.solution[i]!));
      if (!candidates.length) return null;
      const fixes = candidates.filter(differs);
      const options = fixes.length ? fixes : candidates;
      const reset = this.names.some((_, i) => differs(i));
      const base = reset ? this.names.map(() => 0) : [...this.marks];
      const prefix = reset ? hintText('从题面重新推导，暂不采用玩家标记。', '從題面重新推導，暫不採用玩家標記。',
        'Start from the clues alone, ignoring player marks.', 'プレイヤーの印を使わず、問題の条件だけで考えます。') : '';
      const hint = (i: number, kind: Hint['kind'], lines: string[]): Hint => ({
        index:i, on:this.solution[i]!, kind, reason:[kind === 'example' ? example() : prefix, ...lines,
          this.names[i] + ' → ' + choice(this.solution[i]!)].filter(Boolean).join('\n')
      });
      const {proofs, conflict} = this.propagate([...base]);
      if (!conflict) {
        const proven = options.filter(i => proofs.get(i)?.on === this.solution[i]);
        if (proven.length) {
          const i = proven.find(j => !proofs.get(j)!.parents.length) ?? proven[0]!;
          return hint(i, 'rule', [explain([proofs.get(i)!], this.names)]);
        }
        // Bound speculative work on large boards. A failed search proves nothing.
        for (const i of options.slice(0, 24)) {
          const state = [...base];
          state[i] = 3 - target(i);
          const fail = this.propagate(state).conflict;
          if (!fail) continue;
          return hint(i, 'contradiction', [
            hintText('假设', '假設', 'Suppose we ', '仮に') + choice(!this.solution[i]) + ' ' + this.names[i],
            explain(fail.parents, this.names),
            counts(fail.rule, fail.yes, fail.free.length) + hintText('，无法满足。', '，無法滿足。', ', impossible.', 'で矛盾。')
          ]);
        }
      }
      const i = options.find(j => this.solution[j] && this.rules.some(r => r.ids.includes(j))) ??
        options.find(j => this.rules.some(r => r.ids.includes(j))) ?? options[0]!;
      // A complete solver can check global constraints (e.g. connectivity)
      // that the local counting rules do not express. Use clues alone.
      if (search) {
        const trial = search.check({index:i, on:!this.solution[i]});
        if (!trial.count && !trial.truncated) {
          return hint(i, 'contradiction', [
            hintText('假设', '假設', 'Suppose we ', '仮に') + choice(!this.solution[i]) + ' ' + this.names[i],
            search.rules,
            hintText('逐一排查后，符合全部条件的完整解有 0 个，故排除该假设。',
              '逐一排查後，符合全部條件的完整解有 0 個，故排除此假設。',
              'Exhaustive search found no completion satisfying all these rules. Reject the assumption.',
              '全ての条件を満たす解を探索すると0通り。仮定に矛盾します。'),
          ]);
        }
      }
      const checks = this.rules.filter(r => r.ids.includes(i)).slice(0, 2).map(rule => {
        const chosen = rule.ids.filter(j => this.solution[j]);
        const list = chosen.map(j => this.names[j]).join(', ');
        return rule.label + hintText('需选 ', '需選 ', ' needs ', 'の必要数 ') + amounts(rule) +
          ' → ' + chosen.length + (list ? ' (' + list + ')' : '');
      });
      return hint(i, 'example', checks);
    }
  }
}
