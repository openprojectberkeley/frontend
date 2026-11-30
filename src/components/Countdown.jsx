import { Fragment, useCallback, useEffect, useState } from 'react';
import styles from '../css/ImmersiveHero.module.css';
import { applicationDeadline } from '../data/recruitmentTimeline';

/*
 * The countdown to applications closing - applicationDeadline.closesAt in
 * data/recruitmentTimeline.js - with the deadline over it. The foot of the
 * home page (HomeJoin, in ImmersiveHero) and the top of the apply page both
 * use it, each with its own button under it, and each switches to what it
 * shows once applications have closed: see useDeadline.
 *
 * It blurs in when `shown` is raised and back out when it is lowered; the
 * styles are .countdown and its parts in ImmersiveHero.module.css.
 */

const COUNTDOWN_UNITS = [
  { label: 'days', ms: 86400000 },
  { label: 'hrs', ms: 3600000 },
  { label: 'min', ms: 60000 },
  { label: 'sec', ms: 1000 },
];

const closesAtMs = Date.parse(applicationDeadline.closesAt);
/*
 * The same moment as words for the line over the countdown - "Sat, 09/05 @
 * 12 PM" - read off closesAt itself in the club's own time, so the line and the
 * countdown can never disagree.
 */
const CLUB_TIME_ZONE = 'America/Los_Angeles';
const closesAtLabel = (() => {
  const at = new Date(closesAtMs);
  const day = new Intl.DateTimeFormat('en-US', {
    timeZone: CLUB_TIME_ZONE,
    weekday: 'short',
    month: '2-digit',
    day: '2-digit',
  }).format(at);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: CLUB_TIME_ZONE,
    hour: 'numeric',
    minute: '2-digit',
  }).formatToParts(at);
  const value = (type) => parts.find((part) => part.type === type)?.value ?? '';
  const minute = value('minute');
  const time = `${value('hour')}${minute && minute !== '00' ? `:${minute}` : ''} ${value('dayPeriod')}`;

  return { day, time };
})();

/* What is left until `to`, as the four units' numbers, two digits at least. */
function countdownParts(to) {
  let left = Math.max(0, to - Date.now());

  return COUNTDOWN_UNITS.map(({ label, ms }) => {
    const value = Math.floor(left / ms);

    left -= value * ms;
    return { label, value: String(value).padStart(2, '0') };
  });
}

/*
 * The countdown itself, ticking once a second on its own state so the hero
 * is not re-rendered with it. The time left is read off the clock each tick
 * rather than counted down, so a tab the browser has been throttling is right
 * again the moment it is looked at. Calls onDone, once, when it runs out.
 *
 * Each digit is in a cell of its own width, so the numbers hold still as
 * they change whatever the face's own figures do. Over it, set to its left
 * end, the deadline itself, which is also all a screen reader is given.
 *
 * `ended` is the countdown once applications have closed: stopped at all
 * zeros and greyed out, with `note` over it in place of the deadline - the
 * apply page's closed state.
 */
export default function Countdown({ shown, onDone, ended = false, note = null, className = '' }) {
  const to = closesAtMs;
  const [parts, setParts] = useState(() => countdownParts(ended ? 0 : to));

  useEffect(() => {
    if (ended) return undefined;

    let timer = null;
    const tick = () => {
      setParts(countdownParts(to));
      if (Date.now() >= to) {
        onDone();
        return;
      }
      // When the seconds next turn over: as what is left crosses a whole
      // second, plus a frame so the floor has certainly moved.
      timer = window.setTimeout(tick, ((to - Date.now()) % 1000) + 16);
    };

    tick();
    return () => window.clearTimeout(timer);
  }, [to, onDone, ended]);

  return (
    <div
      className={`${styles.countdown} ${shown ? styles.countdownShown : ''} ${
        ended ? styles.countdownEnded : ''
      } ${className}`}
    >
      {/* What it counts down to, over its left end - and what a screen reader
          gets in place of numbers changing every second. */}
      {ended ? (
        <p className={`${styles.countdownDue} ${styles.countdownNote}`}>{note}</p>
      ) : (
        <p className={styles.countdownDue}>
          Applications due{' '}
          <span className={styles.countdownDueDate}>
            {closesAtLabel.day} @ {closesAtLabel.time}
          </span>
        </p>
      )}
      <div className={styles.countdownRow}>
      {parts.map((part, index) => (
        <Fragment key={part.label}>
          {index > 0 && (
            <span className={styles.countdownColon} aria-hidden="true">
              :
            </span>
          )}
          <span className={styles.countdownBlock} aria-hidden="true">
            <span className={styles.countdownNumber}>
              {[...part.value].map((digit, digitIndex) => (
                <span key={digitIndex} className={styles.countdownDigit}>
                  {digit}
                </span>
              ))}
            </span>
            <span className={styles.countdownLabel}>{part.label}</span>
          </span>
        </Fragment>
      ))}
      </div>
    </div>
  );
}

const deadlinePassed = () => !(closesAtMs > Date.now());

/*
 * Whether applications have closed, and the function a Countdown calls as it
 * runs out to say so. Closed from the first render on a page opened after the
 * deadline, so the countdown never shows there even for a frame.
 */
export function useDeadline() {
  const [closed, setClosed] = useState(deadlinePassed);
  const close = useCallback(() => setClosed(true), []);

  return [closed, close];
}
