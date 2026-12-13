import { useEffect } from 'react';
import { isLite } from './liteMode';
import { INTRO, homeIntroPlaying, introElapsed } from './homeIntro';
import { TITLE_TOP_UNTIL } from './useSkyBlob';

/*
 * The size of one block of the reveal, in the title's ems - small, about
 * 14px at full size, so it reads as fine pixels filling in - and how far past
 * the title's ink the grid reaches, also in ems, so the shapes' drift and the
 * cursor's push are never cut off square at its edge.
 *
 * SWEEP is how much of a block's time comes from how far along it is, left to
 * right, against chance: near 1 a clean wipe, near 0 a scatter.
 */
const BLOCK_EM = 0.1;
const MARGIN_EM = 0.6;
const SWEEP = 0.75;

const svgMask = (body, columns, rows) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${columns} ${rows}' ` +
      `preserveAspectRatio='none' shape-rendering='crispEdges'>${body}</svg>`,
  )}")`;

const SVG_NS = 'http://www.w3.org/2000/svg';
let maskCount = 0;

const setMask = (element, mask, size, position) => {
  const { style } = element;

  style.maskImage = mask;
  style.webkitMaskImage = mask;
  style.maskSize = size;
  style.webkitMaskSize = size;
  style.maskPosition = position;
  style.webkitMaskPosition = position;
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
 * The title arriving in the home page's opening - see homeIntro.js: the mark
 * and the name come in a block at a time, small square blocks laid over the
 * pair and switched on at times of their own, a little sooner on the left, so
 * it reads as the title being put together out of pixels.
 *
 * The name takes a CSS mask, written each frame as a tiny SVG of the blocks so
 * far. The mark takes the same blocks as an SVG <mask> on the group around its
 * shapes, in its own units: a CSS mask on its box lets through whatever floats
 * out of the box, since the floats are layers of their own. Both come off once
 * the last block is in. The stylesheet holds the
 * title out of sight until the first one is on (data-intro-live). Lite mode
 * fades the title in the stylesheet instead.
 */
export default function useTitleReveal({ playheadRef, lockupRef, markBoxRef, typedRef }) {
  useEffect(() => {
    if (isLite || !homeIntroPlaying()) return undefined;

    /* Each block's time, made up as it is first asked for. */
    const times = new Map();
    let frame = 0;
    /* The grid, laid once from where everything is on the first frame and
       held to the lockup after that, so the blocks never slide about under the
       shapes as they drift. In the lockup's own px. */
    let grid = null;
    /* The mark's own mask, made on the first frame. */
    let markMask = null;

    const makeMarkMask = (markBox) => {
      const svg = markBox.querySelector('svg');
      const group = svg && svg.querySelector('[data-reveal]');

      if (!group) return null;

      maskCount += 1;
      const id = `title-reveal-${maskCount}`;
      const mask = document.createElementNS(SVG_NS, 'mask');
      const path = document.createElementNS(SVG_NS, 'path');

      mask.setAttribute('id', id);
      mask.setAttribute('maskUnits', 'userSpaceOnUse');
      path.setAttribute('fill', 'white');
      path.setAttribute('shape-rendering', 'crispEdges');
      mask.appendChild(path);
      svg.insertBefore(mask, svg.firstChild);
      group.setAttribute('mask', `url(#${id})`);

      return { svg, group, mask, path };
    };

    const timeOf = (column, row, columns) => {
      const key = row * 4096 + column;
      let time = times.get(key);

      if (time === undefined) {
        const along = columns > 1 ? column / (columns - 1) : 0;

        time = INTRO.revealFrom + (INTRO.revealTo - INTRO.revealFrom) * ((1 - SWEEP) * Math.random() + SWEEP * along);
        times.set(key, time);
      }

      return time;
    };

    const goLive = () => {
      const lockup = lockupRef.current;

      if (lockup && !('introLive' in lockup.dataset)) lockup.dataset.introLive = '';
    };

    /* "at Berkeley", out of the typed box's flow just below it. */
    const subsOf = (typed) => [...typed.querySelectorAll('[data-title-sub]')];

    const finish = () => {
      if (typedRef.current) {
        setMask(typedRef.current, '', '', '');
        subsOf(typedRef.current).forEach((sub) => setMask(sub, '', '', ''));
      }
      if (markMask) {
        markMask.group.removeAttribute('mask');
        markMask.mask.remove();
        markMask = null;
      }
      goLive();
    };

    const tick = (now) => {
      frame = 0;

      const lockup = lockupRef.current;
      const markBox = markBoxRef.current;
      const typed = typedRef.current;
      const elapsed = introElapsed(now);

      /* All in, or the page has moved on to the zoom: the title as it is. */
      if (!lockup || !markBox || !typed || elapsed >= INTRO.revealTo || playheadRef.current > TITLE_TOP_UNTIL) {
        finish();
        return;
      }

      frame = requestAnimationFrame(tick);

      const lockupRect = lockup.getBoundingClientRect();
      const markRect = markBox.getBoundingClientRect();
      const typedRect = typed.getBoundingClientRect();
      const subs = subsOf(typed);
      const subRects = subs.map((sub) => sub.getBoundingClientRect());
      const scale = lockupRect.width / lockup.offsetWidth || 1;
      const em = Number.parseFloat(window.getComputedStyle(lockup).fontSize) * scale;
      const block = em * BLOCK_EM;

      if (!grid) {
        /* Over everything drawn: the two boxes, and the mark's shapes, which
           drift past the edges of theirs. */
        const rects = [
          markRect,
          typedRect,
          ...[...markBox.querySelectorAll('[data-part]')].map((part) => part.getBoundingClientRect()),
          ...subRects,
        ];
        const margin = em * MARGIN_EM;
        const gridLeft = Math.min(...rects.map((rect) => rect.left)) - margin;
        const gridTop = Math.min(...rects.map((rect) => rect.top)) - margin;

        grid = {
          x: (gridLeft - lockupRect.left) / scale,
          y: (gridTop - lockupRect.top) / scale,
          columns: Math.ceil((Math.max(...rects.map((rect) => rect.right)) + margin - gridLeft) / block),
          rows: Math.ceil((Math.max(...rects.map((rect) => rect.bottom)) + margin - gridTop) / block),
        };
      }

      const { columns, rows } = grid;
      const left = lockupRect.left + grid.x * scale;
      const top = lockupRect.top + grid.y * scale;
      const set = new Uint8Array(columns * rows);

      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          if (elapsed >= timeOf(column, row, columns)) set[row * columns + column] = 1;
        }
      }

      const d = runsOf(set, columns, rows);
      const mask = svgMask(d ? `<path fill='white' d='${d}'/>` : '', columns, rows);
      /* In each element's own px: the lockup may be scaled a touch. */
      const size = `${(columns * block) / scale}px ${(rows * block) / scale}px`;
      const at = (rect) => `${(left - rect.left) / scale}px ${(top - rect.top) / scale}px`;

      setMask(typed, mask, size, at(typedRect));
      /* The subline takes the same grid as a mask of its own: the typed box's
         mask does not reliably reach a positioned child hanging out below it,
         which let the part of it outside the box show before its blocks. */
      subs.forEach((sub, index) => setMask(sub, mask, size, at(subRects[index])));

      if (!markMask) markMask = makeMarkMask(markBox);

      if (markMask) {
        /* The same grid in the mark's viewBox units, which its box is drawn
           to exactly. */
        const svgRect = markMask.svg.getBoundingClientRect();
        const units = markMask.svg.viewBox.baseVal.width / (svgRect.width || 1);
        const x = (left - svgRect.left) * units;
        const y = (top - svgRect.top) * units;
        const step = block * units;

        markMask.mask.setAttribute('x', x);
        markMask.mask.setAttribute('y', y);
        markMask.mask.setAttribute('width', columns * step);
        markMask.mask.setAttribute('height', rows * step);
        markMask.path.setAttribute('transform', `translate(${x} ${y}) scale(${step})`);
        markMask.path.setAttribute('d', d);
      }

      goLive();
    };

    frame = requestAnimationFrame(tick);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      finish();
    };
  }, [playheadRef, lockupRef, markBoxRef, typedRef]);
}
