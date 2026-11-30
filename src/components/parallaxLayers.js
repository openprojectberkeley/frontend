import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import { isLite } from './liteMode';

/*
 * The site's layered photos - the Board page's team carousel and the About
 * page's cover - are each a stack of cut-outs, layer1 the background and each
 * higher layer in front of the one before, that drift apart as the mouse
 * moves over them.
 *
 * That is for a machine that can afford it and a reader who wants it. Lite
 * mode (see liteMode) and reduced motion get the flat photo instead: one
 * image, the original the layers were cut from, framed the same.
 */

// How far the back layer moves, as a share of the front one's travel; the
// layers between spread evenly. PARALLAX_EASE is how much of the way to the
// cursor the layers close each frame.
const PARALLAX_BACK = 0.15;
const PARALLAX_EASE = 0.08;

/* Whether to show the flat photo rather than the layers - see above. */
export function useFlatPhoto() {
  const reducedMotion = useReducedMotion();
  return isLite || Boolean(reducedMotion);
}

/*
 * A layer's --depth, for layer `depth` (0 the background) of `count`: from
 * PARALLAX_BACK at the back up to 1 at the front. A photo with one layer, or
 * the flat photo, holds still.
 */
export const layerDepth = (depth, count) =>
  count > 1 ? PARALLAX_BACK + (1 - PARALLAX_BACK) * (depth / (count - 1)) : 0;

/*
 * A photo - a layer, or a flat photo - as an <img>'s { src, srcSet }, for
 * `key`, its key in `files`, a require.context that also holds the smaller
 * copies beside it and their folder's variants.json: <name>-<width>w.<ext>,
 * for phones, and the full size's own width - see
 * scripts/generate-photo-variants.js. A photo without them gets the full size
 * alone, srcSet undefined.
 *
 * Every copy is the one photo at one scale, so whichever the browser picks,
 * a photo's layers still line up, and the flat photo is framed as they are:
 * they are sized by the frame, not by their pixels.
 */
export function photoSource(files, key) {
  const keys = files.keys();
  const src = files(key);
  const slash = key.lastIndexOf('/');
  const name = key.slice(slash + 1);
  const infoKey = `${key.slice(0, slash)}/variants.json`;
  const info = keys.includes(infoKey) ? files(infoKey)[name] : null;
  const smaller = (info?.widths ?? [])
    .map((width) => [key.replace(/(\.\w+)$/, `-${width}w$1`), width])
    .filter(([variant]) => keys.includes(variant));

  return {
    src,
    srcSet: smaller.length
      ? [...smaller.map(([variant, width]) => `${files(variant)} ${width}w`), `${src} ${info.width}w`].join(', ')
      : undefined,
  };
}

/*
 * A photo's layers, back to front, as photoSources, from `files`, a
 * require.context over the photo's folder - or over a tree of them, `folder`
 * the start of the keys wanted, as './fall2026/'.
 */
export function layerSources(files, folder = './') {
  const number = (key) => Number(key.match(/layer(\d+)\.webp$/)[1]);

  return files
    .keys()
    .filter((key) => key.startsWith(folder) && /\/layer\d+\.webp$/.test(key))
    .sort((a, b) => number(a) - number(b))
    .map((key) => photoSource(files, key));
}

/*
 * Where a frame's centre sits from the window's, -1 with it a frame below the
 * window to 1 with it gone off the top, for the frame's top `top` from the
 * window's top and its height `height`.
 */
const scrollPosition = (top, height) => {
  const half = window.innerHeight / 2;
  const raw = (half - (top + height / 2)) / (half + height / 2);
  return Math.max(-1, Math.min(1, raw));
};

/*
 * The --parallax-scroll (see useParallax) a frame `height` tall, `pageTop`
 * from the top of the page, has reached as its top edge leaves the window -
 * the most any layer has sunk while that edge is still in sight.
 */
export const scrollAtTopExit = (pageTop, height) =>
  Math.max(0, scrollPosition(0, height) - scrollPosition(pageTop, height));

/*
 * Follows the mouse over the frame and eases the layers toward it, writing
 * the offset to the frame as --parallax-x / --parallax-y (-1 to 1) so the
 * layers move without re-rendering. Leaving the frame eases them home. Touch,
 * and a disabled one (the flat photo), hold still.
 *
 * And follows the page's scroll, as --parallax-scroll: how far the frame has
 * travelled up the window since the top of the page, 0 there and growing
 * as it goes up - by 1 for the frame going from centred in the window to off
 * its top. The stylesheets let the layers behind lag against it, sinking
 * the background most and the front layer not at all, so they seem to sit
 * further back than the cut-outs in front, which stay put on the frame.
 *
 * Counted from the top of the page, so the layers line up there as the
 * photo was cut, and only ever sink: the cut-outs, which run off the photo's
 * bottom edge but never its top, would lift that edge into view if they
 * rose. Only the background reaches the top, and the stylesheets give it the
 * room above to sink into. --parallax-live (1) says the scroll is being
 * followed at all, which the flat photo's is not.
 */
export function useParallax(frameRef, disabled) {
  const target = useRef({ x: 0, y: 0 });
  const current = useRef({ x: 0, y: 0 });
  const frame = useRef(null);

  useEffect(() => () => {
    if (frame.current !== null) window.cancelAnimationFrame(frame.current);
  }, []);

  useEffect(() => {
    const el = frameRef.current;
    if (disabled || !el) return undefined;

    let pending = null;
    let last = null;

    const update = () => {
      pending = null;
      const rect = el.getBoundingClientRect();
      const now = scrollPosition(rect.top, rect.height);
      const fromTop = scrollPosition(rect.top + window.scrollY, rect.height);
      const value = Math.max(0, now - fromTop).toFixed(4);

      // Off the window it stops changing: no need to keep restyling it.
      if (value === last) return;
      last = value;
      el.style.setProperty('--parallax-scroll', value);
    };

    const schedule = () => {
      if (pending === null) pending = window.requestAnimationFrame(update);
    };

    el.style.setProperty('--parallax-live', '1');
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);

    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (pending !== null) window.cancelAnimationFrame(pending);
      el.style.removeProperty('--parallax-scroll');
      el.style.removeProperty('--parallax-live');
    };
  }, [frameRef, disabled]);

  const tick = () => {
    const el = frameRef.current;
    const c = current.current;
    const t = target.current;

    c.x += (t.x - c.x) * PARALLAX_EASE;
    c.y += (t.y - c.y) * PARALLAX_EASE;

    const settled = Math.abs(t.x - c.x) < 0.001 && Math.abs(t.y - c.y) < 0.001;
    if (settled) {
      c.x = t.x;
      c.y = t.y;
    }

    if (el) {
      el.style.setProperty('--parallax-x', c.x.toFixed(4));
      el.style.setProperty('--parallax-y', c.y.toFixed(4));
    }

    frame.current = settled ? null : window.requestAnimationFrame(tick);
  };

  const aim = (x, y) => {
    target.current = { x, y };
    if (frame.current === null) frame.current = window.requestAnimationFrame(tick);
  };

  const onPointerMove = (event) => {
    if (disabled || event.pointerType !== 'mouse' || !frameRef.current) return;
    const rect = frameRef.current.getBoundingClientRect();
    const clamp = (value) => Math.max(-1, Math.min(1, value));
    aim(
      clamp(((event.clientX - rect.left) / rect.width) * 2 - 1),
      clamp(((event.clientY - rect.top) / rect.height) * 2 - 1),
    );
  };

  const onPointerLeave = () => {
    if (!disabled) aim(0, 0);
  };

  return { onPointerMove, onPointerLeave };
}
