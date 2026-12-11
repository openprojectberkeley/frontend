/*
 * True only while react-snap is taking the build's snapshots: the same test as
 * the opening's in public/index.html. What renders differently under it must
 * leave the page exactly as a reader's first frame would be, since readers
 * hydrate over the snapshot - see Seo.jsx and ScrambleText.jsx.
 */
export const isSnapshot =
  typeof navigator !== 'undefined' && navigator.userAgent === 'ReactSnap';
