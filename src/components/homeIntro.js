/*
 * The home page's opening: played once, on the first load of the site when it
 * opens at the home page, and never for anyone who has asked for less motion.
 * Coming back to the home page from another one finds it already open.
 *
 * Whether it plays is decided by a script in public/index.html, before the
 * first paint, as the op-intro class on the root: the pages are pre-rendered
 * and hydrated, so the markup cannot depend on it. Every starting state is in
 * the stylesheets under that class, and the parts that need script read it
 * from there.
 *
 * One timeline, in ms from when the app starts it: the pre-rendered page can
 * be on screen well before the script that plays most of this has loaded, so
 * until then every part holds its starting state - the stylesheets' parts as
 * paused animations - and the first part to start the clock adds op-intro-run,
 * which lets them all go together.
 */
export const INTRO = {
  /* The backdrop sparkling in from black, cell by cell. */
  veilFrom: 100,
  veilTo: 1100,
  /* How long a cell glints as it opens. */
  veilGlint: 150,
  /* The title's blocks appearing as pixel art, then turning crisp. */
  pixelFrom: 300,
  pixelTo: 900,
  resolveFrom: 1000,
  resolveTo: 1700,
  /* The call to action scrambling in. */
  ctaFrom: 1500,
  ctaFor: 700,
  /* When it is all over and the class comes off. The header's drop and the
     late fades are in the stylesheets, on the same clock. */
  end: 2600,
};

const root = () => (typeof document === 'undefined' ? null : document.documentElement);

/* Whether the opening is playing right now. */
export const homeIntroPlaying = () => Boolean(root()?.classList.contains('op-intro'));

let startedAt = null;

/* Starts the clock, once; every part calls it, and the first one counts. */
export const startHomeIntro = () => {
  if (startedAt === null && homeIntroPlaying()) {
    startedAt = performance.now();
    root()?.classList.add('op-intro-run');
  }
};

/* How far into the opening we are. */
export const introElapsed = (now = performance.now()) => {
  startHomeIntro();

  return now - (startedAt ?? now);
};

/* Takes the classes off: every starting state goes with them. */
export const endHomeIntro = () => root()?.classList.remove('op-intro', 'op-intro-run');
