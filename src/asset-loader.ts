interface Game {
  id: string;
  view?: string;
  title: () => string;
  category: () => string;
  description: () => string;
  preview: () => HTMLElement;
  resumable: () => boolean;
  launch?: (options: LaunchOptions, signal: AbortSignal) => void | Promise<void>;
  onKeyDown?: (event: KeyboardEvent) => void;
  render: () => void;
  leave: () => void;
  help: () => void;
  newGame?: () => void;
  settings?: (container: HTMLElement) => void;
}

type GameFactory = (options: LaunchOptions, signal: AbortSignal) => readonly Game[] | Promise<readonly Game[]>;
const bundleFactories = new Map<string, GameFactory>();
function registerBundle(name: string, factory: GameFactory) {
  bundleFactories.set(name, factory);
}

function appVersion(): string {
  return document.querySelector<HTMLMetaElement>('meta[name="app-version"]')?.content.trim() ?? '';
}
function withAppVersion(url: string): string {
  const version = appVersion();
  if (!version || /^(?:[a-z]+:|\/\/|#|data:)/i.test(url)) return url;
  const sep = url.includes('?') ? '&' : '?';
  return url + sep + 'v=' + encodeURIComponent(version);
}

const loadedAssets = new Map<string, { element: HTMLScriptElement | HTMLLinkElement; promise: Promise<void> }>();
function discardAsset(url: string) {
  loadedAssets.get(url)?.element.remove();
  loadedAssets.delete(url);
}

function loadAsset(url: string, kind: 'script' | 'stylesheet'): Promise<void> {
  const existing = loadedAssets.get(url);
  if (existing) return existing.promise;
  const versioned = withAppVersion(url);
  let element: HTMLScriptElement | HTMLLinkElement;
  if (kind === 'stylesheet') {
    if (document.querySelector(`link[rel="stylesheet"][href="${url}"], link[rel="stylesheet"][href="${versioned}"]`)) {
      return Promise.resolve();
    }
    element = document.createElement('link');
    element.rel = 'stylesheet';
    element.href = versioned;
  } else {
    element = document.createElement('script');
    element.src = versioned;
    element.async = false;
  }
  const promise = new Promise<void>((resolve, reject) => {
    element.onload = () => resolve();
    element.onerror = () => reject(new Error('Failed to load ' + kind + ' ' + url));
    document.head.append(element);
  }).catch(error => {
    discardAsset(url);
    throw error;
  });
  loadedAssets.set(url, { element, promise });
  return promise;
}
const loadScript = (src: string) => loadAsset(src, 'script');
const loadStyle = (href: string) => loadAsset(href, 'stylesheet');

function createGameLoader() {
  const loadedGames = new Map<string, Game>();
  const bundlePromises = new Map<string, Promise<void>>();

  async function loadBundle(entry: GameEntry) {
    await Promise.all(entry.styles.map(loadStyle));
    if (!bundleFactories.has(entry.bundle)) {
      for (const src of entry.scripts) await loadScript(src);
    }
    const factory = bundleFactories.get(entry.bundle);
    if (!factory) {
      // A script can fire load without registering its bundle. Keep shared dependencies.
      const script = entry.scripts.at(-1);
      if (script) discardAsset(script);
      throw new Error('Missing bundle factory ' + entry.bundle);
    }
  }

  async function ensureEntryLoaded(entry: GameEntry, options: LaunchOptions, signal: AbortSignal, current: () => boolean) {
    let pending = bundlePromises.get(entry.bundle);
    if (!pending) {
      pending = loadBundle(entry).finally(() => bundlePromises.delete(entry.bundle));
      bundlePromises.set(entry.bundle, pending);
    }

    await pending;
    if (!current()) return;
    const factory = bundleFactories.get(entry.bundle)!;
    const games = await factory(options, signal);
    if (!current()) return;
    for (const game of games) loadedGames.set(game.id, game);
    const game = loadedGames.get(entry.id);
    if (!game) throw new Error('Game not registered in bundle: ' + entry.id);
    return game;
  }

  return { loadedGames, ensureEntryLoaded };
}
