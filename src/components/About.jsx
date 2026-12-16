import React, { useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import styles from "../css/About.module.css";
import heroStyles from '../css/ImmersiveHero.module.css';
import ClubPipeline from './ClubPipeline';
import { ProjectTracks, SocialsEvents } from './AboutSections';
import { ScrambleRuns } from './ScrambleText';
import useInViewOnce from './useInViewOnce';
import { INTRO, INTRO_MARKS } from '../data/clubPipeline';
import StarField, { useStarParallax } from './StarField';
import { layerDepth, layerSources, photoSource, useFlatPhoto, useParallax } from './parallaxLayers';

/*
 * The cover's photo as parallax layers, back to front - the empty lecture
 * hall, the club, the rows of seats in front of them - and banner.jpg, the
 * flat photo they were cut from, framed the same, for lite mode (so every
 * phone) and reduced motion (see parallaxLayers). Each comes with smaller
 * copies beside it, for phones (see photoSource).
 */
const BANNER_LAYERS = layerSources(
  require.context('../images/about/fall2026/banner_fa26', false, /^\.\/(layer\d+(-\d+w)?\.webp|variants\.json)$/),
);
const BANNER_FLAT = photoSource(
  require.context('../images/about/fall2026', false, /^\.\/(banner(-\d+w)?\.jpg|variants\.json)$/),
  './banner.jpg',
);

/*
 * How wide the photo is drawn, for the srcset: the banner's width, or on a
 * phone the 220px it is held at least times the photo's 2.4:1 - 528px - and
 * 6% bigger again (see .aboutBannerLayer).
 */
const BANNER_SIZES = '(max-width: 528px) 560px, 106vw';
/*
 * The intro is typed in with the scramble once the section is reached: long,
 * so slower than the apply page's lines, with a short scrambling edge.
 */
const INTRO_DELAY_MS = 150;
const INTRO_MS = 2200;
const INTRO_HOLD = 0.04;

/*
 * The intro in runs, its marked phrases in runs of their own so they are
 * typed in with the rest: a squiggle is the home page mission's, moving under
 * the words as they arrive; a highlight is the marker sweeping in under the
 * words once the whole paragraph has been typed (--mark-at), the words turning
 * to ink over it. Marks are found by their words, so a phrase reworded out of
 * the intro simply goes unmarked.
 */
function introRuns(marked) {
  const marks = INTRO_MARKS.map((mark) => ({ ...mark, at: INTRO.indexOf(mark.text) }))
    .filter((mark) => mark.at >= 0)
    .sort((a, b) => a.at - b.at);
  const runs = [];
  let from = 0;

  marks.forEach((mark) => {
    if (mark.at < from) return;
    if (mark.at > from) runs.push({ text: INTRO.slice(from, mark.at) });
    runs.push({
      text: mark.text,
      className:
        mark.kind === 'highlight'
          ? `${heroStyles.highlight} ${styles.introMark} ${marked ? heroStyles.highlightOn : ''}`
          : heroStyles.missionSquiggle,
    });
    from = mark.at + mark.text.length;
  });
  if (from < INTRO.length) runs.push({ text: INTRO.slice(from) });
  return runs;
}

const BANNER_ALT = 'Open Project members together in a lecture hall at Fall 2026 midsems';

/*
 * The cover: the club at Fall 2026 midsems, its bottom edge curving up, its
 * layers drifting apart under the mouse as the Board page's carousel does,
 * and the page's name in white across the middle of it.
 */
function AboutBanner() {
  const bannerRef = useRef(null);
  const flat = useFlatPhoto();
  const parallax = useParallax(bannerRef, flat);
  const sources = flat ? [BANNER_FLAT] : BANNER_LAYERS;

  return (
    <div
      ref={bannerRef}
      className={styles.aboutBanner}
      onPointerMove={parallax.onPointerMove}
      onPointerLeave={parallax.onPointerLeave}
    >
      <div className={styles.aboutBannerPhoto} role="img" aria-label={BANNER_ALT}>
        {sources.map(({ src, srcSet }, depth) => (
          <img
            key={src}
            sizes={srcSet ? BANNER_SIZES : undefined}
            srcSet={srcSet}
            src={src}
            alt=""
            className={styles.aboutBannerLayer}
            style={{ '--depth': layerDepth(depth, sources.length) }}
            draggable={false}
          />
        ))}
      </div>
      <h1 className={styles.aboutBannerTitle}>About Us</h1>
    </div>
  );
}

export default function About() {
  const nextSectionRef = useRef(null);
  const reducedMotion = useReducedMotion();
  /*
   * Whether the opening has been reached, which brings its intro and the
   * club's structure in: raised once its top is a quarter of the way up the
   * window, and left raised, so scrolling away and back finds them as they
   * were. Asked of its position rather than of an IntersectionObserver, which
   * can miss it on a page that arrives under the page change - see useInViewOnce.
   */
  const arrived = useInViewOnce(nextSectionRef, 0.25);

  useStarParallax(nextSectionRef);

  return (
    <>
      <AboutBanner />

      {/* Under the stars: a word on the club, with no heading over it, how it
          is structured, its project tracks, and what it does together. */}
      <section ref={nextSectionRef} className={styles.aboutScene}>
        <StarField />
        <div className={`${styles.aboutSceneInner} limitWidth`}>
          <p
            className={`${styles.aboutIntro} ${arrived ? '' : styles.held}`}
            style={{ '--mark-at': `${INTRO_DELAY_MS + INTRO_MS}ms` }}
          >
            <ScrambleRuns
              runs={introRuns(arrived)}
              play={arrived}
              delay={INTRO_DELAY_MS}
              duration={INTRO_MS}
              hold={INTRO_HOLD}
              instant={reducedMotion}
            />
          </p>
          <ClubPipeline arrived={arrived} />
          <ProjectTracks />
          <SocialsEvents />
        </div>
      </section>
    </>
  );
}
