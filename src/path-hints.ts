namespace PathHints {
  const {cell, ids} = CountHints;
  export const line = () => hintText(' 连线', ' 連線', ' lines', ' 線');
  export function endpoints(w: number, count: number, pair: (e: number) => [number,number]) {
    return ids(count).map(e => pair(e).map(i => cell(w,i)).join('–'));
  }
  export function incident(n: number, size: number, pair: (e: number) => [number,number]) {
    const groups = ids(n).map(() => [] as number[]);
    for (let e = 0; e < size; e++) for (const v of pair(e)) groups[v]!.push(e);
    return groups;
  }
}
