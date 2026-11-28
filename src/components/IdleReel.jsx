import { useEffect, useRef } from 'react';
import styles from '../css/ImmersiveHero.module.css';
import { homeIntroPlaying } from './homeIntro';
import { heroReel } from '../data/heroReel';

/* How long the top of the page has to sit untouched before the reel comes up. */
const IDLE_MS = 4000;
/* The crossfade between two clips - the stylesheet's .idleClip transition.
   The next clip starts this long before the current one ends, so the fade
   finishes on its last frame. */
const FADE_MS = 900;
/* How often to look for the opening having finished, while it plays. */
const INTRO_POLL_MS = 200;

/* Somebody going somewhere: these put the reel away. */
const DISMISS = ['scroll', 'wheel', 'pointerdown', 'touchstart'];
/* Pressing a key holds the reel off, but does not put it away once it is up;
   a key that scrolls the page dismisses it by the scroll. Moving the pointer
   does neither: the reel comes up under a moving cursor, and the sky blob
   the pointer paints goes on over it, tinted into the clip - see
   .idleReel[data-awake] ~ .titleStatic. */

const shuffled = (length) => {
  const order = Array.from({ length }, (_, index) => index);

  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }

  return order;
};

/*
 * The top of the home page's attract mode: when nobody has clicked, scrolled
 * or pressed a key for a few seconds, the backdrop fades over to a
 * blurred, darkened reel of community clips, each played through once from
 * start to finish, going round all of them. A click or a scroll brings the
 * backdrop straight back.
 *
 * Two videos, front and back: the back one loads while the front plays, and
 * fades in over the front one's last moment, so the swap is a crossfade
 * rather than a wait. Nothing loops: a clip whose successor is not ready by
 * the time it ends holds on its last frame until it is.
 *
 * The markup carries no sources, so the pre-rendered page is the same and
 * nothing is downloaded until the reel first wakes. Only on the first screen
 * of the hero - `topUntil` is the playhead past which it stays asleep - and
 * not rendered at all for lite mode or reduced motion; see ImmersiveHero.
 */
export default function IdleReel({ playheadRef, topUntil }) {
  const rootRef = useRef(null);
  const firstRef = useRef(null);
  const secondRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    const videos = [firstRef.current, secondRef.current];

    if (!root || videos.some((video) => !video) || heroReel.length === 0) return undefined;

    /* React does not always set the property on a hydrated element, and an
       unmuted video is not allowed to start on its own. */
    videos.forEach((video) => {
      video.muted = true;
    });

    const order = shuffled(heroReel.length);
    let upNext = 0;
    let front = 0;
    let awake = false;
    let lastActivity = performance.now();
    /* The opening is not the page standing still: the wait starts when it
       ends, which is when its class comes off the root. */
    let inIntro = homeIntroPlaying();
    let introEndsAt = 0;
    let idleTimer = 0;
    let refillTimer = 0;
    let waitingOn = null;

    const load = (slot) => {
      const video = videos[slot];
      const clip = heroReel[order[upNext % order.length]];

      upNext += 1;
      video.preload = 'auto';
      video.poster = clip.poster;
      video.src = clip.video;
      video.load();
    };

    const play = (video) => {
      const playing = video.play();

      if (playing) playing.catch(() => {});
    };

    const stopWaiting = () => {
      if (waitingOn) {
        waitingOn.video.removeEventListener('canplay', waitingOn.handler);
        waitingOn = null;
      }
    };

    const swap = () => {
      if (!awake) return;

      const back = videos[1 - front];

      /* Not there yet: the current clip plays on, or holds its last frame,
         until it is. */
      if (back.readyState < 3) {
        if (!waitingOn) {
          const handler = () => {
            waitingOn = null;
            swap();
          };

          waitingOn = { video: back, handler };
          back.addEventListener('canplay', handler, { once: true });
        }

        return;
      }

      play(back);
      front = 1 - front;
      root.dataset.front = String(front);

      /* Once the old clip has faded out, it becomes the one after next. */
      const old = 1 - front;

      window.clearTimeout(refillTimer);
      refillTimer = window.setTimeout(() => {
        videos[old].pause();
        load(old);
      }, FADE_MS);
    };

    /* The front clip nearing its end - or past it - is the cue for the next. */
    const onProgress = (event) => {
      const video = event.currentTarget;

      if (!awake || video !== videos[front]) return;

      const { currentTime, duration } = video;

      if (video.ended || (Number.isFinite(duration) && currentTime >= duration - FADE_MS / 1000)) {
        swap();
      }
    };

    const wake = () => {
      if (awake || document.hidden) return;

      awake = true;

      /* The first time: the front clip and the one after it. */
      if (!videos[front].getAttribute('src')) {
        load(front);
        load(1 - front);
      }

      root.dataset.awake = '';

      /* Put to sleep while holding a finished clip's last frame: carry on to
         the next rather than playing that one again from the top. */
      if (videos[front].ended) {
        swap();
      } else {
        play(videos[front]);
      }
    };

    const sleep = () => {
      if (!awake) return;

      awake = false;
      delete root.dataset.awake;
      stopWaiting();
      videos.forEach((video) => video.pause());
    };

    /*
     * One timer, not one per event: activity only moves lastActivity, and the
     * timer, when it fires early, sets itself again for what is left.
     */
    const check = () => {
      idleTimer = 0;

      if (document.hidden || playheadRef.current >= topUntil) return;

      if (homeIntroPlaying()) {
        idleTimer = window.setTimeout(check, INTRO_POLL_MS);
        return;
      }

      if (inIntro) {
        inIntro = false;
        introEndsAt = performance.now();
      }

      const left = IDLE_MS - (performance.now() - Math.max(lastActivity, introEndsAt));

      if (left > 0) {
        idleTimer = window.setTimeout(check, left);
        return;
      }

      wake();
    };

    const arm = () => {
      if (!idleTimer) idleTimer = window.setTimeout(check, inIntro ? INTRO_POLL_MS : IDLE_MS);
    };

    const onActivity = () => {
      lastActivity = performance.now();
      sleep();
      arm();
    };

    /* A key while it is down: somebody is there, and the wait starts over. */
    const onKey = () => {
      if (awake) return;

      lastActivity = performance.now();
      arm();
    };

    const onVisibility = () => {
      if (document.hidden) {
        sleep();
      } else {
        onActivity();
      }
    };

    videos.forEach((video) => {
      video.addEventListener('timeupdate', onProgress);
      video.addEventListener('ended', onProgress);
    });
    DISMISS.forEach((type) => window.addEventListener(type, onActivity, { passive: true }));
    window.addEventListener('keydown', onKey, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    arm();

    return () => {
      DISMISS.forEach((type) => window.removeEventListener(type, onActivity));
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearTimeout(idleTimer);
      window.clearTimeout(refillTimer);
      stopWaiting();
      videos.forEach((video) => {
        video.removeEventListener('timeupdate', onProgress);
        video.removeEventListener('ended', onProgress);
        video.pause();
        /* Stops any download still going. */
        video.removeAttribute('src');
        video.load();
      });
    };
  }, [playheadRef, topUntil]);

  return (
    <div ref={rootRef} className={styles.idleReel} data-front="0" aria-hidden="true">
      {/* Muted and inline are what let a clip start on its own. No loop: each
          clip plays once and hands over to the next. */}
      <video
        ref={firstRef}
        className={styles.idleClip}
        muted
        playsInline
        preload="none"
        disablePictureInPicture
        tabIndex={-1}
      />
      <video
        ref={secondRef}
        className={styles.idleClip}
        muted
        playsInline
        preload="none"
        disablePictureInPicture
        tabIndex={-1}
      />
    </div>
  );
}
