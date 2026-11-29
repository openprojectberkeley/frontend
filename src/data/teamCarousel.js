/*
 * The semesters in the about page's team carousel, newest first: the carousel
 * opens on the first one.
 *
 * Each semester's photo is a stack of parallax layers in
 * images/about/<semester>/carousel_<code>/ - layer1.webp the background, each
 * higher layer a cut-out in front of the one before (the PNGs beside them are
 * the sources). The folder is found from the label, so "Fall 2026" reads
 * images/about/fall2026/; adding a semester is adding its folder and a line
 * here.
 *
 *   parallax  how far its layers travel (1 when left out)
 *   shiftX    moves the photo sideways, as a share of the frame's width
 *             (negative is left)
 *   shiftY    moves it up or down, as a share of the photo's own height
 *             (positive is down, showing more of its top) - there is only as
 *             much room as the photo is taller than the banner
 *   zoom      enlarges it (1 when left out)
 *   back      how many layers, from layer1 up, are the photo's background -
 *             cropped in from the card's edge together until the photo is
 *             hovered, while the layers above them fill the card (1 when
 *             left out)
 */
export const carouselSemesters = [
  { label: 'Fall 2026', parallax: 0.6, shiftX: 0.03, shiftY: -0.05, back: 1 },
  { label: 'Spring 2026', parallax: 0.6, zoom: 1.05, back: 1 },
  { label: 'Fall 2025', parallax: 0.6, shiftX: -0.03, back: 1 },
  { label: 'Spring 2025', back: 2 },
  { label: 'Fall 2024', back: 1 },
  { label: 'Spring 2024', shiftY: 0.09, back: 1 },
  { label: 'Fall 2023', back: 1 },
  { label: 'Spring 2023', parallax: 0.6, back: 2 },
];
