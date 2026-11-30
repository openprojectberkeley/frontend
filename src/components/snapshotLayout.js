/*
 * Which layout the window asks for, as far as the first render can tell.
 *
 * Some components read the window in their first render: ImmersiveHero's
 * narrow query (760px) sets the hero's whole scroll height, Board's column
 * count steps at 600, 900 and 1200, and framer-motion's useReducedMotion reads
 * the motion preference. The pages are pre-rendered in one window - react-snap
 * uses 480 by 850 - and hydrate keeps the markup it finds rather than correct
 * an attribute it disagrees with, so a desktop window hydrating the phone
 * snapshot kept the phone's hero height and the page ended part way through
 * Community.
 *
 * So the snapshot records this key and index.js hydrates only when the window
 * gives the same one, rendering over the snapshot otherwise. A component that
 * starts reading a new width in its first render adds it here.
 */
import { isStillHero } from './liteMode';

const WIDTHS = [600, 760, 900, 1200];

export function snapshotLayout() {
  if (typeof window === 'undefined') return '';

  const band = WIDTHS.filter((width) => window.innerWidth > width).length;
  // The hero's still version, which a phone in lite mode gets too - see
  // isStillHero - is a different tree from the scroll story.
  const reduced =
    window.matchMedia('(prefers-reduced-motion: reduce)').matches || isStillHero;

  return `${band}${reduced ? 'r' : ''}`;
}
