import React, { useEffect, useLayoutEffect, useState, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import styles from "../css/Board.module.css";
import heroStyles from "../css/ImmersiveHero.module.css";
import { FixedStarField } from './StarField';
import { aboutValues } from '../data/aboutValues';
import { HIGHLIGHT_TINTS } from './MomentStrip';
import { Link } from 'react-router-dom';
import { NavHashLink } from 'react-router-hash-link';
import homeStyles from "../css/HomePage.module.css";
import useScrollCue from './useScrollCue';
import useCursorTip from './useCursorTip';
import useCursorIcon from './useCursorIcon';
import arriveAt from './arriveAt';
import { clearHeaderTone, setHeaderTone } from './headerTone';
import { isLite } from './liteMode';
import OpensElsewhere from './OpensElsewhere';
import TeamCarousel from './TeamCarousel';
import LinkedInIcon from "./LinkedInIcon";
import websiteicon from "../images/about/web.png";
import coffeechaticon from "../images/about/coffeechat.png";
// projectLeads arrives grouped by project in the projects page's order - see
// boardMembers.js.
import { board, projectLeads, alumni, profilePath } from '../data/boardMembers';
import { orderedProjects, toAnchorId } from '../data/projectsData';
import { CURRENT_SEMESTER } from '../data/site';
import { clamp01, onScrollFrame, scrollBehavior } from './motion';

/* As many columns as the old grid had at each width - see .columns. */
const columnCountFor = (width) => {
  if (width <= 600) return 1;
  if (width <= 900) return 2;
  if (width <= 1200) return 3;
  return 4;
};

function useColumnCount() {
  const [count, setCount] = useState(() => columnCountFor(window.innerWidth));

  useEffect(() => {
    const onResize = () => setCount(columnCountFor(window.innerWidth));

    window.addEventListener('resize', onResize);

    return () => window.removeEventListener('resize', onResize);
  }, []);

  return count;
}

/*
 * The columns are dealt evenly, row by row in reading order, as if none of
 * them moved - so the first row is still the first people listed, and no
 * column is more than a card longer than another. The 2nd and 4th (every odd
 * index) then drift by just one card over the grid's scroll; see
 * useColumnDrift.
 */
const isFast = (column, count) => count > 1 && column % 2 === 1;

const dealColumns = (people, count) => {
  const columns = Array.from({ length: count }, () => []);

  people.forEach((person, index) => columns[index % count].push(person));

  return columns;
};

/*
 * The fast columns' drift. Every column keeps the same gap between cards and
 * holds the same number of them. A fast column starts half a card lower than
 * its neighbours, and over the grid's own height of scrolling from when its
 * top reaches RISE_FROM of the way down the window it rises by one card, so
 * it ends half a card higher, and holds there. Moving by no more than a card
 * keeps anyone that Find scrolls to within a card of where it aimed.
 *
 * Starting from halfway rather than from the bottom of the window keeps the
 * column from having climbed past the grid's top, over the section heading,
 * while that heading is still on screen.
 */
const RISE_FROM = 0.5;

function useColumnDrift(gridRef, enabled, layoutKey) {
  useLayoutEffect(() => {
    const grid = gridRef.current;

    if (!grid) return undefined;

    const columns = [...grid.children];
    const fast = columns.filter((column) => column.dataset.fast);
    const slow = columns.filter((column) => !column.dataset.fast);

    const reset = () => {
      fast.forEach((column) => {
        column.style.transform = '';
        column.style.marginBottom = '';
      });
      grid.style.paddingBottom = '';
    };

    if (!enabled || !fast.length) {
      reset();
      return undefined;
    }

    const measure = () => {
      const rect = grid.getBoundingClientRect();
      const viewport = window.innerHeight;
      const tallestSlow = Math.max(0, ...slow.map((column) => column.offsetHeight));
      const start = viewport * RISE_FROM;
      const progress = tallestSlow ? clamp01((start - rect.top) / tallestSlow) : 0;
      const margin = parseFloat(window.getComputedStyle(grid).marginBottom) || 0;
      // Every fast column read before any is moved, so moving one does not
      // make the next one's read restyle the grid.
      const sizes = fast.map((column) => {
        const card = column.firstElementChild;
        const gap = parseFloat(window.getComputedStyle(column).rowGap) || 0;

        return { half: card ? (card.offsetHeight + gap) / 2 : 0, height: column.offsetHeight };
      });
      let overhang = 0;

      fast.forEach((column, index) => {
        const { half, height } = sizes[index];
        const rise = half * 2;
        const offset = half - rise * progress;

        column.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
        // How far below the slow columns it hangs when its bottom first comes
        // up into the window - after that it rises faster than the page, so
        // the hang only shrinks. Solved for the grid top t at which the
        // column's bottom (t + its height + half - rise·progress) meets the
        // window's bottom, less what the grid's own margin already leaves.
        const H = tallestSlow;
        const t = H
          ? (viewport - height - half + (rise * start) / H) / (1 + rise / H)
          : 0;
        const seen = H ? clamp01((start - t) / H) : 1;
        const rest = half + height - rise - tallestSlow;

        overhang = Math.max(overhang, rest, rest + rise * (1 - seen) - margin);
      });

      // Room under the grid for a fast column hanging past the others.
      const room = `${Math.ceil(overhang)}px`;

      if (grid.style.paddingBottom !== room) grid.style.paddingBottom = room;
    };

    const frames = onScrollFrame(measure);

    // Photos loading change the columns' heights.
    const observer = new ResizeObserver(frames.schedule);
    columns.forEach((column) => observer.observe(column));

    return () => {
      frames.stop();
      observer.disconnect();
      reset();
    };
  }, [gridRef, enabled, layoutKey]);
}

/*
 * Raises .inView on each card the first time it comes into the window, which
 * plays its photo's blur in and its labels' highlight once and leaves them.
 *
 * The photos load lazily, as they near the window, so on a slow connection
 * one can still be on its way when its card comes in. Then the card waits for
 * it and plays the same reveal once it is there, rather than blurring in an
 * empty frame and having the picture pop in after. A photo that fails to load
 * counts as there (complete is true for it too), so its card still comes in.
 */
function revealWhenLoaded(card) {
  const reveal = () => card.classList.add(styles.inView);
  const photo = card.querySelector(`.${styles.gridImage}`);

  if (!photo || photo.complete) {
    reveal();
    return;
  }
  photo.addEventListener('load', reveal, { once: true });
  photo.addEventListener('error', reveal, { once: true });
}

function useRevealOnce(gridRef) {
  useEffect(() => {
    const grid = gridRef.current;

    if (!grid) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          revealWhenLoaded(entry.target);
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -10% 0px' },
    );

    grid.querySelectorAll(`.${styles.person}`).forEach((card) => {
      if (!card.classList.contains(styles.inView)) observer.observe(card);
    });

    return () => observer.disconnect();
  });
}

/* Each card's highlight is one of the about page's value colours, in turn. */
const HIGHLIGHTS = aboutValues.map((value) => value.colour);

/*
 * The card's own hover: .hoverIn plays the wipe down to the second photo,
 * .hoverOut plays the same wipe again back to the first. Two classes with
 * animations of their own names, so swapping one for the other restarts it.
 */
/*
 * A card's hover wipe runs to its end whatever the cursor does, and only then does
 * the card catch up with it, wiping straight back if the cursor has left. So the
 * card is told where the cursor is, and goes there whenever no wipe is running.
 */
const cursorOnCard = new WeakMap();

const settleCard = (card) => {
  const wiping = card.querySelector(`.${styles.wipe}`)
    ?.getAnimations?.()
    ?.some(({ playState }) => playState === 'running');

  if (wiping) return;

  const on = Boolean(cursorOnCard.get(card));

  if (on === card.classList.contains(styles.hoverIn)) return;

  card.classList.toggle(styles.hoverIn, on);
  card.classList.toggle(styles.hoverOut, !on);
};

const hoverCard = (event, on) => {
  if (event.pointerType !== 'mouse') return;

  cursorOnCard.set(event.currentTarget, on);
  settleCard(event.currentTarget);
};

/*
 * The page going light for the project managers and back - the whole window,
 * not just their section. A fixed sheet of the home page's ruled paper, tied
 * to the scroll the way the home page's scene three wipes its paper up (see
 * ABOUT_WIPE_OVER in ImmersiveHero): over WIPE_OVER of a screen of scrolling,
 * eased out, the edge crosses the whole window while the page moves a fraction
 * of that.
 *
 * In: once the project managers' top is WIPE_IN_AT of the way down the window,
 * the paper's top edge comes up from below the window to past its top. Out:
 * once their bottom is WIPE_OUT_AT of the way down, the dark comes up the same
 * way behind the paper's bottom edge. Scrolled back, each runs backwards. Both
 * edges carry the home page's 4vh bow.
 *
 * Every heading, name and role on the page turns to ink while it is on the
 * paper and back to white off it (.onPaper), each line on its own, so nothing
 * is ever white on white or ink on black mid-wipe. The ruling scrolls at GRID_LAG less than the page, for the
 * home page's parallax, through the same --grid-shift.
 *
 * It also turns the header light while the paper is behind it, with the root
 * class and the --header-scrim and --header-wash the home page's hero writes
 * (see headerTone), ramped across the header's height at either edge. All
 * of it is taken off on unmount, so no other route inherits it.
 */
const WIPE_IN_AT = 0.7;
const WIPE_OUT_AT = 0.7;
const WIPE_OVER = 0.3;
const GRID_LAG = 0.4;

const easeOut = (t) => 1 - (1 - t) * (1 - t);

function useLightSheet(pageRef, sectionRef, sheetRef, moving) {
  useEffect(() => {
    const root = document.documentElement;
    const header = document.getElementById('header');

    const measure = () => {
      const page = pageRef.current;
      const section = sectionRef.current;
      const sheet = sheetRef.current;

      if (!page || !section || !sheet) return;

      const viewport = window.innerHeight;
      const bow = viewport * 0.04;
      const rect = section.getBoundingClientRect();
      const wipeIn = easeOut(clamp01((viewport * WIPE_IN_AT - rect.top) / (viewport * WIPE_OVER)));
      const wipeOut = easeOut(clamp01((viewport * WIPE_OUT_AT - rect.bottom) / (viewport * WIPE_OVER)));

      // Each edge from below the window to above it.
      const below = viewport + bow;
      const sheetTop = below - (below + bow) * wipeIn;
      const sheetBottom = below - (below + bow) * wipeOut;

      // Every line's position read before anything below is written, so the
      // page is laid out once this frame rather than again for the reads.
      const lines = [...page.querySelectorAll(`h1, h2, .${styles.name}, p.${styles.title}`)];
      const middles = lines.map((element) => {
        const box = element.getBoundingClientRect();

        return box.top + box.height / 2;
      });
      const headerLine = header ? header.getBoundingClientRect().bottom : 80;

      sheet.style.top = `${sheetTop.toFixed(1)}px`;
      sheet.style.height = `${Math.max(0, sheetBottom - sheetTop).toFixed(1)}px`;
      sheet.style.visibility = sheetBottom - sheetTop > 0 ? 'visible' : 'hidden';
      sheet.style.setProperty(
        '--grid-shift',
        `0px ${(-sheetTop - window.scrollY * (moving ? 1 - GRID_LAG : 0)).toFixed(1)}px`,
      );

      lines.forEach((element, index) => {
        const middle = middles[index];

        element.classList.toggle(styles.onPaper, middle > sheetTop && middle < sheetBottom);
      });

      // 0 with the paper clear of the header, 1 with it right behind it.
      const under = Math.min(
        clamp01((headerLine - sheetTop) / headerLine),
        clamp01(sheetBottom / headerLine),
      );

      setHeaderTone(1 - under, under);
      root.classList.toggle('op-light', under >= 0.5);
    };

    const frames = onScrollFrame(measure);

    return () => {
      frames.stop();
      root.classList.remove('op-light');
      clearHeaderTone();
    };
  }, [pageRef, sectionRef, sheetRef, moving]);
}

function ParallaxColumns({ people, renderPerson }) {
  const gridRef = useRef(null);
  const count = useColumnCount();
  const reducedMotion = useReducedMotion();
  const columns = reducedMotion ? [] : dealColumns(people, count);

  useColumnDrift(gridRef, count > 1 && !reducedMotion && !isLite, `${count}:${people.length}`);
  useRevealOnce(gridRef);

  // Under reduced motion, no columns of different speeds: a plain grid, in order.
  if (reducedMotion) {
    return (
      <div ref={gridRef} className={styles.plainGrid} style={{ '--columns': count }}>
        {people.map((person, index) => renderPerson(person, index))}
      </div>
    );
  }

  return (
    <div ref={gridRef} className={styles.columns} style={{ '--columns': count }}>
      {columns.map((column, index) => (
        <div
          key={index}
          className={styles.column}
          data-fast={isFast(index, count) ? 'true' : undefined}
        >
          {column.map((person) => renderPerson(person, people.indexOf(person)))}
        </div>
      ))}
    </div>
  );
}

export default function Board() {
  const nextSectionRef = useRef(null);
  const pageRef = useRef(null);
  const lightRef = useRef(null);
  const sheetRef = useRef(null);
  const reducedMotion = useReducedMotion();
  const cursorTip = useCursorTip(styles.cursorTip, <OpensElsewhere shown />);
  const cursorIcon = useCursorIcon();
  const showScrollCue = useScrollCue();

  useLightSheet(pageRef, lightRef, sheetRef, !reducedMotion && !isLite);

  // caption: what the cursor says over a card that goes to the person's own page,
  // with the wipe to their second photo. The alumni have neither, so go without.
  const renderPerson = (caption) => (person, index) => {
    const hover = Boolean(caption);
    const showCaption = (event) => cursorTip.show(
      event,
      caption,
      HIGHLIGHT_TINTS[index % HIGHLIGHT_TINTS.length],
    );
    // Over the links on a card, which go somewhere else, it says nothing.
    const quietOverLink = hover ? {
      onPointerEnter: cursorTip.hide,
      onPointerLeave: showCaption,
    } : {};

    return (
      <div
        className={styles.person}
        key={person.name}
        style={{ '--hl': HIGHLIGHTS[index % HIGHLIGHTS.length] }}
        onPointerEnter={hover ? (event) => {
          if (person.hoverImage) hoverCard(event, true);
          showCaption(event);
        } : undefined}
        onAnimationEnd={hover ? (event) => settleCard(event.currentTarget) : undefined}
        onPointerMove={hover ? cursorTip.move : undefined}
        onPointerLeave={hover ? (event) => {
          if (person.hoverImage) hoverCard(event, false);
          cursorTip.hide();
        } : undefined}
      >
        {hover && (
          <Link to={profilePath(person.name)} className={styles.profileLink} aria-label={`${person.name}'s profile`} />
        )}
        <div className={styles.imageWrapper}>
          {/* Lazy: there are over a hundred of these and most are far down
              the page. The card's reveal waits for it - see useRevealOnce. */}
          <img
            className={styles.gridImage}
            src={person.image}
            alt={person.name}
            loading="lazy"
            decoding="async"
          />
          {/* What the hover wipe uncovers: the person's hoverImage in
              boardMembers.js. Without one there is no wipe and the card
              keeps its photo. */}
          {hover && person.hoverImage && (
            <>
              <img className={styles.altImage} src={person.hoverImage} alt="" aria-hidden="true" loading="lazy" decoding="async" />
              <span className={styles.wipe} aria-hidden="true" />
            </>
          )}
        </div>
        <div className={styles.name}>
          <h3><span className={styles.flash}>{person.name}</span></h3>
          {person.link && (
            <a
              href={person.link}
              target="_blank"
              rel="noopener noreferrer"
              {...quietOverLink}
            >
            {person.link.includes("linkedin") ? (
              <LinkedInIcon label={`${person.name}'s LinkedIn`} />
            ) : (
              <img
                src={websiteicon}
                className={`${styles.icon}`}
                alt={`${person.name}'s profile link`}
              />
            )}
            </a>
          )}
          {person.coffee_chat && (
            <a
              href={person.coffee_chat}
              target="_blank"
              rel="noopener noreferrer"
              {...quietOverLink}
            >
            <img
              src={
                person.coffee_chat.includes("calendly")
                  ? coffeechaticon
                  : websiteicon
              }
              className={`${styles.icon}`}
              alt={`${person.name}'s profile link`}
            />
            </a>
          )}
        </div>
            {person.title ? (
              <p className={styles.title}>
                <span className={`${styles.flash} ${styles.flashLater}`}>{person.title}</span>
              </p>
            ) : (person.project && (
              <p className={styles.title}>
                <span className={`${styles.flash} ${styles.flashLater}`}>
                {person.project.split(',').map((project) => project.trim()).map((project, index, projects) => (
                  <React.Fragment key={project}>
                    <NavHashLink
                      to={`/projects/#project-${toAnchorId(project)}`}
                      className={`${styles.title} ${styles.projectLink}`}
                      scroll={arriveAt}
                      onPointerEnter={(event) => {
                        // The project's icon, in place of the person's caption.
                        cursorTip.hide();
                        cursorIcon.show(event, orderedProjects.find(({ name }) => name === project));
                      }}
                      onPointerMove={cursorIcon.move}
                      onPointerLeave={(event) => {
                        cursorIcon.hide();
                        if (hover) showCaption(event);
                      }}
                    >
                      {project}
                      <OpensElsewhere />
                    </NavHashLink>
                    {index < projects.length - 1 ? ', ' : ''}
                  </React.Fragment>
                ))}
                </span>
              </p>
            ))}
      </div>
    );
  };

  return (
    <div ref={pageRef}>
    <FixedStarField />
    {/* The paper the page turns to for the project managers - see
        useLightSheet. Fixed, under everything but the stars. */}
    <div ref={sheetRef} className={styles.sheet} aria-hidden="true">
      <span className={heroStyles.grid} />
    </div>
    {/* The board each semester, before this one's. */}
    <TeamCarousel />
    <section className={`${styles.contentSection} limitWidth`}>
      <button
        type="button"
        className={homeStyles.scrollCue}
        aria-label="Scroll down"
        onClick={() => nextSectionRef.current?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' })}
        style={{ opacity: showScrollCue ? 1 : 0, pointerEvents: showScrollCue ? 'auto' : 'none' }}
      >
        <span className={homeStyles.scrollCueMain}>⌄</span>
        <span className={`${homeStyles.scrollCueEcho} ${homeStyles.scrollCueEcho1}`} aria-hidden="true">⌄</span>
        <span className={`${homeStyles.scrollCueEcho} ${homeStyles.scrollCueEcho2}`} aria-hidden="true">⌄</span>
      </button>

      <div className={styles.boardPics} id="team" ref={nextSectionRef}>
        <h1 className={heroStyles.drift1}>{CURRENT_SEMESTER} Board</h1>
        <h2 id="exec">Executive Team</h2>
        <ParallaxColumns people={board} renderPerson={renderPerson('go to profile')} />
      </div>
    </section>

    {/* The project managers, which the page turns light for. */}
    <section ref={lightRef} className={styles.lightSection}>
      <div className={`${styles.lightInner} limitWidth`}>
        <div className={styles.boardPics}>
          <h2 id="pms">Project Managers</h2>
          <ParallaxColumns people={projectLeads} renderPerson={renderPerson('go to profile')} />
        </div>
      </div>
    </section>

    {/* And back to the dark for the alumni. */}
    <section className={`${styles.darkTail} limitWidth`}>
      <div className={styles.boardPics}>
        <h2 id="alumni">OP Alumni</h2>
        <ParallaxColumns people={alumni} renderPerson={renderPerson()} />
      </div>
    </section>

    {cursorTip.tip}
    {cursorIcon.icon}
    </div>
  );
}
