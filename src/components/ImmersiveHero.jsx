import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import styles from '../css/ImmersiveHero.module.css';
import homeStyles from '../css/HomePage.module.css';
import LogoMark, { DISC_CENTRE_X, DISC_CENTRE_Y, DISC_WIDTH } from './LogoMark';
import IntroVeil from './IntroVeil';
import { INTRO, endHomeIntro, homeIntroPlaying, introElapsed, startHomeIntro } from './homeIntro';
import scramble from './scramble';
import useTitleRepel, { paintLetters } from './useTitleRepel';
import useTitleReveal from './useTitleReveal';
import useScrollPlayhead from './useScrollPlayhead';
import useScrollCue from './useScrollCue';
import LogoArc, { arcMiddle, arcOutline, arcPath, STROKE_WIDTH } from './LogoArc';
import { clearHeaderTone, setHeaderTone } from './headerTone';
import screenHeight from './screenHeight';
import { isLite, isStillHero } from './liteMode';
import { clamp01 } from './motion';
import ArcTicker from './ArcTicker';
import LogoMarquee from './LogoMarquee';
import MomentStrip, { HIGHLIGHT_TINTS } from './MomentStrip';
import IdleReel from './IdleReel';
import useSkyBlob from './useSkyBlob';
import useStarLight from './useStarLight';
import Countdown, { useDeadline } from './Countdown';
import LogoToss, { primeInk } from './LogoToss';
import { communityMoments } from '../data/communityMoments';
import { MISSION } from '../data/aboutValues';
import StarField, { ABOUT_STARS_REACH, STAR_LAYERS, scatter } from './StarField';
import { clients } from '../data/clientsData';
import { whereWeWork, whereWeWorkRound, whereWeWorkRowScale } from '../data/whereWeWork';
import speechbubble from '../images/speechbubbles.png';
import star from '../images/star.png';
import triangle from '../images/triangle.png';
import astronaut from '../images/circle.png';

/* The wordmark beside the logo, a word at a time: each letter is its own
   element so it can lean away from the pointer - see useTitleRepel. */
const TITLE_WORDS = ['Open', 'Project'];
const TITLE_SUB = 'at Berkeley';

const CTA_LABEL = 'Get Involved';
/* The lines the tagline types out and deletes, in turn, forever. */
const TAGLINES = ['UC Berkeley’s largest tech club.', 'Experience for all.'];
/* Per letter typed and deleted, how long a line holds once typed, and the
   pause on an empty line before the next. */
const TAGLINE_TYPE_MS = 55;
const TAGLINE_DELETE_MS = 28;
const TAGLINE_HOLD_MS = 2400;
const TAGLINE_GAP_MS = 450;
/* When the tagline fades in during the opening - .introLate's delay - which
   is when it starts typing. */
const TAGLINE_INTRO_DELAY_MS = 1900;

/*
 * How long the scroll cue takes to carry the page the one screen to playhead
 * 1.00. Long enough that the zoom reads as a move through the scene rather
 * than a cut to the end of it.
 */
const CUE_SCROLL_MS = 1250;

/*
 * The scenes the pinned stage plays through, as playhead positions: scene one
 * runs to 0.51, scene two from there to 2. The playhead is measured in screens
 * of scrolling, so scene two takes about three times the scroll scene one does,
 * which is what makes the bubbles drift up rather than shoot past.
 *
 * Adding a scene is adding a line here and a block in applyPlayhead; the
 * section grows to suit on its own.
 */
/*
 * How much later, in screens, everything from the community panel on comes
 * up, to leave room under the clients band for Where We Work - see
 * WHERE_GONE_AT. The panel rides the page at the scroll's own rate, so
 * starting it this much later is what puts it this far below.
 */
const WHERE_SPAN = 0.28;

const SCENES = [
  { name: 'zoom into the mark', end: 0.51 },
  { name: 'bubbles rise', end: 2 },
  /* The band is still on its way up when the next scene starts - the two
     overlap by design - so this is where the community starts coming up
     rather than where the band has finished leaving. */
  { name: 'the arc returns', end: 3.2 + WHERE_SPAN },
  /* No stop between the two: the panel comes up and keeps going, and the
     moments follow it on the same travel. */
  { name: 'the community rises', end: 4.0 + WHERE_SPAN },
  /* And the frame is still coasting to a stop as the about sheet comes up:
     scene six opens on scene five finishing, like every scene before it. The
     travel would halt at 7.6 + WHERE_SPAN, after the timeline has ended, but the moments
     have gone from the stage by then. Long enough that the last card in is
     well up the screen, bottom edge and all, before the strip breaks up. */
  { name: 'the moments pass', end: 7.0 + WHERE_SPAN },
  /* Ends the moment the call to apply comes to rest in the middle, so the
     very next scroll lets go of it and brings the footer up - there is
     nothing after it to wait for. See JOIN_AT. */
  { name: 'join us comes up', end: 7.4 + WHERE_SPAN },
];

const TIMELINE_END = SCENES[SCENES.length - 1].end;

/*
 * How much scroll each stretch of the timeline takes on a phone, against a
 * screen of scroll per unit of playhead everywhere else. On a phone the
 * bubbles, the band and the panel take far less room down the screen than on
 * a desktop, so the same scroll there drags; these cut hardest where things
 * are smallest. The zoom and the call to apply keep their full length.
 *
 * Stretches rather than whole scenes, so the handover from the bubbles to the
 * clients can be cut on its own: from 1.6 the stats have risen into the top of
 * a phone's screen and the rest of it is empty until the white comes up over
 * its foot at 2.15, so that stretch goes by at well under a third of a screen.
 *
 * Only the scroll is shortened. Every *_AT and *_OVER is still in playhead
 * units, so each scene plays exactly as it does on a desktop, over less of the
 * page.
 */
const NARROW_SCROLL = [
  { to: 0.51, weight: 1 },
  { to: 1.6, weight: 0.55 },
  { to: 2.15, weight: 0.3 },
  { to: 3.2 + WHERE_SPAN, weight: 0.75 },
  { to: 4.0 + WHERE_SPAN, weight: 0.85 },
  { to: SCENES[SCENES.length - 2].end, weight: 0.85 },
  { to: TIMELINE_END, weight: 1 },
];

/*
 * Each stretch's start and end, in playhead and in screens of scroll on a
 * phone, for the two conversions below.
 */
const NARROW_SPANS = NARROW_SCROLL.reduce((spans, { to, weight }) => {
  const from = spans.length ? spans[spans.length - 1].to : 0;
  const scrollFrom = spans.length ? spans[spans.length - 1].scrollTo : 0;

  return [...spans, { from, to, weight, scrollFrom, scrollTo: scrollFrom + (to - from) * weight }];
}, []);

/*
 * Screens of scroll to a playhead, and back. Straight through on a wide
 * screen; on a phone, piecewise across NARROW_SPANS. Past the end of the
 * timeline, a screen of scroll is a unit of playhead again.
 */
function playheadToScroll(playhead, narrow) {
  if (!narrow) return playhead;

  const span = NARROW_SPANS.find((item) => playhead <= item.to);

  if (!span) {
    const last = NARROW_SPANS[NARROW_SPANS.length - 1];
    return last.scrollTo + (playhead - last.to);
  }

  return span.scrollFrom + (Math.max(playhead, span.from) - span.from) * span.weight;
}

/*
 * One screen of the hero's scroll, in pixels: its pinned stage's height as laid
 * out, which is the unit the playhead is measured in - see useScrollPlayhead.
 */
function screenOf(stage) {
  return (stage && stage.getBoundingClientRect().height) || screenHeight();
}

function scrollToPlayhead(screens, narrow) {
  if (!narrow) return screens;

  const span = NARROW_SPANS.find((item) => screens <= item.scrollTo);

  if (!span) {
    const last = NARROW_SPANS[NARROW_SPANS.length - 1];
    return last.to + (screens - last.scrollTo);
  }

  return span.from + (Math.max(screens, span.scrollFrom) - span.scrollFrom) / span.weight;
}
const ZOOM_END = SCENES[0].end;

/*
 * The bubbles do not stop when scene two's label does - they go on rising
 * behind scene three, which is why their span is named here rather than read
 * off the scene that introduces them.
 *
 * A number and not the end of the timeline: they are long gone behind the
 * white by scene four, and tying them to it would have meant a new scene
 * quietly slowing down an old one.
 */
const BUBBLE_RISE_END = 4.2;

/*
 * Where the stars come up.
 *
 * Over the opening of the scene rather than at the first frame of it. The
 * bubbles get a gate instead - a fade a fiftieth of the scene long, which is
 * only there to stop their float lifting a cap of colour over the fold before
 * the scene has started - because a bubble should look like it has risen into
 * shot. The stars have not risen from anywhere by the time they are seen, so
 * they fade in on their own account.
 */
const STARS_AT = ZOOM_END;
const STARS_OVER = 0.45;

/* Scene three: the arc comes back from beyond the bottom right corner, over
   half a screen of scrolling, and holds for the rest of the timeline. */
const ARC_RETURN_AT = SCENES[1].end;
const ARC_RETURN_OVER = 0.6;

// Where the disc comes to rest: a quarter of the way across, and big enough
// that its radius is a little under a third of the stage's height.
const DISC_REST_X = 0.25;
const DISC_REST_Y = 0.5;
const DISC_REST_RADIUS = 0.29;
// A third of the height is most of the width on a portrait phone, where the
// disc would swallow the screen and leave the bubbles nowhere to be. The cap is
// against width, so the scene composes the same way whatever the shape of the
// viewport.
const DISC_REST_RADIUS_MAX = 0.4;

/*
 * How far the mark travels up during scene two, in vh. Set just under the
 * front bubbles' speed, so it moves with them rather than against them but
 * lags a little and stays in shot longest.
 */
const DISC_DRIFT_VH = 178;

/* Where each overlay blurs itself in - and, scrolling back, out again: the
   disc's as the zoom settles, the Projects block once its bubble is properly in
   frame. The mark only starts drifting once the zoom is under way. */
const DISC_REVEAL_AT = 0.46;
const PROJECTS_REVEAL_AT = 0.86;
const MARK_FLOAT_AT = 0.18;

/*
 * Where the call to action gives up its place. Almost at nil: the first touch
 * of scroll is a statement that you are going somewhere, and the button has
 * said its piece by then. It does not fade across a range - crossing this sets
 * a class and the stylesheet takes it from there - so this is the one moment
 * it goes, not the start of a wipe.
 */
const CTA_HIDE_AT = 0.03;

/*
 * The heading on the arc.
 *
 * 2.4 is the heading's only edge, in both directions: it is the one place it
 * comes and the one place it goes, scrolling down or back up. Nothing else
 * takes it off screen - which is why the dead band below is waived for this
 * flag alone and why the arc straightening no longer fades it out.
 */
const CLIENTS_AT = 2.4;

/*
 * Where the bowl straightens out: both ends swing outwards and come down,
 * until what is left is a level band running off either side of the screen,
 * low down near the bottom of it, with the logos riding along it. The heading
 * comes down with it, so the band arrives under the word and never crosses it.
 *
 * It starts once the ink has turned the band black, so what flattens is the
 * finished band rather than a shape still settling into its colour. And it is
 * over before the wipes start, so what they run across is already straight.
 */
const FLATTEN_AT = 2.5;
const FLATTEN_OVER = 0.15;
/*
 * Where the flat band's bottom edge lands, as a share of the stage's height.
 * Higher on a phone: there the band is a thin strip, and landed near the foot
 * of a tall screen it left everything above it empty. The mission panel is
 * lifted by the difference to keep its place under the heading - see
 * --band-lift on .community.
 */
const BAND_LAND = 0.92;
const BAND_LAND_NARROW = 0.62;
/* How far the circle's centre, which the straight line lands on, sits above the
   holder's own, as a share of the holder's width. */
const ARC_CENTRE_RISE = 0.1572;

/*
 * The black comes into the band. It opens out from the middle of the band as a
 * circle, under the logos and inside the band's own mask, until the whole of
 * the band is black - and the paper shadow it has been sitting on goes with it,
 * drawing in and fading out, so what is left is a flat black band rather than
 * one still pretending to be a sheet lying on the page.
 *
 * Thrown open and coasting, like the arc's own arrival: a fill that starts
 * where it says it does.
 *
 * Over before FLATTEN_AT, and it has to be: the circle is drawn under a mask
 * of the band, and a mask left on screen while the band changes shape is what
 * Chrome fails to redraw - see LogoArc. Once full, a plain black band takes
 * its place and the mask leaves the tree.
 */
const INK_AT = 2.37;
const INK_OVER = 0.12;

/*
 * Each row of logos turns over: a white box runs the length of it, the row's
 * half of the band going white behind the box and every logo in it black as it
 * passes. The rows go opposite ways and one is a little behind the other, so
 * the band reads as two things turning rather than one. Then everything that
 * was holding the logos goes - see the fades below.
 *
 * The playhead only sets this off. Past WIPES_AT the whole of it plays on a
 * clock, at the same pace however fast the page is being scrolled, and on the
 * way back up the same clock plays it backwards - see WIPES_BACK_AT. What the
 * clock cannot do is run straight bars across a band that has been scrolled
 * back into a bowl, which is why these used to be read off the playhead: so
 * the moment the band is anything less than flat the sequence is taken
 * straight back to its start, rather than played back - see the wipe clock
 * in render.
 *
 * Shortly after the flatten, with the band parked low on the screen: the
 * clients have been on it, white on black, since the ink came in. Not on the
 * frame it goes flat - the band's shape and its clip are rewritten every frame
 * of the flatten, and the old timeline always gave them a still beat before
 * anything ran across them.
 */
const WIPES_AT = 2.68;
/* The second row's run, and how far behind it the top row sets off, in ms. */
const WIPE_MS = 480;
const WIPE_STAGGER_MS = 100;

/*
 * With the top row turned over there is nothing left for the band to do. The
 * purple, the black that filled it and the white the rows were turned with
 * were all only ever how the logos got onto the page; what is worth looking at
 * now is the logos, so the rest of it goes and leaves them on the paper.
 *
 * Short, because what is waiting on it is the stroke going, and the white is
 * already lying over it. The white runs past the stroke, so there is no dark
 * edge left to hide; the fade only has to be long enough to be gone.
 */
const BAND_FADE_START_MS = WIPE_STAGGER_MS + WIPE_MS;
const BAND_FADE_MS = 180;

/*
 * The white of the wipes goes after it, not with it.
 *
 * Together, the two fades cross: the white thins at the same rate as the black
 * behind it, and the band spends the middle of the move as a grey bar. Held
 * until the band under it has gone, the white has nothing left to reveal - and
 * it is the paper's own colour, so by then taking it away is not a change
 * anyone can see.
 */
const WIPE_FADE_START_MS = BAND_FADE_START_MS + BAND_FADE_MS;
const WIPE_FADE_MS = 180;
/* The whole sequence, end to end. */
const WIPE_SEQUENCE_MS = WIPE_FADE_START_MS + WIPE_FADE_MS;

/*
 * Then the band, by now just its logos on the paper, goes up with the page at
 * the reader's own rate: one stage height per screen of scrolling, with a
 * short run-up so it does not set off with a jolt.
 *
 * It is parked, low on the screen, for a fifth of a screen after the wipes
 * are set off, which at an ordinary pace is the whole of their sequence. A
 * faster scroll takes it up while they are still playing, which is fine now
 * that nothing in the band is masked - see LogoArc - but the parked stretch
 * is still the moment they are meant to be watched in.
 */
const BAND_SCROLL_AT = WIPES_AT + 0.21;

/*
 * And scrolling back up, the sequence plays backwards from here - a tenth of
 * a screen before the band is back down on its parked spot - rather than from
 * WIPES_AT. Only 0.03 of a screen separates WIPES_AT from the flatten, and
 * anything short of a flat band clears the sequence at once, so a reverse set
 * off there would be cut off before it had begun. From here it has the last
 * of the band's descent and the whole parked stretch to play in: the black
 * comes back over the band, then runs back across the rows to put the white
 * clients on it again, all before the band bends.
 *
 * It also runs quicker going back, by WIPE_BACK_SPEED: undoing is not the
 * moment anyone stops to watch, and it has to fit in a scroll that is
 * already heading somewhere else.
 */
const WIPES_BACK_AT = BAND_SCROLL_AT + 0.1;
const WIPE_BACK_SPEED = 1.5;
const BAND_SCROLL_RAMP = 0.06;

/*
 * The heading goes up with the band, by exactly as much - see --title-exit - so
 * the two keep their spacing and leave as one thing rather than the word
 * running on ahead into the header. Once both are well off the top, the word
 * blurs away, the same blur it arrived out of at 2.4.
 */
const TITLE_GONE_AT = BAND_SCROLL_AT + 1.1;

/*
 * The logos on the band can be pulled off it - see LogoToss - from when the
 * wipes have finished, and the band is paper with the logos dark on it, until
 * the heading goes at TITLE_GONE_AT. Scrolling back into the wipes, or on past
 * that, ends it: whatever was pulled off falls away, and the gaps it left in
 * the rows fill back in. The `toss` flag, worked out in render.
 */

/*
 * Scenes four and five: one travel, at the reader's own rate.
 *
 * The community panel comes up from under the fold while the band is still
 * in the top of the screen, and does not stop in the middle: it keeps going
 * up and off the top, and the moments come up after it, each at its own
 * depth, and leave the same way. Nothing parks, so there is never a fast move
 * between two still frames - everything here is the page being scrolled.
 *
 * Linear, with no easing anywhere on it but the coast at the end. This is the
 * reader's own scrolling, and a scroller that accelerates out from under the
 * hand feels broken rather than smooth.
 */
const PAN_AT = SCENES[2].end;
/* Runs with the moments scene - see SCENES - and coasts to rest past it. */
const PAN_OVER = 4.4;
/*
 * When the mission panel's star and lines blur in, a beat after it starts up
 * the screen - by then its top is a little under four fifths of the way down.
 * They blur back out above it.
 */
const MISSION_IN_AT = PAN_AT + 0.12;
/*
 * Sooner on a phone, where the panel is lifted to sit under the higher band
 * (see --band-lift) and so is well up the screen by PAN_AT: this is when its
 * top is a little over four fifths of the way down.
 */
const MISSION_IN_AT_NARROW = PAN_AT - 0.25;
/*
 * How fast the frame travels, in stage heights per screen of scrolling, for
 * something at z 1 - the panel, and a card at life size. 1 is the page's own
 * rate.
 */
const TRAVEL_RATE = 1;
/*
 * And it coasts to a halt at the end of its span rather than being let go of.
 *
 * Linear up to PAN_SETTLE short of the end, then the speed it had is shed
 * evenly, so it is nil exactly at PAN_AT + PAN_OVER. The coast covers half
 * what the same stretch would have at full speed, so the rate is set to make
 * the whole thing still come to PAN_TRAVEL; and the velocity is continuous
 * where the run hands over, so nothing jumps.
 */
const PAN_SETTLE = 1;
/*
 * And so how far it travels in all, in screens of height, coast included: the
 * travel comes to rest at playhead 7.6 + WHERE_SPAN with every card exactly where
 * communityMoments.js says. The moments are placed in these same units.
 */
const PAN_TRAVEL = TRAVEL_RATE * (PAN_OVER - PAN_SETTLE / 2);

function panScreens(playhead) {
  const rate = PAN_TRAVEL / (PAN_OVER - PAN_SETTLE / 2);
  const runOver = PAN_OVER - PAN_SETTLE;
  const run = clamp01((playhead - PAN_AT) / runOver) * runOver * rate;
  const coast = Math.min(Math.max(playhead - PAN_AT - runOver, 0), PAN_SETTLE);

  return run + rate * (coast - (coast * coast) / (2 * PAN_SETTLE));
}

/*
 * Scene six: the call to apply comes up from the bottom, while the
 * moments are still coasting to their halt.
 *
 * Two things, moving at different rates. The copy is not in the stage: it is
 * the next thing on the page, pulled up by ABOUT_OVERLAP screens so it starts
 * arriving while the stage is still pinned, moved by the scroll itself at the
 * reader's rate, and as tall as it needs to be. The black it reads on is in
 * the stage, behind the moments, and wipes up ahead of the copy - over
 * ABOUT_WIPE_OVER of a screen, eased out, so it leads from the first frame and
 * the copy is never white on paper.
 */
const ABOUT_AT = SCENES[SCENES.length - 2].end;
/*
 * The copy and its black lead the rest of the scene in by this much, in
 * screens, so the heading is already in shot at ABOUT_AT rather than still
 * below the fold. Both together, because the copy is cream with no ground of
 * its own and the wipe has to be ahead of it. The moments' rise and break-up
 * stay on ABOUT_AT.
 */
const ABOUT_COPY_LEAD = 0.12;
const ABOUT_COPY_AT = ABOUT_AT - ABOUT_COPY_LEAD;
const ABOUT_OVERLAP = TIMELINE_END - ABOUT_COPY_AT;
const ABOUT_WIPE_OVER = 0.5;
/* The black's travel, eased out, so it leads from the first frame. */
const aboutWipeAt = (playhead) => {
  const wipe = clamp01((playhead - ABOUT_COPY_AT) / ABOUT_WIPE_OVER);

  return 1 - (1 - wipe) * (1 - wipe);
};
/*
 * The call to apply rides the stage rather than the page, so it can outrun
 * the scroll: it sets off from JOIN_RISE_FROM of a screen below the middle a
 * beat after the black, comes up at several times the scroll's rate and
 * eases out over JOIN_RISE_OVER to rest in the middle of the screen exactly
 * as the timeline ends - so it is the last thing the stage does before it
 * lets go. The black is quicker still to start with, so the words never come
 * up over paper.
 */
const JOIN_AT = ABOUT_COPY_AT + 0.06;
const JOIN_RISE_OVER = TIMELINE_END - JOIN_AT;
const JOIN_RISE_FROM = 0.75;
/*
 * And the moments rise with it: slower than the copy at first, so they read
 * as farther back as the words come up past them, then gathering pace over
 * MOMENTS_LIFT_RAMP until they are outrunning the scroll - MOMENTS_LIFT_TO
 * times its rate - and clear out of the copy's way rather than being left
 * behind under it. The speed climbs evenly, so there is no step in it.
 * Held at the end of the timeline, where the stage lets go and the scroll
 * takes everything at the one rate anyway.
 */
const MOMENTS_LIFT_FROM = 0.45;
const MOMENTS_LIFT_TO = 1.6;
const MOMENTS_LIFT_RAMP = 0.6;
/*
 * And break up as they go: each card falls apart into blocks from its bottom
 * edge up, the lowest cards first - see MomentStrip. Starts a tenth of a
 * screen before the copy does, while the frame is still coasting, so the cards
 * at the top of the screen have begun to go before the lift carries them out
 * of the top of it; over by the time the lift has taken the lowest of them
 * past the header.
 */
const MOMENTS_DISSOLVE_AT = ABOUT_AT - 0.1;
const MOMENTS_DISSOLVE_OVER = 0.45;
/* And from here the cards raise no captions on hover: the call to apply is
   well up over them, and a label would come up on top of its words. */
const MOMENT_CAPTIONS_OFF_AT = ABOUT_AT + 0.2;

function momentsLift(playhead) {
  const t = Math.max(0, Math.min(playhead, TIMELINE_END) - ABOUT_AT);
  const ramp = Math.min(t, MOMENTS_LIFT_RAMP);

  return (
    MOMENTS_LIFT_FROM * ramp +
    ((MOMENTS_LIFT_TO - MOMENTS_LIFT_FROM) * ramp * ramp) / (2 * MOMENTS_LIFT_RAMP) +
    MOMENTS_LIFT_TO * (t - ramp)
  );
}
/*
 * The header goes back to its dark self as the black reaches it. With the
 * wipe's ease-out, its edge is a little under a tenth of a screen from the top
 * - the header's depth - at seven tenths of the way through.
 */
const HEADER_DARK_AT = ABOUT_COPY_AT + ABOUT_WIPE_OVER * 0.7;
/*
 * Where the call to apply counts as arrived: a tenth of a screen into its
 * rise, when its heading is a little way up from the bottom edge, so the
 * words are coming in as they start up the screen rather than rising blank
 * for a stretch first. The blur-in takes long enough that most of it is
 * still watched once they are well in. Its animations run on their own clock
 * from here; see HomeJoin.
 */
const ABOUT_ARRIVED_AT = JOIN_AT + 0.1;
const HEADER_DARK_OVER = 0.05;

/*
 * Where We Work, under the band: its own heading and two rows of the
 * employers' logos in their own colours, waiting just under the fold below the
 * band and going up with it - see --where-exit and .whereWeWork. Its rows only
 * run until it is well off the top of the screen.
 */
const WHERE_GONE_AT = BAND_SCROLL_AT + 1.6;
/* How far past the top of the screen to carry the band before it is certainly
   gone. */
const ARC_EXIT_CLEAR = 48;

const HEADING_FROM = 'Clients';
const HEADING_TO = 'Where We Work';

/*
 * Two rows of client logos inside the stroke, running against each other.
 *
 * A quarter of the stroke either side of the path's own line puts the rows
 * half way out to each edge, which leaves the same clearance outside them as
 * between them.
 *
 * The height stops well short of filling that clearance on purpose: ink hard
 * against the edge of the band reads as a band too small for what is in it. At
 * 28 against a row sitting 31 from the middle, the ink stops 45 out and the
 * stroke runs to 62.5, so 17 units of band stay clear outside the logos even
 * at their biggest.
 *
 * Only the height is set: each logo is as wide as its own proportions make it.
 */
const TICKER_ROW_OFFSET = STROKE_WIDTH / 4;
const TICKER_LOGO_HEIGHT = 28;
/*
 * On a phone the logos take more of the band: 34 against the same row, so the
 * ink stops 48 out, and the narrowest marks at their biggest - SIZE_MAX in
 * ArcTicker, 1.7 times this - still keep a couple of units of band outside.
 */
const TICKER_LOGO_HEIGHT_NARROW = 34;
const NARROW_QUERY = '(max-width: 760px)';

/* Whether the window is phone-narrow, following it as it changes. */
function useNarrow() {
  const [narrow, setNarrow] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(NARROW_QUERY).matches,
  );

  useEffect(() => {
    const query = window.matchMedia(NARROW_QUERY);
    const update = () => setNarrow(query.matches);

    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  return narrow;
}

/*
 * Split by alternating rather than down the middle, so the two rows each get a
 * spread of the list instead of one taking everything up to the halfway point.
 */
const CLIENTS_OUTER = clients.filter((_, index) => index % 2 === 0);
const CLIENTS_INNER = clients.filter((_, index) => index % 2 === 1);
/* Where We Work's two rows, split the same way. */
const WHERE_TOP = whereWeWork.filter((_, index) => index % 2 === 0);
const WHERE_BOTTOM = whereWeWork.filter((_, index) => index % 2 === 1);

/*
 * The white sheet rises while the arc is still growing, and the page turns
 * light underneath it - at the top of the stage, as it reaches the header.
 *
 * The heading on the arc used to flip with it. It does not any more: it is
 * painted in the page's own black at every point in the scene, so what shows
 * of it is only ever the part lying over the arc.
 */
const SHEET_AT = ARC_RETURN_AT;
const SHEET_OVER = 0.75;

/*
 * And the grid printed on that sheet, which is the backdrop every scene from
 * here plays over.
 *
 * Nothing of it is written down. It arrives with the paper, because it is on
 * the paper - the stylesheet takes its opacity from --sheet - and it never
 * leaves, because the paper never does: the white is the page from scene three
 * to the end of the timeline, and a background that saw itself out halfway
 * would only be a light going off.
 */
const HEADER_LIGHT_AT = 2.6;

/*
 * The header's black scrim holds at full strength until the sheet is nearly up
 * and then goes, clearing exactly as the header's own text turns over. It is
 * keyed to the playhead rather than to --sheet, because --sheet has been
 * climbing since the top of the scene and would have faded the scrim out from
 * the start.
 */
const SCRIM_FADE_AT = 2.5;
const SCRIM_FADE_OVER = HEADER_LIGHT_AT - SCRIM_FADE_AT;

/*
 * The pale backdrop that replaces it comes up on a longer, later ramp of its
 * own rather than arriving with the class that turns the text over, which put
 * the whole thing on screen in one step.
 */
const HEADER_WASH_AT = 2.55;
const HEADER_WASH_OVER = 0.32;

/*
 * Crossing a threshold, with a dead band on the way back. Without it a playhead
 * sitting exactly on the line would flip the flag every frame the scroll
 * jitters, and each flip is a React render.
 */
const crossed = (isOn, value, at, band = 0.04) => (isOn ? value >= at - band : value >= at);

/*
 * Drawn from the mark and the palette the rest of the site already uses.
 *
 * `ink` is the colour copy laid over that circle gets highlighted in: the
 * circle's own two stops averaged and taken down to about a third brightness,
 * so the marker reads as a shadow of the thing behind it rather than as a
 * fourth colour. Every one clears 12:1 against white.
 *
 * `violet` is the logo disc's own gradient, which is why the copy on the disc
 * takes its ink from here too.
 */
const BUBBLE_COLOURS = {
  violet: { from: '#6E1FC2', to: '#68E2C3', ink: '#242B41' },
  green: { from: '#F9D85D', to: '#6EE978', ink: '#2D381B' },
  amber: { from: '#EB50A1', to: '#FF910E', ink: '#52261D' },
  magenta: { from: '#C24BCF', to: '#7B4BCF', ink: '#30173E' },
  teal: { from: '#4DB6AC', to: '#2F7F8C', ink: '#132E2F' },
  sky: { from: '#83B8E0', to: '#5EC8FF', ink: '#223743' },
};

/*
 * The bubbles of scene two.
 *
 * Every bubble starts just below the fold and keeps going up for the whole
 * scene rather than rising to a resting place and parking: these are a flow
 * passing through the frame, and the front one is going to carry headings and
 * copy, which has to drift through the middle of the screen and leave.
 *
 * `speed` is how far it travels over the scene, in vh, and is the whole of the
 * parallax - the front bubble covering 212vh while a background one covers 300
 * over the same scroll is what separates the layers. The front layer is still
 * the slower one on purpose: it is the readable one.
 *
 * `stagger` is how far below the fold it waits, so they do not all arrive at
 * once; small values, because they should be on screen early. `size` is a
 * diameter in vmin, `left` a position in percent, `layer` 2 in front of the
 * mark and 0 behind.
 */
/*
 * How far into the rise the bubbles are back to their own opacities, as a
 * fraction of scene two. The slowest of them covers 212vh over the scene, so
 * this is a little over 4vh of travel - past anything floatOrbit can nudge.
 */
const GATE_RISE = 0.02;

const BUBBLES = [
  // Front: the content carrier. Large, slow, in front of the mark. Its stagger
  // is nil, so it clears the fold at the first moment it can and rides close
  // behind the mark rather than trailing half a screen below it.
  { size: 46, left: 74, stagger: 0, speed: 212, colour: 'teal', layer: 2, opacity: 1, content: 'projects' },
  // Back: small and quick, passing behind everything.
  { size: 16, left: 54, stagger: 0, speed: 248, colour: 'green', layer: 0, opacity: 0.68 },
  { size: 11, left: 89, stagger: 6, speed: 292, colour: 'sky', layer: 0, opacity: 0.58 },
  { size: 9, left: 16, stagger: 12, speed: 236, colour: 'violet', layer: 0, opacity: 0.52 },
  { size: 13, left: 64, stagger: 22, speed: 308, colour: 'amber', layer: 0, opacity: 0.46 },
  { size: 7, left: 36, stagger: 30, speed: 268, colour: 'magenta', layer: 0, opacity: 0.44 },
];

/*
 * Scene two's numbers at a playhead, for render and for the scroll timeline
 * below alike, so the two cannot come to disagree.
 */
const easeBoth = (t) => t * t * (3 - 2 * t);
/* How far through the bubbles' rise, linear. */
const riseAt = (playhead) => clamp01((playhead - ZOOM_END) / (BUBBLE_RISE_END - ZOOM_END));
/* The stars fading up over the opening of the scene. */
const starsInAt = (playhead) => easeBoth(clamp01((playhead - STARS_AT) / STARS_OVER));
/* The white sheet rising over the dark - which is also the stars' end. */
const sheetAt = (playhead) => easeBoth(clamp01((playhead - SHEET_AT) / SHEET_OVER));

/*
 * Scene two on the browser's own scroll timeline, where there is one.
 *
 * The page goes on scrolling as a page; what moves with it - the stars, the
 * bubbles, the rocket, the swirl, the field's fade - is handed to the browser
 * as keyframes against a timeline of the section's scroll, and the browser
 * moves them on its compositor, in step with the scroll itself. Written from
 * render, every frame, they could only move as often as the page's script
 * got a frame: on a busy or slow machine the scroll went on and they stayed
 * behind it, which was the lag. And as custom properties, every one written
 * restyled the seventy stars and the flock under it.
 *
 * The keyframes are the same numbers render works out, sampled at playheads
 * and placed where those playheads fall in the scroll - so on a narrow window,
 * whose scenes take less scroll stretch by stretch (NARROW_SCROLL), each
 * stretch's edge is a keyframe of its own and the motion keeps its rate
 * change exactly where render has it.
 *
 * Without ViewTimeline (Firefox, older Safari), render writes the properties
 * as it always did and the stylesheet reads them.
 */
const SCROLL_DRIVEN = typeof window !== 'undefined' && typeof window.ViewTimeline === 'function';

/* The properties the timeline carries instead of render, where it can. */
const SCROLL_DRIVEN_VARS = new Set(
  SCROLL_DRIVEN
    ? [
        '--rise',
        '--bubble-gate',
        '--stars',
        '--zoom',
        '--zoom-dx',
        '--zoom-dy',
        '--word-opacity',
        '--disc-drift',
        '--travel',
        '--community-pre',
        '--moments-lift',
        '--arc',
        '--arc-grow',
        '--arc-rise',
        '--arc-leave',
        '--title-exit',
        '--where-exit',
        '--about-wipe',
        '--join-rise',
      ]
    : [],
);

/*
 * Playheads to keyframe at between `from` and `to`: both ends, every
 * stretch edge between them on a narrow window, any `extra` inside, and every
 * `step` for a curve, which is followed in straight lines that close.
 */
function scrubPoints(from, to, narrow, { step = 0, extra = [] } = {}) {
  const points = new Set([from, to]);

  if (narrow) {
    NARROW_SPANS.forEach(({ to: edge }) => {
      if (edge > from && edge < to) points.add(edge);
    });
  }

  extra.forEach((point) => {
    if (point > from && point < to) points.add(point);
  });

  if (step) {
    for (let point = from + step; point < to - step / 2; point += step) points.add(point);
  }

  return [...points].sort((a, b) => a - b);
}

/*
 * Plays `frameAt(playhead)` against the section's scroll: one keyframe per
 * point, each at the share of the pinned scroll its playhead sits at. Held at
 * either end outside them, as render's clamps hold.
 */
function scrub(element, timeline, narrow, points, frameAt, end = TIMELINE_END) {
  const total = playheadToScroll(TIMELINE_END, narrow);
  /*
   * Keyframed from end to end of the timeline. A first keyframe later than 0,
   * or a last one short of 1, has the gap filled from the element's own
   * stylesheet value - which, with render no longer writing the properties,
   * is the scene's starting pose, and the flock would sink back to it.
   *
   * `end` carries one past the end of the pinned scroll, for a move render
   * goes on with after the stage has let go: the range runs on by as much.
   */
  const span = playheadToScroll(end, narrow);
  const ends = [0, ...points.filter((point) => point > 0 && point < end), end];
  const keyframes = ends.map((playhead) => ({
    offset: clamp01(playheadToScroll(playhead, narrow) / span),
    ...frameAt(playhead),
  }));

  return element.animate(keyframes, {
    timeline,
    rangeStart: 'contain 0%',
    rangeEnd: span > total ? `contain ${((span / total) * 100).toFixed(5)}%` : 'contain 100%',
    fill: 'both',
    easing: 'linear',
  });
}

/* The rise as a number for a calc(), short enough to read in DevTools. */
const riseText = (playhead) => riseAt(playhead).toFixed(5);

/* Scene two's elements in `stage`, onto `timeline`. Returns the animations. */
function scrubSceneTwo(stage, timeline, narrow) {
  const rise = scrubPoints(ZOOM_END, BUBBLE_RISE_END, narrow, {
    extra: [ZOOM_END + GATE_RISE * (BUBBLE_RISE_END - ZOOM_END)],
  });
  /* The swirl's fade tops out at a tenth of the way less a little - see .swirl. */
  const swirl = scrubPoints(ZOOM_END, BUBBLE_RISE_END, narrow, {
    extra: [ZOOM_END + 0.085 * (BUBBLE_RISE_END - ZOOM_END)],
  });
  const field = scrubPoints(STARS_AT, SHEET_AT + SHEET_OVER, narrow, {
    step: 0.02,
    extra: [STARS_AT + STARS_OVER, SHEET_AT],
  });
  const all = (key) => Array.from(stage.querySelectorAll(`.${CSS.escape(styles[key])}`));
  const animations = [];

  all('star').forEach((element) => {
    animations.push(
      scrub(element, timeline, narrow, rise, (playhead) => ({
        transform: `translate(-50%, -50%) translateY(calc(var(--pad, 20vh) - ${riseText(playhead)} * var(--speed, 120vh)))`,
      })),
    );
  });

  all('bubble').forEach((element) => {
    animations.push(
      scrub(element, timeline, narrow, rise, (playhead) => ({
        transform: `translate(-50%, -50%) translateY(calc(var(--pad, 20vh) - ${riseText(playhead)} * var(--speed, 200vh)))`,
        opacity: clamp01(riseAt(playhead) / GATE_RISE).toFixed(4),
      })),
    );
  });

  /* Its opacity stays the stylesheet's: it fades with its copy - see .bubbleImage. */
  all('bubbleImage').forEach((element) => {
    animations.push(
      scrub(element, timeline, narrow, rise, (playhead) => ({
        transform: `translate(0, -50%) translateY(calc(${riseText(playhead)} * var(--speed, 200vh) * 0.12))`,
      })),
    );
  });

  all('swirl').forEach((element) => {
    animations.push(
      scrub(element, timeline, narrow, swirl, (playhead) => ({
        transform: `translateX(-50%) translateY(${(riseAt(playhead) * -90).toFixed(4)}vh)`,
        opacity: Math.min(riseAt(playhead) * 10, 0.85).toFixed(4),
      })),
    );
  });

  all('starField').forEach((element) => {
    animations.push(
      scrub(element, timeline, narrow, field, (playhead) => ({
        opacity: (starsInAt(playhead) * (1 - sheetAt(playhead))).toFixed(4),
      })),
    );
  });

  return animations;
}

/*
 * Scene five on the scroll timeline - see SCROLL_DRIVEN: the mission panel
 * coming up and the moments passing, and scene six's lift carrying the
 * moments out of the copy's way.
 *
 * On the `translate` property rather than `transform`. Each element's
 * transform already holds what is its own - the panel's centring, a card's
 * stagger, depth and drift against the pointer - and `translate` is applied
 * outside all of it, a plain shift on the screen, which is just what
 * --community-pre, --travel and --moments-lift added in there. So the
 * stylesheet's transforms stay as they are, with those three at their
 * defaults of nothing.
 *
 * In vh, which is the stage's own height, so nothing here needs measuring.
 * Run on to where the travel's coast ends, a fifth of a screen past the end
 * of the timeline, as render's travel does.
 */
const PAN_END = PAN_AT + PAN_OVER;

function scrubSceneFive(stage, timeline, narrow) {
  const coastAt = PAN_END - PAN_SETTLE;
  const travelPoints = [
    ...scrubPoints(0, coastAt, narrow, { extra: [PAN_AT] }),
    ...scrubPoints(coastAt, PAN_END, narrow, { step: 0.025 }).slice(1),
  ];
  const liftPoints = scrubPoints(ABOUT_AT, ABOUT_AT + MOMENTS_LIFT_RAMP, narrow, { step: 0.025 });
  const momentPoints = [...new Set([...travelPoints.filter((point) => point >= PAN_AT), ...liftPoints])].sort(
    (a, b) => a - b,
  );
  const vh = (screens) => `${(screens * 100).toFixed(4)}vh`;
  const all = (key) => Array.from(stage.querySelectorAll(`.${CSS.escape(styles[key])}`));
  const animations = [];

  all('community').forEach((element) => {
    animations.push(
      scrub(element, timeline, narrow, travelPoints, (playhead) => ({
        translate: `0px ${vh(Math.max(0, PAN_AT - playhead) - panScreens(playhead))}`,
      }), PAN_END),
    );
  });

  /* Each card at its own depth: the travel times its z, the lift the same
     for all of them - see .moment. */
  all('moment').forEach((element) => {
    animations.push(
      scrub(element, timeline, narrow, momentPoints, (playhead) => ({
        translate: `0px calc(${vh(-panScreens(playhead))} * var(--z, 1) + ${vh(-momentsLift(playhead))})`,
      }), PAN_END),
    );
  });

  return animations;
}

/*
 * Scene six on the scroll timeline - see SCROLL_DRIVEN: the black wiping up
 * behind the moments, the call to apply rising to the middle, and the copy's
 * stars - their parallax against the copy, and their cut at the black's edge.
 *
 * The copy is not in the stage. It is the next thing on the page and goes up
 * with the scroll itself, so where it is on the screen is where it is on the
 * page less the scroll - measured once, here, rather than read every frame -
 * and the stars' two numbers follow from that. Both run on past the end of
 * the pinned scroll, as the page does, to well beyond its foot.
 */
const PAGE_END = TIMELINE_END + 3;

function scrubSceneSix(stage, timeline, narrow, { about }) {
  const all = (key, root = stage) => Array.from(root.querySelectorAll(`.${CSS.escape(styles[key])}`));
  const height = stage.clientHeight;
  const vh = height / 100;
  const animations = [];

  all('aboutWipe').forEach((element) => {
    animations.push(
      scrub(element, timeline, narrow, scrubPoints(ABOUT_COPY_AT, ABOUT_COPY_AT + ABOUT_WIPE_OVER, narrow, { step: 0.01 }), (playhead) => ({
        transform: `translateY(${((1 - aboutWipeAt(playhead)) * 100).toFixed(4)}%)`,
      })),
    );
  });

  all('joinRise').forEach((element) => {
    animations.push(
      scrub(element, timeline, narrow, scrubPoints(JOIN_AT, TIMELINE_END, narrow, { step: 0.005 }), (playhead) => {
        const rise = clamp01((playhead - JOIN_AT) / JOIN_RISE_OVER);

        return { transform: `translateY(${((1 - rise) ** 3 * JOIN_RISE_FROM * 100).toFixed(4)}vh)` };
      }),
    );
  });

  if (!about) return animations;

  /* Where the copy's top is on the screen, from its place on the page. */
  const aboutTop = about.getBoundingClientRect().top + window.scrollY;
  const scrolledAt = (playhead) => playheadToScroll(playhead, narrow) * height;
  const topAt = (playhead) => aboutTop - scrolledAt(playhead);

  /* The stars give back a share of the copy's travel - see .aboutStar. Not in
     lite mode, where they hold still. A straight line in the scroll, so the
     two ends are all of it. */
  if (!isLite) {
    all('aboutStar', about).forEach((element) => {
      animations.push(
        scrub(element, timeline, narrow, [], (playhead) => ({
          transform: `translate(-50%, -50%) translateY(calc(${topAt(playhead).toFixed(3)}px * var(--lag, 0) * -1))`,
        }), PAGE_END),
      );
    });
  }

  /*
   * And cut off at the black's top edge: .aboutWipe starts 5vh above the
   * stage and travels its own height, and the field starts ABOUT_STARS_REACH
   * above the copy. The stage is pinned until the end of the timeline and
   * goes up with the page after it.
   */
  const pinnedUntil = scrolledAt(TIMELINE_END);
  const clipAt = (playhead) => {
    const stageTop = Math.min(0, pinnedUntil - scrolledAt(playhead));
    const wipeTop = stageTop - 5 * vh + (1 - aboutWipeAt(playhead)) * (height + 5 * vh);

    return wipeTop - (topAt(playhead) - ABOUT_STARS_REACH * vh);
  };
  /* Straight lines between the bends, a curve through the wipe, and the
     moment the cut first comes off nothing, found exactly. */
  const bends = scrubPoints(0, PAGE_END, narrow, {
    extra: [ABOUT_COPY_AT, ABOUT_COPY_AT + ABOUT_WIPE_OVER, TIMELINE_END],
  });
  const clipPoints = [...bends, ...scrubPoints(ABOUT_COPY_AT, ABOUT_COPY_AT + ABOUT_WIPE_OVER, narrow, { step: 0.01 })]
    .sort((a, b) => a - b);

  for (let index = 1; index < clipPoints.length; index += 1) {
    let low = clipPoints[index - 1];
    let high = clipPoints[index];

    if ((clipAt(low) > 0) !== (clipAt(high) > 0)) {
      for (let step = 0; step < 40; step += 1) {
        const middle = (low + high) / 2;

        if ((clipAt(middle) > 0) === (clipAt(low) > 0)) low = middle;
        else high = middle;
      }
      clipPoints.push((low + high) / 2);
    }
  }

  all('aboutStars', about).forEach((element) => {
    animations.push(
      scrub(element, timeline, narrow, [...new Set(clipPoints)].sort((a, b) => a - b), (playhead) => ({
        clipPath: `inset(${Math.max(0, clipAt(playhead)).toFixed(3)}px 0px 0px 0px round 50% 50% 0px 0px / 4vh 4vh 0px 0px)`,
      }), PAGE_END),
    );
  });

  return animations;
}

/*
 * The ruling on the paper, measured off the window: the small box snapped to
 * whole device pixels and to a multiple of four of them, so the cell - four
 * of it - lands on the same grid and the two rulings share their lines; the
 * rule at least two device pixels. See render's grid for the why of each.
 */
function gridGeometry(stageWidth, stageHeight, dpr) {
  const vmin = Math.min(stageWidth, stageHeight) / 100;
  const subDevice = Math.round(Math.min(42, Math.max(26, 3.2 * vmin)) * dpr);
  const sub = Math.max(4, Math.round(subDevice / 4) * 4) / dpr;
  const hair = Math.max(2, Math.round(Math.max(1, 0.12 * vmin) * dpr)) / dpr;
  const cell = sub * 4;
  const landedDrift = SHEET_OVER * GRID_RATE * stageHeight;

  return {
    sub,
    hair,
    cell,
    /* The major line the tagline on the paper stands on - see render. */
    lineIndex: Math.round(((0.15 + PAPER_TAGLINE_LINE) * stageHeight + landedDrift) / cell),
  };
}

/*
 * The grid's drift on the scroll timeline - see SCROLL_DRIVEN - and the line
 * printed on it, which keeps pace.
 *
 * The grid is shifted as a layer rather than through its tile: render's
 * background-position repainted the whole paper every frame, from the sheet
 * arriving to the end. Moved by its transform it is painted once. What
 * .grid warns against - a hairline resampled between pixels - is kept out by
 * moving it only in whole device pixels, exactly as render rounds: the drift
 * goes in steps of one device pixel, each step half a pixel early, which is
 * Math.round. And, as render takes it modulo a cell, the layer is a cell
 * taller than its box and goes back down by a cell each time it has risen
 * one - the tile repeats, so that is a step of nothing on the glass.
 *
 * A wide window only. A narrow one plays the timeline over less scroll,
 * stretch by stretch, and the drift - which is the scroll's - would then
 * fall between keyframes mid-pixel; render draws it there as it always has.
 */
function scrubGrid(stage, timeline, narrow) {
  if (narrow) return [];

  const height = stage.clientHeight;
  const dpr = window.devicePixelRatio || 1;
  const { cell, lineIndex } = gridGeometry(stage.clientWidth, height, dpr);
  const pixels = Math.round(cell * dpr);
  const rate = GRID_RATE * height;
  /* Where the drift is `distance` - a straight line in the scroll. */
  const playheadAt = (distance) => SHEET_AT + distance / rate;
  const half = 0.5 / dpr;
  /* Run on, a cell at a time, to beyond the foot of the page. */
  const cells = Math.ceil(((PAGE_END - SHEET_AT) * rate + half) / cell);
  const end = playheadAt(cells * cell - half);
  const span = playheadToScroll(end, narrow);
  const total = playheadToScroll(TIMELINE_END, narrow);
  const offset = (playhead) => clamp01(playheadToScroll(playhead, narrow) / span);
  const options = {
    timeline,
    rangeStart: 'contain 0%',
    rangeEnd: `contain ${((span / total) * 100).toFixed(5)}%`,
    fill: 'both',
  };
  const steps = (count) => `steps(${count}, jump-end)`;
  const animations = [];

  stage.querySelectorAll(`.${CSS.escape(styles.grid)}`).forEach((element) => {
    const keyframes = [{ offset: 0, transform: 'translateY(0px)' }];

    for (let index = 0; index < cells; index += 1) {
      keyframes.push(
        { offset: offset(playheadAt(index * cell - half)), transform: 'translateY(0px)', easing: steps(pixels) },
        { offset: offset(playheadAt((index + 1) * cell - half)), transform: `translateY(${-cell}px)` },
      );
    }

    element.setAttribute('data-scrubbed', '');
    animations.push(element.animate(keyframes, options));
    animations.push({ cancel: () => element.removeAttribute('data-scrubbed') });
  });

  stage.querySelectorAll(`.${CSS.escape(styles.paperTagline)}`).forEach((element) => {
    const top = lineIndex * cell;
    const text = (y) => `translateY(calc(${y.toFixed(3)}px - 100%))`;

    animations.push(
      element.animate(
        [
          { offset: 0, transform: text(top) },
          { offset: offset(playheadAt(-half)), transform: text(top), easing: steps(pixels * cells) },
          { offset: 1, transform: text(top - cells * cell) },
        ],
        options,
      ),
    );
  });

  return animations;
}

/* All of the speed at the start and none at the end - see render's easeOut. */
const easeOutCubic = (t) => 1 - (1 - t) ** 3;

/*
 * Scene three's band, its heading and Where We Work at a playhead, for render
 * and for the scroll timeline alike. `holderWidth` is the band's box as laid
 * out and `stageHeight` the stage's: the band's stroke, and so where it lands
 * and how far it has to rise to be gone, are measured in them.
 *
 * Two journeys, one after the other: down as it straightens, on the same
 * curve, so the line lands low on the stage with the band's bottom edge at
 * BAND_LAND; and then, from the moment it is flat, on up and out of the top at
 * the reader's own rate. arcSettle is what takes the circle's centre onto the
 * line; the drop then carries that line from the middle of the stage down to
 * where it lands. The rise is the page being scrolled - a short run-up, then
 * one stage height per screen - and stops once the band and a little more are
 * past the top, which is what makes it gone rather than nearly gone.
 */
function bandAt(playhead, { holderWidth, stageHeight, narrow }) {
  const arcRaw = clamp01((playhead - ARC_RETURN_AT) / ARC_RETURN_OVER);
  const arc = easeOutCubic(arcRaw);
  const grow = easeBoth(arcRaw);
  const flat = easeBoth(clamp01((playhead - FLATTEN_AT) / FLATTEN_OVER));
  const arcScale = 0.25 + grow * 0.75;
  // The arc's box is 453.6 of its own units across, however wide it is drawn.
  const unit = (holderWidth * arcScale) / 453.6;
  const halfBand = (STROKE_WIDTH / 2) * unit;
  const bandLandY = stageHeight * (narrow ? BAND_LAND_NARROW : BAND_LAND) - halfBand;
  const arcSettle = flat * ARC_CENTRE_RISE * holderWidth * arcScale;
  const drop = flat * (bandLandY - stageHeight / 2);
  const since = Math.max(0, playhead - BAND_SCROLL_AT);
  const riseMax = bandLandY + halfBand + ARC_EXIT_CLEAR;
  const scrolled =
    stageHeight *
    (since <= BAND_SCROLL_RAMP ? (since * since) / (2 * BAND_SCROLL_RAMP) : since - BAND_SCROLL_RAMP / 2);
  const bandRise = Math.min(riseMax, scrolled);

  return {
    arc,
    grow,
    flat,
    unit,
    halfBand,
    bandLandY,
    riseMax,
    bandRise,
    arcRise: arcSettle + drop - bandRise,
    /* The heading moves with the band, by exactly as much, and stops a little
       after it - it sits above the band, so it is off the top first. */
    titleShift: drop - Math.min(riseMax + stageHeight * 0.25, scrolled),
    /* Where We Work, under the band, goes up with it by as much again, and is
       carried on for two more screens, since it is the last of the three to
       leave. */
    whereRise: Math.min(riseMax + stageHeight * 2, scrolled),
  };
}

/* The playhead at which the band's rise has carried it `distance` up. */
function bandRiseAt(distance, stageHeight) {
  const screens = distance / stageHeight;
  const since =
    screens <= BAND_SCROLL_RAMP / 2 ? Math.sqrt(2 * BAND_SCROLL_RAMP * screens) : screens + BAND_SCROLL_RAMP / 2;

  return BAND_SCROLL_AT + since;
}

/*
 * Scene three on the scroll timeline - see SCROLL_DRIVEN: the band coming
 * back, growing and spinning, dropping as it straightens and rising off the
 * top; the heading, the way on to the projects and Where We Work going up
 * with it; and the white sheet coming up over the dark, with the grid's edge
 * keeping to the paper's.
 *
 * Render keeps what cannot be handed over: the band's geometry as it
 * straightens and the logos riding it (SVG, rewritten as it goes), the ink
 * and its shadow (a drop-shadow filter, which the compositor will not carry),
 * the wipes and fades on their own clock, the heading's line as the bowl
 * opens (its `top`, which is layout), and the grid's drift.
 *
 * Every edge where a move changes curve or stops is a keyframe of its own:
 * the run-up into the rise, and the three points the band, the heading and
 * Where We Work stop rising at.
 */
function scrubSceneThree(stage, timeline, narrow, { holder }) {
  if (!holder) return [];

  const geometry = { holderWidth: holder.offsetWidth, stageHeight: stage.clientHeight, narrow };
  const landed = bandAt(BAND_SCROLL_AT, geometry);
  const stops = [
    bandRiseAt(landed.riseMax, geometry.stageHeight),
    bandRiseAt(landed.riseMax + geometry.stageHeight * 0.25, geometry.stageHeight),
    bandRiseAt(landed.riseMax + geometry.stageHeight * 2, geometry.stageHeight),
    /* Lite mode's fade starts two fifths of the way up and is done at four. */
    bandRiseAt(landed.riseMax * 0.4, geometry.stageHeight),
    bandRiseAt(landed.riseMax * 0.8, geometry.stageHeight),
  ];
  const band = [
    ...new Set([
      ...scrubPoints(ARC_RETURN_AT, ARC_RETURN_AT + ARC_RETURN_OVER, narrow, { step: 0.01 }),
      ...scrubPoints(FLATTEN_AT, FLATTEN_AT + FLATTEN_OVER, narrow, { step: 0.005 }),
      ...scrubPoints(BAND_SCROLL_AT, BAND_SCROLL_AT + BAND_SCROLL_RAMP, narrow, { step: 0.005 }),
      ...scrubPoints(BAND_SCROLL_AT + BAND_SCROLL_RAMP, Math.max(...stops), narrow, { extra: stops }),
    ]),
  ].sort((a, b) => a - b);
  /* Close together: the paper travels most of a screen and a quarter on a
     curve, and a straight line between samples has to stay within a tenth
     of a pixel of it. */
  const sheet = scrubPoints(SHEET_AT, SHEET_AT + SHEET_OVER, narrow, { step: 0.005 });
  const all = (key) => Array.from(stage.querySelectorAll(`.${CSS.escape(styles[key])}`));
  const px = (value) => `${value.toFixed(3)}px`;
  const animations = [];

  animations.push(
    scrub(holder, timeline, narrow, band, (playhead) => {
      const at = bandAt(playhead, geometry);
      const frame = {
        transform:
          `translate(-50%, -50%) translateX(calc(${(1 - at.arc).toFixed(5)} * 70vw)) ` +
          `translateY(calc(${(1 - at.arc).toFixed(5)} * 72vh)) translateY(${px(at.arcRise)}) ` +
          `scale(${(0.25 + at.grow * 0.75).toFixed(5)}) translateX(calc(var(--arc-size) * -0.0432))`,
      };

      /* In lite mode the band fades as it goes - see .arcHolder there. */
      if (isLite) {
        frame.opacity = clamp01((0.8 - at.bandRise / at.riseMax) / 0.4).toFixed(4);
      }

      return frame;
    }),
  );

  /* The spin it arrives with, unwinding on the same value as the travel. */
  all('arcSpin').forEach((element) => {
    animations.push(
      scrub(element, timeline, narrow, band, (playhead) => ({
        transform: `rotate(${(112.145 + (1 - bandAt(playhead, geometry).arc) * 430).toFixed(4)}deg)`,
      })),
    );
  });

  all('arcTitle').forEach((element) => {
    animations.push(
      scrub(element, timeline, narrow, band, (playhead) => ({
        transform: `translate(-50%, -50%) translateY(${px(bandAt(playhead, geometry).titleShift)})`,
      })),
    );
  });

  /* On `translate`, outside its transform, which on a phone sits it
     differently above the band - see .browseProjects. */
  all('browseProjects').forEach((element) => {
    animations.push(
      scrub(element, timeline, narrow, band, (playhead) => ({
        translate: `0px ${px(bandAt(playhead, geometry).titleShift)}`,
      })),
    );
  });

  all('whereWeWork').forEach((element) => {
    animations.push(
      scrub(element, timeline, narrow, band, (playhead) => ({
        transform: `translateY(${px(-bandAt(playhead, geometry).whereRise)})`,
      })),
    );
  });

  all('sheet').forEach((element) => {
    animations.push(
      scrub(element, timeline, narrow, sheet, (playhead) => ({
        transform: `translateY(${((1 - sheetAt(playhead)) * 118).toFixed(4)}%)`,
      })),
    );
  });

  /* Revealed, not carried - see .gridSheet: its edge rises with the paper's. */
  all('gridSheet').forEach((element) => {
    animations.push(
      scrub(element, timeline, narrow, sheet, (playhead) => ({
        opacity: sheetAt(playhead).toFixed(4),
        clipPath: `inset(${((1 - sheetAt(playhead)) * 118).toFixed(4)}% 0px 0px 0px round 50% 50% 0px 0px / 13vh 13vh 0px 0px)`,
      })),
    );
  });

  return animations;
}

/*
 * Scene one's measurements, off the page as it is laid out: where the disc's
 * centre is inside the lockup (what the zoom turns about) and on the stage
 * (what has to land on the resting spot), and how far the zoom has to go.
 * None of it moves with the scroll, only with the layout.
 */
function zoomGeometry(stage, lockup, markBox) {
  /* markBox is an HTML wrapper around the <svg> because offsetWidth and
     offsetLeft live on HTMLElement, and an SVGElement has neither. */
  const markWidth = markBox.offsetWidth;
  const markHeight = markBox.offsetHeight;
  const stageWidth = stage.clientWidth;
  const stageHeight = stage.clientHeight;
  const inLockup = offsetWithin(markBox, lockup);
  const onStage = offsetWithin(markBox, stage);
  // Grow until the disc's radius is DISC_REST_RADIUS of the stage's height, no
  // further: the scene ends on a disc the next one can play around, not on a
  // wall of colour.
  const restRadius = Math.min(DISC_REST_RADIUS * stageHeight, DISC_REST_RADIUS_MAX * stageWidth);
  const startRadius = Math.max(1, (DISC_WIDTH * markWidth) / 2);

  return {
    stageWidth,
    stageHeight,
    pivotX: inLockup.x + DISC_CENTRE_X * markWidth,
    pivotY: inLockup.y + DISC_CENTRE_Y * markHeight,
    discX: onStage.x + DISC_CENTRE_X * markWidth,
    discY: onStage.y + DISC_CENTRE_Y * markHeight,
    ratio: Math.max(restRadius / startRadius, 1),
    /*
     * How many times over the mark is drawn, so that it already has the
     * pixels the end of the zoom needs: the zoom's full extent, rounded up.
     * Only moves when the window does - see .markScale.
     */
    supersample: Math.min(MARK_SUPERSAMPLE_MAX, Math.max(1, Math.ceil(restRadius / startRadius))),
  };
}

/* How far through the zoom, eased at both ends. */
const zoomEaseAt = (playhead) => easeBoth(clamp01(playhead / ZOOM_END));

/*
 * The mark joining the flow in scene two: up the stage as the bubbles rise,
 * eased so it gathers pace into the scene rather than starting at speed.
 */
const discDriftAt = (playhead, stageHeight) =>
  -easeBoth(riseAt(playhead)) * DISC_DRIFT_VH * (stageHeight / 100);

/*
 * Where the lockup is at a playhead. Geometric growth, not linear: a dolly
 * reads as a steady approach when the scale multiplies at a constant rate
 * rather than adding at one. Carried, on the same eased value, from where it
 * is laid out to the spot scene one wants the disc in; then up with the drift.
 */
function lockupAt(playhead, geometry) {
  const eased = zoomEaseAt(playhead);
  const drift = discDriftAt(playhead, geometry.stageHeight);

  return {
    zoom: Math.pow(geometry.ratio, eased),
    dx: (geometry.stageWidth * DISC_REST_X - geometry.discX) * eased,
    dy: (geometry.stageHeight * DISC_REST_Y - geometry.discY) * eased + drift,
    drift,
  };
}

/*
 * Scene one on the scroll timeline - see SCROLL_DRIVEN: the zoom and its
 * carry, the word and the cue stepping aside, the disc's stat held at its own
 * size inside the zoom, and the copy beside the disc riding its drift.
 *
 * The bar and the arc flying off, and the disc's paper shadow, stay render's:
 * they are SVG shapes, and the browser can only move an SVG shape from the
 * page's script whichever way it is asked to.
 *
 * Sampled closely through the zoom, where the scale multiplies; a straight
 * line between samples a two-hundredth of a screen apart is within a third of
 * a pixel of the curve at the disc's edge.
 */
function scrubSceneOne(stage, timeline, narrow, { lockup, markBox, cue }) {
  if (!lockup || !markBox) return [];

  const geometry = zoomGeometry(stage, lockup, markBox);
  const zoomPoints = scrubPoints(0, ZOOM_END, narrow, { step: 0.005 });
  const travel = [
    ...zoomPoints,
    ...scrubPoints(ZOOM_END, BUBBLE_RISE_END, narrow, { step: 0.02 }).slice(1),
  ];
  const drift = scrubPoints(ZOOM_END, BUBBLE_RISE_END, narrow, { step: 0.02 });
  const all = (key) => Array.from(stage.querySelectorAll(`.${CSS.escape(styles[key])}`));
  const animations = [];

  animations.push(
    scrub(lockup, timeline, narrow, travel, (playhead) => {
      const { zoom, dx, dy } = lockupAt(playhead, geometry);

      return { transform: `translate(${dx.toFixed(3)}px, ${dy.toFixed(3)}px) scale(${zoom.toFixed(5)})` };
    }),
  );

  // The word and the cue step aside early, while the zoom is still gentle
  // enough that nothing is visibly stretched on the way out.
  all('wordmark').forEach((element) => {
    animations.push(
      scrub(element, timeline, narrow, scrubPoints(0, ZOOM_END * 0.6, narrow), (playhead) => ({
        opacity: (1 - clamp01(playhead / ZOOM_END / 0.6)).toFixed(4),
      })),
    );
  });

  if (cue) {
    animations.push(
      scrub(cue, timeline, narrow, scrubPoints(0, ZOOM_END * 0.2, narrow), (playhead) => ({
        opacity: (1 - clamp01(playhead / ZOOM_END / 0.2)).toFixed(4),
      })),
    );
  }

  /* Undoes the zoom on the stat, so it travels as part of the disc at its own
     size - see .discStat. */
  all('discStat').forEach((element) => {
    animations.push(
      scrub(element, timeline, narrow, zoomPoints, (playhead) => ({
        transform: `scale(${(geometry.supersample / lockupAt(playhead, geometry).zoom).toFixed(5)}) translate(-50%, -50%)`,
      })),
    );
  });

  /* The copy beside the disc takes the drift and none of the zoom - see
     .discCopy - and its picture lags it a little, as .discImage has it. */
  all('discCopy').forEach((element) => {
    animations.push(
      scrub(element, timeline, narrow, drift, (playhead) => ({
        transform: `translateY(calc(-50% + ${discDriftAt(playhead, geometry.stageHeight).toFixed(3)}px))`,
      })),
    );
  });

  all('discImage').forEach((element) => {
    animations.push(
      scrub(element, timeline, narrow, drift, (playhead) => ({
        transform: `translate(0, -50%) translateY(${(discDriftAt(playhead, geometry.stageHeight) * -0.12).toFixed(3)}px)`,
      })),
    );
  });

  return animations;
}

/*
 * The most the mark is drawn over size, against the zoom it has to survive -
 * see .markScale. A phone's zoom is about 14x; the cap keeps a tall, narrow
 * window from asking for a bitmap the size of a wall.
 */
const MARK_SUPERSAMPLE_MAX = 20;

/*
 * Which elements read each of the variables render writes, by their class in
 * the stylesheet. Each is written onto those and nothing else.
 *
 * They used to all go on the stage, and a custom property is inherited: every
 * one that changed restyled every element in the stage - the stars, the
 * bubbles, the band, the moments - to answer something only one
 * corner of it reads. Written on the elements that use it, a change restyles
 * that corner. Anything that does read one of these must sit inside an
 * element listed for it; a variable that is not listed, or whose elements are
 * missing, still goes on the stage.
 */
const VAR_TARGETS = {
  '--zoom': ['lockup'],
  '--zoom-origin-x': ['lockup'],
  '--zoom-origin-y': ['lockup'],
  '--zoom-dx': ['lockup'],
  '--zoom-dy': ['lockup'],
  '--disc-shadow-opacity': ['lockup'],
  '--fly': ['lockup'],
  '--part-opacity': ['lockup'],
  '--part-drift': ['lockup'],
  '--word-opacity': ['lockup'],
  '--bubble-gate': ['bubble'],
  '--rise': ['bubble', 'starField', 'swirl'],
  '--disc-drift': ['discCopy'],
  '--stars': ['starField'],
  /* Only the band's logos, where the scroll timeline moves the sheet, fades
     the stars and reveals the grid - see SCROLL_DRIVEN. */
  '--sheet': [...(SCROLL_DRIVEN ? [] : ['sheet', 'starField', 'gridSheet']), 'arcHolder'],
  '--arc': ['arcHolder'],
  '--arc-grow': ['arcHolder'],
  '--arc-rise': ['arcHolder'],
  '--ink': ['arcHolder'],
  '--band-fade': ['arcHolder'],
  '--wipe-fade': ['arcHolder'],
  '--flat': ['arcTitle', 'browseProjects'],
  '--title-exit': ['arcTitle', 'browseProjects'],
  '--where-exit': ['whereWeWork'],
  '--band-land': ['whereWeWork'],
  // Lite mode only: how far the band is through leaving, which it fades by.
  '--arc-leave': ['arcHolder'],
  '--grid-sub': ['gridSheet'],
  '--grid-hair': ['gridSheet'],
  '--grid-shift': ['gridSheet'],
  '--paper-text-y': ['paperTagline'],
  '--travel': ['community', 'moments'],
  '--community-pre': ['community'],
  '--moments-lift': ['moments'],
  '--about-wipe': ['aboutWipe'],
  '--join-rise': ['joinRise'],
};

/* Every element of the stage each variable goes on, as VAR_TARGETS has it. */
function resolveTargets(stage) {
  const found = {};

  Object.entries(VAR_TARGETS).forEach(([name, classes]) => {
    const elements = classes.flatMap((key) =>
      styles[key] ? Array.from(stage.querySelectorAll(`.${CSS.escape(styles[key])}`)) : [],
    );

    if (elements.length) {
      found[name] = elements;
    }
  });

  return found;
}

/* Scene two's scatter - see scatter in StarField. */
const STAR_SEED = 20260517;

const STARS = STAR_LAYERS.flatMap((layer, index) => {
  const random = scatter(STAR_SEED + index);

  return Array.from({ length: layer.count }, () => {
    const spin = layer.spin * (0.8 + random() * 0.4);

    return {
      left: random() * 100,
      /*
       * How far below the fold it waits, so they keep arriving through the
       * opening of the scene instead of entering as one flock.
       *
       * Spread this wide and no wider: the sheet starts up at playhead 2,
       * barely over a third of the way through the rise, and a square still
       * below the fold by then would never be seen at all.
       */
      pad: random() * 78,
      size: layer.size * (0.75 + random() * 0.5),
      speed: layer.speed * (0.88 + random() * 0.24),
      opacity: layer.opacity * (0.7 + random() * 0.6),
      spin,
      /*
       * One number for both the angle it sits at and where it is in its turn:
       * a square dropped part way into an eighty second rotation is a square at
       * an angle, and no two of them agree on either.
       */
      delay: -random() * spin,
      /* Half of them turning the other way, so the field has no drift of its
         own to notice. */
      reverse: random() < 0.5,
      /* The finest layer is also the most crowded, and is the one a phone does
         without. See .starFine. */
      fine: index === 0,
    };
  });
});

/*
 * A length on the glass, not on the page: whole device pixels, so a rule the
 * size of one of them is actually drawn as one of them.
 *
 * CSS pixels and device pixels only agree at 1x. A 1.25 scale - Windows at
 * 125 percent, a browser zoomed to 80 - makes 32px a 40-pixel stride with a
 * half-pixel left over, and that remainder is what ate a line every few cells.
 */
const snapToDevice = (px, dpr) => Math.round(px * dpr) / dpr;

/* How wide the fade at each end of the flat band's logos is, once the band
   itself has gone, as a share of the stage's width - see the arc's ends in
   render. */
const EDGE_FADE = 0.08;

/* How fast the ruled paper goes up, as a share of the scroll: Board.jsx's
   1 - GRID_LAG, so the paper keeps the same pace on both pages. */
const GRID_RATE = 0.6;

/*
 * The line printed faint across the paper - see .paperTagline. It runs the
 * whole width, the two phrases in turn, with "Experience for all." starting on
 * the page's left margin and more of the same running off to the left of it:
 * PAPER_TAGLINE_BEFORE is set to end where PAPER_TAGLINE_AFTER begins.
 *
 * It sits on one of the grid's major lines. PAPER_TAGLINE_LINE is roughly
 * where, in stage heights from the top of the frame, at the moment the paper
 * has finished arriving - the nearest major line to that is the one it takes.
 * From there it goes up with the ruling, at GRID_RATE, and out of the frame.
 */
const PAPER_TAGLINE_PHRASES = ['Open Project.', 'Experience for all.'];
const PAPER_TAGLINE_REPEATS = 8;
const PAPER_TAGLINE_BEFORE = `${Array(PAPER_TAGLINE_REPEATS).fill(PAPER_TAGLINE_PHRASES.join(' ')).join(' ')} ${PAPER_TAGLINE_PHRASES[0]} `;
const PAPER_TAGLINE_AFTER = Array(PAPER_TAGLINE_REPEATS)
  .fill([...PAPER_TAGLINE_PHRASES].reverse().join(' '))
  .join(' ');
const PAPER_TAGLINE_LINE = 0.16;

/*
 * The words of the hero's scenes, kept apart from where they are laid out so
 * the moving version and the still one under reduced motion - see StillScenes
 * - say exactly the same thing.
 */
/*
 * One stat in the middle of each of scene two's circles: a big number and a
 * short label under it. The disc carries the first, the rising bubble the
 * second.
 */
const DISC_STAT = { value: '100%', label: 'acceptance rate' };
const BUBBLE_STAT = { value: '250+', label: 'members' };

/*
 * Scene four's panel is the club's mission, in the same words the about page
 * types out - see data/aboutValues.js - with no heading over it. Two phrases
 * in it are marked: one set in the title face on a yellow highlight, one
 * underlined with the header's moving squiggle. Found by their words, so the
 * sentence can be reworded in the data and a phrase that is no longer in it
 * simply goes unmarked.
 */
const MISSION_MARKS = [
  { text: 'open community', kind: 'highlight' },
  { text: 'tech projects', kind: 'squiggle' },
];

function MissionSentence() {
  const marks = MISSION_MARKS.map((mark) => ({ ...mark, at: MISSION.indexOf(mark.text) }))
    .filter((mark) => mark.at >= 0)
    .sort((a, b) => a.at - b.at);
  const parts = [];
  let from = 0;

  marks.forEach((mark) => {
    if (mark.at < from) return;
    parts.push(MISSION.slice(from, mark.at));
    parts.push(
      <span
        key={mark.text}
        className={mark.kind === 'highlight' ? styles.missionHighlight : styles.missionSquiggle}
      >
        {mark.text}
      </span>,
    );
    from = mark.at + mark.text.length;
  });
  parts.push(MISSION.slice(from));

  return parts;
}

/*
 * The mission as the home panel sets it: broken into lines by hand, one set
 * for a wide window and one for a phone, so "open community" always has a
 * line to itself to share and never breaks across two. [..] marks the
 * highlighted phrase and {..} the underlined one.
 *
 * The lines must read back as MISSION exactly; if the sentence is reworded in
 * the data and they no longer do, the panel falls back to the sentence as it
 * comes, wrapped by the browser, until they are rewritten here.
 */
const MISSION_LINES = {
  wide: [
    'We strive to build an',
    '[open community] for creators',
    'passionate about working on',
    '{tech projects} most meaningful',
    'to them.',
  ],
  narrow: [
    'We strive to build an',
    '[open community]',
    'for creators passionate',
    'about working on',
    '{tech projects} most',
    'meaningful to them.',
  ],
};

const MARKED = /(\[[^\]]+\]|\{[^}]+\})/;
const unmark = (line) => line.replace(/[[\]{}]/g, '');
const MISSION_LINES_OK = Object.values(MISSION_LINES).every(
  (lines) => lines.map(unmark).join(' ') === MISSION,
);

/*
 * The plain words of each line type themselves in with the scramble at their
 * leading edge, a line at a time, as the panel blurs in; the two marked
 * phrases blur in with their lines as they always did. Each run's full text,
 * invisible, holds its room, so nothing on the line moves as letters arrive.
 * Typed once and left typed - the panel stays in once it is in.
 */
const MISSION_TYPE_FROM_MS = 120;
const MISSION_TYPE_STEP_MS = 160;
const MISSION_TYPE_MS = 650;

function MissionLine({ line, index, plainRef }) {
  return line.split(MARKED).map((part, partIndex) => {
    if (part.startsWith('[')) {
      return (
        <span key={partIndex} className={styles.missionHighlight}>
          {part.slice(1, -1)}
        </span>
      );
    }
    if (part.startsWith('{')) {
      return (
        <span key={partIndex} className={styles.missionSquiggle}>
          {part.slice(1, -1)}
        </span>
      );
    }
    if (!part) return null;

    return (
      <span key={partIndex} className={styles.missionPlain}>
        <span className={styles.scrambleSizer}>{part}</span>
        <span ref={(node) => plainRef(node, part, index)} className={styles.missionPlainLive} />
      </span>
    );
  });
}

/* Each line blurs in after the one above it - see .missionLine. */
function MissionLines({ typed, play = false }) {
  /* Every plain run on the page, keyed by its node: its text and its line. */
  const runsRef = useRef(new Map());
  const doneRef = useRef(false);
  const plainRef = useCallback((node, text, line) => {
    if (!node) return;
    runsRef.current.set(node, { text, line });
    node.textContent = doneRef.current ? text : '';
  }, []);

  useEffect(() => {
    const runs = [...runsRef.current.entries()].filter(([node]) => node.isConnected);
    const write = (progressOf) =>
      runs.forEach(([node, { text, line }]) => {
        node.textContent = scramble('', text, progressOf(line));
      });

    if (doneRef.current || !typed) return undefined;
    // Lite mode sets it at once - but not for the phone scenes, `play`, where
    // the typing is part of what is kept of the story.
    if (isLite && !play) {
      doneRef.current = true;
      write(() => 1);
      return undefined;
    }

    const start = performance.now();
    let frame = window.requestAnimationFrame(function step(now) {
      const progressOf = (line) =>
        clamp01((now - start - MISSION_TYPE_FROM_MS - line * MISSION_TYPE_STEP_MS) / MISSION_TYPE_MS);
      const lines = Math.max(...runs.map(([, run]) => run.line), 0);

      write(progressOf);
      if (progressOf(lines) >= 1) {
        doneRef.current = true;
        frame = null;
      } else {
        frame = window.requestAnimationFrame(step);
      }
    });

    return () => {
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, [typed, play]);

  if (!MISSION_LINES_OK) return <MissionSentence />;

  return Object.entries(MISSION_LINES).map(([size, lines]) => (
    <span key={size} className={size === 'wide' ? styles.missionWide : styles.missionNarrow}>
      {lines.map((line, index) => (
        <span key={line} className={styles.missionLine} style={{ '--line': index }}>
          <MissionLine line={line} index={index} plainRef={plainRef} />
        </span>
      ))}
    </span>
  ));
}

/*
 * Scene six, the foot of the home page: how long until applications close,
 * counting down, and the button to apply under it, centred. No heading and no
 * sentence - the time left is the whole message. Once it has run out the
 * countdown goes and the button is the general one, Get Involved.
 *
 * The countdown blurs in when the hero raises `shown`, and the button a beat
 * after it (see .homeJoinCta); both blur back out above it. The button is
 * .ctaButton bare, the one under the wordmark: nothing at rest but its label,
 * and the cream wipe on hover.
 *
 * Behind it all, off to the right, the apply page's astronaut, floating the
 * same way and coming up with the countdown - see .homeJoinAstronaut.
 */
function HomeJoin({ shown }) {
  const [closed, close] = useDeadline();

  return (
    <div className={styles.homeJoin}>
      <span
        className={`${styles.homeJoinAstronaut} ${shown ? styles.homeJoinAstronautShown : ''}`}
        aria-hidden="true"
      >
        <img src={astronaut} alt="" />
      </span>
      {!closed && <Countdown shown={shown} onDone={close} />}
      <Link
        to="/apply"
        className={`${styles.cta} ${styles.homeJoinCta} ${shown ? '' : styles.ctaGone}`}
        tabIndex={shown ? undefined : -1}
      >
        <button type="button" className={`${homeStyles.getInvolvedButton} ${styles.ctaButton}`}>
          {closed ? 'Get Involved' : 'Apply Now'}
          <span className={styles.ctaArrow} aria-hidden="true">→</span>
        </button>
      </Link>
    </div>
  );
}

/*
 * The line above the scroll cue, typed out letter by letter behind a cursor,
 * held, deleted, and the next one typed, round TAGLINES for as long as it is
 * up. It starts as it fades in: with the opening, once the opening's clock is
 * running and .introLate's delay has passed; without one, straight away.
 *
 * What is typed is only the visible copy; a reader gets both lines whole.
 * Under reduced motion there is no typing: the first line stands, with the
 * cursor still.
 *
 * While it is gone it stops where it is, and carries on from there when it
 * comes back. Every letter is a render and a change to the page's text, and
 * typing on unseen behind the scroll was most of the home page's renders.
 */
function Tagline({ gone, still, fixed = false }) {
  const [text, setText] = useState(still ? TAGLINES[0] : '');
  const [typing, setTyping] = useState(false);
  /* Which line, how much of it, and which way - null until typing starts. */
  const placeRef = useRef(null);

  useEffect(() => {
    if (still) {
      setText(TAGLINES[0]);
      return undefined;
    }

    if (gone) {
      return undefined;
    }

    let timer = null;
    const resuming = placeRef.current !== null;
    const place = placeRef.current || { line: 0, length: 0, deleting: false };

    placeRef.current = place;

    const step = () => {
      const full = TAGLINES[place.line];

      if (!place.deleting && place.length < full.length) {
        place.length += 1;
        setText(full.slice(0, place.length));
        setTyping(true);
        timer = window.setTimeout(step, TAGLINE_TYPE_MS);
      } else if (!place.deleting) {
        place.deleting = true;
        setTyping(false);
        timer = window.setTimeout(step, TAGLINE_HOLD_MS);
      } else if (place.length > 0) {
        place.length -= 1;
        setText(full.slice(0, place.length));
        setTyping(true);
        timer = window.setTimeout(step, TAGLINE_DELETE_MS);
      } else {
        place.deleting = false;
        place.line = (place.line + 1) % TAGLINES.length;
        setTyping(false);
        timer = window.setTimeout(step, TAGLINE_GAP_MS);
      }
    };

    /* Back from being gone: on from where it stopped, after a beat. */
    if (resuming) {
      setTyping(false);
      timer = window.setTimeout(step, TAGLINE_GAP_MS);

      return () => window.clearTimeout(timer);
    }

    /* Waits for the opening's clock to start, if there is an opening. */
    const begin = () => {
      const root = document.documentElement;

      if (homeIntroPlaying() && !root.classList.contains('op-intro-run')) {
        timer = window.setTimeout(begin, 100);
        return;
      }

      timer = window.setTimeout(step, homeIntroPlaying() ? TAGLINE_INTRO_DELAY_MS : 300);
    };

    setText('');
    begin();

    return () => window.clearTimeout(timer);
  }, [still, gone]);

  return (
    <p
      className={`${styles.tagline} ${fixed ? styles.taglineFixed : ''} ${styles.introLate} ${
        gone ? styles.ctaGone : ''
      }`}
    >
      <span className={styles.srOnly}>{TAGLINES.join(' ')}</span>
      <span aria-hidden="true">
        {text}
        <span className={`${styles.taglineCursor} ${typing || still ? styles.taglineCursorSolid : ''}`} />
      </span>
    </p>
  );
}

/*
 * A stat in the middle of its circle: the number large in the title face, the
 * label under it. Where it sits and how it moves is its holder's business -
 * see .bubbleStat and .discStat.
 */
function CircleStat({ stat }) {
  return (
    <span className={styles.circleStat}>
      <span className={styles.statValue}>
        <span className={styles.statMark}>{stat.value}</span>
      </span>{' '}
      <span className={styles.statLabel}>
        <span className={`${styles.statMark} ${styles.statMarkLate}`}>{stat.label}</span>
      </span>
    </span>
  );
}

/*
 * The hero's scenes for a reader who has asked for reduced motion: the same
 * words, logos and photographs, laid out as an ordinary page below the first
 * screen instead of played on a pinned stage as the page scrolls. Nothing in
 * here moves; it is all simply there to be read.
 */
function StillScenes() {
  return (
    <div className={`${styles.still} limitWidth`}>
      {[
        { id: 'still-open', stat: DISC_STAT, art: speechbubble, flip: false },
        { id: 'still-members', stat: BUBBLE_STAT, art: triangle, flip: true },
      ].map(({ id, stat, art, flip }) => (
        <section
          key={id}
          className={`${styles.stillScene} ${flip ? styles.stillSceneFlip : ''}`}
        >
          <img className={styles.stillArt} src={art} alt="" />
          <div>
            <p className={`${styles.stillBody} ${styles.stillStat}`}>
              <span className={styles.statValue}>{stat.value}</span>{' '}
              <span className={styles.statLabel}>{stat.label}</span>
            </p>
          </div>
        </section>
      ))}

      {/* Each set of logos on the ground it is drawn for: the clients' are
          white, for the hero's coloured band, so they sit on the dark; the
          employers' are in their own colours and land on paper in the hero,
          so they sit on paper here too. */}
      {[
        { id: 'still-clients', title: HEADING_FROM, logos: clients, dark: true },
        { id: 'still-where', title: HEADING_TO, logos: whereWeWork, dark: false },
      ].map(({ id, title, logos, dark }) =>
        logos.length > 0 ? (
          <section key={id} className={styles.stillLogos} aria-labelledby={id}>
            <h2 id={id} className={styles.stillTitle}>
              {title}
            </h2>
            <ul className={`${styles.stillLogoList} ${dark ? styles.stillLogoListDark : ''}`}>
              {logos.map((logo) => (
                <li key={logo}>
                  <img src={logo} alt="" loading="lazy" />
                </li>
              ))}
            </ul>
          </section>
        ) : null,
      )}

      <section className={styles.stillCommunity}>
        <div className={styles.stillScene}>
          <img className={styles.stillArt} src={star} alt="" />
          <div>
            <p className={`${styles.stillBody} ${styles.stillMission}`}>
              <MissionSentence />
            </p>
          </div>
        </div>

        {/* The moments that pass by in the hero, in the same date order. A
            clip is shown by its poster: nothing here plays. */}
        <ul className={styles.stillMoments}>
          {communityMoments.map((moment, index) => (
            <li key={index}>
              <figure className={styles.stillMoment}>
                <img src={moment.image || moment.poster} alt={moment.caption} loading="lazy" />
                <figcaption>{moment.caption}</figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

  // Accelerating away from rest: what a thing leaving under its own power does.
  const easeIn = (t) => t * t;

  // Eased at both ends. The tail is the "ease out of the zoom": the disc slows
  // into its resting size instead of stopping dead when the scene runs out.
  const smoothstep = (t) => t * t * (3 - 2 * t);

  // All of the speed at the start and none at the end: a thing thrown into shot
  // that coasts to a stop.
  const easeOut = (t) => 1 - (1 - t) ** 3;

  /*
   * A short ease in and a long one out: away almost at once, and the rest of
   * itself spent arriving.
   *
   * The even ends of a smoothstep read as hesitation on something that is meant
   * to be travelling - a wipe should be gone before you have looked at where it
   * started, and the part worth watching is it coming to rest. This takes about
   * three quarters of the distance in the first half of the time.
   *
   * The two powers are the lengths of those eases - the first how it leaves, the
   * second how it arrives - and the distance between them is the whole of the
   * asymmetry. Both ends still start and finish at a standstill, which is what
   * keeps it from reading as a cut.
   */
  const LEAD_IN = 1.6;
  const LEAD_OUT = 3;
  const easeLead = (t, lead = LEAD_IN, out = LEAD_OUT) => {
    const away = t ** lead;

    return away / (away + (1 - t) ** out);
  };

/*
 * The hero's scenes on a phone or tablet - see isStillHero - as a page that
 * scrolls the browser's own way, rather than a stage the scroll plays.
 *
 * The scroll story positions everything from script, every frame, against the
 * scroll; a phone's browser stops running that script in step with the scroll
 * while its toolbar slides, and the whole stage stuttered on every change of
 * direction. Here nothing is placed by script. Each scene is laid out in the
 * page and scrolls with it, so it can only ever move with the reader's thumb;
 * what moves on its own does so on the browser's animation clock, not the
 * scroll's - the same floats, spins, marquees and stat flashes as the story,
 * and each scene's entrance played as it comes up into the window (see
 * useReveals) in the story's own terms: the disc growing out of the mark,
 * the bubbles rising, the band swinging in and settling flat on the paper,
 * the mission typed, the moments coming up at their own depths.
 *
 * The same words, logos, pictures and numbers as the story and as
 * StillScenes.
 */

/*
 * Marks each [data-reveal] inside `rootRef` with data-shown as it comes up
 * into the window, which is what the stylesheet plays its entrance on - see
 * .native. Once only: a thing that has come in stays in, and is never taken
 * away and played again - see DESIGN.md. An attribute rather than state:
 * nothing re-renders.
 */
function useReveals(rootRef) {
  useEffect(() => {
    const root = rootRef.current;

    if (!root) return undefined;

    const targets = [...root.querySelectorAll('[data-reveal]')];

    if (typeof IntersectionObserver === 'undefined') {
      targets.forEach((target) => target.setAttribute('data-shown', ''));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;

          entry.target.setAttribute('data-shown', '');
          observer.unobserve(entry.target);
        });
      },
      // A little way up from the bottom edge, so an entrance is seen to play.
      { rootMargin: '0px 0px -12% 0px' },
    );

    targets.forEach((target) => observer.observe(target));

    return () => observer.disconnect();
  }, [rootRef]);
}

/* The same, as state, for the one scene React has to know about: the mission,
   which is typed out by MissionLines. Once only, too. */
function useArrived(ref) {
  const [arrived, setArrived] = useState(false);

  useEffect(() => {
    const node = ref.current;

    if (!node || typeof IntersectionObserver === 'undefined') {
      setArrived(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;

        setArrived(true);
        observer.disconnect();
      },
      { rootMargin: '0px 0px -20% 0px' },
    );

    observer.observe(node);

    return () => observer.disconnect();
  }, [ref]);

  return arrived;
}

/*
 * The header in ink while the paper is behind it, as the story turns it on
 * its sheet: the class the header's colours go by, and its washes, the dark
 * one off and the pale one on - see headerTone. Watched over the strip of the
 * window the header covers, so it turns as the paper's edge passes under it.
 */
function usePaperHeader(paperRef) {
  useEffect(() => {
    const paper = paperRef.current;
    const root = document.documentElement;

    if (!paper || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        root.classList.toggle('op-light', entry.isIntersecting);

        if (entry.isIntersecting) setHeaderTone(0, 1);
        else clearHeaderTone();
      },
      { rootMargin: '0px 0px -92% 0px' },
    );

    observer.observe(paper);

    return () => {
      observer.disconnect();
      root.classList.remove('op-light');
      clearHeaderTone();
    };
  }, [paperRef]);
}

/*
 * A picture fades in once it has loaded rather than appearing in a card that
 * is already on the screen - see .nativeMomentCard img. The load event marks
 * it; this catches one the browser already had, which may have finished
 * before the event was listened for.
 */
function markLoaded(image) {
  if (image && image.complete && image.naturalWidth > 0) image.setAttribute('data-loaded', '');
}

/* Scene two's squares for the phone scenes' bubbles: scattered once, from a
   seed, so the pre-render and the page agree. */
const NATIVE_STARS = (() => {
  const random = scatter(STAR_SEED + 101);

  return Array.from({ length: 34 }, () => ({
    left: random() * 100,
    top: random() * 100,
    size: 0.45 + random() * 0.75,
    opacity: 0.35 + random() * 0.6,
    spin: 40 + random() * 50,
    delay: -random() * 60,
  }));
})();

/* Where each bubble sits down its scene, by its place in BUBBLES: the front
   one, with the members on it, high, close under the disc; the rest around
   it, the lowest under the paper's top edge as it comes over them. */
const NATIVE_BUBBLE_TOPS = [30, 10, 4, 62, 84, 22];

function NativeScenes() {
  const rootRef = useRef(null);
  const communityRef = useRef(null);
  const paperRef = useRef(null);
  const missionIn = useArrived(communityRef);

  useReveals(rootRef);
  usePaperHeader(paperRef);

  return (
    <div ref={rootRef} className={styles.native}>
      {/* Scene one's end: the disc the mark is zoomed into, grown from the
          mark's own size as it comes up, the acceptance rate flashed onto it. */}
      <section className={styles.nativeDisc} data-reveal="">
        <span className={styles.nativeDiscCircle} aria-hidden="true">
          <span className={styles.nativeDiscFloat} />
        </span>
        <span className={styles.nativeDiscStat}>
          <CircleStat stat={DISC_STAT} />
        </span>
        <span className={styles.nativeDiscArt} aria-hidden="true">
          <img src={speechbubble} alt="" />
        </span>
      </section>

      {/* Scene two: the bubbles rising through the stars, the members on the
          front one, the rocket hanging off it. */}
      <section className={styles.nativeBubbles}>
        <span className={styles.nativeStars} aria-hidden="true">
          {NATIVE_STARS.map((dot, index) => (
            <span
              key={index}
              className={styles.nativeStar}
              style={{
                left: `${dot.left.toFixed(2)}%`,
                top: `${dot.top.toFixed(2)}%`,
                '--size': `${dot.size.toFixed(2)}vmin`,
                opacity: dot.opacity.toFixed(2),
                animationDuration: `${dot.spin.toFixed(1)}s`,
                animationDelay: `${dot.delay.toFixed(1)}s`,
              }}
            />
          ))}
        </span>

        {BUBBLES.map((bubble, index) => (
          <span
            key={index}
            className={`${styles.nativeBubble} ${bubble.content ? styles.nativeBubbleRise : ''}`}
            data-reveal=""
            aria-hidden={bubble.content ? undefined : 'true'}
            style={{
              '--size': `${bubble.size}vmin`,
              '--delay': `${(index % 3) * 120}ms`,
              left: `${bubble.left}%`,
              top: `${NATIVE_BUBBLE_TOPS[index % NATIVE_BUBBLE_TOPS.length]}%`,
              zIndex: bubble.layer,
            }}
          >
            <span
              className={`${styles.nativeBubbleFloat} ${bubble.layer === 2 ? styles.nativeBubbleFront : ''}`}
              style={{
                opacity: bubble.opacity,
                animationDelay: `${-4 - index * 3}s`,
                '--bubble-gradient': `linear-gradient(180deg, ${BUBBLE_COLOURS[bubble.colour].from} 0%, ${BUBBLE_COLOURS[bubble.colour].to} 100%)`,
              }}
            >
              {bubble.content === 'projects' && (
                <span className={styles.nativeBubbleStat}>
                  <CircleStat stat={BUBBLE_STAT} />
                </span>
              )}
            </span>
            {bubble.content === 'projects' && (
              <span className={styles.nativeBubbleArt} aria-hidden="true">
                <img src={triangle} alt="" />
              </span>
            )}
          </span>
        ))}
      </section>

      {/* Scene three on: the paper the story turns to, ruled, carrying the
          clients' band, Where We Work, the mission and the moments. */}
      <div ref={paperRef} className={styles.nativePaper}>
        <span className={`${styles.grid} ${styles.nativeGrid}`} aria-hidden="true" />

        <section className={styles.nativeClients} data-reveal="" aria-labelledby="native-clients-title">
          <h2 id="native-clients-title" className={`${styles.overlayTitle} ${styles.nativeHeading}`}>
            {HEADING_FROM}
          </h2>
          {/* The two rows of the arc's logos, in ink on the paper as the band
              turns them, running against each other. */}
          <div className={styles.nativeBand} aria-hidden="true">
            <LogoMarquee styles={styles} items={CLIENTS_OUTER} direction={1} />
            <LogoMarquee styles={styles} items={CLIENTS_INNER} direction={-1} />
          </div>
          <Link to="/projects" className={styles.nativeBrowse}>
            Browse Projects
            <span className={styles.browseArrow} aria-hidden="true">→</span>
          </Link>
        </section>

        <section className={styles.nativeWhere} data-reveal="" aria-labelledby="native-where-title">
          <h2 id="native-where-title" className={`${styles.overlayTitle} ${styles.nativeHeading}`}>
            {HEADING_TO}
          </h2>
          <div className={styles.nativeWhereRows}>
            <LogoMarquee styles={styles} items={WHERE_TOP} direction={1} scales={whereWeWorkRowScale} />
            <LogoMarquee styles={styles} items={WHERE_BOTTOM} direction={-1} scales={whereWeWorkRowScale} />
          </div>
        </section>

        <section
          ref={communityRef}
          className={`${styles.nativeCommunity} ${missionIn ? styles.missionIn : ''}`}
          data-reveal=""
        >
          <span className={styles.nativeStarBox} aria-hidden="true">
            <img className={styles.communityStarShadow} src={star} alt="" />
            <img className={styles.communityStar} src={star} alt="" />
          </span>
          <div className={styles.communityText}>
            <p className={styles.communityBody} aria-hidden="true">
              <MissionLines typed={missionIn} play />
            </p>
            <p className={styles.srOnly}>
              <MissionSentence />
            </p>
            <span className={styles.missionMore}>
              <Link to="/about" className={styles.missionMoreLink}>
                Learn More
                <span className={styles.browseArrow} aria-hidden="true">→</span>
              </Link>
            </span>
          </div>
        </section>

        {/* Scene five: the moments, each across the page at its own lane and
            as large as it is near, coming up from its own depth as it
            arrives - the nearer, the further it travels. */}
        <ul className={styles.nativeMoments}>
          {communityMoments.map((moment, index) => (
            <li
              key={moment.video || moment.image || index}
              className={styles.nativeMoment}
              data-reveal=""
              style={{
                '--z': moment.z,
                '--lane': moment.lane / 100,
                zIndex: Math.round(moment.z * 100),
              }}
            >
              <figure className={styles.nativeMomentCard}>
                <img
                  ref={markLoaded}
                  src={moment.image || moment.poster}
                  alt={moment.caption}
                  loading="lazy"
                  decoding="async"
                  onLoad={(event) => event.currentTarget.setAttribute('data-loaded', '')}
                />
                <span
                  className={styles.nativeMomentDate}
                  style={{ '--moment-accent': HIGHLIGHT_TINTS[index % HIGHLIGHT_TINTS.length] }}
                >
                  {moment.date}
                </span>
              </figure>
            </li>
          ))}
        </ul>
      </div>

      {/* Scene six's black bowed up into the paper's foot: the paper's two
          corners carried on below its edge, with the page's own backdrop
          showing between them as the dome. Drawn rather than cut out of the
          paper with a mask, which in Safari took the logo rows with it. */}
      <svg
        className={styles.nativeDusk}
        viewBox="0 0 100 10"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M0 0H100V10A50 10 0 0 0 0 10Z" fill="#FFFDF8" />
      </svg>
    </div>
  );
}

  /*
   * Where `element` sits inside `ancestor`, in layout coordinates.
   *
   * offsetLeft is measured from offsetParent, and offsetParent is not simply the
   * nearest positioned ancestor: a transformed ancestor becomes one too. The
   * lockup here carries the zoom transform, so the mark's offsetParent is the
   * lockup rather than the stage, and reading offsetLeft alone would silently
   * measure from the wrong box. Walking the chain is what makes this independent
   * of which ancestors happen to be positioned or transformed.
   *
   * These are layout values, so unlike getBoundingClientRect they are not
   * affected by the transform this component writes, which is the other half of
   * why the measurement is done this way.
   */
  function offsetWithin(element, ancestor) {
    let x = 0;
    let y = 0;
    let node = element;

    while (node && node !== ancestor) {
      x += node.offsetLeft;
      y += node.offsetTop;
      node = node.offsetParent;
    }

    return { x, y };
  }

  export default function ImmersiveHero() {
    /*
     * No scroll story: for a reader who has asked for reduced motion, and on
     * a phone or tablet - see isStillHero. Every branch below that says
     * reduced motion means the hero without its story; reducedMotion alone
     * tells the two apart, for what still moves on a phone - see NativeScenes.
     */
    const reducedMotion = useReducedMotion();
    const prefersReducedMotion = reducedMotion || isStillHero;
    /*
     * Phone-narrow or not. The logos on the clients band are bigger on a
     * phone - see TICKER_LOGO_HEIGHT_NARROW - and the timeline plays over less
     * scroll - see NARROW_SCROLL. The ref is for the scroll handler,
     * which reads it on every frame without being rebuilt.
     */
    const narrow = useNarrow();
    const narrowRef = useRef(narrow);
    narrowRef.current = narrow;
    const tickerLogoHeight = narrow ? TICKER_LOGO_HEIGHT_NARROW : TICKER_LOGO_HEIGHT;
    /* Under reduced motion there is no playhead to fade the cue, so it goes
       once the page is off the top, as the other pages' cues do. */
    const atTop = useScrollCue();

    const sectionRef = useRef(null);
    const stageRef = useRef(null);
    const aboutRef = useRef(null);
    const aboutWipeRef = useRef(null);
    const lockupRef = useRef(null);
    const markBoxRef = useRef(null);
    /* The name, and the canvas the pointer's blob is drawn on - see
       useSkyBlob. */
    const typedRef = useRef(null);
    const pixelStaticRef = useRef(null);
    const cueRef = useRef(null);
    /* The frame id of the cue's scroll tween, so a second click replaces the
       first rather than fighting it. */
    const cueScrollRef = useRef(null);
    const arcPathRef = useRef(null);
    const arcMaskPathRef = useRef(null);
    const arcClipPathRef = useRef(null);
    /* How far the arc has straightened, for the ticker to size its logos by.
       A ref, because it changes every frame and the ticker reads it in its own
       loop rather than being re-rendered with it. */
    const arcFlatRef = useRef(0);
    /* The black filling the band. */
    const arcInkRef = useRef(null);
    const arcInkFillRef = useRef(null);
    const arcHolderRef = useRef(null);
    /* How far in from each end of the band, in its own units, the logos left
       on the paper fade out - see the arc's ends in render, and ArcTicker. */
    const edgeFadeRef = useRef(0);
    /* How far each row's white has travelled: rects inside clip paths, whose
       leading edge is all a wipe is. */
    const topWipeRef = useRef(null);
    const secondWipeRef = useRef(null);
    /* The second paint of the rows. Kept out of the tree until a wipe starts,
       so the arc can scale without redrawing a second copy of every logo. */
    const wipesRef = useRef(null);
    /* Pulling logos off the band - see TITLE_GONE_AT's note and LogoToss. */
    const tossRef = useRef(null);
    const outerRowRef = useRef(null);
    const innerRowRef = useRef(null);
    const communityStarRef = useRef(null);
    const communityStarBoxRef = useRef(null);
    const communityBodyRef = useRef(null);
    const arcTitleRef = useRef(null);
    /* What a logo pulled off the band can land on: the heading, Where We
       Work's heading, and the
       community panel as it comes up - the star as its own shape rather than
       its box. The panel only once it has first blurred in: before that it is
       there but unseen, and a logo would come to rest on nothing. There is no
       floor; see LogoToss. */
    const missionShown = useCallback(() => revealedRef.current.missionIn, []);
    /* Where We Work's heading, while it is shown; and its two rows, whose
       logos can be pulled off as the band's can. */
    const whereTitleRef = useRef(null);
    const whereTopRowRef = useRef(null);
    const whereBottomRowRef = useRef(null);
    const whereShown = useCallback(
      () => revealedRef.current.browse && !revealedRef.current.whereGone,
      [],
    );
    const tossObstacles = useMemo(
      () => [
        arcTitleRef,
        { ref: whereTitleRef, enabled: whereShown },
        { ref: communityStarRef, outline: star, enabled: missionShown },
        { ref: communityBodyRef, enabled: missionShown },
      ],
      [missionShown, whereShown],
    );
    const grabLogo = useCallback((taken) => tossRef.current?.grab(taken) ?? false, []);
    const refillRows = useCallback(() => {
      outerRowRef.current?.unblankAll();
      innerRowRef.current?.unblankAll();
      whereTopRowRef.current?.unblankAll();
      whereBottomRowRef.current?.unblankAll();
    }, []);

    /*
     * Where each row draws itself a second time, in black over its own white:
     * groups inside LogoArc's wipe clips, handed to the rows' tickers. State
     * rather than refs because the tickers render into them, and cannot until
     * they exist.
     */
    const [topWipeSlot, setTopWipeSlot] = useState(null);
    const [secondWipeSlot, setSecondWipeSlot] = useState(null);
    const momentStripRef = useRef(null);
    const starFieldRef = useRef(null);
    /* The scroll position the last frame reported, which render() reads. */
    const playheadRef = useRef(0);
    /*
     * Where the wipe sequence is, in ms, and where it is heading - see
     * WIPES_AT. tick is filled in once render exists, and frame is the loop's
     * pending animation frame, or 0 when it is at rest.
     */
    const wipeClockRef = useRef({ at: 0, goal: 0, frame: 0, last: null, tick: null, seen: null });
    /* What render last wrote to the stage's variables - see setStageVar. */
    const stageVarsRef = useRef({ stage: null, values: {}, targets: {} });
    /* Whether the grid's drift is on the scroll timeline - see scrubGrid. */
    const gridScrubbedRef = useRef(false);

    /*
     * Each overlay crosses into view at the point in the timeline where it
     * belongs and crosses back out on the way up, as a transition of its own
     * rather than an opacity scrubbed off the playhead - so it always takes the
     * same time to arrive however fast the page is being scrolled.
     *
     * The ref is what applyPlayhead tests, so the thresholds are checked every
     * frame while the state is only set when one is actually crossed.
     *
     * The bubble's stat and the mission panel come in once and stay: scrolling back up past one
     * leaves it showing rather than taking it out to bring it in all over
     * again. The rest are switches the page has to be able to throw back.
     */
    const initialFlags = {
      disc: false,
      projects: false,
      markFloat: false,
      clients: false,
      headerLight: false,
      headerDark: false,
    aboutArrived: false,
      ctaHidden: false,
      missionIn: false,
      browse: false,
      whereGone: false,
      titleGone: false,
      toss: false,
      bandGone: false,
    };
    const revealedRef = useRef(initialFlags);
    const [revealed, setRevealed] = useState(initialFlags);
    /*
     * Which stats have had their highlight - see .statMark. Once the label's
     * bar has drawn off, the stat is marked as done and comes back in from
     * then on with a plain blur: scrolling up past it and down again does not
     * play the highlight over.
     */
    const [statsFlashed, setStatsFlashed] = useState({ disc: false, projects: false });
    const statFlashEnd = (key) => (event) => {
      if (event.target.classList.contains(styles.statMarkLate) && event.animationName.includes('statWipeOut')) {
        setStatsFlashed((was) => (was[key] ? was : { ...was, [key]: true }));
      }
    };

    /* Writes the whole stage from the playhead. Called from the scroll. */
    const render = useCallback(() => {
      const playhead = playheadRef.current;
      const stage = stageRef.current;
      const lockup = lockupRef.current;
      const markBox = markBoxRef.current;

      if (!stage || !lockup || !markBox) {
        return;
      }

      /*
       * Each variable goes on the elements that read it - see VAR_TARGETS -
       * and only when its value has moved: most of them are clamped and sit
       * still for all but their own scene.
       */
      const written = stageVarsRef.current;

      /* Looked up once, and again only if the stage or one of the elements
         has been replaced. */
      if (
        written.stage !== stage ||
        Object.values(written.targets).some((elements) => !elements[0].isConnected)
      ) {
        written.stage = stage;
        written.values = {};
        written.targets = resolveTargets(stage);
      }

      const setStageVar = (name, value) => {
        /* Carried by the scroll timeline instead - see SCROLL_DRIVEN. */
        if (SCROLL_DRIVEN_VARS.has(name) || written.values[name] === value) {
          return;
        }

        written.values[name] = value;

        const elements = written.targets[name];

        if (!elements) {
          stage.style.setProperty(name, value);
          return;
        }

        for (let index = 0; index < elements.length; index += 1) {
          elements[index].style.setProperty(name, value);
        }
      };

      /*
       * A switch for the stylesheet, written only when it flips. These are
       * what hold the decorative loops still while nothing of them can be
       * seen - see .stage[data-bubbles-still] and the rules beside it. A
       * looping animation Chrome judges invisible is not handed to the
       * compositor: it runs on the main thread instead, and restyles its
       * element every frame for as long as the page is open. The About
       * stars alone were a hundred elements restyled on every frame of the
       * scroll, and every read of the layout in a frame paid for them again.
       */
      const setFlag = (element, name, on) => {
        if (element && element.hasAttribute(name) !== on) {
          element.toggleAttribute(name, on);
        }
      };

      // --- scene 1: zoom into the disc, the other two shapes leave -------------
      const t = clamp01(playhead / ZOOM_END);

      /* Up here with the other reads: after the writes below it would make the
         browser recalculate the whole stage's style mid-frame to answer it. */
      const geometry = zoomGeometry(stage, lockup, markBox);
      const { stageWidth, stageHeight } = geometry;
      const holderWidth = arcHolderRef.current?.offsetWidth ?? 0;
      /* Where the copy and the stage are on the screen, for its stars' clip.
         Neither moves with anything written below, only with the scroll. */
      const aboutRect = aboutRef.current?.getBoundingClientRect();
      const stageTop = stage.getBoundingClientRect().top;
      /* A vh in pixels, for matching the stylesheet's vh: the stage is 100vh,
         as laid out, and is what the playhead is measured in too - see
         useScrollPlayhead. Not innerHeight, which on a phone moves with the
         toolbar - and which, asked for after the writes below, also made the
         browser restyle the whole stage a second time every frame. */
      const vh = stageHeight / 100;
      const { pivotX, pivotY } = geometry;
      /* The lockup's whole move - see lockupAt. */
      const { zoom, dx: zoomDx, dy: zoomDy, drift: driftY } = lockupAt(playhead, geometry);
      const supersample = String(geometry.supersample);

      if (markBox.style.getPropertyValue('--mark-ss') !== supersample) {
        markBox.style.setProperty('--mark-ss', supersample);
      }

      setStageVar('--zoom', zoom.toFixed(4));
      /*
       * The disc's paper shadow arrives with the zoom. At the mark's resting size
       * the offset duplicate is a couple of pixels of dark fringe that just makes
       * the logo look badly printed; it only reads as a second sheet once the
       * disc is big, so that is when it is there.
       */
      setStageVar('--disc-shadow-opacity', smoothstep(clamp01(t / 0.85)).toFixed(3));

      const flags = revealedRef.current;
      const next = {
        /* Not kept: the disc's words are sized against the zoom, and going
           back into it they would sit full size over the little mark. */
        disc: crossed(flags.disc, playhead, DISC_REVEAL_AT),
        projects: flags.projects || crossed(flags.projects, playhead, PROJECTS_REVEAL_AT),
        markFloat: crossed(flags.markFloat, playhead, MARK_FLOAT_AT),
        /* Deliberately bandless: the heading's edge is 2.4 on the way up as
           well as on the way down, so the two cannot be a dead band apart. */
        clients: crossed(flags.clients, playhead, CLIENTS_AT, 0),
        headerLight: crossed(flags.headerLight, playhead, HEADER_LIGHT_AT),
        /* Scene six's black at the top of the screen, which hands the header
           back its dark self. */
        headerDark: crossed(flags.headerDark, playhead, HEADER_DARK_AT, 0.02),
        /* Not kept: below the screen, as it is on the way back up, the
           astronaut behind the call to apply is tall enough to show over
           the scenes before it. */
        aboutArrived: crossed(flags.aboutArrived, playhead, ABOUT_ARRIVED_AT, 0.02),
        /* A narrow band, because the threshold itself is close enough to nil
           that the default one would sit below zero and never let go. */
        ctaHidden: crossed(flags.ctaHidden, playhead, CTA_HIDE_AT, 0.02),
        missionIn: flags.missionIn || crossed(
          flags.missionIn,
          playhead,
          narrowRef.current ? MISSION_IN_AT_NARROW : MISSION_IN_AT,
        ),
        /* The band's Browse Projects, once the band has finished straightening:
           over the bowl's arm it would float on nothing. */
        browse: crossed(flags.browse, playhead, FLATTEN_AT + FLATTEN_OVER, 0.02),
        /* Back into the blur it came out of. */
        titleGone: crossed(flags.titleGone, playhead, TITLE_GONE_AT, 0.02),
        /* Where We Work off the top: its rows stop running. */
        whereGone: crossed(flags.whereGone, playhead, WHERE_GONE_AT, 0.02),
        /* Carried as it is: it waits on the wipes' clock, which is only
           brought up to date further down - see the end of the wipes. */
        toss: flags.toss,
        /* The same: worked out with the band's rise, further down. */
        bandGone: flags.bandGone,
      };

      if (Object.keys(next).some((key) => next[key] !== flags[key])) {
        revealedRef.current = next;
        setRevealed(next);
      }
      setStageVar('--zoom-origin-x', `${pivotX.toFixed(2)}px`);
      setStageVar('--zoom-origin-y', `${pivotY.toFixed(2)}px`);
      /* Horizontally, from the middle of the stage to where scene one wants the
         disc, a quarter of the way across, on the same eased value the zoom
         uses. */
      setStageVar('--zoom-dx', `${zoomDx.toFixed(2)}px`);

      // The bar and the arc are gone by four fifths of the way in, so the scene
      // settles on one shape rather than three.
      const fly = easeIn(clamp01(t / 0.8));
      setStageVar('--fly', fly.toFixed(4));
      // They travel under their own steam and only fade at the very end, as
      // insurance against a shape still being on screen when the scene ends.
      setStageVar('--part-opacity', (1 - clamp01((fly - 0.85) / 0.15)).toFixed(4));
      /* The three shapes' own drift - see .markDisc - dies away over the
         first sliver of scroll, so the disc the zoom turns about is still by
         the time the zoom is visible, and comes back at the top. */
      const partDrift = 1 - smoothstep(clamp01(t / 0.12));

      setStageVar('--part-drift', partDrift.toFixed(3));
      /* At nil the drift moves nothing, and on SVG shapes it is never the
         compositor's to run - so it stops. */
      setFlag(stage, 'data-drift-still', partDrift <= 0);

      // The word and the scroll cue step aside early, while the zoom is still
      // gentle enough that nothing is visibly stretched on the way out.
      setStageVar('--word-opacity', (1 - clamp01(t / 0.6)).toFixed(4));

      /*
       * The cue's own rules come from HomePage.module.css, which the other pages
       * share and which the bundler injects after this component's stylesheet, so
       * a class here would lose to them. Inline wins regardless of order.
       */
      if (cueRef.current) {
        const cueOpacity = 1 - clamp01(t / 0.2);
        /* Faded by the scroll timeline instead, where there is one. */
        if (!SCROLL_DRIVEN) cueRef.current.style.opacity = cueOpacity.toFixed(3);
        cueRef.current.style.pointerEvents = cueOpacity < 0.05 ? 'none' : 'auto';
        /* Faded right out: its bob and echoes stop - see .scrollCue[data-still]. */
        setFlag(cueRef.current, 'data-still', cueOpacity <= 0);
      }

      // --- scene 2: the bubbles rise ------------------------------------------
      // Linear, so the bubbles keep a constant pace against the scroll and read
      // as parallax rather than as an animation that happens to be scrubbed.
      const rise = riseAt(playhead);
      setStageVar('--rise', rise.toFixed(4));

      /*
       * One gate over the whole flock, not a fade per bubble.
       *
       * At rest every bubble is parked exactly flush with the bottom of the
       * stage - its own radius below the edge - and floatOrbit then lifts it by a
       * few percent of its diameter, which is enough to show a cap of colour
       * above the fold before the scene has started. Holding them all at zero
       * until the rise begins covers that, whatever the float happens to be doing
       * at the moment the page loads.
       *
       * GATE_RISE is small enough that the slowest bubble is only a sliver clear
       * of the fold by the time the gate is fully open, so this reads as them
       * entering, not as a flock fading up.
       */
      setStageVar('--bubble-gate', clamp01(rise / GATE_RISE).toFixed(4));

      /*
       * And the stars behind them, fading up over the opening of the scene.
       *
       * Only the arrival is here. Nothing takes them away again: the stylesheet
       * multiplies this by what is left of --sheet, so the white rising over them
       * is the one thing that ends them, and they cannot outlive it however the
       * scene before is retimed.
       */
      const starsIn = starsInAt(playhead);

      setStageVar('--stars', starsIn.toFixed(4));

      // --- scene 3: the arc comes back ----------------------------------------
      /*
       * Eased here rather than in the stylesheet, because both the travel and the
       * spin are written off this one value and they have to decelerate together
       * - the arc has to look like one object coasting to a stop, not a position
       * and a rotation that happen to finish at the same moment.
       *
       * Front-loading the movement is also what gets it into shot early: most of
       * the distance is covered in the first third of the scene.
       */
      const band = bandAt(playhead, { holderWidth, stageHeight, narrow: narrowRef.current });
      const { arc, grow, flat, unit, halfBand, bandLandY, riseMax, bandRise } = band;

      setStageVar('--arc', arc.toFixed(4));
      /*
       * The growth runs on its own, gentler curve. On the eased value it would be
       * near full size almost at once, since that curve spends most of itself in
       * the first third; on a smoothstep the arc stays small while it travels and
       * opens out at the end, which is what makes it read as approaching rather
       * than as being dropped in place.
       */
      setStageVar('--arc-grow', grow.toFixed(4));

      /*
       * The arc unbends. Written straight onto both paths rather than through a
       * custom property, because what changes is the geometry itself and not a
       * transform of it - which is also what carries the ticker, since it reads
       * its route off this same path every frame.
       */
      const shape = arcPath(flat);

      arcFlatRef.current = flat;

      /* The heading is not inside the SVG, so it cannot follow the geometry on
         its own and has to be told how far the bowl has opened out. */
      setStageVar('--flat', flat.toFixed(4));

      /*
       * The band's ends, for the logos left on the paper. While it is a band
       * its own round ends are what show; once the black has gone, what is
       * left is the row of logos, and on a wide, shallow window that row would
       * stop in mid-air where the band used to end. So the copies drawn on the
       * paper - the row in black and the logos it turns into - fade out over
       * the last EDGE_FADE of the screen's width before each end, already
       * faded as they are drawn, so the fade is simply there the moment the
       * black goes. In the path's own units, which is what ArcTicker measures
       * a logo's place in. Off the screen, as on a window the band runs past,
       * there is nothing to see of it.
       */
      if (unit > 0) {
        edgeFadeRef.current = (stageWidth * EDGE_FADE) / unit;
      }

      /*
       * Whether the band has gone all the way off the top. The rows' loop
       * only runs while it has not: the clients' flag stays up for the rest
       * of the page, and the drawing they are in stays on the screen with the
       * stage long after the band has risen out of it. In lite mode it is
       * gone sooner, faded out at four fifths of the way - see .arcHolder.
       */
      const bandGone = bandRise >= riseMax * (isLite ? 0.8 : 1);

      if (bandGone !== revealedRef.current.bandGone) {
        revealedRef.current = { ...revealedRef.current, bandGone };
        setRevealed(revealedRef.current);
      }

      /* In lite mode the band fades as it goes - see .arcHolder there. */
      if (isLite) {
        setStageVar('--arc-leave', (bandRise / riseMax).toFixed(4));
      }

      /* The band's journey, the heading with it and Where We Work under it -
         see bandAt. */
      setStageVar('--arc-rise', `${band.arcRise.toFixed(2)}px`);
      setStageVar('--title-exit', `${(-band.titleShift).toFixed(2)}px`);
      /* Where We Work waits under the band's bottom edge where the band lands -
         --band-land, see .whereWeWork - so this is only ever the rise. */
      setStageVar('--where-exit', `${band.whereRise.toFixed(2)}px`);
      setStageVar('--band-land', `${(bandLandY + halfBand).toFixed(2)}px`);
      /*
       * Scene five: how far the frame has travelled up, in pixels of the stage.
       *
       * One number for the whole scene. The panel and every moment card are
       * moved by this and nothing else, each at its own share of it, which is
       * what keeps them a single picture with depth rather than a set of
       * things that happen to be rising at similar rates.
       */
      const travelPx = -panScreens(playhead) * stageHeight;

      setStageVar('--travel', `${travelPx.toFixed(1)}px`);
      /*
       * The mission panel does not wait for the travel: before PAN_AT it is
       * still coming up at the page's own rate to where the travel picks it
       * up. Stopped there and waiting, it read on the way back up as stuck to
       * the screen while its words faded out; this way it keeps going down
       * and out of the bottom, as anything on the page would.
       */
      setStageVar(
        '--community-pre',
        `${(Math.max(0, PAN_AT - playhead) * stageHeight).toFixed(1)}px`,
      );

      /* Scene six: the black behind the moments, and the moments lifting. */
      const aboutWipe = clamp01((playhead - ABOUT_COPY_AT) / ABOUT_WIPE_OVER);
      const aboutWipeEased = aboutWipeAt(playhead);

      setStageVar('--about-wipe', aboutWipeEased.toFixed(4));
      /* Until the black starts up, the copy's stars are clipped away below
         the stage, so they hold still - see .about[data-stars-still]. */
      setFlag(aboutRef.current, 'data-stars-still', aboutWipe <= 0);

      const joinRise = clamp01((playhead - JOIN_AT) / JOIN_RISE_OVER);

      setStageVar(
        '--join-rise',
        `${((1 - joinRise) ** 3 * JOIN_RISE_FROM * stageHeight).toFixed(1)}px`,
      );

      /*
       * The copy's stars, cut off at the black's top edge. Worked out from the
       * wipe's own rule rather than measured off it - .aboutWipe starts 5vh
       * above the stage and travels its own height - against where the field
       * starts, ABOUT_STARS_REACH above the copy.
       */
      /* How far the copy's top is down the window, which the stars' parallax
         gives back a share of - see ABOUT_STARS_LAG. */
      /* Both on the scroll timeline instead, where there is one - see
         scrubSceneSix. */
      if (aboutRect && !SCROLL_DRIVEN) {
        // Not in lite mode, where the stars hold still - see StarField.
        if (!isLite) {
          aboutRef.current.style.setProperty('--about-scroll', `${aboutRect.top.toFixed(1)}px`);
        }
      }

      if (aboutWipeRef.current && aboutRect && !SCROLL_DRIVEN) {
        const wipeTop =
          stageTop - 5 * vh + (1 - aboutWipeEased) * (stageHeight + 5 * vh);
        const fieldTop = aboutRect.top - ABOUT_STARS_REACH * vh;

        aboutRef.current.style.setProperty(
          '--stars-clip',
          `${Math.max(0, wipeTop - fieldTop).toFixed(1)}px`,
        );
      }
      setStageVar(
        '--moments-lift',
        `${(-momentsLift(playhead) * stageHeight).toFixed(1)}px`,
      );
      momentStripRef.current?.setDissolve(
        clamp01((playhead - MOMENTS_DISSOLVE_AT) / MOMENTS_DISSOLVE_OVER),
      );
      momentStripRef.current?.setCaptionsOff(playhead >= MOMENT_CAPTIONS_OFF_AT);

      /*
       * The grid on the paper. Written here in whole device pixels so the
       * stylesheet can tile it without rounding a period: see .grid.
       *
       * The small box is the measure. It is snapped first, then forced to a
       * multiple of four device pixels so the cell - four of it - lands on the
       * same grid and the two rulings share their lines rather than drawing a
       * double-weight rule where they meet.
       *
       * The rule itself is at least two device pixels, and grows with the window
       * so a 4K view is not looking at a 1px hairline from across the room.
       *
       * It goes up at GRID_RATE of a stage height per screen of scrolling -
       * the Board page's paper, which scrolls GRID_LAG behind its page (see
       * Board.jsx), so the ruled paper moves at the same pace on both pages.
       * Linear, and from the moment the sheet arrives: a backdrop that eased
       * or picked up speed would be keeping time with something other than
       * the scroll.
       *
       * Taken modulo one cell, so the value stays small; the tile repeats, so
       * shifting it by a whole cell is shifting it by nothing.
       */
      {
        const dpr = window.devicePixelRatio || 1;
        const { sub, hair, cell, lineIndex } = gridGeometry(stageWidth, stageHeight, dpr);
        /* Moved on the scroll timeline instead, where it is - see scrubGrid -
           and the tile then stays where it is. */
        const gridScrubbed = gridScrubbedRef.current;
        const shiftY = gridScrubbed
          ? 0
          : snapToDevice((-(Math.max(0, playhead - SHEET_AT) * GRID_RATE * stageHeight) % cell), dpr);

        setStageVar('--grid-sub', `${sub.toFixed(3)}px`);
        setStageVar('--grid-hair', `${hair.toFixed(3)}px`);
        setStageVar('--grid-shift', `0px ${shiftY.toFixed(3)}px`);

        /*
         * The line printed on the paper sits on a major line of the ruling
         * and keeps pace with it: the same drift, unwrapped. The major lines
         * are at the top of each cell's tile, so in this layer's own terms
         * they are every cell from -drift; the line is the one of them, N
         * cells down, nearest PAPER_TAGLINE_LINE as the paper lands. Snapped
         * as the tile's shift is, so the two land on the same device pixel.
         *
         * Before the paper lands that puts it lower down, where the paper's
         * edge passes over it and prints it in, as it does the grid.
         *
         * The layer starts 15vh above the stage - see .sheet - and the stage
         * is 100vh tall.
         */
        const drift = Math.max(0, playhead - SHEET_AT) * GRID_RATE * stageHeight;

        if (!gridScrubbed) {
          setStageVar('--paper-text-y', `${snapToDevice(lineIndex * cell - drift, dpr).toFixed(2)}px`);
        }
      }

      /*
       * Against the paths themselves rather than against a remembered string.
       * React owns these elements: rebuild the tree around them - which is all it
       * takes to get new nodes carrying the d they were written with - and a
       * remembered shape agrees with itself while the arc on screen is still the
       * semicircle it was born as. Reading the attribute cannot be wrong, and it
       * still saves the write, which is the point: rewriting d invalidates the
       * path's cached length, and the ticker asks for that on every frame.
       */
      [arcPathRef, arcMaskPathRef, arcInkFillRef].forEach((ref) => {
        if (ref.current && ref.current.getAttribute('d') !== shape) {
          ref.current.setAttribute('d', shape);
        }
      });

      /* The outline the logos are clipped to, which is the same band. */
      const outline = arcOutline(flat);

      if (arcClipPathRef.current && arcClipPathRef.current.getAttribute('d') !== outline) {
        arcClipPathRef.current.setAttribute('d', outline);
      }

      /*
       * The black filling the band, and the paper shadow going with it.
       *
       * While it spreads, a circle under the band's mask: the centre and the
       * radius are the arc's, read off the same flat value the shape itself is
       * drawn from, so at 1 the circle covers the band exactly. Before and
       * after the spread the masked group is out of the tree altogether, and
       * once it is full a plain black copy of the band stands in for it - see
       * LogoArc for why the mask must not stay up.
       */
      const ink = easeOut(clamp01((playhead - INK_AT) / INK_OVER));
      const middle = arcMiddle(flat);
      const spreading = ink > 0 && ink < 1;

      setStageVar('--ink', ink.toFixed(4));

      if (arcInkRef.current) {
        const circle = arcInkRef.current;
        const group = circle.parentNode;
        const display = spreading ? 'inline' : 'none';

        if (group.getAttribute('display') !== display) group.setAttribute('display', display);

        if (spreading) {
          circle.setAttribute('cx', middle.x.toFixed(2));
          circle.setAttribute('cy', middle.y.toFixed(2));
          circle.setAttribute('r', (ink * middle.reach).toFixed(2));
        }
      }

      if (arcInkFillRef.current) {
        const visibility = ink >= 1 ? 'visible' : 'hidden';

        if (arcInkFillRef.current.getAttribute('visibility') !== visibility) {
          arcInkFillRef.current.setAttribute('visibility', visibility);
        }
      }

      /*
       * The white running along each row.
       *
       * The rect lives in the band's own frame, where x runs along the band and
       * nil is the middle of it, so a wipe is a leading edge travelling from one
       * end of the reach to the other. `from` is which end it sets off from: that
       * frame's x points to the left of the screen, so 1 is a box coming in from
       * the left and -1 one coming in from the right.
       *
       * The whole of that second paint stays unrendered until a wipe has actually
       * started. Up to then it is a copy of both rows, redrawn on every frame of
       * the arc's scale for a clip that is still closed.
       */
      /*
       * The wipe clock. The playhead only says which way it is running - on
       * past WIPES_AT, backwards above it - and the clock's own loop walks it
       * there in real time, calling render as it goes. Anything short of a
       * flat band takes it straight back to nil, so a bowl never has straight
       * bars across it.
       */
      const clock = wipeClockRef.current;

      /*
       * Which way it is heading. On the way down it plays forwards from
       * WIPES_AT; on the way up it plays backwards from WIPES_BACK_AT, and
       * between the two it keeps going whichever way it was last sent. Below
       * WIPES_AT it is always heading home.
       */
      if (playhead < WIPES_AT) {
        clock.goal = 0;
      } else if (clock.seen !== null && playhead < clock.seen && playhead < WIPES_BACK_AT) {
        clock.goal = 0;
      } else if (clock.seen === null || playhead > clock.seen) {
        clock.goal = WIPE_SEQUENCE_MS;
      }

      if (playhead !== clock.seen) {
        clock.seen = playhead;
      }

      if (flat < 1) {
        clock.at = 0;
        clock.goal = 0;
      }

      /* The loop's own timestamp is cleared when it comes to rest, so a run
         set off from here starts with a step of nothing. */
      if (clock.at !== clock.goal && !clock.frame && clock.tick) {
        clock.frame = window.requestAnimationFrame(clock.tick);
      }

      /*
       * Whether logos can be pulled off the band: once the wipes are all the
       * way through, and until the heading goes - see TITLE_GONE_AT's note.
       * Here, after the clock, as a jump back up the page can take the clock
       * straight to nil without another frame to notice it in.
       */
      const toss = clock.at >= WIPE_SEQUENCE_MS && !revealedRef.current.titleGone;

      if (toss !== revealedRef.current.toss) {
        revealedRef.current = { ...revealedRef.current, toss };
        setRevealed(revealedRef.current);
      }

      const secondProgress = clamp01(clock.at / WIPE_MS);
      const topProgress = clamp01((clock.at - WIPE_STAGGER_MS) / WIPE_MS);
      const wipe = (rect, progress, from) => {
        if (!rect) {
          return;
        }

        const span = 2 * middle.reach * easeLead(progress);
        const x = (from > 0 ? middle.reach - span : -middle.reach).toFixed(2);
        const width = span.toFixed(2);

        if (rect.getAttribute('x') !== x) {
          rect.setAttribute('x', x);
        }

        if (rect.getAttribute('width') !== width) {
          rect.setAttribute('width', width);
        }
      };

      const wiping = secondProgress > 0 || topProgress > 0;

      /*
       * The band sits on the paper until the wipes, then becomes the paper.
       *
       * .arcHolder is 7 and the grid is 6, so the stroke covers the ruling for
       * the whole of the arrival. The moment a wipe has any width, the holder
       * drops to 6: same layer as the grid, earlier in the stage, which is what
       * puts the ruling over the white. Keyed off the wipe rather than written
       * down, so retiming the rows cannot leave the grid on the wrong side of
       * them.
       */
      if (arcHolderRef.current) {
        const next = wiping ? '6' : '7';

        if (arcHolderRef.current.style.zIndex !== next) {
          arcHolderRef.current.style.zIndex = next;
        }
      }

      /*
       * Lite mode (see liteMode.js): nothing runs along the rows. Both are
       * opened to their full length at once and the turned band - the white
       * and the black logos on it - fades in over the old one in the time the
       * two wipes would have taken, so no clip is rewritten frame by frame.
       */
      if (wiping) {
        wipe(secondWipeRef.current, isLite ? 1 : secondProgress, 1);
        wipe(topWipeRef.current, isLite ? 1 : topProgress, -1);
      }

      if (wipesRef.current) {
        const next = wiping ? '' : 'none';

        if (wipesRef.current.style.display !== next) {
          wipesRef.current.style.display = next;
        }

        if (isLite) {
          const shown = smoothstep(clamp01(clock.at / (WIPE_STAGGER_MS + WIPE_MS))).toFixed(3);

          if (wipesRef.current.style.opacity !== shown) {
            wipesRef.current.style.opacity = shown;
          }
        }
      }

      /*
       * And then everything that was holding the logos goes. One value for the
       * band, the ink and the rows' white originals, which are grouped together
       * in the SVG for exactly this, and for the white of the wipes - which is
       * not in that group, because the black logos drawn over it must not fade
       * with it.
       */
      setStageVar(
        '--band-fade',
        smoothstep(clamp01((clock.at - BAND_FADE_START_MS) / BAND_FADE_MS)).toFixed(4),
      );
      const wipeFade = smoothstep(clamp01((clock.at - WIPE_FADE_START_MS) / WIPE_FADE_MS));

      setStageVar('--wipe-fade', wipeFade.toFixed(4));

      /*
       * The sheet that turns the page light. Everything that has to change with
       * it - how far it has risen, how far the client
       * logos have faded up - reads this one number, so they cannot drift apart.
       */
      const sheet = sheetAt(playhead);

      setStageVar('--sheet', sheet.toFixed(4));

      /*
       * The bubbles' float, only while one of them can be seen: from the rise
       * starting (before it, --bubble-gate holds them at nil) until they have
       * all gone off the top or the sheet has covered them.
       */
      setFlag(stage, 'data-bubbles-still', rise <= 0 || rise >= 1 || sheet >= 1);

      /*
       * The stars are a third of everything in the stage, and every variable
       * above is inherited by all of them, so while they are in the tree each
       * frame restyles them whether or not they can be seen. Outside scene two
       * - before they fade up, and once the sheet has covered them - their
       * field is fully transparent, and it is taken out of the tree instead.
       */
      if (starFieldRef.current) {
        const display = starsIn > 0 && sheet < 1 ? '' : 'none';

        if (starFieldRef.current.style.display !== display) {
          starFieldRef.current.style.display = display;
        }
      }

      /* The header is outside this section, so it is told directly - see
         headerTone for why not through the root. */
      setHeaderTone(
        1 - clamp01((playhead - SCRIM_FADE_AT) / SCRIM_FADE_OVER),
        smoothstep(clamp01((playhead - HEADER_WASH_AT) / HEADER_WASH_OVER)) *
          (1 - smoothstep(clamp01((playhead - HEADER_DARK_AT) / HEADER_DARK_OVER))),
      );

      /*
       * The mark joins the flow instead of sitting still while everything else
       * moves past it. Eased rather than linear so it is stationary at the moment
       * the scene begins and gathers pace into it; the bubbles stay linear, which
       * is what keeps them reading as parallax while the mark reads as handing
       * the scene over.
       *
       * Added to the centring offset rather than replacing it: scene one's
       * placement is where scene two starts from. See lockupAt.
       */
      setStageVar('--zoom-dy', `${zoomDy.toFixed(2)}px`);

      /*
       * The copy on the disc travels with it but is not part of it: it takes the
       * drift and none of the zoom, because a block of body text scaled five
       * times over would be unreadable long before it was legible.
       */
      setStageVar('--disc-drift', `${driftY.toFixed(2)}px`);
    }, []);

    /*
     * The wipe clock's loop: walks the sequence toward wherever the playhead
     * last said it should be heading, a frame's worth of real time at a time,
     * and has render paint each step. It stops itself on arrival - render only
     * asks for another frame while the two still differ - so it costs nothing
     * outside the second or so the sequence takes. A long gap between frames,
     * as after the tab has been in the background, is taken as one ordinary
     * frame rather than as permission to jump.
     */
    useEffect(() => {
      const clock = wipeClockRef.current;

      clock.tick = (now) => {
        clock.frame = 0;

        const step = clock.last === null ? 0 : Math.min(now - clock.last, 100);

        clock.last = now;

        if (clock.at < clock.goal) {
          clock.at = Math.min(clock.goal, clock.at + step);
        } else if (clock.at > clock.goal) {
          clock.at = Math.max(clock.goal, clock.at - step * WIPE_BACK_SPEED);
        }

        if (clock.at === clock.goal) {
          clock.last = null;
        }

        render();
      };

      return () => {
        if (clock.frame) {
          window.cancelAnimationFrame(clock.frame);
        }

        clock.frame = 0;
        clock.tick = null;
      };
    }, [render]);

    useSkyBlob({ playheadRef, staticRef: pixelStaticRef });
    useTitleReveal({ playheadRef, lockupRef, markBoxRef, typedRef });

    const applyPlayhead = useCallback(
      (playhead) => {
        playheadRef.current = playhead;
        render();
      },
      [render],
    );

    /* The stage is measured from layout, and the title face is likely to land
       after first paint without a scroll to rewrite it. Resizes are already
       covered by useScrollPlayhead. */
    useEffect(() => {
      document.fonts?.ready.then(render);
    }, [render]);

    /* Each letter carries its own share of the name's gradient, which has to be
       laid out again whenever the letters are - see paintLetters. */
    useLayoutEffect(() => {
      const paint = () => paintLetters(typedRef.current);

      paint();
      document.fonts?.ready.then(paint);
      window.addEventListener('resize', paint);

      return () => window.removeEventListener('resize', paint);
    }, []);

    useTitleRepel({ playheadRef, lockupRef, markBoxRef, typedRef });

    /* The cursor as a lamp over the mission's star, while the star is up. */
    useStarLight(communityStarBoxRef, revealed.missionIn && !prefersReducedMotion);

    /*
     * The opening's share in here: the call to action scrambling in on the
     * opening's clock, and the opening's class coming off once everything is
     * in - see homeIntro.js. The veil and the title see to themselves.
     */
    const ctaLiveRef = useRef(null);

    useEffect(() => {
      if (!homeIntroPlaying()) return undefined;

      startHomeIntro();

      const live = ctaLiveRef.current;
      let frame = 0;

      const step = (now) => {
        const progress = clamp01((introElapsed(now) - INTRO.ctaFrom) / INTRO.ctaFor);

        if (live) {
          live.textContent = scramble('', CTA_LABEL, progress);
          live.dataset.live = '';
        }

        frame = progress < 1 ? requestAnimationFrame(step) : 0;
      };

      frame = requestAnimationFrame(step);

      const done = window.setTimeout(endHomeIntro, Math.max(0, INTRO.end - introElapsed()));

      return () => {
        if (frame) cancelAnimationFrame(frame);
        window.clearTimeout(done);
        if (live) live.textContent = CTA_LABEL;
        // Leaving the page mid-opening ends it: the header must not be left
        // waiting on a hero that has gone.
        endHomeIntro();
      };
    }, []);

    /* Before the first paint, so the second copy of the rows is not drawn while
       the arc is still scaling in. The scroll loop shows it once a wipe starts. */
    useLayoutEffect(() => {
      if (wipesRef.current) {
        wipesRef.current.style.display = 'none';
      }
    }, []);

    /*
     * Screens of scroll to playhead - shortened on a phone. The last screens
     * measured are kept for the breakpoint change below.
     */
    const lastScreensRef = useRef(0);
    const toPlayhead = useCallback((screens) => {
      lastScreensRef.current = screens;
      return scrollToPlayhead(screens, narrowRef.current);
    }, []);

    useScrollPlayhead(sectionRef, applyPlayhead, !prefersReducedMotion, toPlayhead, stageRef);

    /*
     * Scene two on the section's scroll timeline - see SCROLL_DRIVEN. Laid out
     * again when the breakpoint is crossed, since a narrow window places the
     * playheads differently along the scroll.
     */
    useLayoutEffect(() => {
      const section = sectionRef.current;
      const stage = stageRef.current;

      if (!SCROLL_DRIVEN || prefersReducedMotion || !section || !stage) return undefined;

      const timeline = new window.ViewTimeline({ subject: section, axis: 'block' });
      const animations = [
        ...scrubSceneTwo(stage, timeline, narrow),
        ...scrubSceneFive(stage, timeline, narrow),
      ];

      /*
       * Scenes one and three are measured off the layout - where the disc
       * is, how far the zoom goes, how wide the band is drawn - so their
       * keyframes are cut again whenever that changes: the stage or the
       * lockup resizing, which includes the title face arriving. Once a
       * frame at most.
       */
      let sceneOne = [];
      let frame = 0;
      const cut = () => {
        frame = 0;
        sceneOne.forEach((animation) => animation.cancel());
        sceneOne = [
          ...scrubSceneOne(stage, timeline, narrow, {
            lockup: lockupRef.current,
            markBox: markBoxRef.current,
            cue: cueRef.current,
          }),
          ...scrubSceneThree(stage, timeline, narrow, { holder: arcHolderRef.current }),
          ...scrubSceneSix(stage, timeline, narrow, { about: aboutRef.current }),
        ];
        const grid = scrubGrid(stage, timeline, narrow);

        gridScrubbedRef.current = grid.length > 0;
        sceneOne.push(...grid);
        /* The tile to rest under the layer's move, or back to where render
           has it if the layer is not moving. */
        render();
      };
      const recut = () => {
        if (!frame) frame = window.requestAnimationFrame(cut);
      };

      cut();

      const resizer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(recut);

      resizer?.observe(stage);
      if (lockupRef.current) resizer?.observe(lockupRef.current);
      document.fonts?.ready.then(recut);
      /* And the grid's steps are device pixels: a window moved to a screen of
         another density resizes, though the stage need not. */
      window.addEventListener('resize', recut);

      return () => {
        window.removeEventListener('resize', recut);
        resizer?.disconnect();
        if (frame) window.cancelAnimationFrame(frame);
        frame = -1;
        sceneOne.forEach((animation) => animation.cancel());
        animations.forEach((animation) => animation.cancel());
        gridScrubbedRef.current = false;
      };
    }, [narrow, prefersReducedMotion, render]);

    /*
     * Crossing the phone breakpoint - a rotation, a resize - changes how much
     * scroll every scene takes, and so where on the page each moment is. The
     * page is carried to wherever the moment it was on now sits, rather than
     * left at the same scroll to land somewhere else in the timeline. Not on
     * the first render, and not at the top or past the end, where there is
     * nothing to hold.
     *
     * The moment is worked out from the scroll as last measured, read the way
     * the old breakpoint read it - not from the playhead, which the resize may
     * already have re-measured the new way by the time this runs.
     */
    const narrowSeenRef = useRef(narrow);

    useEffect(() => {
      const was = narrowSeenRef.current;

      if (was === narrow) return;
      narrowSeenRef.current = narrow;

      const section = sectionRef.current;
      const playhead = scrollToPlayhead(lastScreensRef.current, was);

      if (!section || prefersReducedMotion || playhead <= 0 || playhead >= TIMELINE_END) return;

      const top = window.scrollY + section.getBoundingClientRect().top;

      window.scrollTo(0, top + playheadToScroll(playhead, narrow) * screenOf(stageRef.current));
    }, [narrow, prefersReducedMotion]);

    /*
     * The header is a sibling of this whole section, so the only way to tell it
     * the page has turned light is a class on the root. Taken off again on the
     * way back up and on unmount, or another route would inherit a light header.
     */
    useEffect(() => {
      const root = document.documentElement;
      root.classList.toggle('op-light', revealed.headerLight && !revealed.headerDark);

      return () => root.classList.remove('op-light');
    }, [revealed.headerLight, revealed.headerDark]);

    /* And the washes, or the next page's header starts wherever this one's
       scroll left it. */
    useEffect(() => clearHeaderTone, []);

    /*
     * The cue takes you to playhead 1.00 - the end of the zoom, with the disc at
     * rest and the first bubbles on their way up - rather than past the whole
     * pinned timeline. The playhead is screens travelled inside the section, so
     * one screen past where the section's top meets the viewport's is it.
     *
     * Under reduced motion the section is one screen tall and this lands on the
     * next section, which is what the cue used to do and still should.
     */
    const scrollToPlayheadOne = useCallback(() => {
      const section = sectionRef.current;

      if (!section) {
        return;
      }

      const from = window.scrollY;
      /* Playhead 1, wherever the phone's shorter scroll puts it; a screen
         down when there is no timeline to place it on. */
      const to =
        from +
        section.getBoundingClientRect().top +
        (prefersReducedMotion ? 1 : playheadToScroll(1, narrowRef.current)) * screenOf(stageRef.current);

      if (prefersReducedMotion) {
        window.scrollTo(0, to);
        return;
      }

      /*
       * Driven here rather than by `behavior: 'smooth'`, whose duration is the
       * browser's to choose and which covers a whole screen too briskly to read
       * as anything but a jump. A screen of travel over CUE_SCROLL_MS, eased in
       * and out, gives the scenes time to play as they pass.
       */
      if (cueScrollRef.current !== null) {
        window.cancelAnimationFrame(cueScrollRef.current);
      }

      const start = performance.now();

      const step = (now) => {
        const t = clamp01((now - start) / CUE_SCROLL_MS);
        window.scrollTo(0, from + (to - from) * smoothstep(t));
        cueScrollRef.current = t < 1 ? window.requestAnimationFrame(step) : null;
      };

      cueScrollRef.current = window.requestAnimationFrame(step);
    }, [prefersReducedMotion]);

    /* A tween still running when the route changes would scroll the next page. */
    useEffect(
      () => () => {
        if (cueScrollRef.current !== null) {
          window.cancelAnimationFrame(cueScrollRef.current);
        }
      },
      [],
    );

    return (
      <>
      <section
        ref={sectionRef}
        className={styles.section}
        // Reduced motion gets a plain one-screen hero: pinning a stage that never
        // moves would only be screens of scrolling that do nothing. The scenes
        // follow it as an ordinary page - see StillScenes.
        style={{
          height: prefersReducedMotion
            ? '100vh'
            : `${(playheadToScroll(TIMELINE_END, narrow) + 1) * 100}vh`,
        }}
      >
        <div ref={stageRef} className={styles.stage}>
          {/* Black over the backdrop for the opening, sparkling away - see
              IntroVeil. First, so everything else on the stage is over it. */}
          <IntroVeil />

          {/*
            The furthest thing back: the swirl the rest of the site uses, drifting
            up behind the bubbles over the whole of their scene. First in the
            stage so it paints before them - it shares their z-index, and at the
            back of the pack document order is what decides.
          */}
          {!prefersReducedMotion && <span className={styles.swirl} aria-hidden="true" />}

          {/*
            The stars, between the swirl and the bubbles. All three sit at the
            back of the pack on z-index 0, where document order is what decides,
            so this is a backdrop to the flock and a sky over the swirl.
          */}
          {!prefersReducedMotion && (
            <div ref={starFieldRef} className={styles.starField} aria-hidden="true">
              {/* In lite mode, only the coarse layers: the finest is the most
                  crowded, and a phone hides it anyway - see .starFine. */}
              {(isLite ? STARS.filter((star) => !star.fine) : STARS).map((star, index) => (
                <span
                  key={index}
                  className={`${styles.star} ${star.fine ? styles.starFine : ''}`}
                  style={{
                    left: `${star.left.toFixed(2)}%`,
                    '--pad': `${star.pad.toFixed(1)}vh`,
                    '--speed': `${star.speed.toFixed(1)}vh`,
                    '--size': `${star.size.toFixed(3)}vmin`,
                  }}
                >
                  {/* The travel is the span's; the turn is this one's. One
                      transform each, so neither has to be written in terms of
                      the other. */}
                  <i
                    className={styles.starSpin}
                    style={{
                      opacity: star.opacity.toFixed(3),
                      animationDuration: `${star.spin.toFixed(1)}s`,
                      animationDelay: `${star.delay.toFixed(1)}s`,
                      animationDirection: star.reverse ? 'reverse' : 'normal',
                    }}
                  />
                </span>
              ))}
            </div>
          )}

          {/* The community reel that takes over the backdrop when the top of
              the page has sat untouched for a while - see IdleReel. Over the
              swirl and stars, under the blob and the title, by document order
              at z-index 0. */}
          {!prefersReducedMotion && !isLite && (
            <IdleReel playheadRef={playheadRef} topUntil={CTA_HIDE_AT} />
          )}

          {/* The pointer's blob over the backdrop in scene one - see
              useSkyBlob. Over the stars and under everything else, by
              document order at z-index 0. */}
          {!prefersReducedMotion && !isLite && (
            <canvas ref={pixelStaticRef} className={styles.titleStatic} aria-hidden="true" />
          )}

          {/* The light world, rising. Everything dark is behind it; everything
              that survives into the light is in front. */}
          {!prefersReducedMotion && <div className={styles.sheet} aria-hidden="true" />}

          {!prefersReducedMotion &&
            BUBBLES.map((bubble, index) => (
              <span
                key={index}
                className={styles.bubble}
                // Only the empty ones are decoration. The bubble carrying copy
                // has to stay in the accessibility tree, or the copy goes with
                // it.
                aria-hidden={bubble.content ? undefined : 'true'}
                style={{
                  // Far enough below the fold to hide the bubble completely at
                  // rest - its own radius - plus its stagger. Mixed units on
                  // purpose: the radius is in the bubble's own vmin, the wait in
                  // screens of scroll.
                  '--pad': `calc(${bubble.size / 2}vmin + ${bubble.stagger}vh)`,
                  '--speed': `${bubble.speed}vh`,
                  width: `${bubble.size}vmin`,
                  height: `${bubble.size}vmin`,
                  left: `${bubble.left}%`,
                  zIndex: bubble.layer,
                }}
              >
                <span
                  className={`${styles.bubbleCircle} ${bubble.layer === 2 ? styles.bubbleFront : ''}`}
                  aria-hidden={bubble.content ? undefined : 'true'}
                  style={{
                    opacity: bubble.opacity,
                    '--bubble-gradient': `linear-gradient(180deg, ${BUBBLE_COLOURS[bubble.colour].from} 0%, ${BUBBLE_COLOURS[bubble.colour].to} 100%)`,
                  }}
                >
                  {/* Inside the circle itself, so it floats as part of it. */}
                  {bubble.content === 'projects' && (
                    <span
                      className={`${styles.bubbleStat} ${revealed.projects ? styles.revealed : ''} ${
                        statsFlashed.projects ? styles.statFlashed : ''
                      }`}
                      onAnimationEnd={statFlashEnd('projects')}
                    >
                      <CircleStat stat={BUBBLE_STAT} />
                    </span>
                  )}
                </span>
                {bubble.content === 'projects' && (
                  <>
                    {/* Where the copy block used to be, kept as the anchor
                        the rocket hangs off - see .bubbleImage. */}
                    <div
                      className={`${styles.overlayCopy} ${styles.overlayRight} ${
                        revealed.projects ? styles.revealed : ''
                      }`}
                      aria-hidden="true"
                    >
                      <span className={styles.bubbleImage}>
                        <img className={styles.floatSlow} src={triangle} alt="" />
                      </span>
                    </div>
                  </>
                )}
              </span>
            ))}

          {/*
            Scene three. The holder carries the journey in from the right and the
            shadow; the arc inside it carries the spin. Two elements because the
            shadow has to fall straight down the screen whatever angle the arc is
            at, and a filter on a rotating element rotates with it - on the holder
            it sees the arc already turned and drops its silhouette downward.
          */}
          {!prefersReducedMotion && (
            <span ref={arcHolderRef} className={styles.arcHolder} aria-hidden="true">
              <LogoArc
                className={styles.arcSpin}
                pathRef={arcPathRef}
                maskPathRef={arcMaskPathRef}
                clipPathRef={arcClipPathRef}
                inkRef={arcInkRef}
                inkFillRef={arcInkFillRef}
                inkClassName={styles.arcInk}
                fadeClassName={styles.bandFade}
                wipeClassName={styles.rowWipe}
                wipesRef={wipesRef}
                wipes={[
                  { slotRef: setSecondWipeSlot, rectRef: secondWipeRef, half: -1 },
                  { slotRef: setTopWipeSlot, rectRef: topWipeRef, half: 1 },
                ]}
              >
                <ArcTicker
                  twinContainer={topWipeSlot}
                  className={styles.tickerFade}
                  pathRef={arcPathRef}
                  items={CLIENTS_OUTER}
                  handleRef={outerRowRef}
                  draggable={revealed.toss && !isLite}
                  onGrab={grabLogo}
                  onPrime={primeInk}
                  grabClassName={styles.tickerGrab}
                  running={revealed.clients && !revealed.bandGone}
                  rowOffset={-TICKER_ROW_OFFSET}
                  direction={1}
                  height={tickerLogoHeight}
                  growRef={arcFlatRef}
                  edgeFadeRef={edgeFadeRef}
                  lite={isLite}
                  overhang={STROKE_WIDTH / 2}
                />
                <ArcTicker
                  twinContainer={secondWipeSlot}
                  className={styles.tickerFade}
                  pathRef={arcPathRef}
                  items={CLIENTS_INNER}
                  handleRef={innerRowRef}
                  draggable={revealed.toss && !isLite}
                  onGrab={grabLogo}
                  onPrime={primeInk}
                  grabClassName={styles.tickerGrab}
                  running={revealed.clients && !revealed.bandGone}
                  rowOffset={TICKER_ROW_OFFSET}
                  direction={-1}
                  height={tickerLogoHeight}
                  growRef={arcFlatRef}
                  edgeFadeRef={edgeFadeRef}
                  lite={isLite}
                  overhang={STROKE_WIDTH / 2}
                />
              </LogoArc>
            </span>
          )}

          {/*
            The grid the light scenes play over: a second copy of the paper,
            carrying no colour.

            After the arc in the stage. The holder is one layer above this until
            a wipe starts, then drops to this same layer, which is what puts the
            ruling over the white the rows are turned with and not over the band
            before that.
          */}
          {!prefersReducedMotion && (
            <span className={styles.gridSheet} aria-hidden="true">
              <span className={styles.grid} />
              <span className={styles.paperTagline}>
                <span className={styles.paperTaglineBefore}>{PAPER_TAGLINE_BEFORE}</span>
                {PAPER_TAGLINE_AFTER}
              </span>
            </span>
          )}

          {/*
            Scene four, waiting below the fold.

            The club's mission, in the about page's own words, arriving at the
            end of the hero ahead of the moments of club life that follow it up.
          */}
          {!prefersReducedMotion && (
            <div className={`${styles.community} ${revealed.missionIn ? styles.missionIn : ''}`}>
              {/* The star over a darker copy of itself: its shadow, which the
                  cursor moves as a lamp would - see useStarLight. */}
              <span ref={communityStarBoxRef} className={styles.communityStarBox} aria-hidden="true">
                <img className={styles.communityStarShadow} src={star} alt="" />
                <img ref={communityStarRef} className={styles.communityStar} src={star} alt="" />
              </span>
              <div className={styles.communityText}>
                <p ref={communityBodyRef} className={styles.communityBody} aria-hidden="true">
                  <MissionLines typed={revealed.missionIn} />
                </p>
                {/* On to the about page, a step further in than the last line
                    and coming in after it - see .missionMore. */}
                <span className={styles.missionMore}>
                  <Link
                    to="/about"
                    className={styles.missionMoreLink}
                    tabIndex={revealed.missionIn ? undefined : -1}
                  >
                    Learn More
                    <span className={styles.browseArrow} aria-hidden="true">→</span>
                  </Link>
                </span>
              </div>
            </div>
          )}

          {/*
            Scene five, waiting below the fold.

            The panel above carries the stage's --travel and is taken off the
            top by it; these come up after it on the same number, each at its
            own share of it. Nothing about the strip is timed here - where every
            card waits, how fast it travels and how big it is are
            communityMoments.js, and the one thing this scene needs from the
            playhead is --travel itself.
          */}
          {/*
            Scene six's black. Before the strip at the same z-index, so the
            moments stay on top of it as it wipes up behind them.
          */}
          {!prefersReducedMotion && <span ref={aboutWipeRef} className={styles.aboutWipe} aria-hidden="true" />}

          {!prefersReducedMotion && <MomentStrip ref={momentStripRef} lite={isLite} />}

          {/*
            Scene six's words, over the moments and the stars: see JOIN_AT.
            Under reduced motion there is no rise, and they sit in the page
            below instead.
          */}
          {!prefersReducedMotion && (
            <div className={styles.joinStage}>
              <div className={`${styles.joinRise} limitWidth`}>
                <HomeJoin shown={revealed.aboutArrived} />
              </div>
            </div>
          )}

          {/* Outside the arc's holder, which is being scaled: a heading inside it
              would be scaled with it. */}
          {!prefersReducedMotion && (
            <h2
              ref={arcTitleRef}
              className={`${styles.overlayTitle} ${styles.arcTitle} ${
                revealed.clients && !revealed.titleGone ? styles.revealed : ''
              }`}
            >
              {HEADING_FROM}
            </h2>
          )}

          {/* Where We Work, its own section under the clients band: waits
              under the fold below it and goes up with it - see .whereWeWork. */}
          {!prefersReducedMotion && (
            <section
              className={`${styles.whereWeWork} ${
                revealed.browse && !revealed.whereGone ? styles.revealed : ''
              }`}
              aria-labelledby="where-we-work-title"
            >
              <h2 ref={whereTitleRef} id="where-we-work-title" className={`${styles.overlayTitle} ${styles.whereWeWorkTitle}`}>
                {HEADING_TO}
              </h2>
              <LogoMarquee
                styles={styles}
                items={WHERE_TOP}
                handleRef={whereTopRowRef}
                draggable={revealed.toss && !isLite}
                onGrab={grabLogo}
                onPrime={primeInk}
                direction={1}
                scales={whereWeWorkRowScale}
                running={revealed.browse && !revealed.whereGone}
              />
              <LogoMarquee
                styles={styles}
                items={WHERE_BOTTOM}
                handleRef={whereBottomRowRef}
                draggable={revealed.toss && !isLite}
                onGrab={grabLogo}
                onPrime={primeInk}
                direction={-1}
                scales={whereWeWorkRowScale}
                running={revealed.browse && !revealed.whereGone}
              />
            </section>
          )}

          {/* Over the band's right-hand end, a way on to the projects: in once
              the band is flat, out with the heading, and carried up with the
              band as the heading is - see .browseProjects. */}
          {!prefersReducedMotion && (
            <Link
              to="/projects"
              className={`${styles.browseProjects} ${
                revealed.browse && !revealed.titleGone ? styles.revealed : ''
              }`}
              tabIndex={revealed.browse && !revealed.titleGone ? undefined : -1}
            >
              Browse Projects
              <span className={styles.browseArrow} aria-hidden="true">→</span>
            </Link>
          )}

          {/* The logos pulled off the band, over it and over the panel that
              comes up after it - see LogoToss. Not in lite mode: no physics
              there, and the logos stay on the band. */}
          {!prefersReducedMotion && !isLite && (
            <LogoToss
              handleRef={tossRef}
              active={revealed.toss}
              stageRef={stageRef}
              obstacleRefs={tossObstacles}
              onCleared={refillRows}
              roundSet={whereWeWorkRound}
              className={styles.toss}
              logoClassName={styles.tossLogo}
              debugClassName={styles.tossDebug}
            />
          )}

          {/* Where the disc's copy block used to be, kept as the anchor the
              speech bubbles hang off - see .discImage. */}
          {!prefersReducedMotion && (
            <div
              className={`${styles.discCopy} ${styles.overlayLeft} ${
                revealed.disc ? styles.revealed : ''
              }`}
              aria-hidden="true"
            >
              <span className={styles.discImage}>
                <img className={styles.floatSlower} src={speechbubble} alt="" />
              </span>
            </div>
          )}
          {!prefersReducedMotion && (
            <p className={styles.srOnly}>
              {DISC_STAT.value} {DISC_STAT.label}
            </p>
          )}


          {/* The title and the one thing to do about it, as a column: keeping the
              button out of the lockup is what stops the zoom from taking it with
              the disc. */}
          <div className={styles.titleGroup}>
            <h1 ref={lockupRef} className={styles.lockup}>
              <span ref={markBoxRef} className={styles.markBox}>
                {/* Drawn --mark-ss times its size and shrunk back down - see
                    .markScale. */}
                <span className={styles.markScale}>
                  {/* The mark's float is on this wrapper rather than the
                      <svg>, so the disc's stat inside it floats as part of
                      the mark - see .markFloat. */}
                  <span
                    className={`${styles.markFloat} ${revealed.markFloat ? styles.markFloating : ''} ${
                      isStillHero && !reducedMotion ? styles.nativeMarkFloat : ''
                    }`}
                  >
                    <LogoMark
                      className={styles.mark}
                      discClassName={styles.markDisc}
                      shadowClassName={styles.markShadow}
                      barClassName={styles.markBar}
                      arcClassName={styles.markArc}
                    />
                    {!prefersReducedMotion && (
                      // Hidden from the heading it is inside: its words are
                      // read out beside the disc's anchor instead.
                      <span
                        className={`${styles.discStat} ${revealed.disc ? styles.revealed : ''} ${
                          statsFlashed.disc ? styles.statFlashed : ''
                        }`}
                        onAnimationEnd={statFlashEnd('disc')}
                        style={{ left: `${DISC_CENTRE_X * 100}%`, top: `${DISC_CENTRE_Y * 100}%` }}
                        aria-hidden="true"
                      >
                        <CircleStat stat={DISC_STAT} />
                      </span>
                    )}
                  </span>
                </span>
              </span>

              <span className={styles.wordmark}>
                <span ref={typedRef} className={styles.wordmarkTyped}>
                  {/* Words kept whole, so the only place the name can break on
                      a phone is the space between them. */}
                  {TITLE_WORDS.map((word, wordIndex) => (
                    <Fragment key={word}>
                      {wordIndex > 0 && ' '}
                      <span className={styles.titleWord}>
                        {[...word].map((letter, index) => (
                          <span key={index} className={styles.titleLetter} data-letter="">
                            {letter}
                          </span>
                        ))}
                      </span>
                    </Fragment>
                  ))}
                  {/* Small and faint under the name, left-aligned with it. Inside
                      the typed box, so it is revealed, pushed, zoomed and faded
                      with the name - see .titleSub. The hidden space keeps the
                      heading's text "Open Project at Berkeley". */}
                  <span className={styles.srOnly}> </span>
                  <span className={styles.titleSub} data-title-sub="">
                    {[...TITLE_SUB].map((letter, index) => (
                      <span key={index} className={styles.titleSubLetter} data-letter="">
                        {letter}
                      </span>
                    ))}
                  </span>
                </span>
              </span>
            </h1>

            {/* The foot of the page's button, reskinned for a black stage: the
                shape and size are HomePage's and are not copied here, while
                .ctaButton hollows it out and carries the wipe. .cta only
                places it and lifts it clear of the overlay copy. */}
            <Link
              to="/apply"
              className={`${styles.cta} ${revealed.ctaHidden ? styles.ctaGone : ''}`}
            >
              <button className={`${homeStyles.getInvolvedButton} ${styles.ctaButton}`} aria-label={CTA_LABEL}>
                {/* A copy under the live label holds the button's width while
                    the opening scrambles the label in - see the effect that
                    does it. The same markup either way, for the pre-render. */}
                <span className={styles.ctaLabel} aria-hidden="true">
                  <span className={styles.ctaLabelSizer}>{CTA_LABEL}</span>
                  <span ref={ctaLiveRef} className={styles.ctaLabelLive}>
                    {CTA_LABEL}
                  </span>
                </span>
                <span className={styles.ctaArrow} aria-hidden="true">→</span>
              </button>
            </Link>
          </div>

          {/* Just above the scroll cue, and over the reel and the pointer's
              blob - see .tagline. Leaves with the button. */}
          {/* Without the story, held to the window's foot as the cue is, so it
              stays above a phone's toolbar, and gone with the cue on the first
              scroll - see .taglineFixed. */}
          <Tagline
            gone={revealed.ctaHidden || (prefersReducedMotion && !atTop)}
            still={reducedMotion || (isLite && !isStillHero)}
            fixed={prefersReducedMotion}
          />

          <button
            ref={cueRef}
            type="button"
            className={`${homeStyles.scrollCue} ${styles.introLate}`}
            aria-label="Scroll down"
            // The shared rule fades the cue over 0.3s, which would lag a value
            // the playhead rewrites every frame.
            // Without the story, nothing rewrites it every frame: the shared
            // fade plays as it comes and goes.
            style={
              prefersReducedMotion
                ? { opacity: atTop ? 1 : 0, pointerEvents: atTop ? 'auto' : 'none' }
                : { transition: 'none' }
            }
            onClick={scrollToPlayheadOne}
          >
            <span className={homeStyles.scrollCueMain}>⌄</span>
            <span className={`${homeStyles.scrollCueEcho} ${homeStyles.scrollCueEcho1}`} aria-hidden="true">⌄</span>
            <span className={`${homeStyles.scrollCueEcho} ${homeStyles.scrollCueEcho2}`} aria-hidden="true">⌄</span>
          </button>
        </div>
      </section>

      {/* No scroll story: the scenes as a page - still under reduced motion,
          and on a phone moving on their own clock instead of the scroll's. */}
      {prefersReducedMotion && (reducedMotion ? <StillScenes /> : <NativeScenes />)}

      {/*
        Scene six's stars, after the section rather than in its stage: see
        ABOUT_COPY_AT. The words are in the stage, but for reduced motion.
      */}
      <div
        ref={aboutRef}
        className={styles.about}
        // At least as tall as it is pulled up by, so the page runs on to where
        // the stage lets go rather than ending under it.
        style={
          prefersReducedMotion
            ? undefined
            : { marginTop: `${-ABOUT_OVERLAP * 100}vh`, minHeight: `${ABOUT_OVERLAP * 100}vh` }
        }
      >
        <StarField />

        {prefersReducedMotion && (
          <div className={`${styles.aboutInner} limitWidth`}>
            <HomeJoin shown />
          </div>
        )}
      </div>
    </>
  );
}
