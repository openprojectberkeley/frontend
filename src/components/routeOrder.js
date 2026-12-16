/*
 * The order the pages sit in, left to right, for the page change's direction:
 * going to a page further along is going forward. The angled page change
 * comes in from the side the new page lies on - see TransitionWipe.
 */
export const ROUTE_ORDER = ['/', '/about', '/apply', '/board', '/projects', '/contact'];

/* Where a path sits in the order: anything not in it, a member's page or the
   not-found page, is past the end, so that leaving it for any page is going
   back, coming in from the left. */
export const orderOf = (path) => {
  const index = ROUTE_ORDER.indexOf(path);

  return index === -1 ? ROUTE_ORDER.length : index;
};

export function normalizePath(pathname) {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

/* 1 going forward, -1 going back. */
export const directionOf = (from, to) => (orderOf(to) >= orderOf(from) ? 1 : -1);
