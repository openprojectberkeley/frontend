import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useReducedMotion } from 'framer-motion';
import styles from "../css/TeamCarousel.module.css";
import { useScrambleSwap } from './ScrambleText';
import { carouselSemesters } from '../data/teamCarousel';
import { layerDepth, layerSources, photoSource, scrollAtTopExit, useFlatPhoto, useParallax } from './parallaxLayers';
import { ROUTE_MS } from './motion';
import { warmBeforeShowing } from './wipeStore';

/*
 * Each semester's photo comes as a stack of parallax layers - layer1 the
 * background, each higher layer a cut-out that sits in front of the one
 * before - in images/about/<semester>/carousel_<code>/. The pages load the
 * WebP copies; the PNGs are the sources. Beside the folder is carousel.jpg,
 * the flat photo they were cut from, at the same size - what lite mode, so
 * every phone, and reduced motion get (see parallaxLayers). Each comes with
 * smaller copies beside it, for phones (see photoSource). The semesters, and
 * how each one's photo sits, are in data/teamCarousel.js.
 */
const layerFiles = require.context(
  '../images/about',
  true,
  /carousel_\w+\/(layer\d+(-\d+w)?\.webp|variants\.json)$/,
);
const flatFiles = require.context('../images/about', true, /^\.\/\w+\/(carousel(-\d+w)?\.jpg|variants\.json)$/);
const layersFor = (semester) => layerSources(layerFiles, `./${semester}/`);

/*
 * How wide a photo is drawn, for the srcset: the card is the screen's width,
 * and the layers - and the flat photo, drawn as one - are 6% bigger again,
 * more for a shifted or zoomed photo (see .carouselLayer's --layer-scale):
 * 110vw covers them all.
 */
const PHOTO_SIZES = '110vw';

// "Spring 2026" -> images/about/spring2026/.
const semesters = carouselSemesters.map((semester) => {
  const folder = semester.label.toLowerCase().replace(/\s+/g, '');
  const flat = `./${folder}/carousel.jpg`;

  return {
    ...semester,
    layers: layersFor(folder),
    flat: flatFiles.keys().includes(flat) ? photoSource(flatFiles, flat) : null,
  };
});

/*
 * The first semester's layers, decoded ahead of the Board page being shown:
 * started as the page change to it begins, so they are ready to draw by the
 * time the wipe uncovers them rather than all decoding in the page's first
 * frames. The pictures are held on to once decoded, so a later visit finds
 * them in memory rather than decoding them again. Not in lite mode or for
 * reduced motion, which get the flat photo and no wipe to hide the work
 * behind.
 */
const warmed = new Map();

function warmFirstSemester() {
  if (typeof window === 'undefined' || !semesters[0]) return;

  semesters[0].layers.forEach(({ src, srcSet }) => {
    if (warmed.has(src)) {
      warmed.get(src).decode?.().catch(() => {});
      return;
    }

    const image = new Image();
    if (srcSet) {
      image.sizes = PHOTO_SIZES;
      image.srcset = srcSet;
    }
    image.src = src;
    image.decode?.().catch(() => {});
    warmed.set(src, image);
  });
}

warmBeforeShowing('/board', warmFirstSemester);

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
// The momentum never goes quiet in time for a reader swiping again, though:
// it runs on for a second or more, and a swipe started inside it was taken
// for more of the last one and ignored. So a new swipe is also told apart by
// what the momentum never does - pick up again, to more than WHEEL_PICKUP
// times the slowest it has died down to and at least WHEEL_PICKUP_MIN px a
// step, or turn round.
const WHEEL_PICKUP = 2;
const WHEEL_PICKUP_MIN = 6;

// Past the first or last semester the track gives a little and no more: at
// a third of the pull to begin with, easing off to never more than
// EDGE_REACH of the frame's width. A sideways scroll pushing past an end
// lets go and springs back as soon as it eases below EDGE_LET_GO of its
// fastest - the fingers lifting, or their momentum dying down - rather than
// riding the momentum out past the edge.
const EDGE_REACH = 0.06;
const EDGE_LET_GO = 0.5;

// How many of a photo's layers, from the back, are its background - set per
// semester as `back` in data/teamCarousel.js - kept to at least one and to no
// more than the photo has. Those are cropped in from the card's edge until
// hover (see .carouselBack), while the rest fill the card.
const backCount = (semester) =>
  Math.min(semester.layers.length, Math.max(1, semester.back ?? 1));

// Mirrors of .carouselLayer's --parallax-reach-scroll, as a share of the
// card's height, and --parallax-reach-y, in px - see TeamCarousel.module.css.
const SCROLL_REACH = 0.12;
const REACH_Y = 14;

// How much bigger than the card a semester's layers are drawn - .carouselLayer's
// --layer-scale.
const layerScale = (semester) =>
  (1.06 + 2 * Math.abs(semester.shiftX ?? 0)) * (semester.zoom ?? 1);

/*
 * How much taller the background has to be drawn, as a share of its height,
 * to keep its top edge above the card's while it sinks (see .carouselBack
 * .carouselLayer:first-child) - 0 for a photo that already reaches far
 * enough above the card, as most do, which then lines up exactly with its
 * cut-outs.
 *
 * `box` is the card's box the layers are sized against (.carouselBack), and
 * `exit` how far the page's scroll has sunk the layers by the time the
 * card's top leaves the window (see scrollAtTopExit) - past that the edge is
 * out of sight. Its room is how far the photo's top is above the box's, the
 * photo drawn as .carouselLayer draws it: covering the box, centred, moved by
 * shiftY and scaled by layerScale. Its need is the background's sink by
 * then, and its sway with the mouse, and a pixel to spare.
 */
const scrollGrow = (semester, aspect, box, exit) => {
  if (!aspect || !box) return 0;

  const depth = layerDepth(0, semester.layers.length);
  const strength = semester.parallax ?? 1;
  const scale = layerScale(semester);
  const height = Math.max(box.width / aspect, box.height);
  const room = (scale * height) / 2 - (semester.shiftY ?? 0) * height - box.height / 2;
  const need = exit * (1 - depth) * SCROLL_REACH * box.height + depth * strength * REACH_Y + 1;

  return Math.max(0, need - room) / (scale * height);
};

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
  /* The flat photos, not the layers - see parallaxLayers. */
  const flatPhotos = useFlatPhoto();
  const parallax = useParallax(frameRef, flatPhotos);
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
  // giving way grudgingly past either end, and only so far, rather than
  // following the pointer - see EDGE_REACH.
  const placeDragged = (from, offset) => {
    const width = widthRef.current;
    const min = -(count - 1) * width;
    const reach = Math.max(1, width * EDGE_REACH);
    const give = (over) => reach * (1 - Math.exp(-over / (3 * reach)));
    let x = from + offset;

    if (x > 0) x = give(x);
    if (x < min) x = min - give(min - x);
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
   *
   * The neighbours wait until the page is in and the browser has a moment:
   * on arrival only the semester showing is drawn, so the page's first frames
   * decode one photo's layers rather than three - which, at full size on a
   * sharp screen, held the page change up on every visit.
   */
  const [loaded, setLoaded] = useState(() => new Set([0]));
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    let idle = null;
    const timer = window.setTimeout(() => {
      if (window.requestIdleCallback) {
        idle = window.requestIdleCallback(() => setSettled(true), { timeout: 1000 });
      } else {
        setSettled(true);
      }
    }, ROUTE_MS);

    return () => {
      window.clearTimeout(timer);
      if (idle !== null) window.cancelIdleCallback?.(idle);
    };
  }, []);

  useEffect(() => {
    setLoaded((previous) => {
      const near = (settled ? [index - 1, index, index + 1] : [index]).map((i) => (i + count) % count);
      if (near.every((i) => previous.has(i))) return previous;
      return new Set([...previous, ...near]);
    });
  }, [index, count, settled]);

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

  /*
   * The background's box and where the card sits on the page, for
   * scrollGrow: measured on layout, and again whenever the card or the window
   * changes size.
   */
  const backRef = useRef(null);
  const [scrollFit, setScrollFit] = useState(null);

  useLayoutEffect(() => {
    const back = backRef.current;
    const frame = frameRef.current;
    if (!back || !frame) return undefined;

    const measure = () => {
      const rect = frame.getBoundingClientRect();
      const next = {
        box: { width: back.offsetWidth, height: back.offsetHeight },
        exit: scrollAtTopExit(rect.top + window.scrollY, rect.height),
      };

      setScrollFit((previous) => (
        previous
        && previous.box.width === next.box.width
        && previous.box.height === next.box.height
        && Math.abs(previous.exit - next.exit) < 0.001
          ? previous
          : next
      ));
    };

    measure();
    // On the next frame: the new fit re-renders, and resizing what is observed
    // from inside the observer's own callback is a ResizeObserver loop.
    let pending = 0;
    const observer = new ResizeObserver(() => {
      window.cancelAnimationFrame(pending);
      pending = window.requestAnimationFrame(measure);
    });
    observer.observe(back);
    window.addEventListener('resize', measure);

    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(pending);
      window.removeEventListener('resize', measure);
    };
  }, []);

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

    const gesture = {
      travelled: 0,
      turned: false,
      following: false,
      from: 0,
      timer: null,
      // Since turning: which way it was going, and the slowest step since.
      sign: 0,
      floor: Infinity,
      // Pushing past an end: the fastest step so far.
      peak: 0,
    };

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

      if (gesture.turned) {
        const speed = Math.abs(dx);
        const pickedUp = speed > gesture.floor * WHEEL_PICKUP && speed >= WHEEL_PICKUP_MIN;
        // Past a px or two, so the momentum's last flicker of noise isn't one.
        const turnedRound = Math.sign(dx) !== gesture.sign && speed >= 2;

        gesture.floor = Math.min(gesture.floor, speed);
        if (!pickedUp && !turnedRound) return;

        // A new swipe, inside the last one's momentum.
        gesture.turned = false;
        gesture.travelled = 0;
      }

      gesture.travelled += dx;
      const width = frame.offsetWidth || 1;
      const current = indexRef.current;
      const step = gesture.travelled > 0 ? 1 : -1;
      const atEnd = current + step < 0 || current + step > count - 1;

      if (!atEnd && Math.abs(gesture.travelled) >= width * WHEEL_DISTANCE) {
        gesture.turned = true;
        gesture.sign = Math.sign(dx);
        gesture.floor = Infinity;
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
        gesture.peak = 0;
        setDragging(true);
      }

      // Past an end, letting go once the push eases off: back to the end, and
      // the rest of this scroll ignored, as after a turn - a new swipe inside
      // it still counts.
      if (atEnd) {
        const speed = Math.abs(dx);

        gesture.peak = Math.max(gesture.peak, speed);
        if (speed < gesture.peak * EDGE_LET_GO) {
          gesture.turned = true;
          gesture.sign = Math.sign(dx);
          gesture.floor = speed;
          gesture.following = false;
          setDragging(false);
          settleBack.current(current);
          return;
        }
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
   *
   * The flat photo, where it stands in for the layers, is all background: it
   * goes in the first track, held still, and the second is left empty.
   */
  const renderPanel = (semester, i, part) => {
    const flat = flatPhotos && semester.flat;
    const count = flat ? 1 : semester.layers.length;
    const back = flat ? 1 : backCount(semester);
    const sources = flat ? [semester.flat] : semester.layers;
    const layer = ({ src, srcSet }, depth) => (
      <img
        key={src}
        sizes={srcSet ? PHOTO_SIZES : undefined}
        srcSet={srcSet}
        src={src}
        alt=""
        className={styles.carouselLayer}
        style={{ '--depth': layerDepth(depth, count) }}
        draggable={false}
        onLoad={depth === 0 ? noteAspect(semester.label) : undefined}
      />
    );
    const layers = part === 'back'
      ? sources.slice(0, back).map((src, depth) => layer(src, depth))
      : sources.slice(back).map((src, offset) => layer(src, back + offset));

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
          '--scroll-grow': scrollGrow(semester, aspects[semester.label], scrollFit?.box, scrollFit?.exit ?? 1).toFixed(4),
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
          <div
            ref={backRef}
            className={`${styles.carouselBack} ${styles.carouselEdge} ${styles.carouselBackCrop}`}
          >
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
