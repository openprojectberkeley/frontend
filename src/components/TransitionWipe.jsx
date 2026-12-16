import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { animate } from 'framer-motion';
import styles from '../css/TransitionWipe.module.css';
import { blockNoise } from './pixelTrail';
import { directionOf } from './routeOrder';
import {
  BRAND_PHRASE,
  WIPE,
  CHAR_WIDTH,
  COVER_EASE,
  COVER_MS,
  HOLD_MS,
  PASS_IN_EASE,
  PASS_OUT_EASE,
  REVEAL_EASE,
  REVEAL_MS,
  baseShape,
  destinationPhrase,
  fontScale,
  labelOf,
  pixelClip,
  pixelStep,
  pixelThresholds,
  smoothClip,
  onWipeRequest,
  usesPixels,
} from './wipeStore';

/*
 * The marquee wipe, the site's page change.
 *
 * A layer covering the screen grows over the page in one of a few shapes: a
 * plain or grainy backdrop, filled edge to edge with rows of small type
 * drifting sideways, every other row the other way. The rows name the page
 * being gone to, and between them the club. Once the screen is covered the
 * page changes under it, and the layer wipes away to show the new one, which
 * takes the pointer as soon as any of it shows.
 *
 * AnimatedRoutes asks for it whenever the address moves to another page, so
 * a link, back and forward all play it. Lite mode and reduced motion change
 * page at once instead - see wipeOn in wipeStore.js, where WIPE sets the
 * shape, backdrop and type it plays with.
 */
const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

/* How fast the rows drift, in px a second: each row somewhere in here. */
const SPEED_LOW = 70;
const SPEED_HIGH = 140;
/* How far behind the one above each blind starts, as a share of the cover. */
const BLIND_STAGGER = 0.3;

const runEase = (ease) => `cubic-bezier(${ease.join(',')})`;

function tweenProgress(duration, ease, onUpdate) {
  return new Promise((resolve) => {
    animate(0, 1, {
      duration: duration / 1000,
      ease,
      onUpdate,
      onComplete: resolve,
    });
  });
}

function WipeLayer({ run, onCovered, onDone }) {
  const layerRef = useRef(null);
  const rowRefs = useRef([]);
  const callbacks = useRef({ onCovered, onDone });
  callbacks.current = { onCovered, onDone };

  const { geo, shape, font, theme, sizePx, label, seed } = run;
  const base = baseShape(shape);
  const pixel = usesPixels(shape);
  const blinds = shape === 'blinds';

  const fontPx = sizePx * fontScale(font);
  const rowHeight = Math.round(fontPx * 1.6);
  const rowCount = Math.ceil(geo.height / rowHeight);

  /* The rows: what each says, how long its phrase runs before repeating, and
     its own speed and starting point, from the run's seed so the rows don't
     drift in step or line their words up in columns. */
  const rows = useMemo(() => {
    const charPx = fontPx * (CHAR_WIDTH[font] ?? 0.7);

    return Array.from({ length: rowCount }, (_, index) => {
      const destination = index % 2 === 0;
      const phrase = destination ? destinationPhrase(label) : BRAND_PHRASE;
      const repeats = Math.ceil((geo.width * 1.25) / (phrase.length * charPx)) + 1;
      const text = phrase.repeat(repeats);
      const speed = SPEED_LOW + blockNoise(seed, index, 0, 11) * (SPEED_HIGH - SPEED_LOW);
      const duration = (text.length * charPx) / speed;

      return {
        destination,
        text,
        duration,
        delay: -blockNoise(seed, index, 1, 13) * duration,
        // Every other row drifts the other way.
        reverse: index % 2 === 1,
        // The blinds: even rows come in from the left, odd from the right.
        side: index % 2 === 0 ? -1 : 1,
      };
    });
  }, [rowCount, fontPx, font, label, geo.width, seed]);

  /* Pixel shapes: the block grid lines up with the rows. */
  const cell = rowHeight;
  const columns = Math.ceil(geo.width / cell);
  const gridRows = Math.ceil(geo.height / cell);

  useLayoutEffect(() => {
    const layer = layerRef.current;
    let cancelled = false;
    const running = [];

    const clipFor = (phase) => {
      if (!pixel) return (progress) => smoothClip(base, phase, progress, geo);

      const thresholds = pixelThresholds(shape, phase, { ...geo, cell }, columns, gridRows, seed);
      const cache = new Map();

      return (progress) => {
        const step = pixelStep(progress);

        if (!cache.has(step)) {
          cache.set(step, pixelClip(thresholds, phase, progress, columns, gridRows, cell));
        }
        return cache.get(step);
      };
    };

    const playClip = (phase, duration, ease) => {
      const clipAt = clipFor(phase);
      let last = null;

      return tweenProgress(duration, ease, (progress) => {
        const clip = clipAt(progress);

        if (clip !== last && !cancelled) {
          layer.style.clipPath = clip;
          last = clip;
        }
      });
    };

    const playBlinds = (phase, duration, ease) => {
      const count = rowRefs.current.length;
      const each = duration * (1 - BLIND_STAGGER);
      const gap = (duration * BLIND_STAGGER) / Math.max(1, count - 1);

      const animations = rowRefs.current.map((row, index) => {
        const { side } = rows[index];
        const frames =
          phase === 'cover'
            ? [{ transform: `translateX(${side * 101}%)` }, { transform: 'translateX(0)' }]
            : [{ transform: 'translateX(0)' }, { transform: `translateX(${-side * 101}%)` }];
        const animation = row.animate(frames, {
          duration: each,
          delay: index * gap,
          easing: runEase(ease),
          fill: 'both',
        });

        running.push(animation);
        return animation.finished.catch(() => {});
      });

      return Promise.all(animations);
    };

    const play = blinds ? playBlinds : playClip;

    /*
     * The angled wipe is one band crossing the screen rather than a cover and
     * then a reveal: it gathers speed on the way in and is at full speed as
     * its leading edge leaves one side, which is the moment its trailing edge
     * comes in at the other, so the screen is never held covered. The two
     * halves share the length of the other shapes' cover and reveal, so the
     * band has the same speed either side of that moment.
     */
    const pass = base === 'angled';
    const coverMs = pass ? (COVER_MS + REVEAL_MS) / 2 : COVER_MS;
    const revealMs = pass ? (COVER_MS + REVEAL_MS) / 2 : REVEAL_MS;

    (async () => {
      await play('cover', coverMs, pass ? PASS_IN_EASE : COVER_EASE);
      if (cancelled) return;

      // The page changes under the covered screen - see AnimatedRoutes. The
      // change renders straight away (a legacy root renders outside React's
      // events synchronously), so the reveal starts with no dwell on the
      // covered screen: its first frame is the next one, with the new page
      // already in.
      callbacks.current.onCovered(run);

      if (HOLD_MS) await wait(HOLD_MS);
      if (cancelled) return;

      // The new page takes the pointer as soon as any of it shows, through
      // what is still covered as well.
      layer.style.pointerEvents = 'none';

      await play('reveal', revealMs, pass ? PASS_OUT_EASE : REVEAL_EASE);
      if (cancelled) return;

      callbacks.current.onDone(run);
    })();

    return () => {
      cancelled = true;
      running.forEach((animation) => animation.cancel());
    };
    // One run per layer: the layer is keyed by it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Where everything starts, drawn with the first paint so nothing shows
     before the wipe has begun. */
  let initialClip;
  if (!blinds) initialClip = pixel ? 'inset(50%)' : smoothClip(base, 'cover', 0, geo);

  return (
    <div
      ref={layerRef}
      className={styles.layer}
      data-theme={theme}
      data-font={font}
      style={{
        clipPath: initialClip,
        '--font-px': `${fontPx}px`,
        '--row-h': `${rowHeight}px`,
      }}
      aria-hidden="true"
    >
      {rows.map((row, index) => (
        <div
          key={index}
          ref={(element) => {
            rowRefs.current[index] = element;
          }}
          className={styles.row}
          style={{
            top: index * rowHeight,
            '--row-top': `${index * rowHeight}px`,
            transform: blinds ? `translateX(${row.side * 101}%)` : undefined,
          }}
        >
          <div
            className={`${styles.track} ${row.reverse ? styles.trackReverse : ''} ${
              row.destination ? styles.destination : styles.brand
            }`}
            style={{
              animationDuration: `${row.duration.toFixed(2)}s`,
              animationDelay: `${row.delay.toFixed(2)}s`,
            }}
          >
            <span>{row.text}</span>
            <span>{row.text}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

let runCount = 0;

/* How recent a click has to be to count as what started a page change: the
   iris grows from it. Otherwise - back, forward - from the middle. */
const CLICK_FRESH_MS = 800;

export default function TransitionWipe() {
  /* The wipes on screen. Usually one; two when the page changes again while
     the last wipe is still uncovering the new one, the next coming in over
     the old one's tail. */
  const [runs, setRuns] = useState([]);

  /* Where and when the last click was. */
  const clickRef = useRef({ x: 0, y: 0, at: -Infinity });

  const start = useCallback(({ from, to, onCovered }) => {
    const click = clickRef.current;
    const fresh = performance.now() - click.at < CLICK_FRESH_MS;

    const next = {
      id: (runCount += 1),
      onCovered,
      shape: WIPE.shape,
      theme: WIPE.theme,
      font: WIPE.font,
      sizePx: WIPE.size,
      label: labelOf(to),
      seed: Math.floor(Math.random() * 1000),
      geo: {
        width: window.innerWidth,
        height: window.innerHeight,
        x: fresh ? click.x : window.innerWidth / 2,
        y: fresh ? click.y : window.innerHeight / 2,
        direction: directionOf(from, to),
      },
    };

    setRuns((was) => [...was, next]);
  }, []);

  useEffect(() => onWipeRequest(start), [start]);

  /* Clicks, noted on their way down, before anything acts on them. */
  useEffect(() => {
    const note = (event) => {
      clickRef.current = { x: event.clientX, y: event.clientY, at: performance.now() };
    };

    document.addEventListener('pointerdown', note, true);
    return () => document.removeEventListener('pointerdown', note, true);
  }, []);

  const onCovered = useCallback((run) => {
    run.onCovered?.();
  }, []);

  const onDone = useCallback((run) => {
    setRuns((was) => was.filter((other) => other !== run));
  }, []);

  return runs.map((run) => (
    <WipeLayer key={run.id} run={run} onCovered={onCovered} onDone={onDone} />
  ));
}
