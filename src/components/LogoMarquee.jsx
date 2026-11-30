import { useLayoutEffect, useState } from 'react';
import { sizeOf } from './ArcTicker';

/*
 * A row of logos drifting sideways forever: the list twice over in one track,
 * moved half its own length and round again, so the second copy is exactly
 * where the first started when the loop restarts. Plain HTML and a CSS
 * animation - the row sits flat on the paper, with none of the band's path to
 * follow - so the browser runs it off the main thread.
 *
 * Each logo starts at the row's height, and one narrower than a typical
 * wordmark is drawn taller by the band's own rule (sizeOf in ArcTicker), with
 * any hand correction from `scales` on top - so the two strips size their logos
 * the same way.
 *
 * `direction` 1 drifts right, -1 left. `running` pauses it where it is.
 *
 * And the logos can be pulled off the row, as the band's can (see ArcTicker's
 * draggable): while `draggable`, pressing one hands it to `onGrab` with the
 * band's own arguments, and if that takes it, its place on the row is left
 * empty until `putBack` - the logo off the screen - fades it back in.
 * `onPrime` is told about a logo as the pointer comes over it, so it can be
 * measured before it is pressed. `handleRef` gets { unblankAll }, for putting
 * every gap back at once.
 */
export default function LogoMarquee({
  items,
  direction = 1,
  running = true,
  scales,
  draggable = false,
  onGrab,
  onPrime,
  handleRef,
  className = '',
  styles,
}) {
  const [sizes, setSizes] = useState({});
  /* The places on the track whose logo is off it, by copy and index. */
  const [taken, setTaken] = useState(() => new Set());

  useLayoutEffect(() => {
    if (!handleRef) return undefined;

    handleRef.current = { unblankAll: () => setTaken(new Set()) };

    return () => {
      handleRef.current = null;
    };
  }, [handleRef]);

  const measure = (src) => (event) => {
    const { naturalWidth, naturalHeight } = event.currentTarget;

    if (!naturalHeight || sizes[src]) return;

    const size = sizeOf(naturalWidth / naturalHeight, scales?.get(src) ?? 1);
    setSizes((was) => (was[src] ? was : { ...was, [src]: size }));
  };

  const grab = (key, src) => (event) => {
    if (!draggable || !onGrab || event.button !== 0 || taken.has(key)) return;

    /* No native drag of the picture, and no text selected on the way. */
    event.preventDefault();

    const took = onGrab({
      src,
      item: src,
      filtered: false,
      rect: event.currentTarget.getBoundingClientRect(),
      event,
      putBack: () =>
        setTaken((was) => {
          if (!was.has(key)) return was;

          const next = new Set(was);
          next.delete(key);
          return next;
        }),
    });

    if (took) {
      setTaken((was) => new Set(was).add(key));
    }
  };

  return (
    <div
      className={`${styles.marqueeRow} ${draggable ? styles.marqueeGrab : ''} ${className}`}
      aria-hidden="true"
    >
      <div
        className={`${styles.marqueeTrack} ${direction < 0 ? styles.marqueeLeft : ''}`}
        style={{ animationPlayState: running ? 'running' : 'paused' }}
      >
        {[0, 1].map((copy) =>
          items.map((src, index) => {
            const key = `${copy}-${index}`;

            return (
              <img
                key={key}
                className={`${styles.marqueeLogo} ${taken.has(key) ? styles.marqueeTaken : ''}`}
                src={src}
                alt=""
                draggable="false"
                onLoad={measure(src)}
                onPointerDown={grab(key, src)}
                onPointerOver={onPrime ? () => onPrime(src) : undefined}
                style={{ '--logo-scale': sizes[src] ?? 1 }}
              />
            );
          }),
        )}
      </div>
    </div>
  );
}
