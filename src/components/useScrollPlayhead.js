import { useEffect, useRef } from 'react';
import screenHeight from './screenHeight';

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
 * Both functions are held in refs so that a caller passing fresh closures each
 * render does not tear the scroll listener down and rebuild it.
 */
export default function useScrollPlayhead(sectionRef, onPlayhead, enabled = true, toPlayhead = null) {
  const callbackRef = useRef(onPlayhead);
  const mapRef = useRef(toPlayhead);
  callbackRef.current = onPlayhead;
  mapRef.current = toPlayhead;

  useEffect(() => {
    const section = sectionRef.current;

    if (!section || !enabled) {
      return undefined;
    }

    let frameId = null;

    const measure = () => {
      frameId = null;

      // The section's top passes the viewport's top at playhead 0 and keeps
      // going negative from there, so -top is the distance travelled. Read
      // before anything this frame writes, so the two never interleave.
      const travelled = -section.getBoundingClientRect().top;

      // In screens of 100vh, which is what the section is built in - see
      // screenHeight for why not innerHeight.
      const screens = Math.max(0, travelled) / screenHeight();

      callbackRef.current(mapRef.current ? mapRef.current(screens) : screens);
    };

    const schedule = () => {
      if (frameId === null) {
        frameId = window.requestAnimationFrame(measure);
      }
    };

    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);

    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);

      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [sectionRef, enabled]);
}
