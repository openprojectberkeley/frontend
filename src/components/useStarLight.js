import { useEffect } from 'react';
import { isLite } from './liteMode';

/*
 * The cursor as a lamp over the mission panel's star.
 *
 * The star's shadow falls away from the cursor - the further the cursor is
 * from the star, the longer the shadow, as a low lamp throws a long one - and
 * the star turns its face a little towards it and brightens as it comes near.
 * With no cursor over the page, or none at all, the light settles back where
 * the stylesheet puts it: up and to the left, with the shadow just down and to
 * the right.
 *
 * Written straight to the star's box as custom properties, eased towards
 * where the cursor says on every frame while there is a cursor over the page
 * and until the star has settled after it leaves; the panel moves with the
 * scroll, so the star is measured each of those frames rather than once.
 *
 * Only with a fine pointer that can hover, and not under reduced motion.
 */

/* The shadow at rest, as a share of the star's own size - .communityStarShadow. */
const REST = { x: 1.5, y: 3 };
/* The longest the shadow gets, and the furthest the star turns, in degrees. */
const MAX_SHADOW = 6;
const MAX_TILT = 14;
/* How far out, in star widths, the cursor has to be for the longest shadow
   and the fullest turn. */
const REACH = 2.5;
/* How much brighter the star is with the cursor right over it. */
const MAX_GLOW = 0.12;
/* Share of the way to the target covered each frame. */
const EASE = 0.12;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

export default function useStarLight(boxRef, active) {
  useEffect(() => {
    const box = boxRef.current;

    if (!box || !active) return undefined;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    // Not in lite mode - see liteMode.js.
    if (isLite) return undefined;

    const rest = { sx: REST.x, sy: REST.y, rx: 0, ry: 0, glow: 0 };
    const now = { ...rest };
    let pointer = null;
    let frame = null;

    const target = () => {
      if (!pointer) return rest;

      const rect = box.getBoundingClientRect();
      const size = rect.width || 1;
      const dx = pointer.x - (rect.left + rect.width / 2);
      const dy = pointer.y - (rect.top + rect.height / 2);
      const distance = Math.hypot(dx, dy);
      const reach = clamp(distance / (size * REACH), 0, 1);
      const away = distance > 0 ? { x: -dx / distance, y: -dy / distance } : { x: 0, y: 0 };

      return {
        sx: away.x * MAX_SHADOW * reach,
        sy: away.y * MAX_SHADOW * reach,
        // Turned to face the cursor: a negative turn about y brings the right
        // side forward, a positive one about x brings the bottom forward.
        ry: -clamp(dx / (size * REACH), -1, 1) * MAX_TILT,
        rx: clamp(dy / (size * REACH), -1, 1) * MAX_TILT,
        glow: (1 - reach) * MAX_GLOW,
      };
    };

    const write = () => {
      box.style.setProperty('--shadow-x', `${now.sx.toFixed(2)}%`);
      box.style.setProperty('--shadow-y', `${now.sy.toFixed(2)}%`);
      box.style.setProperty('--star-rx', `${now.rx.toFixed(2)}deg`);
      box.style.setProperty('--star-ry', `${now.ry.toFixed(2)}deg`);
      box.style.setProperty('--star-glow', (1 + now.glow).toFixed(3));
    };

    const tick = () => {
      const goal = target();
      let moving = false;

      Object.keys(now).forEach((key) => {
        const step = (goal[key] - now[key]) * EASE;

        now[key] += step;
        if (Math.abs(goal[key] - now[key]) > 0.01) moving = true;
      });

      write();
      // Kept running while there is a cursor, as the panel scrolls under it.
      frame = pointer || moving ? window.requestAnimationFrame(tick) : null;
    };

    const start = () => {
      if (frame === null) frame = window.requestAnimationFrame(tick);
    };

    const onMove = (event) => {
      pointer = { x: event.clientX, y: event.clientY };
      start();
    };

    const onLeave = () => {
      pointer = null;
      start();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);

    return () => {
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      if (frame !== null) window.cancelAnimationFrame(frame);
      ['--shadow-x', '--shadow-y', '--star-rx', '--star-ry', '--star-glow'].forEach((name) =>
        box.style.removeProperty(name),
      );
    };
  }, [boxRef, active]);
}
