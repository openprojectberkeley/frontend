import { useEffect } from 'react';
import { isLite } from './liteMode';
import { TRAIL_MIN_RADIUS, TRAIL_RADIUS, clamp01, createPixelTrail, smoothstep } from './pixelTrail';
import createBlobSim from './blobSim';

/* Past this much of the playhead the page has left the title for the zoom,
   and the pointer leaves the sky be: what is in it goes out, and no more is
   laid. */
export const TITLE_TOP_UNTIL = 0.03;

/*
 * What the pointer feeds into the blob - see blobSim. Both come from how fast
 * the stroke is going, as the share of its full reach the trail has given it
 * (see createPixelTrail).
 *
 *   SKY_PIXEL        the size of one canvas pixel, in px, and so of the grain
 *   SKY_MIN_STRENGTH how much of the trail's reach a stroke needs before it pushes
 *                    the fluid about at all. Below it the blob only follows the
 *                    pointer, thin and calm
 */
const SKY_PIXEL = 2;
const SKY_MIN_STRENGTH = 0.5;

/*
 * The sky over scene one: a canvas over the stars, screened, so it only
 * brightens, with a fluid simulation on it that the pointer feeds along its
 * whole path - see blobSim.
 *
 * Nothing runs while the pointer is still: the loop stops with the last of the
 * blob, and the canvas is cleared. Off for touch, for lite mode, and for anyone
 * who has asked for less motion.
 */
export default function useSkyBlob({ playheadRef, staticRef }) {
  useEffect(() => {
    if (isLite) return undefined;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    /* Only for the stroke's speed, which sets how much the blob is fed. */
    const trail = createPixelTrail();
    let frame = 0;
    let blob = null;
    let blobTried = false;
    /* The pointer's path since the last frame. */
    let path = null;
    let lastMove = null;

    const clearSky = () => {
      path = null;
      if (blob) blob.clear();
    };

    const tick = (now) => {
      frame = 0;

      const canvas = staticRef.current;
      const alive = trail.prune(now);

      if (!canvas || (!alive && !path && !(blob && blob.active(now)))) {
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

      if (blob && blob.resize(rect.width, rect.height, SKY_PIXEL)) {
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
      if (playheadRef.current > TITLE_TOP_UNTIL) {
        lift();
        return;
      }

      const now = performance.now();
      const reach = trail.add(event.clientX, event.clientY, now);

      extendPath(event.clientX, event.clientY, now, reach);

      if (!frame) frame = requestAnimationFrame(tick);
    };

    const onLeave = () => lift();

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      if (frame) cancelAnimationFrame(frame);
      clearSky();
    };
  }, [playheadRef, staticRef]);
}
