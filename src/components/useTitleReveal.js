import { useEffect } from 'react';
import { isLite } from './liteMode';
import { INTRO, homeIntroPlaying, introElapsed } from './homeIntro';
import { TITLE_TOP_UNTIL } from './useSkyBlob';

/*
 * The size of one block of the reveal, in the title's ems - small, about
 * 14px at full size, so it reads as fine pixels filling in - and how far past
 * the title's box the grid reaches, also in ems, so the shapes' drift is never
 * cut off square at its edge.
 */
const BLOCK_EM = 0.1;
const MARGIN_EM = 0.4;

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
 * A mask on each of the two, written each frame as a tiny SVG of the blocks so
 * far, until the last is in and the masks come off. The stylesheet holds the
 * title out of sight until the first one is on (data-intro-live). Lite mode
 * fades the title in the stylesheet instead.
 */
export default function useTitleReveal({ playheadRef, lockupRef, markBoxRef, typedRef }) {
  useEffect(() => {
    if (isLite || !homeIntroPlaying()) return undefined;

    /* Each block's time, made up as it is first asked for. */
    const times = new Map();
    let frame = 0;

    const timeOf = (column, row, columns) => {
      const key = row * 4096 + column;
      let time = times.get(key);

      if (time === undefined) {
        const along = columns > 1 ? column / (columns - 1) : 0;

        time = INTRO.revealFrom + (INTRO.revealTo - INTRO.revealFrom) * (0.7 * Math.random() + 0.3 * along);
        times.set(key, time);
      }

      return time;
    };

    const goLive = () => {
      const lockup = lockupRef.current;

      if (lockup && !('introLive' in lockup.dataset)) lockup.dataset.introLive = '';
    };

    const finish = () => {
      [markBoxRef.current, typedRef.current].forEach((element) => {
        if (element) setMask(element, '', '', '');
      });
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
      const scale = lockupRect.width / lockup.offsetWidth || 1;
      const em = Number.parseFloat(window.getComputedStyle(lockup).fontSize) * scale;
      const block = em * BLOCK_EM;
      const margin = em * MARGIN_EM;
      /* The grid over the two together, on screen. */
      const left = Math.min(markRect.left, typedRect.left) - margin;
      const top = Math.min(markRect.top, typedRect.top) - margin;
      const columns = Math.ceil((Math.max(markRect.right, typedRect.right) + margin - left) / block);
      const rows = Math.ceil((Math.max(markRect.bottom, typedRect.bottom) + margin - top) / block);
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

      setMask(markBox, mask, size, at(markRect));
      setMask(typed, mask, size, at(typedRect));
      goLive();
    };

    frame = requestAnimationFrame(tick);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      finish();
    };
  }, [playheadRef, lockupRef, markBoxRef, typedRef]);
}
