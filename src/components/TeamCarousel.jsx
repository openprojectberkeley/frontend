import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useReducedMotion } from 'framer-motion';
import styles from "../css/TeamCarousel.module.css";
import { useScrambleSwap } from './ScrambleText';
import { carouselSemesters } from '../data/teamCarousel';

/*
 * Each semester's photo comes as a stack of parallax layers - layer1 the
 * background, each higher layer a cut-out that sits in front of the one
 * before - in images/about/<semester>/carousel_<code>/. The pages load the
 * WebP copies; the PNGs beside them are the sources. The semesters, and how
 * each one's photo sits, are in data/teamCarousel.js.
 */
const layerFiles = require.context('../images/about', true, /carousel_\w+\/layer\d+\.webp$/);
const layersFor = (semester) => layerFiles
  .keys()
  .filter((key) => key.startsWith(`./${semester}/`))
  .sort((x, y) => Number(x.match(/layer(\d+)/)[1]) - Number(y.match(/layer(\d+)/)[1]))
  .map((key) => layerFiles(key));

// "Spring 2026" -> images/about/spring2026/.
const semesters = carouselSemesters.map((semester) => ({
  ...semester,
  layers: layersFor(semester.label.toLowerCase().replace(/\s+/g, '')),
}));

// How far a drag has to travel, as a share of the frame's width, to turn the
// page - or how fast it has to be flicked, in px/ms, if it is shorter.
const SWIPE_DISTANCE = 0.18;
const SWIPE_VELOCITY = 0.5;
const CAPTION_SCRAMBLE_MS = 450;

/*
 * How the track settles on a semester: a spring rather than a fixed curve, so
 * it carries on at the speed a drag or a flick let go at - a hard flick lands
 * quickly, a slow drag eases in - and a new turn mid-way picks up from where
 * the track is and how fast it is going. No bounce: it settles, it does not
 * wobble. visualDuration is about how long it takes from a standstill, the
 * 450ms the track used to take on a curve.
 */
const SNAP_SPRING = { type: 'spring', bounce: 0, visualDuration: 0.45 };

// A trackpad's sideways scroll, or shift and the wheel: how far it has to
// travel, as a share of the frame's width, to turn the page, and how long it
// has to go quiet before the next one can. One turn per gesture - the
// momentum a trackpad adds after the fingers lift is part of the same one,
// and would otherwise run through every semester.
const WHEEL_DISTANCE = 0.12;
const WHEEL_IDLE_MS = 180;

// How far the back layer moves, as a share of the front one's travel (set in
// .carouselLayer); the layers between spread evenly. PARALLAX_EASE is how much
// of the way to the cursor the layers close each frame.
const PARALLAX_BACK = 0.15;
const PARALLAX_EASE = 0.08;

// How many of a photo's layers, from the back, are its background - set per
// semester as `back` in data/teamCarousel.js - kept to at least one and to no
// more than the photo has. Those are cropped in from the card's edge until
// hover (see .carouselBack), while the rest fill the card.
const backCount = (semester) =>
  Math.min(semester.layers.length, Math.max(1, semester.back ?? 1));

const Chevron = ({ direction }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.carouselChevron}>
    <path d={direction === 'prev' ? 'M15 4 7 12l8 8' : 'M9 4l8 8-8 8'} />
  </svg>
);

/*
 * The semester's name under the photo. When it changes, the old name
 * scrambles into the new one; the real name is what screen readers get.
 */
function ScrambleCaption({ text, reducedMotion, quiet = false }) {
  const liveRef = useRef(null);

  useScrambleSwap(
    text,
    (shown) => {
      if (liveRef.current) liveRef.current.textContent = shown;
    },
    { duration: CAPTION_SCRAMBLE_MS, instant: reducedMotion },
  );

  return (
    <span className={styles.carouselLabel}>
      {!quiet && <span className={styles.visuallyHidden} aria-live="polite">{text}</span>}
      <span ref={liveRef} aria-hidden="true" />
    </span>
  );
}

/*
 * Follows the mouse over the frame and eases the layers toward it, writing
 * the offset to the frame as --parallax-x / --parallax-y (-1 to 1) so the
 * slides move without re-rendering. Leaving the frame eases them home. Touch
 * and reduced motion get the still photo.
 */
function useParallax(frameRef, disabled) {
  const target = useRef({ x: 0, y: 0 });
  const current = useRef({ x: 0, y: 0 });
  const frame = useRef(null);

  useEffect(() => () => {
    if (frame.current !== null) window.cancelAnimationFrame(frame.current);
  }, []);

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
    if (disabled || event.pointerType !== 'mouse') return;
    const rect = frameRef.current.getBoundingClientRect();
    const clamp = (value) => Math.max(-1, Math.min(1, value));
    aim(
      clamp(((event.clientX - rect.left) / rect.width) * 2 - 1),
      clamp(((event.clientY - rect.top) / rect.height) * 2 - 1),
    );
  };

  const onPointerLeave = () => aim(0, 0);

  return { onPointerMove, onPointerLeave };
}

/*
 * What is laid over the photo - the arrows, the semester and the dots - drawn
 * twice, the second copy over the first.
 *
 * The first is the real one, blended as a difference as one group: white
 * turned into the photo's own colours inverted, so it reads on every photo
 * with no plate behind it. The second is the same shapes in plain white at
 * --light-bias, pulling that inversion toward light - over mid-grey stone,
 * where an inversion is grey too, it comes out light. It is only a picture:
 * hidden from screen readers, out of the tab order, and the pointer goes
 * through it to the real controls underneath.
 */
function CarouselOverlay({
  lift = false,
  semesters,
  index,
  reducedMotion,
  go,
  setIndex,
  hoverDot,
  setHoverDot,
}) {
  /* Called, not rendered as a component: one made here would be a new type
     every render and remount, dropping focus from the button just pressed. */
  const arrow = (direction) => {
    const className = `${styles.carouselArrow} ${direction === 'prev' ? styles.carouselPrev : styles.carouselNext}`;

    return lift ? (
      <span className={className}>
        <Chevron direction={direction} />
      </span>
    ) : (
      <button
        type="button"
        className={className}
        aria-label={direction === 'prev' ? 'Previous semester' : 'Next semester'}
        onClick={() => go(direction === 'prev' ? -1 : 1)}
      >
        <Chevron direction={direction} />
      </button>
    );
  };

  return (
    <div
      className={lift ? styles.overlayLift : styles.overlayInk}
      aria-hidden={lift || undefined}
      inert={lift ? '' : undefined}
    >
      {/* One row: the semester, the arrows in the middle, the dots. */}
      <div className={styles.carouselFooter}>
        <ScrambleCaption text={semesters[index].label} reducedMotion={reducedMotion} quiet={lift} />
        <div className={styles.carouselArrows}>
          {arrow('prev')}
          {arrow('next')}
        </div>
        <div className={styles.carouselDots}>
          {semesters.map((semester, i) => {
            /* The hovered dot is kept in state rather than left to :hover, so
               the light copy over it grows along with it. */
            const className = `${styles.carouselDot} ${i === index ? styles.carouselDotActive : ''} ${
              i === hoverDot ? styles.carouselDotHover : ''
            }`;

            return lift ? (
              <span key={semester.label} className={className} />
            ) : (
              <button
                key={semester.label}
                type="button"
                className={className}
                aria-label={`Show ${semester.label}`}
                aria-current={i === index}
                onClick={() => setIndex(i)}
                onPointerEnter={(event) => event.pointerType === 'mouse' && setHoverDot(i)}
                onPointerLeave={() => setHoverDot(null)}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function TeamCarousel() {
  const [index, setIndex] = useState(0);
  const [dragging, setDragging] = useState(false);
  /* The dot under the pointer - see CarouselOverlay. */
  const [hoverDot, setHoverDot] = useState(null);
  const dragRef = useRef(null);
  const frameRef = useRef(null);
  const reducedMotion = useReducedMotion();
  const parallax = useParallax(frameRef, reducedMotion);
  const count = semesters.length;

  /*
   * Where the track is, in px. A motion value rather than state, so a drag
   * moves it without re-rendering the carousel on every pointer move, and so
   * the spring can read how fast it was moving when it is let go.
   */
  const trackX = useMotionValue(0);
  const widthRef = useRef(0);
  const settleRef = useRef({ to: 0, animation: null });

  const stopSettling = () => {
    settleRef.current.animation?.stop();
    settleRef.current.animation = null;
  };

  // Settles the track on semester `to`, from wherever and however fast it is.
  const settle = (to) => {
    stopSettling();
    settleRef.current.to = to;
    const target = -to * widthRef.current;

    if (reducedMotion) {
      trackX.set(target);
      return;
    }

    settleRef.current.animation = animate(trackX, target, {
      ...SNAP_SPRING,
      velocity: trackX.getVelocity(),
    });
  };

  // Where the track would be with the semester shown and `offset` px dragged,
  // giving way grudgingly past either end rather than following the pointer.
  const placeDragged = (from, offset) => {
    const width = widthRef.current;
    const min = -(count - 1) * width;
    let x = from + offset;

    if (x > 0) x /= 3;
    if (x < min) x = min + (x - min) / 3;
    trackX.set(x);
  };

  /*
   * A change of semester from anywhere - the arrows, the dots, the keys -
   * settles the track on it. A drag or a wheel that turned it has already set
   * it going, with the speed it let go at, and is left alone.
   */
  useEffect(() => {
    if (settleRef.current.to !== index) settle(index);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  // The frame's width is what a semester's step is: measured before the first
  // paint, and on every resize jumps the track to where it should be.
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return undefined;

    const measure = () => {
      widthRef.current = frame.offsetWidth;
      if (dragRef.current) return;
      stopSettling();
      trackX.set(-settleRef.current.to * widthRef.current);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);

    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /*
   * Slides load their layers once they are the current one or next to it,
   * and keep them after, so the first visit doesn't fetch every semester.
   */
  const [loaded, setLoaded] = useState(() => new Set([0, 1, count - 1]));

  useEffect(() => {
    setLoaded((previous) => {
      const near = [index - 1, index, index + 1].map((i) => (i + count) % count);
      if (near.every((i) => previous.has(i))) return previous;
      return new Set([...previous, ...near]);
    });
  }, [index, count]);

  /*
   * Each photo's own proportions, from its first layer once it has loaded: the
   * layers are drawn at the size that covers the frame (see .carouselLayer),
   * which only the picture can say.
   */
  const [aspects, setAspects] = useState({});
  const noteAspect = (label) => (event) => {
    const { naturalWidth, naturalHeight } = event.currentTarget;

    if (!naturalWidth || !naturalHeight) return;

    setAspects((previous) =>
      previous[label] ? previous : { ...previous, [label]: naturalWidth / naturalHeight },
    );
  };

  const go = (step) => setIndex((current) => (current + step + count) % count);

  const onKeyDown = (event) => {
    if (event.key === 'ArrowLeft') go(-1);
    if (event.key === 'ArrowRight') go(1);
  };

  const onPointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    // Caught where it is, even mid-way through settling.
    stopSettling();
    dragRef.current = {
      startX: event.clientX,
      startTime: performance.now(),
      from: trackX.get(),
      id: event.pointerId,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  };

  const onPointerMove = (event) => {
    parallax.onPointerMove(event);
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;

    placeDragged(drag.from, event.clientX - drag.startX);
  };

  const endDrag = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;

    const width = frameRef.current?.offsetWidth || 1;
    const distance = event.clientX - drag.startX;
    const velocity = Math.abs(distance) / Math.max(1, performance.now() - drag.startTime);
    const turned = Math.abs(distance) > width * SWIPE_DISTANCE || (velocity > SWIPE_VELOCITY && Math.abs(distance) > 10);

    const next = turned
      ? Math.min(count - 1, Math.max(0, index + (distance < 0 ? 1 : -1)))
      : index;

    dragRef.current = null;
    setDragging(false);
    // Let go here, so the spring starts with the speed the pointer had.
    settle(next);
    setIndex(next);
  };

  /*
   * Sideways scrolling over the frame turns it, as dragging does: the track
   * follows until it has gone WHEEL_DISTANCE, then turns and ignores the rest
   * of that gesture. Up and down is left to the page.
   *
   * A listener of its own rather than onWheel, which React attaches as
   * passive: the sideways scroll has to be cancelled, or a Mac takes it as
   * the browser's swipe back to the last page.
   */
  const indexRef = useRef(index);
  indexRef.current = index;
  // The latest settle and placeDragged, for the listener set up once below;
  // settling on null only stops whatever settling is under way.
  const settleBack = useRef(null);
  const placeBack = useRef(null);
  settleBack.current = (to) => (to === null ? stopSettling() : settle(to));
  placeBack.current = placeDragged;

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return undefined;

    const gesture = { travelled: 0, turned: false, following: false, from: 0, timer: null };

    const quiet = () => {
      gesture.travelled = 0;
      gesture.turned = false;
      if (gesture.following) {
        gesture.following = false;
        setDragging(false);
        settleBack.current(indexRef.current);
      }
    };

    const onWheel = (event) => {
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? frame.offsetWidth : 1;
      const dx = event.deltaX * unit;
      const dy = event.deltaY * unit;

      if (Math.abs(dx) <= Math.abs(dy) || dragRef.current) return;

      event.preventDefault();
      window.clearTimeout(gesture.timer);
      gesture.timer = window.setTimeout(quiet, WHEEL_IDLE_MS);

      if (gesture.turned) return;

      gesture.travelled += dx;
      const width = frame.offsetWidth || 1;
      const current = indexRef.current;
      const step = gesture.travelled > 0 ? 1 : -1;
      const atEnd = current + step < 0 || current + step > count - 1;

      if (!atEnd && Math.abs(gesture.travelled) >= width * WHEEL_DISTANCE) {
        gesture.turned = true;
        gesture.following = false;
        setDragging(false);
        settleBack.current(current + step);
        setIndex(current + step);
        return;
      }

      // Following the fingers, and giving way grudgingly past either end,
      // as a drag does.
      if (!gesture.following) {
        settleBack.current(null);
        gesture.from = trackX.get();
        gesture.following = true;
        setDragging(true);
      }
      placeBack.current(gesture.from, -gesture.travelled);
    };

    frame.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      frame.removeEventListener('wheel', onWheel);
      window.clearTimeout(gesture.timer);
    };
  }, [count, trackX]);

  /*
   * One semester's share of one of the two tracks: its background layers, or
   * its cut-outs. Both carry the semester's own framing, so the two halves of
   * a photo line up; only the background half speaks for it to a screen
   * reader. Layers load once the semester is the current one or next to it.
   */
  const renderPanel = (semester, i, part) => {
    const count = semester.layers.length;
    const back = backCount(semester);
    const layer = (src, depth) => (
      <img
        key={src}
        src={src}
        alt=""
        className={styles.carouselLayer}
        style={{
          '--depth': count > 1
            ? PARALLAX_BACK + (1 - PARALLAX_BACK) * (depth / (count - 1))
            : 0,
        }}
        draggable={false}
        onLoad={depth === 0 ? noteAspect(semester.label) : undefined}
      />
    );
    const layers = part === 'back'
      ? semester.layers.slice(0, back).map((src, depth) => layer(src, depth))
      : semester.layers.slice(back).map((src, offset) => layer(src, back + offset));

    return (
      <div
        key={semester.label}
        className={styles.carouselPanel}
        data-current={i === index}
        {...(part === 'back'
          ? { role: 'img', 'aria-label': `Open Project team, ${semester.label}`, 'aria-hidden': i !== index }
          : {})}
        style={{
          '--parallax-strength': semester.parallax ?? 1,
          '--shift-x': semester.shiftX ?? 0,
          '--shift-y': semester.shiftY ?? 0,
          '--zoom': semester.zoom ?? 1,
          ...(aspects[semester.label] ? { '--photo-aspect': aspects[semester.label] } : {}),
        }}
      >
        {loaded.has(i) && layers}
      </div>
    );
  };

  return (
    <section
      className={styles.teamCarousel}
      aria-roledescription="carousel"
      aria-label="Open Project teams by semester"
      // Its own swipe turns the semesters; see AnimatedRoutes.
      data-no-page-swipe
      tabIndex={0}
      onKeyDown={onKeyDown}
    >
      <div className={styles.carouselStage}>
        <div
          ref={frameRef}
          className={`${styles.carouselFrame} ${dragging ? styles.carouselDragging : ''}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onPointerLeave={parallax.onPointerLeave}
        >
          {/*
            The card's shape - its crop, its rounded corners, its curved
            bottom - is on these two groups, which never move. Each holds a
            track that slides inside it, both on the one trackX: the
            backgrounds in the first, the cut-outs in the second. So when the
            semester changes the photos pass through the card, and the card
            itself holds still.
          */}
          <div className={`${styles.carouselBack} ${styles.carouselEdge} ${styles.carouselBackCrop}`}>
            <motion.div className={styles.carouselTrack} style={{ x: trackX }}>
              {semesters.map((semester, i) => renderPanel(semester, i, 'back'))}
            </motion.div>
          </div>
          <div
            className={`${styles.carouselFront} ${styles.carouselEdge} ${styles.carouselBackCrop}`}
            aria-hidden="true"
          >
            <motion.div className={styles.carouselTrack} style={{ x: trackX }}>
              {semesters.map((semester, i) => renderPanel(semester, i, 'front'))}
            </motion.div>
          </div>
        </div>

        {/* Over the photo, inverting it - see CarouselOverlay. */}
        {[false, true].map((lift) => (
          <CarouselOverlay
            key={lift ? 'lift' : 'ink'}
            lift={lift}
            semesters={semesters}
            index={index}
            reducedMotion={reducedMotion}
            go={go}
            setIndex={setIndex}
            hoverDot={hoverDot}
            setHoverDot={setHoverDot}
          />
        ))}
      </div>
    </section>
  );
}
