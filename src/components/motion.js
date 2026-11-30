/*
 * Motion values shared between components, the JS side of the tokens in
 * index.css.
 */
import { isLite } from './liteMode';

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

export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
export const clamp01 = (value) => clamp(value, 0, 1);

/*
 * Whether the pointer-following effects run: a mouse or trackpad that can
 * hover, no ask for reduced motion, and not lite mode - see liteMode.js.
 */
export const pointerEffectsOn = () =>
  !isLite &&
  !prefersReducedMotion() &&
  Boolean(window.matchMedia?.('(hover: hover) and (pointer: fine)').matches);

/*
 * Calls `onFrame(progress)` on each animation frame, `progress` running from
 * 0 to 1 over `duration` ms starting `delay` ms from now, and stops after the
 * frame it reaches 1. Returns a function that cancels a frame still to come.
 */
export function tween(duration, onFrame, delay = 0) {
  const start = performance.now() + delay;
  let frame = null;

  const step = (now) => {
    const progress = clamp01((now - start) / duration);

    onFrame(progress);
    frame = progress < 1 ? window.requestAnimationFrame(step) : null;
  };

  frame = window.requestAnimationFrame(step);

  return () => {
    if (frame !== null) window.cancelAnimationFrame(frame);
  };
}

/*
 * Calls `measure` on the animation frame after each scroll or resize, at most
 * once a frame - and once straight away, unless `immediate` is false, when the
 * first call waits for a frame too. Reads in `measure` should all come before
 * its writes, so the browser lays the page out once a frame and not again
 * halfway through.
 *
 * Returns `schedule`, to ask for a frame from elsewhere (a ResizeObserver);
 * `stopScroll`, to stop following the scroll while still following resizes;
 * and `stop`, which takes both listeners off and cancels a frame to come.
 */
export function onScrollFrame(measure, { immediate = true } = {}) {
  let frameId = null;

  const run = () => {
    frameId = null;
    measure();
  };

  const schedule = () => {
    if (frameId === null) frameId = window.requestAnimationFrame(run);
  };

  const stopScroll = () => window.removeEventListener('scroll', schedule);

  if (immediate) run();
  else schedule();

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);

  return {
    schedule,
    stopScroll,
    stop() {
      stopScroll();
      window.removeEventListener('resize', schedule);
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      frameId = null;
    },
  };
}
