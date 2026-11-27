import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import styles from '../css/ImmersiveHero.module.css';

/*
 * A heading that changes from one word to another like a row of slot reels.
 *
 * Each letter is a reel: a column holding the old letter, a few letters for the
 * reel to spin past, and the new letter, rolled up behind a window one line
 * tall that fades out at the top and the bottom. The reels set off one after
 * another from the left, so the change runs across the word.
 *
 * Where the new word is longer, the reels past the end of the old one open out
 * from nothing as they roll, so the word grows at its end - and since the
 * heading is centred, growing at the end pushes the whole of it to the left.
 * Shorter, the spare reels close up the same way.
 *
 * `changed` says which word is showing. Turning it back plays the same thing
 * backwards, the reels setting off from the right this time. It is a CSS
 * transition from one resting state to the other rather than an animation, so
 * a change of mind halfway through turns round from wherever the reels are
 * instead of starting over.
 *
 * Each reel's width is its letter's own, measured once in ems from a hidden
 * copy of every letter in the heading's own face, so it follows the heading's
 * font-size without being measured again.
 */

/* How many letters each reel spins past between the old one and the new. */
const SPIN = 1;
const POOL = 'ABCDEFGHJKLMNOPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const NBSP = ' ';

/* A width to use for any letter before the face has been measured. */
const FALLBACK_EM = 0.6;

const glyph = (character) => (character === '' || character === ' ' ? NBSP : character);

export default function SlotTitle({ from, to, changed, stepMs = 40, rollMs = 480 }) {
  const count = Math.max(from.length, to.length);

  const reels = useMemo(
    () =>
      Array.from({ length: count }, (_, index) => {
        const before = from[index] ?? '';
        const after = to[index] ?? '';
        /* Fixed rather than random, so a render cannot change what a reel is
           spinning past while it spins. */
        const between = Array.from(
          { length: SPIN },
          (_, step) => POOL[(index * 7 + step * 11 + 5) % POOL.length],
        );

        return { before, after, glyphs: [before, ...between, after] };
      }),
    [from, to, count],
  );

  const characters = useMemo(() => [...new Set(`${from}${to}`.split(''))], [from, to]);
  const measureRef = useRef(null);
  const [widths, setWidths] = useState(null);

  useLayoutEffect(() => {
    const box = measureRef.current;
    let cancelled = false;

    if (!box) {
      return undefined;
    }

    const measure = () => {
      if (cancelled) return;

      const size = parseFloat(window.getComputedStyle(box).fontSize) || 1;
      const next = {};

      [...box.children].forEach((element) => {
        next[element.dataset.character] = element.getBoundingClientRect().width / size;
      });

      setWidths(next);
    };

    measure();
    /* Again once the heading's face has loaded, since a fallback face
       measures differently. */
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measure);
    }

    return () => {
      cancelled = true;
    };
  }, [characters]);

  const widthOf = (character) => {
    if (character === '') return 0;

    return widths?.[character] ?? FALLBACK_EM;
  };

  return (
    <span
      className={`${styles.slotLine} ${changed ? styles.slotLineChanged : ''}`}
      style={{ '--slot-roll': `${rollMs}ms`, '--slot-spin': SPIN + 1 }}
      aria-hidden="true"
    >
      {reels.map((reel, index) => (
        <span
          // eslint-disable-next-line react/no-array-index-key
          key={index}
          className={styles.slotReel}
          style={{
            '--slot-from': `${widthOf(reel.before).toFixed(4)}em`,
            '--slot-to': `${widthOf(reel.after).toFixed(4)}em`,
            '--slot-in': `${index * stepMs}ms`,
            '--slot-out': `${(count - 1 - index) * stepMs}ms`,
          }}
        >
          <span className={styles.slotStrip}>
            {reel.glyphs.map((character, step) => (
              // eslint-disable-next-line react/no-array-index-key
              <span key={step} className={styles.slotGlyph}>
                {glyph(character)}
              </span>
            ))}
          </span>
        </span>
      ))}

      <span ref={measureRef} className={styles.slotMeasure}>
        {characters.map((character) => (
          <span key={character} data-character={character}>
            {glyph(character)}
          </span>
        ))}
      </span>
    </span>
  );
}
