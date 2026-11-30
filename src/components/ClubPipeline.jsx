import React from 'react';
import { Link } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import styles from '../css/About.module.css';
import applyStyles from '../css/Apply.module.css';
import heroStyles from '../css/ImmersiveHero.module.css';
import { ScrambleRuns } from './ScrambleText';
import { BODY_AFTER_FLASH_MS, TYPE_HOLD, typeMs } from './AboutSections';
import { clubPipeline } from '../data/clubPipeline';

/*
 * The club's structure as a line of stages - Education, then Projects, then
 * Professional Development - joined by arrows: across on a wide screen, down
 * on a narrow one. Each card comes in a beat after the one before it once the
 * about page raises `arrived`, its mascot drifting at its top-right corner.
 * As it lands its title is highlighted in two strokes (Apply's .flash) and
 * its line typed in after.
 */

/* When each card lands - .pipelineCard's transition-delay - and its title
   flashes a little after. */
const CARD_AT_MS = 350;
const CARD_GAP_MS = 260;
const FLASH_AFTER_CARD_MS = 200;

/* Each mascot floats on a drift of its own, so no two move together. */
const DRIFTS = ['drift1', 'drift3', 'drift5'];

export default function ClubPipeline({ arrived }) {
  const instant = useReducedMotion();

  return (
    <ol
      className={`${styles.pipeline} ${arrived ? `${styles.shown} ${applyStyles.inView}` : ''}`}
      aria-label="How Open Project is structured"
    >
      {clubPipeline.map((stage, index) => {
        const flashAt = CARD_AT_MS + index * CARD_GAP_MS + FLASH_AFTER_CARD_MS;

        return (
          <li
            key={stage.key}
            className={styles.pipelineStage}
            style={{
              '--accent': stage.colour,
              '--hl': stage.colour,
              '--step': index,
              '--flash-at': `${flashAt}ms`,
            }}
          >
            {index > 0 && (
              <span className={styles.pipelineArrow} aria-hidden="true">
                <svg viewBox="0 0 24 24" focusable="false">
                  <path d="M4 12h15M13 6l6 6-6 6" />
                </svg>
              </span>
            )}
            <div className={styles.pipelineCard}>
              <span className={`${styles.pipelineShape} ${heroStyles[DRIFTS[index]]}`} aria-hidden="true">
                <img src={stage.image} alt="" draggable="false" />
              </span>
              <h3 className={styles.pipelineTitle}>
                <span className={applyStyles.flash}>{stage.title}</span>
              </h3>
              <p className={styles.pipelineBody}>
                <ScrambleRuns
                  runs={[{ text: stage.body }]}
                  play={arrived}
                  delay={flashAt + BODY_AFTER_FLASH_MS}
                  duration={typeMs(stage.body)}
                  hold={TYPE_HOLD}
                  instant={instant}
                />
              </p>
              {/* A stage with somewhere to go: plain words and an arrow at the
                  foot of the card. */}
              {stage.link && (
                <Link to={stage.link.to} className={styles.pipelineLink}>
                  {stage.link.label}
                  <span className={styles.pipelineLinkArrow} aria-hidden="true">→</span>
                </Link>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
