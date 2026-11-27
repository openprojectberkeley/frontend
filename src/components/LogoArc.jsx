import { useId } from 'react';

/*
 * The mark's arc on its own.
 *
 * Same gradient and the same circle as the one in LogoMark, in a viewBox
 * cropped to the shape rather than to the whole logo - so the element's box is
 * the arc, and a caller can place and turn it without allowing for three
 * quarters of an empty square. The crop allows for the stroke: the path is 125
 * units wide with round caps, so the ink reaches 62.5 units beyond it all round.
 *
 * The geometry is a true semicircle, which the mark's own is not. Fitting a
 * circle to the exported path's three on-curve points gives centre
 * (561.456, 577.541) and radius 235.666, but its ends are 178.79 degrees apart
 * rather than 180, and its midpoint sits 1.8 degrees off centre - so it is very
 * slightly lopsided, which shows once it is blown up to most of the screen.
 * This draws the same circle with the ends placed exactly 180 degrees apart,
 * symmetrically about the original's apex, as a single arc command rather than
 * two cubics approximating one.
 *
 * Drawn in its exported orientation, opening to the left. Which way up it ends
 * is the caller's business, and ImmersiveHero turns it to put the opening up.
 */

/* How thick the arc is drawn. Exported because anything riding inside it has
   to size itself against it. */
export const STROKE_WIDTH = 125.107;

/* The circle the exported path is a piece of. Everything below is derived. */
const CENTRE_X = 561.456;
const CENTRE_Y = 577.541;
const RADIUS = 235.666;

/*
 * The chord's direction, from the end drawn first to the end drawn last.
 *
 * Worth knowing because the caller's 112.145deg lays this direction flat along
 * the screen: straightening the arc about its own chord therefore arrives at a
 * level line, with no counter-rotation to unwind as it goes.
 */
const CHORD_X = 0.376949;
const CHORD_Y = 0.926244;

/* The side the bulge hangs off the chord, which is the chord's perpendicular
   the other way about: down the screen, once the caller has turned it. */
const BULGE_X = CHORD_Y;
const BULGE_Y = -CHORD_X;

/*
 * The band's own frame, for anything that has to be drawn along it rather than
 * along the SVG: turned so that x runs down the chord and y across the stroke.
 *
 * Once the caller has laid the chord flat, this frame's x is the screen's
 * horizontal and its y the screen's vertical - the one upside the other, since
 * the chord points to the left of the screen and this y points up it.
 *
 * Moved onto the chord's midpoint and then turned, rather than turned about it:
 * a rotate about a centre holds that centre still but leaves the origin where
 * it was, and what is wanted here is the origin itself on the middle of the
 * band, so that nil is the band's own middle in both directions. The midpoint
 * is the one point the arc holds still as it straightens, so the frame does not
 * move while the shape does.
 */
const CHORD_ANGLE = (Math.atan2(CHORD_Y, CHORD_X) * 180) / Math.PI;
const BAND_FRAME = `translate(${CENTRE_X} ${CENTRE_Y}) rotate(${CHORD_ANGLE.toFixed(3)})`;

/* Half the stroke: one row's share of the band, measured from its middle. */
const HALF_STROKE = STROKE_WIDTH / 2;

/*
 * How far a row's white runs past its own share of the band, which is not the
 * same at the two ends of it.
 *
 * Outwards it has to clear the stroke's own soft edge. The white is not masked
 * to the band: stopped on the mask, it would be only part strength there and
 * the dark stroke would show through as a line above and below the bar. Past
 * the stroke the extra is the page's own colour, so it covers that line and
 * does not itself show.
 *
 * Inwards every unit is a unit of one row's white lying over the other's half,
 * so it is only as much as it has to be: two shapes abutting on an exact line
 * are each anti-aliased against what is behind them and leave a dark seam down
 * the middle of the band, and three units is already several times the width of
 * that seam.
 */
const WIPE_BLEED = 8;
const WIPE_OVERLAP = 3;
const WIPE_HEIGHT = HALF_STROKE + WIPE_BLEED + WIPE_OVERLAP;

/*
 * How much longer the chord grows by the time it is straight. The stroke is
 * 125 units wide with round caps, so at 2.12 the line measures about 1040 units
 * end to end against a 453.6-unit box - near two and a half times the box, far
 * enough that both caps finish well outside the viewport and what crosses the
 * screen is the straight middle of it.
 */
const CHORD_GROW = 2.12;

/*
 * The path, somewhere between the semicircle and a straight line.
 *
 * Both ends slide outwards along the chord while the bulge drops away, the
 * chord's midpoint - which for a semicircle is the circle's own centre - held
 * still throughout, so the shape opens out about the point it was already
 * sitting on instead of drifting as it flattens.
 *
 * At every step it is still one circular arc, just a shallower piece of a
 * bigger circle: a chord of half-length a with a bulge of s belongs to a circle
 * of radius (a^2 + s^2) / 2s. That radius runs away to infinity as the bulge
 * goes, so the last stretch is drawn as the line it has become.
 */
export function arcPath(flat = 0) {
  const f = Math.min(1, Math.max(0, flat));
  const half = RADIUS * (1 + f * (CHORD_GROW - 1));
  const sagitta = RADIUS * (1 - f);

  const x0 = (CENTRE_X - CHORD_X * half).toFixed(3);
  const y0 = (CENTRE_Y - CHORD_Y * half).toFixed(3);
  const x1 = (CENTRE_X + CHORD_X * half).toFixed(3);
  const y1 = (CENTRE_Y + CHORD_Y * half).toFixed(3);

  if (sagitta < 0.5) {
    return `M${x0} ${y0}L${x1} ${y1}`;
  }

  const r = ((half * half + sagitta * sagitta) / (2 * sagitta)).toFixed(3);

  /* Never more than half a circle once it starts flattening, so the large-arc
     flag stays off; the sweep flag is the exported path's, keeping the bulge
     on the side it was always on. */
  return `M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}`;
}

/*
 * The outline of the stroke arcPath(flat) draws, as a shape to fill.
 *
 * What a clip path needs: it clips to fill geometry, and the band is a stroke.
 * Two arcs half a stroke-width either side of the path's own - the same circle,
 * grown and shrunk - joined at each end by a half circle, which is the round
 * cap. Once the path is a straight line, so is this: two parallel lines and the
 * same two caps.
 *
 * Walked the way the path is drawn along its outer edge and back along its
 * inner one, so both caps turn the same way as the outer arc.
 */
export function arcOutline(flat = 0) {
  const f = Math.min(1, Math.max(0, flat));
  const half = RADIUS * (1 + f * (CHORD_GROW - 1));
  const sagitta = RADIUS * (1 - f);
  const x0 = CENTRE_X - CHORD_X * half;
  const y0 = CENTRE_Y - CHORD_Y * half;
  const x1 = CENTRE_X + CHORD_X * half;
  const y1 = CENTRE_Y + CHORD_Y * half;
  const h = HALF_STROKE;
  const n = (value) => value.toFixed(3);

  if (sagitta < 0.5) {
    return (
      `M${n(x0 + BULGE_X * h)} ${n(y0 + BULGE_Y * h)}` +
      `L${n(x1 + BULGE_X * h)} ${n(y1 + BULGE_Y * h)}` +
      `A${n(h)} ${n(h)} 0 0 1 ${n(x1 - BULGE_X * h)} ${n(y1 - BULGE_Y * h)}` +
      `L${n(x0 - BULGE_X * h)} ${n(y0 - BULGE_Y * h)}` +
      `A${n(h)} ${n(h)} 0 0 1 ${n(x0 + BULGE_X * h)} ${n(y0 + BULGE_Y * h)}Z`
    );
  }

  const r = (half * half + sagitta * sagitta) / (2 * sagitta);
  /* The circle's centre: back from the top of the bulge by the radius. */
  const cx = CENTRE_X + BULGE_X * (sagitta - r);
  const cy = CENTRE_Y + BULGE_Y * (sagitta - r);
  const at = (x, y, radius) => `${n(cx + ((x - cx) * radius) / r)} ${n(cy + ((y - cy) * radius) / r)}`;
  const outer = r + h;
  const inner = r - h;

  return (
    `M${at(x0, y0, outer)}` +
    `A${n(outer)} ${n(outer)} 0 0 1 ${at(x1, y1, outer)}` +
    `A${n(h)} ${n(h)} 0 0 1 ${at(x1, y1, inner)}` +
    `A${n(inner)} ${n(inner)} 0 0 0 ${at(x0, y0, inner)}` +
    `A${n(h)} ${n(h)} 0 0 1 ${at(x0, y0, outer)}Z`
  );
}

/*
 * The middle of the band, and how far it is from there to the far end of it.
 *
 * For anything that fills the band outwards from its centre: the point is the
 * top of the bulge, which is the middle of the path's length, and the reach is
 * the distance from there to a stroke end, cap included - so a circle of that
 * radius drawn at that point covers the whole band and no more of one than it
 * has to.
 *
 * Both move as the arc straightens: the middle rides up as the bulge drops
 * away, and the reach grows as the chord does.
 */
export function arcMiddle(flat = 0) {
  const f = Math.min(1, Math.max(0, flat));
  const half = RADIUS * (1 + f * (CHORD_GROW - 1));
  const sagitta = RADIUS * (1 - f);

  return {
    x: CENTRE_X + BULGE_X * sagitta,
    y: CENTRE_Y + BULGE_Y * sagitta,
    reach: Math.sqrt(half * half + sagitta * sagitta) + STROKE_WIDTH / 2,
  };
}

export default function LogoArc({
  className,
  pathRef,
  maskPathRef,
  /* The band's outline, which the caller rewrites per frame with arcOutline
     alongside the paths above. */
  clipPathRef,
  /* The black that fills the band, in two parts - see below: the circle it
     opens out as, and the plain black band it hands over to once full. */
  inkRef,
  inkFillRef,
  inkClassName,
  /*
   * Everything that is only there to get the logos onto the page: the band
   * itself, the black that fills it and the white originals of the rows. Once
   * the wipes have finished, the black copies of the logos are the whole of
   * what is worth looking at and this lot can go - so it is all one group, with
   * one opacity, rather than four things to remember to fade.
   */
  fadeClassName,
  /*
   * The rows that get wiped over, outermost first. Each is { slotRef,
   * rectRef, half }: a ref for the group the row's black copy is drawn into,
   * a ref onto the rect that says how much of the wipe has arrived, and which
   * side of the band's middle the row is on - 1 for the half the chord's frame
   * calls up, -1 for the other.
   */
  wipes = [],
  wipeClassName,
  /*
   * The group that paints each row a second time, in black, over its white.
   * Hidden until a wipe has started: while the arc is still scaling, that
   * second paint is every logo being redrawn for nothing.
   */
  wipesRef,
  /* The rows' black copies within that, without the white they are drawn over:
     hidden on their own on the way back up, when the rows come back as black. */
  twinsRef,
  twinsClassName,
  children,
}) {
  // useId hands back ":r0:"-style strings, which are fine in a fill attribute
  // but invalid in a CSS selector, so drop the colons before they spread.
  const uid = useId().replace(/:/g, '');
  const arcFill = `la-arc-${uid}`;
  const arcMask = `la-arc-mask-${uid}`;
  const arcClip = `la-arc-clip-${uid}`;
  const wipeClip = (index) => `la-arc-wipe-${uid}-${index}`;
  /* Where a row's white starts, in the band's own frame: just the far side of
     the middle for the upper half, well past the edge for the lower. */
  const halfTop = (half) => (half > 0 ? -WIPE_OVERLAP : -HALF_STROKE - WIPE_BLEED);

  /*
   * The shape at rest. Every copy of it - the band, its mask and its black -
   * is handed back to the caller, which rewrites this attribute on each of
   * them per frame as the arc straightens, so none can be left behind.
   */
  const d = arcPath(0);
  const middle = arcMiddle(0);

  return (
    <svg
      className={className}
      viewBox="408.1 277.3 453.6 583.1"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={arcFill} x1="702.708" y1="382.883" x2="511.802" y2="713.629" gradientUnits="userSpaceOnUse">
          <stop stopColor="#EB50A1" />
          <stop offset="1" stopColor="#FF910E" />
        </linearGradient>

        {/*
          The shape itself, painted white, used as a mask for the circle the
          black opens out as.

          The region is given in user space and set wide enough for the path at
          its longest, since the default is worked out from the bounding box of
          the content being masked, which moves.
        */}
        <mask
          id={arcMask}
          maskUnits="userSpaceOnUse"
          x="200"
          y="0"
          width="820"
          height="1200"
        >
          <path
            ref={maskPathRef}
            d={d}
            stroke="#fff"
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
            fill="none"
          />
        </mask>

        {/*
          The same shape again as a clip, for anything riding it. Belt and
          braces: what rides the arc is sized to stay inside it, but a logo is a
          straight rectangle laid across a curve, so how far its ends stand off
          the stroke depends on both how wide it is and how tight the bend - and
          there is no width this cannot answer for.

          A clip and not the mask above: in Chrome, content moving inside a
          masked group is not reliably repainted, and the logos move every
          frame - they were left behind as ghosts, cut off at hard edges or
          missing altogether. A clip path is made from fill geometry rather than
          a stroke, so this is the stroke's outline, drawn as a filled shape.
        */}
        <clipPath id={arcClip} clipPathUnits="userSpaceOnUse">
          <path ref={clipPathRef} d={arcOutline(0)} />
        </clipPath>
        {/*
          How far each wipe has travelled. The rect is in the band's frame, so
          its x runs along the band and its height is the one row's share of the
          stroke; the caller moves its leading edge per frame and this clips
          both the white behind the row and the row drawn over it, so the two
          cannot part company.
        */}
        {wipes.map((wipe, index) => (
          // eslint-disable-next-line react/no-array-index-key
          <clipPath key={index} id={wipeClip(index)} clipPathUnits="userSpaceOnUse">
            <rect
              ref={wipe.rectRef}
              transform={BAND_FRAME}
              x="0"
              y={halfTop(wipe.half)}
              width="0"
              height={WIPE_HEIGHT}
            />
          </clipPath>
        ))}
      </defs>

      <g className={fadeClassName}>
        <path
          ref={pathRef}
          d={d}
          stroke={`url(#${arcFill})`}
          strokeWidth={STROKE_WIDTH}
          strokeLinecap="round"
        />

        {/*
          The black that fills the band.

          Here rather than in the page because of what it has to come out from
          between: over the band's own colour, under the logos riding it. Those
          two are a path and a group inside one SVG, and nothing in the page can
          be put between them - only something in here can.

          Two parts, and only ever one of them on screen.

          While it is spreading, a circle opening out from the middle of the
          band, under a mask of the band, so however big it gets it is only ever
          seen as the band filling in and not a pixel of it reaches the page.
          The caller sets the centre and the radius per frame and takes the
          whole masked group out of the tree outside that stretch.

          Once it has reached the ends, a plain black copy of the band's own
          stroke instead. The mask is what has to be on screen for no longer
          than the spread: Chrome caches a mask's picture and does not
          reliably redraw it when the shape under it changes, so left up
          while the band straightened, the black kept being cut by the bowl
          it had been - most of the flat band went missing, and the white
          clients on it with it - and it was also redrawn, wider than the
          screen, on every frame anything in the band moved, which dragged
          the page at full-screen sizes. The spread is timed to be over
          before the band starts to straighten. A plain stroke has neither
          problem, and full, it is the same shape as the circle cut to the
          band.
        */}
        <g mask={`url(#${arcMask})`} display="none">
          <circle ref={inkRef} className={inkClassName} cx={middle.x} cy={middle.y} r="0" />
        </g>
        <path
          ref={inkFillRef}
          d={d}
          stroke="#000"
          strokeWidth={STROKE_WIDTH}
          strokeLinecap="round"
          visibility="hidden"
        />

        {/* Anything riding the arc goes here, inside the same SVG, so the
            rotation and scale above carry it too - and clipped to the band, so
            none of it can paint outside it. */}
        <g clipPath={`url(#${arcClip})`}>{children}</g>
      </g>

      {/*
        The white running across a row, and the row again in black on top of it.

        The second one is an empty group handed to the row's own ticker, which
        draws its black copy into it from the same loop that places the row -
        so the black copy is on the logo the white copy is under, exactly,
        every frame. Two tickers would be two animations agreeing only for as
        long as they happened to.

        Both are clipped to the same travelling rect, so the white arrives and
        the logos turn with it at one edge. Only the logos take the band's
        clip. The white does not: the band's edge is soft, and a white stopped
        on it leaves a dark line of the stroke above and below the bar. The
        rect runs past that edge, in the page's own colour, and covers it.
      */}
      <g ref={wipesRef}>
        {wipes.map((wipe, index) => (
          // eslint-disable-next-line react/no-array-index-key
          <g key={index} clipPath={`url(#${wipeClip(index)})`}>
            <rect
              className={wipeClassName}
              transform={BAND_FRAME}
              x="-2000"
              y={halfTop(wipe.half)}
              width="4000"
              height={WIPE_HEIGHT}
            />
          </g>
        ))}
        <g ref={twinsRef} className={twinsClassName} clipPath={`url(#${arcClip})`}>
          {wipes.map((wipe, index) => (
            // eslint-disable-next-line react/no-array-index-key
            <g key={index} ref={wipe.slotRef} clipPath={`url(#${wipeClip(index)})`} />
          ))}
        </g>
      </g>
    </svg>
  );
}
