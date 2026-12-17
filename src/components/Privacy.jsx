import { useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import applyStyles from '../css/Apply.module.css';
import contactStyles from '../css/Contact.module.css';
import styles from '../css/Privacy.module.css';
import useInViewOnce from './useInViewOnce';
import { FixedStarField } from './StarField';
import JoinScene from './JoinScene';
import PrivacyStatement from './PrivacyStatement';

const RUNS = [{ text: "What this site collects, and what it doesn't." }];

/*
 * The contact page's opening, stacked down the left, and the statement under it
 * as plain reading text: it is there to be read, so it is simply there, with
 * nothing coming in.
 */
export default function Privacy() {
  const headRef = useRef(null);
  const headIn = useInViewOnce(headRef, 0);
  const reducedMotion = useReducedMotion();

  return (
    <>
      <FixedStarField />
      <div className={`${applyStyles.applyWrapper} ${styles.page} limitWidth`}>
        <div ref={headRef} className={contactStyles.main}>
          <JoinScene
            titleAs="h1"
            arrived={headIn}
            reducedMotion={reducedMotion}
            title="Privacy."
            headClassName={contactStyles.head}
            runs={RUNS}
            button={null}
          />
        </div>

        <article className={styles.statement}>
          <PrivacyStatement />
        </article>
      </div>
    </>
  );
}
