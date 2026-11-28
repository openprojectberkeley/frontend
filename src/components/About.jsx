import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import styles from "../css/About.module.css";
import AboutScene from './AboutScene';
import StarField, { useStarParallax } from './StarField';
import bannerImage from '../images/about/banner_midsems_fa26.jpg';

export default function About() {
  const nextSectionRef = useRef(null);
  const reducedMotion = useReducedMotion();
  /*
   * Whether the opening has been reached, which plays its heading and mission
   * in: raised once its top is a quarter of the way up the window, and left
   * raised, so scrolling away and back finds them as they were.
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
      {/* The cover: the club at Fall 2026 midsems, with a curved bottom edge. */}
      <div className={styles.aboutBanner}>
        <img
          src={bannerImage}
          alt="Open Project members together in a lecture hall at Fall 2026 midsems"
          className={styles.aboutBannerImage}
          draggable={false}
        />
      </div>

      {/* The opening the home page's hero used to end on: the heading, the
          mission and the four values, under the same stars. */}
      <section ref={nextSectionRef} className={styles.aboutScene}>
        <StarField />
        <div className={`${styles.aboutSceneInner} limitWidth`}>
          <AboutScene arrived={arrived} reducedMotion={reducedMotion} />
        </div>
      </section>
    </>
  );
}
