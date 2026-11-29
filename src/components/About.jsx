import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import styles from "../css/About.module.css";
import ClubPipeline from './ClubPipeline';
import { ProjectTracks, SocialsEvents } from './AboutSections';
import { ScrambleRuns } from './ScrambleText';
import { INTRO } from '../data/clubPipeline';
import StarField, { useStarParallax } from './StarField';
import { layerDepth, useFlatPhoto, useParallax } from './parallaxLayers';
import bannerFlat from '../images/about/fall2026/banner.jpg';
import bannerRoom from '../images/about/fall2026/banner_fa26/layer1.webp';
import bannerPeople from '../images/about/fall2026/banner_fa26/layer2.webp';
import bannerSeats from '../images/about/fall2026/banner_fa26/layer3.webp';

/*
 * The cover's photo as parallax layers, back to front - the empty lecture
 * hall, the club, the rows of seats in front of them - and banner.jpg beside
 * them, the flat photo they were cut from, framed the same, for lite mode and
 * reduced motion (see parallaxLayers).
 */
const BANNER_LAYERS = [bannerRoom, bannerPeople, bannerSeats];
/*
 * The intro is typed in with the scramble once the section is reached: long,
 * so slower than the apply page's lines, with a short scrambling edge.
 */
const INTRO_DELAY_MS = 150;
const INTRO_MS = 2200;
const INTRO_HOLD = 0.04;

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
  const sources = flat ? [bannerFlat] : BANNER_LAYERS;

  return (
    <div
      ref={bannerRef}
      className={styles.aboutBanner}
      onPointerMove={parallax.onPointerMove}
      onPointerLeave={parallax.onPointerLeave}
    >
      <div className={styles.aboutBannerPhoto} role="img" aria-label={BANNER_ALT}>
        {sources.map((src, depth) => (
          <img
            key={src}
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
   * were.
   */
  const [arrived, setArrived] = useState(false);

  useStarParallax(nextSectionRef);

  useEffect(() => {
    const section = nextSectionRef.current;

    if (!section) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setArrived(true);
        observer.disconnect();
      },
      { rootMargin: '0px 0px -25% 0px' },
    );

    observer.observe(section);

    return () => observer.disconnect();
  }, []);

  return (
    <>
      <AboutBanner />

      {/* Under the stars: a word on the club, with no heading over it, how it
          is structured, its project tracks, and what it does together. */}
      <section ref={nextSectionRef} className={styles.aboutScene}>
        <StarField />
        <div className={`${styles.aboutSceneInner} limitWidth`}>
          <p className={`${styles.aboutIntro} ${arrived ? '' : styles.held}`}>
            <ScrambleRuns
              runs={[{ text: INTRO }]}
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
