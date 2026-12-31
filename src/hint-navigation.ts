function hintText(zhCN: string, zhTW: string, en: string, ja: string): string {
  const lang = typeof document === 'undefined' ? 'en' : document.documentElement?.lang;
  switch (lang) {
    case 'zh-CN': return zhCN;
    case 'zh-TW': return zhTW;
    case 'ja': return ja;
    default: return en;
  }
}

/** The controls are outside the live region. Only the current step is in the DOM. */
function hintNavigation(stage: number, total: number, go: (index: number) => void,
                        close: () => void, apply?: () => void): HTMLElement {
  const row = document.createElement('div');
  row.className = 'pz-hint-nav';
  const counter = document.createElement('span');
  counter.textContent = `${stage + 1} / ${total}`;
  row.append(counter);
  function control(action: string, text: string, click: () => void) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.action = action;
    b.textContent = text;
    b.onclick = () => {
      const root = row.closest('main');
      const focused = document.activeElement === b;
      click();
      // Rendering a different step replaces this button. Keep keyboard focus
      // on navigation, never on an action that changes the board.
      if (focused && root) {
        const nav = root.querySelector('.pz-hint-nav');
        const next = nav?.querySelector<HTMLButtonElement>(`[data-action="${action}"]:enabled`)
          ?? nav?.querySelector<HTMLButtonElement>('button:enabled')
          ?? root.querySelector<HTMLButtonElement>('#pzHint, .cl-tools button:nth-child(2)');
        next?.focus({preventScroll:true});
      }
    };
    row.append(b);
    return b;
  }
  control('back', hintText('上一步','上一步','Previous','戻る'), () => go(stage - 1)).disabled = stage === 0;
  if (stage + 1 < total) {
    control('next', hintText('下一步','下一步','Next','次へ'), () => go(stage + 1));
  } else if (apply) {
    control('apply', hintText('应用','套用','Apply','適用'), apply);
  }
  const dismiss = control('dismiss', '×', close);
  dismiss.title = hintText('关闭提示','關閉提示','Close hint','ヒントを閉じる');
  dismiss.setAttribute('aria-label', dismiss.title);
  return row;
}
