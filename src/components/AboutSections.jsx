import React, { useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import styles from '../css/About.module.css';
import applyStyles from '../css/Apply.module.css';
import { ScrambleRuns } from './ScrambleText';
import useInViewOnce from './useInViewOnce';
import TrackGlyph from './TrackGlyph';
import { events, projectTracks, socials } from '../data/clubPipeline';

/*
 * The about page's sections under the club's structure: the project tracks,
 * then socials and events side by side. Each plays in once, the first time it
 * is on screen, the way the apply page's steps do: a heading or title is
 * highlighted in two strokes - a bar wipes in over nothing and
 * straight back out, leaving the words (Apply's .flash) - and the text under
 * it is typed in with the scramble after.
 */

/* The apply page's typing pace: steady per letter, within these bounds. */
const TYPE_MS_PER_LETTER = 14;
const TYPE_MIN_MS = 500;
const TYPE_MAX_MS = 1400;
export const TYPE_HOLD = 0.08;
export const typeMs = (text) =>
  Math.min(TYPE_MAX_MS, Math.max(TYPE_MIN_MS, text.length * TYPE_MS_PER_LETTER));

/* How long after its title starts to flash a body starts typing. */
export const BODY_AFTER_FLASH_MS = 300;

/* The beats in a section: its heading, then each item a step behind. */
const HEADING_AT_MS = 150;
const FIRST_ITEM_AT_MS = 400;
const ITEM_GAP_MS = 180;

const itemAt = (index) => FIRST_ITEM_AT_MS + index * ITEM_GAP_MS;

/*
 * Each section's colour, for its highlights: the tracks are all the Projects
 * stage's green, as they are its kinds of project; socials and events are the
 * values' blue, which the structure above does not use.
 */
const TRACKS_COLOUR = '#4DB6AC';
const COMMUNITY_COLOUR = '#83B8E0';

/* A heading highlighted in on the section's first beat. */
function SectionHeading({ children, colour, as: Tag = 'h2', className = styles.sectionHeading }) {
  return (
    <Tag className={className} style={{ '--hl': colour, '--flash-at': `${HEADING_AT_MS}ms` }}>
      <span className={applyStyles.flash}>{children}</span>
    </Tag>
  );
}

/*
 * One item: its title highlighted at `at`, its line typed in once the bar
 * has gone. With a photo, the photo sits to its left and fades in with the
 * title; an item still waiting on one keeps an empty frame in its place.
 */
function RevealItem({ item, at, play, instant, colour, className }) {
  const framed = 'image' in item;

  return (
    <div
      className={`${styles.revealItem} ${framed ? styles.withPhoto : ''} ${className ?? ''}`}
      style={{ '--hl': colour, '--accent': colour, '--flash-at': `${at}ms` }}
    >
      {framed && (
        <div className={`${styles.revealPhoto} ${play ? styles.photoIn : ''}`}>
          {item.image && <img src={item.image} alt={item.alt ?? ''} loading="lazy" draggable="false" />}
        </div>
      )}
      <div className={styles.revealText}>
        <h3 className={styles.revealTitle}>
          <span className={applyStyles.flash}>{item.title}</span>
        </h3>
        {/* Held back until the section is reached, as its title is: with no
            typing to wait on (lite, reduced motion) it would show early. */}
        <p className={`${styles.revealBody} ${play ? '' : styles.held}`}>
          <ScrambleRuns
            runs={[{ text: item.body }]}
            play={play}
            delay={at + BODY_AFTER_FLASH_MS}
            duration={typeMs(item.body)}
            hold={TYPE_HOLD}
            instant={instant}
          />
        </p>
      </div>
    </div>
  );
}

export function ProjectTracks() {
  const ref = useRef(null);
  const seen = useInViewOnce(ref, 0.2);
  const instant = useReducedMotion();

  return (
    <section
      ref={ref}
      className={`${styles.aboutSection} ${seen ? applyStyles.inView : ''}`}
      aria-labelledby="project-tracks"
    >
      <SectionHeading colour={TRACKS_COLOUR}>
        <span id="project-tracks">Project Tracks</span>
      </SectionHeading>
      <div className={styles.tracks}>
        {projectTracks.map((track, index) => (
          <TrackGlyph
            key={track.key}
            kind={track.glyph}
            label={track.glyphLabel}
            className={styles.track}
            style={{ '--step': index }}
          >
            <RevealItem
              item={track}
              at={itemAt(index)}
              play={seen}
              instant={instant}
              colour={TRACKS_COLOUR}
            />
          </TrackGlyph>
        ))}
      </div>
    </section>
  );
}

/* Socials on the left, events on the right; one under the other on a phone. */
export function SocialsEvents() {
  const ref = useRef(null);
  const seen = useInViewOnce(ref, 0.2);
  const instant = useReducedMotion();

  const column = (title, items) => (
    <div className={styles.column}>
      <SectionHeading colour={COMMUNITY_COLOUR} className={styles.columnHeading}>
        {title}
      </SectionHeading>
      {items.map((item, index) => (
        <RevealItem
          key={item.key}
          item={item}
          at={itemAt(index)}
          play={seen}
          instant={instant}
          colour={COMMUNITY_COLOUR}
        />
      ))}
    </div>
  );

  return (
    <section ref={ref} className={`${styles.aboutSection} ${styles.twoCol} ${seen ? applyStyles.inView : ''}`}>
      {column('Socials', socials)}
      {column('Events', events)}
    </section>
  );
}
