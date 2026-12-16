/*
 * The marquee wipe: the site's page change (see TransitionWipe.jsx and
 * AnimatedRoutes). Where it doesn't play - lite mode, reduced motion - the page
 * changes at once.
 *
 * This module holds what the wipe and the rest of the site share: how it
 * looks (WIPE), the line from AnimatedRoutes asking for a wipe, and the
 * shapes' geometry.
 */
import { isLite } from './liteMode';
import { ROUTE_MS, prefersReducedMotion } from './motion';
import { blockNoise } from './pixelTrail';

/* ---- Timing --------------------------------------------------------------- */

export const COVER_MS = 450;
/* Extra time on the covered screen before the reveal, past the frame the new
   page needs to paint. None: the wipe goes straight from cover to reveal. */
export const HOLD_MS = 0;
/* The new page is in place once the reveal is over - see ROUTE_MS. */
export const REVEAL_MS = ROUTE_MS;
/* The house curves, from index.css: --ease-in-out to cover, --ease-out to
   reveal. */
export const COVER_EASE = [0.65, 0, 0.35, 1];
export const REVEAL_EASE = [0.22, 1, 0.36, 1];
/* The angled wipe's single pass: the two halves of one ease-in-out, a cubic
   in to full speed and a cubic out from it, so the band doesn't slow down at
   the moment it covers the screen. */
export const PASS_IN_EASE = [0.32, 0, 0.67, 0];
export const PASS_OUT_EASE = [0.33, 1, 0.68, 1];
/* How many jumps a pixel wipe makes on its way, each way. */
export const PIXEL_STEPS = 18;

/* ---- How it looks ---------------------------------------------------------- */

/*
 * The wipe every page change plays. The others are kept, to be tried by
 * changing these:
 *
 *   shape  iris, angled, diamond, blinds - each also as a pixel version, with
 *          -px - and noise, a pixel dissolve
 *   theme  paper (the light pages' graph paper), plain (the same paper
 *          without the grid, near-black type), night (the site's dark
 *          backdrop), drift (a moving gradient), ink (black and yellow),
 *          signal (yellow)
 *   font   mono, mono-heavy, montserrat, pixel (Argent Pixel, set twice the
 *          size, as it only reads big)
 *   size   the type's size in px
 */
export const WIPE = { shape: 'angled', theme: 'plain', font: 'mono', size: 14 };

/* Roughly how wide one character is, as a share of the font size, for
   working out how many times a phrase has to repeat to fill a row. On the
   generous side: a row too long costs nothing, one too short shows its end. */
export const CHAR_WIDTH = { mono: 0.7, 'mono-heavy': 0.68, montserrat: 0.8, pixel: 0.75 };

/* The pixel face only reads at size, so it sets its rows twice as big. */
export const fontScale = (font) => (font === 'pixel' ? 2 : 1);

/* ---- Asking for a wipe ------------------------------------------------------ */

/* Whether a page change plays the wipe: not in lite mode, and not for a
   reader who has asked for reduced motion. */
export const wipeOn = () => !isLite && !prefersReducedMotion();

let wipeHandler = null;

/* TransitionWipe listens here. */
export function onWipeRequest(handler) {
  wipeHandler = handler;
  return () => {
    if (wipeHandler === handler) wipeHandler = null;
  };
}

/*
 * Asks for a wipe from page `from` to page `to`, calling `onCovered` once
 * the screen is covered, when the page should change. False if there is no
 * wipe to play, and the page should change at once.
 *
 * Whatever `to` has asked to have ready before it is shown is started now,
 * while the wipe covers the screen - see warmBeforeShowing.
 */
export function requestWipe({ from, to, onCovered }) {
  if (!wipeHandler) return false;
  warmers.get(to)?.();
  wipeHandler({ from, to, onCovered });
  return true;
}

/* ---- Getting a page ready while the wipe covers the screen ----------------- */

const warmers = new Map();

/*
 * `warm` is called as a wipe to `path` starts, to get ready what the page
 * would otherwise have to do the moment it is shown - decoding its first
 * pictures, say - while the screen is being covered.
 */
export function warmBeforeShowing(path, warm) {
  warmers.set(path, warm);
}

/* ---- What the rows say ----------------------------------------------------- */

const LABELS = {
  '/': 'HOME',
  '/about': 'ABOUT',
  '/apply': 'APPLY',
  '/board': 'BOARD',
  '/projects': 'PROJECTS',
  '/contact': 'CONTACT',
  '/privacy': 'PRIVACY',
};

export function labelOf(path) {
  if (LABELS[path]) return LABELS[path];
  if (path.startsWith('/board/')) return 'BOARD';
  return '404';
}

export const BRAND_PHRASE = 'OPEN PROJECT · BERKELEY · BUILD WITH US · ';
export const destinationPhrase = (label) => `${label} / `;

/* ---- Geometry -------------------------------------------------------------- */

/* The angled wipe's lean: its edge runs this far across for every px down
   (tan 15°). */
export const SLANT = 0.268;

const isPixel = (shape) => shape.endsWith('-px') || shape === 'noise';
export const usesPixels = isPixel;
export const baseShape = (shape) => shape.replace(/-px$/, '');

/*
 * The smooth shapes as a clip-path, `progress` 0 to 1.
 *
 * Covering, the shape grows until the layer fills the screen: the iris from
 * the click, the diamond from the centre, the angled edge sweeping in from the
 * side the new page lies on. Revealing, the wipe goes on rather than backing
 * out: a hole opens in the middle of the iris and the diamond, and the angled
 * edge carries on across and off the far side.
 *
 * `geo` is { width, height, x, y, direction }: the screen, where the shape
 * starts, and 1 going forward or -1 going back.
 */
export function smoothClip(shape, phase, progress, geo) {
  const { width: W, height: H } = geo;
  const p = Math.max(0, Math.min(1, progress));
  const frame = `M0 0H${W}V${H}H0Z`;

  if (shape === 'iris') {
    const x = phase === 'cover' ? geo.x : W / 2;
    const y = phase === 'cover' ? geo.y : H / 2;
    const reach = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) + 2;

    if (phase === 'cover') return `circle(${(reach * p).toFixed(1)}px at ${x}px ${y}px)`;

    const r = Math.max(0.01, reach * p);
    return `path(evenodd, "${frame}M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z")`;
  }

  if (shape === 'diamond') {
    const x = W / 2;
    const y = H / 2;
    const r = Math.max(0.01, (W / 2 + H / 2 + 2) * p);
    const rhombus = `M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`;

    return phase === 'cover'
      ? `path("${rhombus}")`
      : `path(evenodd, "${frame}${rhombus}")`;
  }

  // Angled. Worked out as if coming in from the right, then mirrored for
  // going back. The edge's top leads; `e` is where it meets the top.
  const lean = H * SLANT;
  const e = W - (W + lean) * p;
  const flip = (px) => (geo.direction > 0 ? px : W - px);
  const points =
    phase === 'cover'
      ? [[e, 0], [W + 1, 0], [W + 1, H], [e + lean, H]]
      : [[-1, 0], [e, 0], [e + lean, H], [-1, H]];

  return `polygon(${points.map(([px, py]) => `${flip(px).toFixed(1)}px ${py}px`).join(',')})`;
}

/*
 * The pixel shapes: when, 0 to 1, each block of a grid of `columns` by `rows`
 * turns. Covering, a block is covered once the wipe has passed its threshold;
 * revealing, it is uncovered once the wipe has passed it. A little of each
 * block's own noise goes into it, so the edge comes out crunchy rather than a
 * stair-stepped curve.
 *
 * `geo` adds `cell`, the block size in px, to the smooth shapes' { width,
 * height, x, y, direction }.
 */
const JITTER = 0.12;

export function pixelThresholds(shape, phase, geo, columns, rows, seed) {
  const thresholds = new Float32Array(columns * rows);
  const base = baseShape(shape);
  const cx = (phase === 'cover' && base === 'iris' ? geo.x : geo.width / 2) / geo.cell;
  const cy = (phase === 'cover' && base === 'iris' ? geo.y : geo.height / 2) / geo.cell;
  const salt = phase === 'cover' ? 3 : 5;

  let reach = 1;
  if (base === 'iris') reach = Math.hypot(Math.max(cx, columns - cx), Math.max(cy, rows - cy));
  if (base === 'diamond') reach = columns / 2 + rows / 2;
  if (base === 'angled') reach = columns + rows * SLANT;

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const noise = blockNoise(seed, column, row, salt);
      let t;

      if (base === 'noise') {
        t = noise;
      } else {
        const mx = column + 0.5;
        const my = row + 0.5;

        if (base === 'iris') t = Math.hypot(mx - cx, my - cy) / reach;
        else if (base === 'diamond') t = (Math.abs(mx - cx) + Math.abs(my - cy)) / reach;
        else if (base === 'angled') {
          const fromSide = geo.direction > 0 ? columns - mx : mx;
          t = (fromSide + my * SLANT) / reach;
        } else {
          // Blinds: each row from its own side, every other row from the
          // other, and each row a little behind the one above.
          const along = mx / columns;
          const fromSide = row % 2 === 0 ? along : 1 - along;
          t = fromSide * 0.8 + (row / Math.max(1, rows - 1)) * 0.2;
        }

        t = t * (1 - JITTER) + noise * JITTER;
      }

      thresholds[row * columns + column] = Math.min(1, Math.max(0, t));
    }
  }

  return thresholds;
}

/*
 * The covered blocks at `progress` as a clip-path: runs along each row, so a
 * full screen is a few hundred rectangles rather than thousands. 'none' when
 * every block is covered, and an empty inset when none is.
 */
export function pixelClip(thresholds, phase, progress, columns, rows, cell) {
  const p = Math.round(Math.max(0, Math.min(1, progress)) * PIXEL_STEPS) / PIXEL_STEPS;
  const covered = (t) => (phase === 'cover' ? p > 0 && t <= p : p < 1 && (p === 0 || t > p));
  let d = '';
  let all = true;

  for (let row = 0; row < rows; row += 1) {
    let start = -1;

    for (let column = 0; column <= columns; column += 1) {
      const on = column < columns && covered(thresholds[row * columns + column]);

      if (column < columns && !on) all = false;

      if (on && start < 0) start = column;
      if (!on && start >= 0) {
        d += `M${start * cell} ${row * cell}h${(column - start) * cell}v${cell}h${(start - column) * cell}z`;
        start = -1;
      }
    }
  }

  if (all) return 'none';
  if (!d) return 'inset(50%)';
  return `path("${d}")`;
}

export const pixelStep = (progress) => Math.round(Math.max(0, Math.min(1, progress)) * PIXEL_STEPS);
