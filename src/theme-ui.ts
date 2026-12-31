const colorScheme = window.matchMedia?.('(prefers-color-scheme: dark)');
const systemDark = () => !!colorScheme?.matches;
const activeMode = () => resolveThemeMode(themePrefs.mode, systemDark(), themePrefs.custom);
function syncTheme() { applyTheme(themePrefs, systemDark()); }
function colorName(color: string) {
  return isPaletteId(color) ? t[color] : color.toUpperCase();
}
function themeSummary() {
  if (themePrefs.mode === 'custom') return t.modeCustom;
  const modeLabel = themePrefs.mode === 'auto' ? t.modeAuto : themePrefs.mode === 'light' ? t.modeLight : t.modeDark;
  return modeLabel + ' · ' + colorName(themePrefs[activeMode()]);
}
function openTheme() {
  modal(t.theme);
  let editing: ResolvedMode = themePrefs.mode === 'light' ? 'light'
    : themePrefs.mode === 'dark' ? 'dark'
    : activeMode();
  const panel = document.createElement('div');
  panel.className = 'theme-panel';
  content.append(panel);

  function createPreview(labelText: string, badgeText: string) {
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

    function applyPreview(tk: Record<string, string>, nextBadge?: string) {
      preview.style.setProperty('--pv-bg', tk['--bg']!);
      preview.style.setProperty('--pv-surface', tk['--surface']!);
      preview.style.setProperty('--pv-border', tk['--border']!);
      preview.style.setProperty('--pv-ink', tk['--ink']!);
      preview.style.setProperty('--pv-deep', tk['--deep']!);
      c1.style.background = tk['--wash']!;
      c1.style.color = tk['--ink']!;
      c2.style.background = tk['--selected']!;
      c2.style.color = tk['--entry']!;
      c2.style.boxShadow = 'inset 0 0 0 1.5px ' + tk['--accent']!;
      c3.style.background = tk['--match']!;
      c3.style.color = tk['--ink']!;
      if (nextBadge !== undefined) pvBtn.textContent = nextBadge;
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
    const modeItems: readonly [ThemeMode, string][] = [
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
        if (m === 'light' || m === 'dark') editing = m;
        else if (m === 'auto') editing = systemDark() ? 'dark' : 'light';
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
      const customFields: readonly [CustomColorKey, string][] = [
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
    let activeDot: HTMLElement | null = null;
    if (themePrefs.mode === 'auto') {
      const tabs = document.createElement('div');
      tabs.className = 'theme-tabs';
      for (const target of ['light', 'dark'] as const) {
        const tab = document.createElement('button');
        tab.setAttribute('aria-pressed', String(editing === target));
        const dot = document.createElement('span');
        dot.className = 'theme-dot';
        dot.style.background = resolveColorHex(themePrefs[target]);
        if (editing === target) activeDot = dot;
        tab.append(dot, target === 'light' ? t.lightDefault : t.darkDefault);
        tab.onclick = () => {
          editing = target;
          renderThemeDialog();
        };
        tabs.append(tab);
      }
      colorSection.append(tabs);
    } else {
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
      if (selected) swatch.innerHTML = '<svg><use href="#check"/></svg>';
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
      if (activeDot) activeDot.style.background = picker.value;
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
