/*
 * Motion values shared between components, the JS side of the tokens in
 * index.css.
 */

/* How long the page change slides for - see AnimatedRoutes. Anything that has
   to wait for a new page to be in place counts from this. */
export const ROUTE_MS = 350;

/* The page change's curve: a hard ease-out, so the new page is most of the way
   in almost at once and settles from there. */
export const ROUTE_EASE = [0.32, 0.72, 0, 1];

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/*
 * For scrollTo / scrollIntoView. Browsers do not all drop a smooth scroll for
 * a reader who has asked for reduced motion, so it is asked here.
 */
export const scrollBehavior = () => (prefersReducedMotion() ? 'auto' : 'smooth');
