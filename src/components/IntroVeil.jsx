import { useEffect, useRef } from 'react';
import styles from '../css/ImmersiveHero.module.css';
import { INTRO, homeIntroPlaying, introElapsed } from './homeIntro';
import { isLite } from './liteMode';

/* One cell of the veil, in px: coarse enough to read as grain coming apart,
   fine enough not to read as the title's blocks. */
const CELL = 6;

/* What a cell glints with as it opens: the sheet's own warm white. */
const GLINT = [255, 246, 228];

/*
 * The home page's backdrop sparkling in from black - see homeIntro.js.
 *
 * Black over the backdrop and under everything else on the stage, as a canvas
 * a cell to a pixel and stretched without smoothing. Each cell opens at a time
 * of its own, a little sooner towards the bottom right where the backdrop's
 * navy is, and some glint as they go - so the gradient comes through as a
 * scatter of sparks rather than a fade.
 *
 * Always in the tree, so the pre-rendered markup is the same whether the
 * opening plays or not; the stylesheet shows it only under op-intro, already
 * black, before any script has run.
 */
export default function IntroVeil() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;

    /* Lite mode fades it in the stylesheet instead. */
    if (!canvas || isLite || !homeIntroPlaying()) return undefined;

    const rect = canvas.getBoundingClientRect();
    const columns = Math.max(1, Math.ceil(rect.width / CELL));
    const rows = Math.max(1, Math.ceil(rect.height / CELL));
    const context = canvas.getContext('2d');

    if (!context) return undefined;

    canvas.width = columns;
    canvas.height = rows;

    const image = context.createImageData(columns, rows);
    const { data } = image;
    const opens = new Float32Array(columns * rows);
    const glints = new Float32Array(columns * rows);
    const span = INTRO.veilTo - INTRO.veilFrom;

    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const index = row * columns + column;
        const towards = 1 - (column / columns + row / rows) / 2;

        opens[index] = INTRO.veilFrom + span * (0.75 * Math.random() + 0.25 * towards);
        /* Most cells just open; a few flare. */
        glints[index] = Math.random() ** 3;
      }
    }

    let frame = 0;

    const draw = (now) => {
      const elapsed = introElapsed(now);

      for (let index = 0; index < opens.length; index += 1) {
        const since = elapsed - opens[index];
        const at = index * 4;

        if (since < 0) {
          data[at] = 0;
          data[at + 1] = 0;
          data[at + 2] = 0;
          data[at + 3] = 255;
        } else if (since < INTRO.veilGlint) {
          data[at] = GLINT[0];
          data[at + 1] = GLINT[1];
          data[at + 2] = GLINT[2];
          data[at + 3] = Math.round(230 * glints[index] * (1 - since / INTRO.veilGlint));
        } else {
          data[at + 3] = 0;
        }
      }

      context.putImageData(image, 0, 0);
      /* The canvas draws the black from here on. */
      canvas.style.backgroundColor = 'transparent';

      frame = elapsed < INTRO.veilTo + INTRO.veilGlint ? requestAnimationFrame(draw) : 0;
    };

    frame = requestAnimationFrame(draw);

    return () => {
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.introVeil} aria-hidden="true" />;
}
