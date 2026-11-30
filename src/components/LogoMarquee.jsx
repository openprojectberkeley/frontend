import { useLayoutEffect, useRef, useState } from 'react';
import { sizeOf } from './ArcTicker';

/*
 * A row of logos drifting sideways forever: the list twice over, moved the
 * length of one copy and round again, so the second copy is exactly where the
 * first started when the loop restarts. Plain HTML and a CSS animation - the
 * row sits flat on the paper, with none of the band's path to follow - so the
 * browser runs it off the main thread.
 *
 * Moved in groups of a few logos rather than as one strip. The strip is
 * thousands of pixels long, and a moving layer that long is more than Safari
 * on a phone keeps drawn: a row came out cut off on the right, or missing.
 * Every group moves by the same distance, one copy's length in px - --loop,
 * measured off the track once the logos are in - so together they move as the
 * strip did, each a layer no wider than the screen.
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
/* Logos to a moving group: few enough that a group is never wider than a
   phone's screen. */
const GROUP = 3;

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
  const trackRef = useRef(null);
  /* One copy's length, in px: where the second copy starts. 0 until it is
     known, and the row holds still until then. */
  const [loop, setLoop] = useState(0);

  useLayoutEffect(() => {
    const track = trackRef.current;

    if (!track) return undefined;

    const measure = () => {
      const second = track.querySelector('[data-copy-start="1"]');
      const next = second ? Math.round(second.offsetLeft * 10) / 10 : 0;

      setLoop((was) => (Math.abs(was - next) < 0.5 ? was : next));
    };

    measure();

    if (typeof ResizeObserver === 'undefined') return undefined;

    // The logos load and are sized after the first layout. On the next frame
    // rather than in the observer's own callback: a new length re-renders the
    // groups, and resizing what it observes from inside the callback is a
    // ResizeObserver loop.
    let frame = 0;
    const observer = new ResizeObserver(() => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(measure);
    });
    observer.observe(track);

    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, [items]);

  /* The list in groups of GROUP logos, each with its place in the list. */
  const groups = [];
  items.forEach((src, index) => {
    if (index % GROUP === 0) groups.push([]);
    groups[groups.length - 1].push({ src, index });
  });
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
        ref={trackRef}
        className={styles.marqueeTrack}
        style={{ '--loop': `${loop}px` }}
      >
        {[0, 1].map((copy) =>
          groups.map((group, groupIndex) => (
            // Keyed by the loop too: a running animation does not always take
            // up a new length for a variable in its keyframes, so a new length
            // starts the groups over.
            <div
              key={`${copy}-${groupIndex}-${loop}`}
              className={`${styles.marqueeGroup} ${direction < 0 ? styles.marqueeLeft : ''}`}
              data-copy-start={groupIndex === 0 ? copy : undefined}
              style={{ animationPlayState: running && loop > 0 ? 'running' : 'paused' }}
            >
              {group.map(({ src, index }) => {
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
              })}
            </div>
          )),
        )}
      </div>
    </div>
  );
}
