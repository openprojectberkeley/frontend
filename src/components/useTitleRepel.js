import { useEffect } from 'react';
import { TITLE_TOP_UNTIL } from './useSkyBlob';
import { isLite } from './liteMode';

/*
 * How the title makes way for the pointer, in the title's own ems so it scales
 * with the lockup from a phone to a wide screen.
 *
 *   REACH_EM        how near the pointer has to come before anything moves
 *   LETTER_PUSH_EM  the furthest a letter leans, with the pointer right on it
 *   PART_PUSH_EM    the same for each of the mark's three shapes
 *   SETTLE_MS       the time constant everything eases towards where it is
 *                   pushed, and back, so it follows the pointer softly
 */
const REACH_EM = 1.8;
const LETTER_PUSH_EM = 0.12;
const PART_PUSH_EM = 0.15;
const SETTLE_MS = 140;

const PARTS = ['disc', 'bar', 'arc'];

/*
 * Gives each letter its share of the name's gradient: the whole word's size,
 * shifted back by where the letter sits, so the colour runs across the word as
 * it would on one line of text. The letters are separate boxes because each
 * one moves on its own, and a gradient clipped to the word would not follow
 * them. Positions are layout ones, which no push changes.
 *
 * The gradient is laid across the word and the letters' padding round it, not
 * the word's box alone. The padding is there for ink that runs past a letter's
 * box - the j's hook, a descender at a phone's tight leading - and a gradient
 * stopping at the word's edge left that ink unpainted, so the hook of the j
 * in "Project" vanished on a phone.
 */
export const paintLetters = (typed) => {
  if (!typed) return;

  const letters = typed.querySelectorAll('[data-letter]');

  if (!letters.length) return;

  const pad = Number.parseFloat(window.getComputedStyle(letters[0]).paddingTop) || 0;
  const size = `${typed.offsetWidth + pad * 2}px ${typed.offsetHeight + pad * 2}px`;

  letters.forEach((letter) => {
    const { style } = letter;

    style.backgroundSize = size;
    style.backgroundPosition = `${-letter.offsetLeft - pad}px ${-letter.offsetTop - pad}px`;
  });
};

/*
 * Each letter of the name and each shape of the mark lean a little away from
 * the pointer when it comes near, and drift back when it goes.
 *
 * Letters move by --push-x and --push-y, which the stylesheet turns into
 * a translate that adds to whatever else places them; the shapes by a
 * transform on their bare data-part groups, in the mark's own units, under the
 * drift and the zoom's fly-out on the shapes themselves.
 *
 * Only at the top of the page, and only with a mouse and motion allowed, and
 * not in lite mode.
 */
export default function useTitleRepel({ playheadRef, lockupRef, markBoxRef, typedRef }) {
  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    // Not in lite mode - see liteMode.js.
    if (isLite) return undefined;

    /* Where each one is pushed to now, in screen px. */
    const pushes = new Map();
    let pointer = null;
    let frame = 0;
    let last = null;

    const items = () => {
      const lockup = lockupRef.current;
      const typed = typedRef.current;

      if (!lockup || !typed) return [];

      const letters = [...typed.querySelectorAll('[data-letter]')].map((letter, index) => ({
        key: `letter${index}`,
        part: false,
        measure: letter,
        moves: [letter],
      }));
      const parts = PARTS.map((name) => ({ name, found: [...lockup.querySelectorAll(`[data-part="${name}"]`)] }))
        .filter(({ found }) => found.length > 0)
        .map(({ name, found }) => ({ key: name, part: true, measure: found[0], moves: found }));

      return [...letters, ...parts];
    };

    const tick = (now) => {
      frame = 0;

      const lockup = lockupRef.current;
      const markBox = markBoxRef.current;

      if (!lockup || !markBox) return;

      const elapsed = last === null ? 16 : Math.min(64, now - last);
      const ease = 1 - Math.exp(-elapsed / SETTLE_MS);

      last = now;

      /* Every read before any write, so the frame lays out once. */
      const lockupRect = lockup.getBoundingClientRect();
      const scale = lockupRect.width / lockup.offsetWidth || 1;
      const em = Number.parseFloat(window.getComputedStyle(lockup).fontSize) * scale;
      const reach = REACH_EM * em;
      const unitsPerPx = 1024 / (markBox.getBoundingClientRect().height || 1);
      const open = pointer !== null && playheadRef.current <= TITLE_TOP_UNTIL;
      const all = items();
      const rects = all.map((item) => item.measure.getBoundingClientRect());
      let moving = false;

      all.forEach((item, index) => {
        const push = pushes.get(item.key) || { x: 0, y: 0 };
        let toX = 0;
        let toY = 0;

        if (open) {
          const rect = rects[index];
          /* Where it would be unpushed, so a letter does not chase its own
             lean. */
          const awayX = (rect.left + rect.right) / 2 - push.x - pointer.x;
          const awayY = (rect.top + rect.bottom) / 2 - push.y - pointer.y;
          const distance = Math.hypot(awayX, awayY);

          if (distance < reach && distance > 0) {
            const strength = (1 - distance / reach) ** 2;
            const most = (item.part ? PART_PUSH_EM : LETTER_PUSH_EM) * em;

            toX = (awayX / distance) * most * strength;
            toY = (awayY / distance) * most * strength;
          }
        }

        push.x += (toX - push.x) * ease;
        push.y += (toY - push.y) * ease;

        if (Math.abs(toX - push.x) < 0.05 && Math.abs(toY - push.y) < 0.05) {
          push.x = toX;
          push.y = toY;
        } else {
          moving = true;
        }

        pushes.set(item.key, push);
      });

      all.forEach((item) => {
        const push = pushes.get(item.key);

        if (item.part) {
          const transform = `translate(${(push.x * unitsPerPx).toFixed(2)}px, ${(push.y * unitsPerPx).toFixed(2)}px)`;

          item.moves.forEach((element) => {
            element.style.transform = transform;
          });
        } else {
          const x = `${(push.x / scale).toFixed(2)}px`;
          const y = `${(push.y / scale).toFixed(2)}px`;

          item.moves.forEach((element) => {
            element.style.setProperty('--push-x', x);
            element.style.setProperty('--push-y', y);
          });
        }
      });

      /* The shapes drift under the pointer even when it is still, so while it
         is near the title the loop keeps measuring them. */
      if (moving || open) frame = requestAnimationFrame(tick);
      else last = null;
    };

    const wake = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const onMove = (event) => {
      if (event.pointerType && event.pointerType !== 'mouse') return;

      pointer = { x: event.clientX, y: event.clientY };
      wake();
    };

    const onLeave = () => {
      pointer = null;
      wake();
    };

    const onOut = (event) => {
      if (!event.relatedTarget) onLeave();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('blur', onLeave);
    document.addEventListener('pointerout', onOut);

    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', wake);
      window.removeEventListener('blur', onLeave);
      document.removeEventListener('pointerout', onOut);

      if (frame) cancelAnimationFrame(frame);

      items().forEach((item) => {
        item.moves.forEach((element) => {
          if (item.part) element.style.transform = '';
          else {
            element.style.removeProperty('--push-x');
            element.style.removeProperty('--push-y');
          }
        });
      });
    };
  }, [playheadRef, lockupRef, markBoxRef, typedRef]);
}
