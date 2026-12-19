/** A rule counts selected candidates. Marks are 0 undecided, 1 in, 2 out.
 * Non-contiguous counts matter at loop vertices, where degree one is illegal. */
namespace CountHints {
  interface Rule {
    label: string;
    ids: number[];
    allowed: number[];
    describe?: (remaining: readonly number[]) => string;
  }
  interface Step { rule: Rule; yes: number; free: number[]; on: boolean; parents: Step[] }
  /** Keep the logical boundaries, so the UI never needs to parse translated text. */
  export interface Proof {
    focus: string;
    assumption: string | undefined;
    deductions: string[];
    conclusion: string;
  }
  export interface Hint {
    index: number;
    on: boolean;
    reason: string;
    kind: 'rule' | 'contradiction';
    proof?: Proof;
  }
  interface Search {
    source: object;
    rules: string;
    check: (assumption: {index:number; on:boolean}) => {count:number; truncated:boolean};
  }
  // Only memoize the outcome of individual assumption checks on immutable clues.
  // Never cache a completed board, player marks or a localized explanation.
  const checked = new WeakMap<object, Map<number, boolean | null>>();
  function forcedValue(search: Search, index: number) {
    let facts = checked.get(search.source);
    if (!facts) {
      facts = new Map();
      checked.set(search.source, facts);
    }
    if (!facts.has(index)) {
      const yes = search.check({index, on:true});
      const no = search.check({index, on:false});
      const forced = yes.count && !no.count && !no.truncated ? true
        : no.count && !yes.count && !yes.truncated ? false : null;
      facts.set(index, forced);
    }
    return facts.get(index) ?? null;
  }

  export const cell = (w: number, i: number) => `R${Math.floor(i / w) + 1}C${i % w + 1}`;
  export const ids = (n: number) => Array.from({length:n}, (_, i) => i);
  export const cells = (w: number, h: number) => ids(w * h).map(i => cell(w, i));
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

  function explain(steps: Step[], names: string[], showTargets = false) {
    let first = '';
    const lines = new Set<string>();
    const seen = new Set<Step>();
    function visit(step: Step) {
      if (seen.has(step)) return;
      seen.add(step);
      step.parents.forEach(visit);
      const result = step.on ? hintText('剩余全选', '剩餘全選', 'select all remaining', '残りをすべて選択')
        : hintText('剩余全排除', '剩餘全排除', 'exclude all remaining', '残りをすべて除外');
      const where = step.free.length <= 3 && (showTargets || !steps.includes(step)) ? ' (' + step.free.map(i => names[i]).join(', ') + ')' : '';
      const premise = counts(step.rule, step.yes, step.free.length);
      if (!first) first = premise;
      lines.add(step.rule.describe?.(step.free) ?? (premise + ' → ' + result + where));
    }
    steps.forEach(visit);
    return { first, lines: Array.from(lines) };
  }

  export class Model {
    private readonly rules: Rule[] = [];
    constructor(readonly names: string[], readonly marks: readonly number[], private readonly placementsOnly = false) {}

    add(label: string, group: number[], allowed: number | number[], describe?: Rule['describe']) {
      const rule: Rule = {label, ids: group, allowed: typeof allowed === 'number' ? [allowed] : allowed};
      if (describe) rule.describe = describe;
      this.rules.push(rule);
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

    /** Only report facts implied by the rules. A player mark may be a hypothesis,
     * never a reason to select a particular branch in the search. */
    choose(eligible: (i: number, on: boolean) => boolean, search?: Search): Hint | null {
      const valid = (i: number, on: boolean) =>
        this.marks[i] !== (on ? 1 : 2) && eligible(i,on) && (!this.placementsOnly || on || this.marks[i] === 1);
      const options = ids(this.names.length).filter(i => eligible(i,true) || eligible(i,false));
      const filled = options.filter(i => this.marks[i] !== 0);
      const unmarked = options.filter(i => this.marks[i] === 0);
      const blank = this.names.map(() => 0);
      const given = this.propagate([...blank]);
      if (given.conflict) return null;

      const hint = (index: number, on: boolean, reset: boolean, focus: string, deductions: string[],
                    result: string, assumption?: string): Hint => {
        const reminder = reset ? hintText('从题面重新推导，忽略未经证实的标记。', '從題面重新推導，忽略未經證實的標記。',
          'Start from the clues alone, ignoring player marks unless proven.', '未確認の印を使わず、問題の条件だけで考えます。') : '';
        const conclusion = result + '\n' + this.names[index] + ' → ' + choice(on);
        const reason = [reminder, assumption, ...deductions, conclusion].filter(Boolean).join('\n');
        const move: Hint = {index, on, reason, kind: assumption ? 'contradiction' : 'rule'};
        // A short local deduction is already readable in a single hint.
        if (deductions.length >= 2 || (assumption && deductions.length)) {
          move.proof = {focus:[reminder,focus].filter(Boolean).join('\n'), assumption, deductions, conclusion};
        }
        return move;
      };
      const startingClue = (i: number, base: readonly number[]) => {
        const rule = this.rules.find(r => r.ids.includes(i));
        return rule ? counts(rule, rule.ids.filter(j => base[j] === 1).length, rule.ids.filter(j => !base[j]).length) : '';
      };
      const direct = (keys: number[], proofs: Map<number, Step>, reset: boolean) => {
        const forced = keys.filter(i => proofs.has(i) && valid(i,proofs.get(i)!.on));
        if (!forced.length) return null;
        const i = forced.find(j => !proofs.get(j)!.parents.length) ?? forced[0]!;
        const step = proofs.get(i)!;
        const { first, lines } = explain([step], this.names);
        const result = lines.pop()!;
        return hint(i, step.on, reset, first, lines, result);
      };
      const fix = direct(filled, given.proofs, true);
      if (fix) return fix;
      const assume = (i: number, on: boolean) =>
        hintText('假设', '假設', 'Suppose we ', '仮に') + choice(on) + ' ' + this.names[i];
      const refute = (i: number, base: readonly number[], reset: boolean): Hint | null => {
        for (const on of [true,false]) {
          if (!valid(i,!on)) continue;
          const state = [...base];
          state[i] = on ? 1 : 2;
          const fail = this.propagate(state).conflict;
          if (!fail) continue;
          const conflict = counts(fail.rule,fail.yes,fail.free.length) +
            hintText('，无法满足。', '，無法滿足。', ', impossible.', 'で矛盾。');
          return hint(i,!on,reset,startingClue(i,base),explain(fail.parents,this.names).lines,conflict,assume(i,on));
        }
        return null;
      };
      const complete = (i: number, base: readonly number[], reset: boolean): Hint | null => {
        if (!search) return null;
        const on = forcedValue(search,i);
        if (on === null || !valid(i,on)) return null;
        // Show concrete consequences of the rejected assumption before the global check.
        const state = [...base];
        state[i] = on ? 2 : 1;
        const before = [...state];
        const trial = this.propagate(state);
        const nearby = Array.from(new Set(trial.proofs.values()))
          .filter(step => step.rule.ids.includes(i) && step.parents.length === 0).slice(0,2);
        const evidence = nearby.length ? explain(nearby,this.names,true).lines :
          this.rules.filter(rule => rule.ids.includes(i)).slice(0,2).map(rule =>
            counts(rule,rule.ids.filter(j => before[j] === 1).length,rule.ids.filter(j => !before[j]).length)
          );
        return hint(i,on,reset,startingClue(i,base),[...evidence,search.rules],
          hintText('逐一排查后，此假设下的完整解有 0 个，反过来则能完成棋盘。',
            '逐一排查後，此假設下的完整解有 0 個，反過來則能完成棋盤。',
            'Exhaustive search rules this out. The opposite admits a complete board.',
            '仮定に合う完成形は0通りで、逆の場合は完成できます。'),
          assume(i,!on));
      };

      // A player can make several mutually consistent yet impossible marks.
      // Use only facts proved from clues. Unverified marks cannot be premises.
      const trusted = [...blank];
      let ignored = false;
      for (const i of filled) {
        const forced = given.proofs.get(i)?.on ?? (search ? forcedValue(search,i) : null);
        if (forced !== null && this.marks[i] === (forced ? 1 : 2)) {
          trusted[i] = this.marks[i]!;
        } else {
          ignored = true;
          if (forced === null || !valid(i,forced)) continue;
          const correction = refute(i,blank,true) ?? complete(i,blank,true);
          if (correction) return correction;
        }
      }
      const live = filled.length ? this.propagate([...trusted]) : given;
      if (live.conflict) return null;
      const obvious = direct(unmarked,live.proofs,ignored);
      if (obvious) return obvious;
      const unresolved = unmarked.filter(i => !live.proofs.has(i));
      for (const i of unresolved.slice(0,24)) {
        const proof = refute(i,trusted,ignored);
        if (proof) return proof;
      }
      // A placement-only client cannot consume exclusions. The first several
      // cells/edges may all be forbidden, so keep looking for a required one.
      for (const i of unresolved) {
        const proof = complete(i,trusted,ignored);
        if (proof) return proof;
      }
      return null;
    }
  }
}
