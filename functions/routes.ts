/**
 * Paths the build actually published, so an unknown URL is a 404 instead of
 * the homepage with status 200.
 *
 * The same normalisation is applied when `apps/web/build.mjs` writes
 * `routes.json`. A request for `/dashboard/`, `/dashboard` and
 * `/dashboard/index.html` is one path.
 */

export interface AssetFetcher {
  fetch(input: Request | string): Promise<Response>;
}

let cached: Promise<Set<string> | undefined> | undefined;

export function clearRouteCache(): void {
  cached = undefined;
}

export function normalizePath(pathname: string): string {
  let path: string;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    path = pathname;
  }
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
  if (path.endsWith('/index.html')) {
    path = path.slice(0, -'/index.html'.length) || '/';
  }
  if (path === '/index.html' || path === '') path = '/';
  return path;
}

export function isApiPath(pathname: string): boolean {
  return pathname === '/api' || pathname.startsWith('/api/');
}

/** Paths a Pages Function owns, so the soft-404 manifest must not swallow them. */
export function isFunctionPath(pathname: string): boolean {
  return isApiPath(pathname) || pathname === '/csp-report';
}

async function fetchRoutes(assets: AssetFetcher, origin: string): Promise<Set<string> | undefined> {
  try {
    const res = await assets.fetch(new Request(new URL('/routes.json', origin)));
    if (!res.ok) return undefined;
    const data: unknown = await res.json();
    if (!Array.isArray(data)) return undefined;
    const set = new Set<string>();
    for (const item of data) {
      if (typeof item === 'string') set.add(item);
    }
    return set;
  } catch {
    return undefined;
  }
}

/** `undefined` means the manifest could not be read, and the caller must not 404 the site. */
export function knownPaths(assets: AssetFetcher, origin: string): Promise<Set<string> | undefined> {
  cached ??= fetchRoutes(assets, origin).then((set) => {
    if (set === undefined) cached = undefined;
    return set;
  });
  return cached;
}
