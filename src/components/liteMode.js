/*
 * Lite mode: the site with its expensive effects turned off, for phones,
 * tablets and slow machines.
 *
 * What goes: the home page's opening, the logo physics, the pixel dissolves
 * and swaps, the pixel title, the stars' spin and scroll parallax, the
 * decorative loops, the typing and scrambling, the reveals' fades, the
 * pointer-following effects, the moments' clips (shown as their posters),
 * blur and drop-shadow animations, backdrop blurs and the sliding page
 * change. What stays is everything the page says, the ticker's turning over,
 * and the menus' and hovers' own small transitions. The home page's scroll
 * story stays on a slow desktop; on a phone or tablet it goes too, for a still
 * page - see isStillHero.
 *
 * Decided once, when the page loads, and never changed after - a device does
 * not become faster by being rotated, and switching mid-visit would remount
 * half the home page. Components read `isLite`; stylesheets read the
 * html.op-lite class.
 *
 *   ?lite=1 / ?lite=0   force it on or off for this tab, for testing on a
 *                       desktop or for checking the full version on a phone.
 *                       Remembered for the tab, so navigating keeps it.
 */
const STORAGE_KEY = 'op-lite';

function forced() {
  try {
    const value = new URLSearchParams(window.location.search).get('lite');

    if (value === '1' || value === '0') {
      window.sessionStorage.setItem(STORAGE_KEY, value);
      return value === '1';
    }

    const stored = window.sessionStorage.getItem(STORAGE_KEY);

    return stored === '1' || stored === '0' ? stored === '1' : null;
  } catch {
    return null;
  }
}

/* public/index.html runs the same test before the first paint, to leave the
   home page's opening out of lite mode; a change here goes there too. */
function detect() {
  if (typeof window === 'undefined') return false;

  const override = forced();

  if (override !== null) return override;

  // A touch screen with nothing to hover with: phones and tablets.
  const touch = window.matchMedia?.('(hover: none) and (pointer: coarse)').matches;
  // A machine that says it is small, or a reader who has asked for less data.
  const fewCores = navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4;
  const littleMemory = navigator.deviceMemory > 0 && navigator.deviceMemory <= 4;
  const saveData = Boolean(navigator.connection?.saveData);

  return Boolean(touch || fewCores || littleMemory || saveData);
}

export const isLite = detect();

/*
 * The home page's hero as a still page - the one reduced motion gets, see
 * StillScenes in ImmersiveHero - rather than its scroll story: lite mode, on
 * a touch screen.
 *
 * A phone's browser slides its toolbar in and out as the reader turns round
 * mid-scroll, and for those frames it does not run the page's scripts in step
 * with the scroll. Everything the story moves from script - the bubbles, the
 * band, the cards, every parallax layer - stood still while the page moved
 * under it, then jumped to catch up: the lag on every change of direction.
 * Nothing about the story can be made cheap enough to hide that, because it
 * is the script not running at all; so on a touch screen the scenes are laid
 * out as a page the browser scrolls itself, each playing its entrance and its
 * own motion on the animation clock as it comes up - see NativeScenes.
 *
 * Follows lite mode's ?lite=1 / ?lite=0, so ?lite=0 on a phone still shows
 * the story, for checking it. A slow desktop is lite too, but keeps the story:
 * it has no toolbar to slide.
 */
export const isStillHero =
  isLite &&
  typeof window !== 'undefined' &&
  Boolean(window.matchMedia?.('(hover: none) and (pointer: coarse)').matches);

/*
 * Puts the class on the root, or takes it off: a page prerendered by
 * react-snap carries whatever the snapshot's browser was, and the reader's
 * own device is what counts.
 */
export function applyLiteClass() {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('op-lite', isLite);
    // The phone's still hero, for the stylesheets: what lite mode stops on a
    // slow machine for the story's sake, a phone with no story keeps.
    document.documentElement.classList.toggle('op-still', isStillHero);
  }
}
