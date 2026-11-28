import { useEffect } from 'react';
import { isLite } from './liteMode';
import {
  TRAIL_BLOCK,
  TRAIL_MIN_RADIUS,
  TRAIL_RADIUS,
  clamp01,
  createPixelTrail,
  smoothstep,
} from './pixelTrail';
import createBlobSim from './blobSim';
import { INTRO, homeIntroPlaying, introElapsed } from './homeIntro';

/* Past this much of the playhead the title is on its way into the zoom, and
   the trail leaves it be: what is left of it goes out, and no more is laid. */
export const TITLE_PIXELS_UNTIL = 0.03;

/* How far past the title the title's grid reaches, in blocks, so the mark's
   float and the trail's edge are not cut off square at the lockup's box. */
const TITLE_PIXELS_MARGIN = 2;

/*
 * What the pointer feeds into the blob behind the title - see blobSim. Both come
 * from how fast the stroke is going, as the share of its full reach the trail has
 * given it (see createPixelTrail).
 *
 *   SKY_PIXEL        the size of one canvas pixel, in px, and so of the grain
 *   SKY_MIN_STRENGTH how much of the trail's reach a stroke needs before it pushes
 *                    the fluid about at all. Below it the blob only follows the
 *                    pointer, thin and calm
 */
const SKY_PIXEL = 2;
const SKY_MIN_STRENGTH = 0.5;

const svgMask = (body, columns, rows) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${columns} ${rows}' ` +
      `preserveAspectRatio='none' shape-rendering='crispEdges'>${body}</svg>`,
  )}")`;

const setMask = (element, mask, size, position) => {
  const { style } = element;

  style.maskImage = mask;
  style.webkitMaskImage = mask;
  style.maskSize = size;
  style.webkitMaskSize = size;
  style.maskPosition = position;
  style.webkitMaskPosition = position;
};

const clearMask = (element) => setMask(element, '', '', '');

/* A face's measurements at 100px: its cap height, and the top and bottom of
   its em box from the baseline. */
const faceMetrics = (font) => {
  const context = document.createElement('canvas').getContext('2d');

  context.font = `${font.weight} 100px ${font.family}`;

  const capital = context.measureText('H');

  return {
    cap: capital.actualBoundingBoxAscent,
    ascent: capital.fontBoundingBoxAscent,
    descent: capital.fontBoundingBoxDescent,
    context,
  };
};

/*
 * The scene 5 trail, over scene one: where the pointer has been, the
 * Montserrat phrase and the vector mark give way, block by block, to the
 * phrase in Argent Pixel CF and the mark as pixel art, and the sky behind
 * them to a liquid blob.
 *
 * One grid, laid from the stage's corner in TRAIL_BLOCK squares, decides it
 * all, so a block of static and a block of the title meet edge to edge.
 *
 * The title. Both faces are on the page the whole time - the real lockup,
 * and over it the pixel one - and each frame the trail is alive the blocks
 * over the title are written out twice, as two tiny SVG masks: the blocks on
 * the pixel layer, and everything but the blocks on the real mark and
 * phrase. Each block is the same opacity in both, so where one face
 * fades out the other fades in. The pixel phrase is set a letter at a time
 * over the Montserrat one - the same cap height, each letter centred on its
 * twin - so the swap reads as the same word changing face, not a second word
 * underneath.
 *
 * The sky. A canvas over the stars, screened, so it only brightens, with a fluid
 * simulation on it that the pointer feeds along its whole path - see blobSim. The
 * title follows the blob too: a block of it is pixel wherever the blob shows
 * over it in any colour - see coverFrom.
 *
 * Nothing runs while the pointer is still: the loop stops with the last of
 * the trail and the blob, and with it the masks come off, the pixel layer
 * is hidden and the static cleared. Off for touch, and for anyone who has asked for less
 * motion.
 *
 * The opening. While the home page's opening plays - see homeIntro.js - the
 * same masks bring the title in: each block shows nothing, then the pixel
 * face, then the real one, at times of its own. That part runs on touch too.
 */
export default function useTitlePixels({
  playheadRef,
  lockupRef,
  markBoxRef,
  typedRef,
  overlayRef,
  pixelMarkRef,
  pixelTextRef,
  staticRef,
}) {
  useEffect(() => {
    // Lite mode renders none of the pixel layers - see liteMode.js.
    if (isLite) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const pointing = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    /* Each title block's times in the opening, made up as they are first
       asked for: when its pixel face appears, and when the real one takes
       over from it. */
    let intro = homeIntroPlaying() ? new Map() : null;

    if (!pointing && !intro) return undefined;

    const trail = createPixelTrail();
    let faces = null;
    let frame = 0;
    let showing = false;
    let blob = null;
    let blobTried = false;
    /* The pointer's path since the last frame. */
    let path = null;
    let lastMove = null;

    const parts = () => {
      const lockup = lockupRef.current;
      const markBox = markBoxRef.current;
      const typed = typedRef.current;
      const overlay = overlayRef.current;

      return lockup && markBox && typed && overlay ? { lockup, markBox, typed, overlay } : null;
    };

    /* The stylesheet keeps the real title out of sight during the opening
       until this hook has it masked - or has let it go. */
    const goLive = (lockup) => {
      if (!('introLive' in lockup.dataset)) lockup.dataset.introLive = '';
    };

    const hideTitle = () => {
      const found = parts();

      showing = false;
      if (!found) return;

      goLive(found.lockup);
      clearMask(found.markBox);
      clearMask(found.typed);
      clearMask(found.overlay);
      delete found.overlay.dataset.showing;
    };

    const clearSky = () => {
      path = null;
      if (blob) blob.clear();
    };

    /* Puts each pixel letter over the middle of its Montserrat twin, on the
       same baseline, at the size that gives it the same cap height. */
    const setLetters = (typed) => {
      const text = pixelTextRef.current;
      const letters = typed.querySelectorAll('[data-letter]');

      if (!text || letters.length === 0) return;

      if (!faces) {
        const montserrat = faceMetrics({ weight: 700, family: 'Montserrat' });
        const argent = faceMetrics({ weight: 400, family: 'argent-pixel-cf' });

        faces = { montserrat, argent, ratio: montserrat.cap / argent.cap || 1 };
      }

      const measured = faces;

      /* Measured before the faces had arrived, the numbers are a fallback's:
         used for now, and taken again next time. */
      if (!document.fonts.check('700 16px Montserrat') || !document.fonts.check('400 16px argent-pixel-cf')) {
        faces = null;
      }

      const fontSize = Number.parseFloat(window.getComputedStyle(typed).fontSize);
      const size = fontSize * measured.ratio;
      const { montserrat, argent } = measured;
      const glyphs = [...text.children];
      const gradient = `${typed.offsetWidth}px ${typed.offsetHeight}px`;
      /* Every letter is padded alike, and its box is one line tall. */
      const letterStyle = window.getComputedStyle(letters[0]);
      const padY = Number.parseFloat(letterStyle.paddingTop) || 0;
      const leading = Number.parseFloat(letterStyle.lineHeight) || fontSize * 1.25;
      /* Montserrat's baseline inside a letter's box: half the leading, then
         the ascent. */
      const ascentPx = (montserrat.ascent * fontSize) / 100;
      const descentPx = (montserrat.descent * fontSize) / 100;
      const drop = padY + (leading - ascentPx - descentPx) / 2 + ascentPx;

      argent.context.font = `400 ${size}px argent-pixel-cf`;

      glyphs.forEach((glyph, index) => {
        const letter = letters[index];

        if (!letter) return;

        /* From layout, in the title's own px, so neither the zoom's scale nor
           a letter's lean - which the glyph takes on separately - moves it. */
        const baseline = letter.offsetTop + drop;
        const middle = letter.offsetLeft + letter.offsetWidth / 2;
        const width = argent.context.measureText(glyph.textContent).width;
        /* line-height 1: the em box's top sits half the leading above the
           ascent. */
        const ascent = (argent.ascent * size) / 100;
        const descent = (argent.descent * size) / 100;
        const top = baseline - ascent - (size - ascent - descent) / 2;
        const left = middle - width / 2;
        const { style } = glyph;

        style.fontSize = `${size}px`;
        style.transform = `translate(${left}px, ${top}px)`;
        style.backgroundSize = gradient;
        style.backgroundPosition = `${-left}px ${-top}px`;
      });
    };

    /*
     * Which of the title's blocks are pixel: those the sky's blob is showing
     * over at all, in any of its colours from the coolest blue up, so the title
     * changes face exactly where the blob is. Read off the canvas the blob was
     * just drawn on - its blocks are a whole fraction of the title's and laid
     * from the same corner. Where there is no blob (no WebGL2), the trail
     * stands in: any block whose middle it covers.
     */
    const coverFrom = (grid, lives, skyReady) => (first, top, columns, rows) => {
      const found = new Uint8Array(columns * rows);

      if (skyReady) {
        const per = Math.max(1, Math.round(TRAIL_BLOCK / (blob.block * SKY_PIXEL)));
        const sky = blob.shown(first * per, top * per, columns * per, rows * per);
        const skyColumns = columns * per;

        for (let index = 0; index < sky.length; index += 1) {
          if (sky[index]) {
            const column = Math.floor((index % skyColumns) / per);
            const row = Math.floor(Math.floor(index / skyColumns) / per);

            found[row * columns + column] = 1;
          }
        }

        return found;
      }

      if (!lives) return found;

      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          found[row * columns + column] = lives[(row + top) * grid.columns + column + first] > 0 ? 1 : 0;
        }
      }

      return found;
    };

    const introTimes = (column, row) => {
      const key = row * 4096 + column;
      let times = intro.get(key);

      if (!times) {
        times = {
          appear: INTRO.pixelFrom + Math.random() * (INTRO.pixelTo - INTRO.pixelFrom),
          resolve: INTRO.resolveFrom + Math.random() * (INTRO.resolveTo - INTRO.resolveFrom),
        };
        intro.set(key, times);
      }

      return times;
    };

    /* One row of an SVG path per run of set blocks. */
    const runsOf = (set, columns, rows) => {
      let d = '';

      for (let row = 0; row < rows; row += 1) {
        let run = -1;

        for (let column = 0; column <= columns; column += 1) {
          const on = column < columns && set[row * columns + column];

          if (on && run < 0) run = column;

          if (!on && run >= 0) {
            d += `M${run} ${row}h${column - run}v1h${run - column}z`;
            run = -1;
          }
        }
      }

      return d;
    };

    /*
     * `cover` is where the pointer has the title pixel. `opening` is how far
     * into the opening we are, or null outside it: there, a block is pixel
     * between its two times and the real face is held back until the second.
     */
    const drawTitle = (found, grid, cover, opening) => {
      const { lockup, markBox, typed, overlay } = found;
      const lockupRect = lockup.getBoundingClientRect();
      const markRect = markBox.getBoundingClientRect();
      const typedRect = typed.getBoundingClientRect();
      const margin = TRAIL_BLOCK * TITLE_PIXELS_MARGIN;

      /* The title's share of the stage's grid, in whole blocks. */
      const first = Math.max(0, Math.floor((Math.min(markRect.left, typedRect.left) - margin - grid.rect.left) / TRAIL_BLOCK));
      const top = Math.max(0, Math.floor((Math.min(markRect.top, typedRect.top) - margin - grid.rect.top) / TRAIL_BLOCK));
      const last = Math.min(
        grid.columns,
        Math.ceil((Math.max(markRect.right, typedRect.right) + margin - grid.rect.left) / TRAIL_BLOCK),
      );
      const bottom = Math.min(
        grid.rows,
        Math.ceil((Math.max(markRect.bottom, typedRect.bottom) + margin - grid.rect.top) / TRAIL_BLOCK),
      );
      const columns = last - first;
      const rows = bottom - top;

      if (columns <= 0 || rows <= 0) return false;

      const covered = cover(first, top, columns, rows);
      let shown = covered;
      let hidden = covered;

      if (opening !== null) {
        shown = new Uint8Array(covered);
        hidden = new Uint8Array(covered);

        for (let row = 0; row < rows; row += 1) {
          for (let column = 0; column < columns; column += 1) {
            const { appear, resolve } = introTimes(column + first, row + top);
            const index = row * columns + column;

            if (opening < resolve) {
              hidden[index] = 1;
              if (opening >= appear) shown[index] = 1;
            }
          }
        }
      }

      const blocksPath = runsOf(shown, columns, rows);
      const holesPath = runsOf(hidden, columns, rows);

      if (!blocksPath && !holesPath) return false;

      const blocks = blocksPath ? `<path fill='white' d='${blocksPath}'/>` : '';
      const holes = holesPath ? `<path fill='black' d='${holesPath}'/>` : '';

      const area = {
        left: grid.rect.left + first * TRAIL_BLOCK,
        top: grid.rect.top + top * TRAIL_BLOCK,
        width: columns * TRAIL_BLOCK,
        height: rows * TRAIL_BLOCK,
      };

      /* The lockup is scaled a touch by the time the zoom has started; the
         masks are in its own px, so the screen's are brought back to them. */
      const scale = lockupRect.width / lockup.offsetWidth || 1;
      const size = `${area.width / scale}px ${area.height / scale}px`;
      const at = (rect) => `${(area.left - rect.left) / scale}px ${(area.top - rect.top) / scale}px`;
      const unmask = svgMask(`<rect width='${columns}' height='${rows}' fill='white'/>${holes}`, columns, rows);

      setMask(markBox, unmask, size, at(markRect));
      setMask(typed, unmask, size, at(typedRect));

      /* The pixel layer is laid over the area itself, and its two faces put
         where the real ones are. */
      const { style } = overlay;

      style.left = `${(area.left - lockupRect.left) / scale}px`;
      style.top = `${(area.top - lockupRect.top) / scale}px`;
      style.width = `${area.width / scale}px`;
      style.height = `${area.height / scale}px`;
      setMask(overlay, svgMask(blocks, columns, rows), '100% 100%', '0 0');

      const place = (element, rect, box) => {
        if (!element) return;

        element.style.left = `${(rect.left - area.left) / scale}px`;
        element.style.top = `${(rect.top - area.top) / scale}px`;
        element.style.width = `${box.offsetWidth}px`;
        element.style.height = `${box.offsetHeight}px`;
      };

      place(pixelMarkRef.current, markRect, markBox);
      place(pixelTextRef.current, typedRect, typed);
      setLetters(typed);

      overlay.dataset.showing = '';
      goLive(lockup);

      return true;
    };

    const tick = (now) => {
      frame = 0;

      const found = parts();
      const canvas = staticRef.current;
      const alive = trail.prune(now);
      let opening = null;

      if (intro) {
        opening = introElapsed(now);

        /* Over: every block has turned real, and is left to the pointer. */
        if (opening >= INTRO.resolveTo) {
          intro = null;
          opening = null;
        }
      }

      if (!found || !canvas || (opening === null && !alive && !path && !(blob && blob.active(now)))) {
        if (showing) hideTitle();
        clearSky();
        return;
      }

      frame = requestAnimationFrame(tick);

      /* Not until the pointer first moves, so that a page nobody touches sets
         nothing up on the GPU. */
      if (!blobTried && path) {
        blobTried = true;
        blob = createBlobSim(canvas);
      }

      const rect = canvas.getBoundingClientRect();
      const skyReady = Boolean(blob && blob.resize(rect.width, rect.height, SKY_PIXEL));

      if (skyReady) {
        if (path) {
          blob.feed(
            {
              ...path,
              fromX: path.fromX - rect.left,
              fromY: path.fromY - rect.top,
              toX: path.toX - rect.left,
              toY: path.toY - rect.top,
            },
            now,
          );
        }

        blob.advance(now);
        blob.render(now);
      }

      path = null;

      const grid = {
        rect,
        columns: Math.ceil(rect.width / TRAIL_BLOCK),
        rows: Math.ceil(rect.height / TRAIL_BLOCK),
      };
      const lives = alive ? trail.coverage(grid.rect, grid.columns, grid.rows, now) : null;
      /* Once the zoom is under way the title is left to it, whatever the blob
         is still doing in the sky. */
      const titleOpen = playheadRef.current <= TITLE_PIXELS_UNTIL;

      if (
        titleOpen &&
        (skyReady || lives || opening !== null) &&
        drawTitle(found, grid, coverFrom(grid, lives, skyReady), opening)
      ) {
        showing = true;
      } else if (showing) hideTitle();
    };

    /* The pointer has gone, or the title has: the next stroke starts afresh,
       and what is already in the blob finishes on its own. */
    const lift = () => {
      trail.lift();
      lastMove = null;
    };

    /* Adds this move to the path the next frame feeds in, however many moves the
       mouse reports in a frame. */
    const extendPath = (x, y, now, reach) => {
      const previous = lastMove;

      lastMove = { x, y, t: now };

      if (!previous || now <= previous.t || now - previous.t > 150) return;

      const strength = clamp01((reach - TRAIL_MIN_RADIUS) / (TRAIL_RADIUS - TRAIL_MIN_RADIUS));
      const power = smoothstep((strength - SKY_MIN_STRENGTH) / (1 - SKY_MIN_STRENGTH));

      path = {
        fromX: path ? path.fromX : previous.x,
        fromY: path ? path.fromY : previous.y,
        toX: x,
        toY: y,
        elapsed: (path ? path.elapsed : 0) + now - previous.t,
        body: strength,
        power,
      };
    };

    const onMove = (event) => {
      if (playheadRef.current > TITLE_PIXELS_UNTIL) {
        lift();
        return;
      }

      const now = performance.now();
      const reach = trail.add(event.clientX, event.clientY, now);

      extendPath(event.clientX, event.clientY, now, reach);

      if (!frame) frame = requestAnimationFrame(tick);
    };

    const onLeave = () => lift();

    if (pointing) {
      window.addEventListener('mousemove', onMove, { passive: true });
      document.addEventListener('mouseleave', onLeave);
    }

    if (intro) frame = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      if (frame) cancelAnimationFrame(frame);
      hideTitle();
      clearSky();
    };
  }, [playheadRef, lockupRef, markBoxRef, typedRef, overlayRef, pixelMarkRef, pixelTextRef, staticRef]);
}
