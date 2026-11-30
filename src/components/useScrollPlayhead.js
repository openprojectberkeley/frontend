import { useEffect, useRef } from 'react';
import screenHeight from './screenHeight';
import { onScrollFrame } from './motion';

/*
 * Reports how far scrolling has travelled inside a pinned section, measured in
 * screens: 0 the moment the section's sticky stage pins to the top, 1 after a
 * screen (100vh) of scrolling, 2 after two, and so on. One scene is one whole number
 * wide, which is what makes the number in the corner something you can point at
 * ("at playhead 1.4, bring the heading in").
 *
 * `onPlayhead` is called on a requestAnimationFrame tick and is expected to
 * write straight to the DOM. It deliberately does not set React state: the
 * value changes on every frame of a scroll, and routing that through a render
 * would put a full reconciliation between the scroll and the paint.
 *
 * `toPlayhead`, if given, turns those screens of scroll into the playhead the
 * callback is given - for a timeline that plays over more or less scroll than
 * a screen a unit, as the home hero does on a phone. Without it the two are
 * the same number.
 *
 * `stageRef`, if given, is the pinned stage, and a screen is its height as
 * the page has actually laid it out. The section's length and the stage's
 * height are both set in the stylesheet, and they are what decide where the
 * page lets go of the stage; measuring the scroll against anything else - a
 * height taken from the window - is a second, separate idea of how long the
 * section is. Whenever the two disagreed, the timeline reached its end while
 * the stage was still pinned (the stage froze and the page went on scrolling
 * past it) or the other way round. With the stage as the unit, the last
 * frame of the timeline is the moment the stage lets go, by construction.
 *
 * The stage's height is read when it changes size, from a ResizeObserver,
 * rather than every frame or on every window resize - a phone fires one each
 * time its toolbar comes or goes, and the stage, laid out in vh, does not
 * change for those.
 *
 * Both functions are held in refs so that a caller passing fresh closures each
 * render does not tear the scroll listener down and rebuild it.
 */
export default function useScrollPlayhead(
  sectionRef,
  onPlayhead,
  enabled = true,
  toPlayhead = null,
  stageRef = null,
) {
  const callbackRef = useRef(onPlayhead);
  const mapRef = useRef(toPlayhead);
  callbackRef.current = onPlayhead;
  mapRef.current = toPlayhead;

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef?.current;

    if (!section || !enabled) {
      return undefined;
    }

    // Unrounded, as the stylesheet lays it out: offsetHeight's whole pixels
    // would drift from the section's own length by a little every screen.
    const heightOf = (node) => node.getBoundingClientRect().height;
    let screen = stage ? heightOf(stage) : 0;

    const measure = () => {
      // The section's top passes the viewport's top at playhead 0 and keeps
      // going negative from there, so -top is the distance travelled. Read
      // before anything this frame writes, so the two never interleave.
      const travelled = -section.getBoundingClientRect().top;

      // In screens: the stage's own height when there is one, and otherwise
      // 100vh - see screenHeight for why not innerHeight.
      const screens = Math.max(0, travelled) / (screen || screenHeight());

      callbackRef.current(mapRef.current ? mapRef.current(screens) : screens);
    };

    const frames = onScrollFrame(measure);
    let resizer = null;

    if (stage && typeof ResizeObserver !== 'undefined') {
      resizer = new ResizeObserver(([entry]) => {
        const next = entry?.borderBoxSize?.[0]?.blockSize ?? heightOf(stage);

        if (next === screen) return;
        screen = next;
        frames.schedule();
      });
      resizer.observe(stage);
    }

    return () => {
      resizer?.disconnect();
      frames.stop();
    };
  }, [sectionRef, stageRef, enabled]);
}
