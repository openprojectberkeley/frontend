import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import styles from '../css/About.module.css';
import { isLite } from './liteMode';
import useInViewOnce from './useInViewOnce';

/*
 * One project track, with its glyph behind its words - see trackGlyphScene.
 * The scene, and three.js with it, is fetched only once the track is within a
 * screen of being seen, and it only runs while on screen. It tumbles slowly on
 * its own and turns to look toward the cursor wherever it is in the window -
 * not something to grab, just something that notices.
 *
 * In lite mode and for reduced motion it is drawn once and held still. If
 * WebGL is not to be had, the words simply stand on their own.
 *
 * When to fetch it is asked of the track's position (useInViewOnce), not of
 * an IntersectionObserver: arriving from another page by the sliding route,
 * with the main thread busy, an observer can hand over a stale "not near yet"
 * with the real answer behind it, or nothing at all, and the glyph never
 * starts. Whether it is on screen, once running, is still an observer's - the
 * newest of what it reports - and is measured outright when the glyph starts.
 */

/* Fetched once the track is within a screen below the window's bottom edge. */
const LOAD_AHEAD = -1;

const onScreen = (node) => {
  const { top, bottom } = node.getBoundingClientRect();

  return top < window.innerHeight && bottom > 0;
};

export default function TrackGlyph({ kind, label, className, style, children }) {
  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const glyphRef = useRef(null);
  const [ready, setReady] = useState(false);
  const still = useReducedMotion() || isLite;
  const near = useInViewOnce(boxRef, LOAD_AHEAD);

  useEffect(() => {
    const box = boxRef.current;

    if (!box || !near) return undefined;

    let cancelled = false;
    let watcher = null;
    let follow = null;

    import('./trackGlyphScene')
      .then(({ createGlyph }) => {
        if (cancelled || !canvasRef.current) return;

        const glyph = createGlyph(canvasRef.current, kind, { still });

        glyphRef.current = glyph;
        glyph.setVisible(onScreen(box));
        watcher = new IntersectionObserver((entries) => {
          glyph.setVisible(entries[entries.length - 1].isIntersecting);
        });
        watcher.observe(box);
        setReady(true);

        if (!still) {
          follow = (event) => {
            if (event.pointerType !== 'mouse') return;

            const canvas = canvasRef.current;

            if (!canvas) return;

            // From the glyph's own middle, so each looks its own way.
            const { left, top, width, height } = canvas.getBoundingClientRect();

            glyph.aimAt(
              (event.clientX - (left + width / 2)) / (window.innerWidth / 2),
              (event.clientY - (top + height / 2)) / (window.innerHeight / 2),
            );
          };
          window.addEventListener('pointermove', follow, { passive: true });
        }
      })
      .catch((error) => {
        // No WebGL, or the chunk failed: the words stand on their own.
        console.warn(`Track glyph "${kind}" could not start:`, error);
      });

    return () => {
      cancelled = true;
      watcher?.disconnect();
      if (follow) window.removeEventListener('pointermove', follow);
      glyphRef.current?.dispose();
      glyphRef.current = null;
    };
  }, [near, kind, still]);

  return (
    <div
      ref={boxRef}
      className={`${ready ? styles.glyphReady : ''} ${className ?? ''}`}
      style={style}
    >
      <canvas ref={canvasRef} className={styles.trackGlyphCanvas} role="img" aria-label={label} />
      {children}
    </div>
  );
}
