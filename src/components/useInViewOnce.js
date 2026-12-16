import { useEffect, useState } from 'react';
import { ROUTE_MS } from './motion';

/* Once the page change has finished uncovering the page, with a frame or two
   to spare. */
const ROUTE_SETTLE_MS = ROUTE_MS + 50;

/*
 * Raised the first time `ref` is on screen, at least `bottomShare` of the
 * window's height clear of its bottom edge, and left raised.
 *
 * Asked of the element's position directly, on every scroll and resize and
 * once the route has settled, rather than of an IntersectionObserver: a page
 * that arrives under the page change, scrolled to the bottom by a link from another
 * page, may give an observer no change to report, and there the reader cannot
 * scroll down to give it one. First asked on the next task, not here, so that
 * AnimatedRoutes has moved the window off wherever the last page left it.
 *
 * Asked again whenever `layoutKey` changes, for when what is around the element
 * can bring it on screen with no scrolling at all.
 */
export default function useInViewOnce(ref, bottomShare = 0.1, layoutKey = null) {
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    if (seen) return undefined;

    const check = () => {
      const node = ref.current;

      if (!node) return;

      const { top, bottom } = node.getBoundingClientRect();

      if (top < window.innerHeight * (1 - bottomShare) && bottom > 0) setSeen(true);
    };

    const first = window.setTimeout(check, 0);
    const settled = window.setTimeout(check, ROUTE_SETTLE_MS);

    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);

    return () => {
      window.clearTimeout(first);
      window.clearTimeout(settled);
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, [ref, bottomShare, seen, layoutKey]);

  return seen;
}
