import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Matter from 'matter-js';

import { measureOutline } from './alphaOutline';
import { clamp } from './motion';

/*
 * Logos pulled off the band in scene three, one at a time, into a small world
 * of their own: picked up under the cursor, swung about on it, and let go to
 * fall - off the band, or off Where We Work's rows under it (see LogoMarquee).
 * There is no floor and there are no walls. What there is to land on is
 * whatever is on the page - the headings, the community panel as it comes up -
 * and a logo that falls past all of it, or is thrown, and leaves the screen by
 * any edge is gone: taken out of the world and handed back to the row it came
 * off, which fills its gap in again.
 *
 * The engine and everything about how a pile settles is the gravity spill's,
 * which is in src/archive/LogoSpill.jsx with the reasoning behind each number:
 * the material, the fixed step, the speed limits, the waking of neighbours
 * and of anything left without support, and the obstacles that follow
 * elements on the page. What is different is how a logo gets in. The spill
 * took every logo on screen at a mark on the playhead; here the row hands one
 * over through grab(), the moment it is pressed, and a world exists only for
 * as long as `active` says the band is there to take them from.
 *
 * The dragging is done here too, rather than by matter's own MouseConstraint.
 * That one listens for mouse events on a single element; the press arrives as
 * a pointer event on the band, and the cursor goes on to cross parts of the
 * page that are not inside any one element. The same slack spring - a
 * Constraint from the cursor to the point on the logo that was pressed - is
 * driven from pointer events on the window instead, and the page still
 * scrolls under the wheel while a logo is held.
 *
 * `active` going false is the end of the world: the obstacles go, everything
 * falls off the screen and goes back to its row the same way, anything that
 * has not gone by EXIT_LIMIT fades, and the world is thrown away - and then
 * onCleared, so the rows can fill any gap still left.
 */

const { Bodies, Body, Composite, Constraint, Engine, Query, Render, Sleeping } = Matter;

/* Once the world is ending, how long anything still on screen is given to fall
   off it before it is faded instead, and how long that takes. */
const EXIT_FADE = 420;
const EXIT_LIMIT = 2200;
/* See LogoSpill for each of these. */
const MATERIAL = {
  restitution: 0.12,
  friction: 0.6,
  frictionStatic: 0.9,
  frictionAir: 0.012,
  chamfer: { radius: 3 },
  density: 0.0012,
  sleepThreshold: 28,
};
const GRAVITY = 1.8;
const STEP_MS = 1000 / 120;
const MAX_STEPS = 5;
const WAKE_MARGIN = 28;
const NEIGHBOUR_MARGIN = 6;
const SUPPORT_PROBE = 12;
const SUPPORT_EVERY = 8;
const SETTLE_WATCH = 90;
const MAX_SPEED = 26;
const MAX_TURN = 0.7;
const MIN_PART_AREA = 4;

/* The spring a held logo hangs from: slack, so it swings off the cursor and
   carries its own weight into whatever it hits. LogoSpill's numbers. */
const HOLD = { stiffness: 0.1, damping: 0.02 };

/* ?hitboxes draws the engine's own view of the world over the top. */
const SHOW_HITBOXES =
  typeof window !== 'undefined' && window.location.search.includes('hitbox');
const DEBUG_BODY = SHOW_HITBOXES
  ? { render: { fillStyle: 'rgba(255, 45, 85, 0.14)', strokeStyle: '#FF2D55', lineWidth: 1.5 } }
  : null;
/* The obstacles' colour in that view. */
const DEBUG_WALL = SHOW_HITBOXES
  ? {
      render: {
        fillStyle: 'rgba(90, 120, 255, 0.1)',
        strokeStyle: 'rgba(60, 90, 255, 0.5)',
        lineWidth: 1,
      },
    }
  : null;

const entryRef = (entry) => (entry && 'current' in entry ? entry : (entry?.ref ?? null));
const entryOutline = (entry) => (entry && 'current' in entry ? null : (entry?.outline ?? null));
/* An entry can say when it counts at all: `enabled`, asked every frame. */
const entryEnabled = (entry) => !(entry && !('current' in entry) && entry.enabled && !entry.enabled());

/*
 * Where the ink is inside a picture, as fractions of it, and whether it is
 * round - LogoSpill's measureInk. Kept by src, since the same logos are picked
 * up again and again, and asked for ahead of the press (see prime) because a
 * body has to exist the moment the logo is pressed: a logo grabbed before its
 * answer is in collides as its whole box.
 */
const WHOLE = { x: 0, y: 0, width: 1, height: 1, round: false };
const inkCache = new Map();

const measureInk = (src) =>
  new Promise((resolve) => {
    const image = new window.Image();

    image.onload = () => {
      const naturalWidth = image.naturalWidth || 300;
      const naturalHeight = image.naturalHeight || 150;
      const scale = Math.min(1, 80 / Math.max(naturalWidth, naturalHeight));
      const width = Math.max(1, Math.round(naturalWidth * scale));
      const height = Math.max(1, Math.round(naturalHeight * scale));
      const canvas = document.createElement('canvas');

      canvas.width = width;
      canvas.height = height;

      const context = canvas.getContext('2d', { willReadFrequently: true });

      context.drawImage(image, 0, 0, width, height);

      try {
        const { data } = context.getImageData(0, 0, width, height);
        let left = width;
        let top = height;
        let right = -1;
        let bottom = -1;

        for (let y = 0; y < height; y += 1) {
          for (let x = 0; x < width; x += 1) {
            if (data[(y * width + x) * 4 + 3] > 12) {
              if (x < left) left = x;
              if (x > right) right = x;
              if (y < top) top = y;
              if (y > bottom) bottom = y;
            }
          }
        }

        if (right < 0) {
          resolve(WHOLE);

          return;
        }

        const boxWidth = right - left + 1;
        const boxHeight = bottom - top + 1;
        const reach = Math.max(2, Math.round(Math.min(boxWidth, boxHeight) * 0.2));
        let corners = 0;
        let cells = 0;

        [
          [left, top],
          [right - reach, top],
          [left, bottom - reach],
          [right - reach, bottom - reach],
        ].forEach(([cx, cy]) => {
          for (let y = cy; y < cy + reach; y += 1) {
            for (let x = cx; x < cx + reach; x += 1) {
              cells += 1;

              if (data[(y * width + x) * 4 + 3] > 12) {
                corners += 1;
              }
            }
          }
        });

        const squarish = boxWidth / boxHeight > 0.78 && boxWidth / boxHeight < 1.28;

        resolve({
          x: left / width,
          y: top / height,
          width: boxWidth / width,
          height: boxHeight / height,
          round: squarish && cells > 0 && corners / cells < 0.12,
        });
      } catch {
        resolve(WHOLE);
      }
    };

    image.onerror = () => resolve(WHOLE);
    image.src = src;
  });

/* Starts measuring a picture, if nothing has yet. */
export const primeInk = (src) => {
  if (!src || inkCache.has(src)) return;

  inkCache.set(src, null);
  measureInk(src).then((ink) => inkCache.set(src, ink));
};

export default function LogoToss({
  /*
   * Filled with { grab }: grab({ src, item, rect, filtered, event, putBack }) -
   * see top. putBack is called once the logo has left the screen, or the world
   * has ended with it still in it: the row's own way of taking it back.
   */
  handleRef,
  /* Whether logos can come in, and whether the world is there at all. */
  active,
  /* The box the world is: leaving it is leaving the world. */
  stageRef,
  /* Things on the page the pile makes room for - see LogoSpill's. */
  obstacleRefs,
  /* Called once a world is thrown away, its logos gone. */
  onCleared,
  /* Logos that collide as circles, by the file they came from. */
  roundSet,
  className,
  logoClassName,
  debugClassName,
}) {
  const groupRef = useRef(null);
  const debugRef = useRef(null);
  const [outlines, setOutlines] = useState(null);
  const activeRef = useRef(active);
  const onClearedRef = useRef(onCleared);
  const roundSetRef = useRef(roundSet);
  /* The running world's way in, while there is one. */
  const worldRef = useRef(null);
  /* A world starts on the rising edge, as the spill's did. */
  const wasActiveRef = useRef(false);
  const [runId, setRunId] = useState(0);

  activeRef.current = active;
  onClearedRef.current = onCleared;
  roundSetRef.current = roundSet;

  useEffect(() => {
    const started = active && !wasActiveRef.current;

    wasActiveRef.current = active;

    if (started) {
      setRunId((id) => id + 1);
    }
  }, [active]);

  useLayoutEffect(() => {
    if (!handleRef) return undefined;

    handleRef.current = {
      grab: (taken) => (activeRef.current && worldRef.current ? worldRef.current.grab(taken) : false),
    };

    return () => {
      handleRef.current = null;
    };
  }, [handleRef]);

  useEffect(() => {
    let live = true;

    Promise.all(
      (obstacleRefs ?? []).map((entry) => {
        const src = entryOutline(entry);

        return src ? measureOutline(src) : Promise.resolve(null);
      }),
    ).then((measured) => {
      if (live) setOutlines(measured);
    });

    return () => {
      live = false;
    };
  }, [obstacleRefs]);

  useEffect(() => {
    const group = groupRef.current;
    const stage = stageRef.current;

    if (!runId || !group || !stage || !outlines) {
      return undefined;
    }

    const width = stage.clientWidth;
    const height = stage.clientHeight;
    const engine = Engine.create({ enableSleeping: true });

    engine.gravity.y = GRAVITY;

    /* One entry per logo let in: its body, its element and its ink. */
    const logos = [];
    const bodiesOf = () => logos.map((logo) => logo.body);
    const obstacles = (obstacleRefs ?? []).map(() => null);
    const offsets = (obstacleRefs ?? []).map(() => ({ x: 0, y: 0 }));
    /* The size each obstacle's body was cut at, so a change of size cuts a
       new one. */
    const sizes = (obstacleRefs ?? []).map(() => null);
    let frames = 0;
    let watching = 0;
    let last = null;
    let frame = null;
    let exitAt = null;
    let retired = false;
    /* The logo on the cursor, and the spring it hangs from. */
    let held = null;

    let render = null;

    if (SHOW_HITBOXES && debugRef.current) {
      render = Render.create({
        element: debugRef.current,
        engine,
        options: { width, height, wireframes: false, background: 'transparent', showSleeping: false },
      });

      Render.run(render);
    }

    /* The world's frame is the group, which is the stage's box. */
    const toWorld = (clientX, clientY) => {
      const box = group.getBoundingClientRect();

      return { x: clientX - box.left, y: clientY - box.top };
    };

    const draw = (logo) => {
      const { body, ink, node, elementWidth, elementHeight } = logo;
      const sin = Math.sin(body.angle);
      const cos = Math.cos(body.angle);
      /* The body is the ink; the element is the whole picture around it. */
      const offsetX = (ink.x + ink.width / 2 - 0.5) * elementWidth;
      const offsetY = (ink.y + ink.height / 2 - 0.5) * elementHeight;
      const midX = body.position.x - (offsetX * cos - offsetY * sin);
      const midY = body.position.y - (offsetX * sin + offsetY * cos);

      node.style.transform = `translate(${(midX - elementWidth / 2).toFixed(1)}px, ${(midY - elementHeight / 2).toFixed(1)}px) rotate(${((body.angle * 180) / Math.PI).toFixed(1)}deg)`;
    };

    /*
     * Hanging a logo on the cursor, by the point of it that was pressed. The
     * page's text is not selected while it is held, as the cursor crosses it.
     */
    const preventSelect = (event) => event.preventDefault();

    const release = () => {
      if (!held) return;

      Composite.remove(engine.world, held.spring);
      held.logo.node.classList.remove('isHeld');
      held = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      document.removeEventListener('selectstart', preventSelect);
    };

    function onMove(event) {
      if (!held) return;

      const point = toWorld(event.clientX, event.clientY);

      held.spring.pointA.x = point.x;
      held.spring.pointA.y = point.y;
      Sleeping.set(held.logo.body, false);
    }

    const hold = (logo, event) => {
      release();

      const { body } = logo;
      const point = toWorld(event.clientX, event.clientY);
      const dx = point.x - body.position.x;
      const dy = point.y - body.position.y;
      const sin = Math.sin(-body.angle);
      const cos = Math.cos(-body.angle);
      const spring = Constraint.create({
        pointA: point,
        bodyB: body,
        /* In the body's own frame, so the logo hangs from where it was pressed
           however it has turned since. */
        pointB: { x: dx * cos - dy * sin, y: dx * sin + dy * cos },
        length: 0,
        ...HOLD,
        render: { visible: false },
      });

      Sleeping.set(body, false);
      Composite.add(engine.world, spring);
      held = { logo, spring };
      logo.node.classList.add('isHeld');
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', release);
      window.addEventListener('pointercancel', release);
      document.addEventListener('selectstart', preventSelect);
    };

    /* Out of the world, off the page, and back to its row. */
    const drop = (logo) => {
      if (held?.logo === logo) release();

      Composite.remove(engine.world, logo.body);
      logo.node.remove();
      logos.splice(logos.indexOf(logo), 1);
      logo.putBack?.();
    };

    /* Past an edge of the stage by the whole of itself. */
    const outside = ({ bounds }) =>
      bounds.max.y < 0 || bounds.min.y > height || bounds.max.x < 0 || bounds.min.x > width;

    /*
     * A logo in from the row: the picture it was drawn from, at the size and
     * the place it was on the band, as a body cut to its ink, already on the
     * cursor.
     */
    const grab = ({ src, item, rect, filtered, event, putBack }) => {
      if (exitAt !== null || !rect || rect.width < 1 || rect.height < 1) return false;

      const ink = inkCache.get(src) || WHOLE;
      const frameBox = group.getBoundingClientRect();
      const inkWidth = Math.max(1, rect.width * ink.width);
      const inkHeight = Math.max(1, rect.height * ink.height);
      const x = rect.left - frameBox.left + (ink.x + ink.width / 2) * rect.width;
      const y = rect.top - frameBox.top + (ink.y + ink.height / 2) * rect.height;
      const options = { ...MATERIAL, ...DEBUG_BODY };
      const body =
        ink.round || roundSetRef.current?.has(item)
          ? Bodies.circle(x, y, Math.min(inkWidth, inkHeight) / 2, options)
          : Bodies.rectangle(x, y, inkWidth, inkHeight, options);
      const node = document.createElement('img');

      node.src = src;
      node.alt = '';
      node.draggable = false;
      node.className = logoClassName ?? '';
      node.style.width = `${rect.width.toFixed(1)}px`;
      node.style.height = `${rect.height.toFixed(1)}px`;
      if (filtered) node.style.filter = 'brightness(0)';

      const logo = {
        body,
        ink,
        node,
        putBack,
        elementWidth: rect.width,
        elementHeight: rect.height,
        slept: false,
      };

      /* Picked up again out of the pile. */
      node.addEventListener('pointerdown', (down) => {
        if (down.button !== 0 || exitAt !== null) return;

        down.preventDefault();
        hold(logo, down);
      });

      Composite.add(engine.world, body);
      logos.push(logo);
      group.appendChild(node);
      draw(logo);
      hold(logo, event);
      wake();

      return true;
    };

    /*
     * The loop runs only while there is something in the world. Empty, it
     * stops: with nothing to land on them, measuring the obstacles every
     * frame - five boxes and a computed style, each one a forced restyle of
     * the stage - and stepping the engine were most of what the page did
     * while it sat between the wipes and the heading going.
     *
     * The obstacles' bodies are thrown away as it stops, and cut again where
     * their elements are when it starts: carried across the scroll in one
     * step, a body picks up the whole distance as its velocity and flings
     * whatever it touches.
     */
    function wake() {
      if (frame !== null || retired) return;

      last = null;
      frame = window.requestAnimationFrame(tick);
    }

    function rest() {
      obstacles.forEach((obstacle, index) => {
        if (!obstacle) return;

        Composite.remove(engine.world, obstacle);
        obstacles[index] = null;
      });
    }

    worldRef.current = { grab };

    const readObstacles = () => {
      const frameBox = group.getBoundingClientRect();

      return (obstacleRefs ?? []).map((entry) => {
        const element = entryRef(entry)?.current;

        if (!element || !entryEnabled(entry)) return null;

        const box = element.getBoundingClientRect();

        if (box.width < 1 || box.height < 1) return null;
        /* Faded out is as good as not there. */
        if (Number(window.getComputedStyle(element).opacity) < 0.05) return null;
        /*
         * And so is off the screen. The community panel waits just under the
         * fold before it comes up, and counted there it is a floor a few
         * pixels below the edge - a logo falling off the screen lands on it
         * half out of sight instead of leaving.
         */
        if (
          box.top >= frameBox.bottom ||
          box.bottom <= frameBox.top ||
          box.left >= frameBox.right ||
          box.right <= frameBox.left
        ) {
          return null;
        }

        return {
          x: box.left - frameBox.left + box.width / 2,
          y: box.top - frameBox.top + box.height / 2,
          width: box.width,
          height: box.height,
        };
      });
    };

    /* See LogoSpill: a box, or the traced shape cut into convex parts. */
    const buildObstacle = (target, outline) => {
      const options = { isStatic: true, friction: 0.4, ...DEBUG_WALL };

      if (outline) {
        const parts = [];

        outline.forEach((triangle) => {
          const points = triangle.map((point) => ({
            x: (point.x - 0.5) * target.width,
            y: (point.y - 0.5) * target.height,
          }));
          const area =
            Math.abs(
              (points[1].x - points[0].x) * (points[2].y - points[0].y) -
                (points[1].y - points[0].y) * (points[2].x - points[0].x),
            ) / 2;

          if (area < MIN_PART_AREA) return;

          const centreX = (points[0].x + points[1].x + points[2].x) / 3;
          const centreY = (points[0].y + points[1].y + points[2].y) / 3;

          parts.push(Bodies.fromVertices(centreX, centreY, [points], options));
        });

        if (parts.length) {
          const body = parts.length === 1 ? parts[0] : Body.create({ parts, ...options });

          return { body, offset: { x: body.position.x, y: body.position.y } };
        }
      }

      return {
        body: Bodies.rectangle(target.x, target.y, target.width, target.height, options),
        offset: { x: 0, y: 0 },
      };
    };

    /* Carried part of the way each step, and anything it disturbs woken - see
       LogoSpill's moveObstacles. */
    const moveObstacles = (targets, through) => {
      targets.forEach((target, index) => {
        /* Gone from the page, or hidden: nothing to land on. */
        if (!target) {
          if (obstacles[index]) {
            Composite.remove(engine.world, obstacles[index]);
            obstacles[index] = null;
          }

          return;
        }

        /*
         * A body is cut to its element's size and only moved after that, so an
         * element that has changed size by more than a pixel gets a new one,
         * there and then. Whatever was near the old one is woken, as its
         * footing has just changed shape under it.
         */
        const was = sizes[index];

        if (
          obstacles[index] &&
          was &&
          (Math.abs(target.width - was.width) > 1 || Math.abs(target.height - was.height) > 1)
        ) {
          const { bounds } = obstacles[index];
          const reach = {
            min: {
              x: Math.min(bounds.min.x, target.x - target.width / 2) - WAKE_MARGIN,
              y: Math.min(bounds.min.y, target.y - target.height / 2) - WAKE_MARGIN,
            },
            max: {
              x: Math.max(bounds.max.x, target.x + target.width / 2) + WAKE_MARGIN,
              y: Math.max(bounds.max.y, target.y + target.height / 2) + WAKE_MARGIN,
            },
          };

          Composite.remove(engine.world, obstacles[index]);
          obstacles[index] = null;
          watching = SETTLE_WATCH;
          Query.region(bodiesOf(), reach).forEach((body) => {
            if (body.isSleeping) Sleeping.set(body, false);
          });
        }

        if (!obstacles[index]) {
          const built = buildObstacle(target, outlines[index]);

          obstacles[index] = built.body;
          offsets[index] = built.offset;
          sizes[index] = { width: target.width, height: target.height };
          Body.setPosition(built.body, { x: target.x + built.offset.x, y: target.y + built.offset.y });
          Composite.add(engine.world, built.body);

          return;
        }

        const obstacle = obstacles[index];
        const offset = offsets[index];
        const from = obstacle.position;
        const toX = from.x + (target.x + offset.x - from.x) * through;
        const toY = from.y + (target.y + offset.y - from.y) * through;

        if (Math.abs(toX - from.x) < 0.05 && Math.abs(toY - from.y) < 0.05) {
          if (obstacle.velocity.x || obstacle.velocity.y) {
            Body.setVelocity(obstacle, { x: 0, y: 0 });
          }

          return;
        }

        watching = SETTLE_WATCH;
        Body.setPosition(obstacle, { x: toX, y: toY }, true);

        const { bounds } = obstacle;
        const spreadX = WAKE_MARGIN + Math.abs(toX - from.x);
        const spreadY = WAKE_MARGIN + Math.abs(toY - from.y);

        Query.region(bodiesOf(), {
          min: { x: bounds.min.x - spreadX, y: bounds.min.y - spreadY },
          max: { x: bounds.max.x + spreadX, y: bounds.max.y + spreadY },
        }).forEach((body) => {
          if (body.isSleeping) Sleeping.set(body, false);
        });
      });
    };

    const tick = (now) => {
      const elapsed = last === null ? 0 : now - last;

      frame = null;
      last = now;

      /* The end: the obstacles go, and everything falls. */
      if (!activeRef.current && exitAt === null) {
        release();
        exitAt = now;
        obstacles.forEach((obstacle, index) => {
          if (!obstacle) return;

          Composite.remove(engine.world, obstacle);
          obstacles[index] = null;
        });
        logos.forEach(({ body }) => {
          if (body.isSleeping) Sleeping.set(body, false);
        });
      }

      const targets = exitAt === null ? readObstacles() : null;
      const steps = clamp(Math.round(Math.min(elapsed, STEP_MS * MAX_STEPS) / STEP_MS), 1, MAX_STEPS);

      for (let step = 0; step < steps; step += 1) {
        if (targets) moveObstacles(targets, 1 / (steps - step));

        Engine.update(engine, STEP_MS);

        logos.forEach(({ body }) => {
          if (body.isSleeping) return;

          if (body.speed > MAX_SPEED) {
            const scale = MAX_SPEED / body.speed;

            Body.setVelocity(body, { x: body.velocity.x * scale, y: body.velocity.y * scale });
          }

          if (Math.abs(body.angularVelocity) > MAX_TURN) {
            Body.setAngularVelocity(body, Math.sign(body.angularVelocity) * MAX_TURN);
          }
        });
      }

      frames += 1;

      if (watching > 0) watching -= 1;

      /* Anything asleep with nothing under it any more is dropped. */
      if ((exitAt !== null || watching > 0) && frames % SUPPORT_EVERY === 0) {
        const everything = bodiesOf().concat(obstacles.filter(Boolean));

        logos.forEach(({ body }) => {
          if (!body.isSleeping) return;

          const under = {
            min: { x: body.bounds.min.x + 2, y: body.bounds.max.y },
            max: { x: body.bounds.max.x - 2, y: body.bounds.max.y + SUPPORT_PROBE },
          };

          if (!Query.region(everything, under).some((other) => other !== body)) {
            Sleeping.set(body, false);
          }
        });
      }

      /* Waking spreads to whatever was leaning on the waker. */
      logos.forEach((logo) => {
        const { body } = logo;

        if (logo.slept && !body.isSleeping) {
          const { bounds } = body;

          Query.region(bodiesOf(), {
            min: { x: bounds.min.x - NEIGHBOUR_MARGIN, y: bounds.min.y - NEIGHBOUR_MARGIN },
            max: { x: bounds.max.x + NEIGHBOUR_MARGIN, y: bounds.max.y + NEIGHBOUR_MARGIN },
          }).forEach((neighbour) => {
            if (neighbour !== body && neighbour.isSleeping) Sleeping.set(neighbour, false);
          });
        }

        logo.slept = body.isSleeping;

        if (!body.isSleeping) draw(logo);
      });

      /* Anything that has left the screen, unless it is on the cursor. Read
         backwards, as each one goes from the list. */
      for (let index = logos.length - 1; index >= 0; index -= 1) {
        const logo = logos[index];

        if (held?.logo !== logo && outside(logo.body)) drop(logo);
      }

      /* Ending: whatever has not fallen off by the limit fades where it is. */
      if (exitAt !== null) {
        const leave = clamp((now - exitAt - EXIT_LIMIT) / EXIT_FADE, 0, 1);

        if (leave > 0) {
          logos.forEach(({ node }) => {
            node.style.opacity = (1 - leave).toFixed(3);
          });
        }

        if (!logos.length || leave >= 1) {
          retire();

          return;
        }
      }

      /* Nothing left in it: the loop waits for the next grab - see wake. */
      if (!logos.length) {
        rest();

        return;
      }

      frame = window.requestAnimationFrame(tick);
    };

    /* Thrown away once, from the fade finishing or the effect going away -
       and either way the row is told it can have its logos back. */
    function retire() {
      if (retired) return;

      retired = true;
      if (frame !== null) window.cancelAnimationFrame(frame);
      release();

      if (render) {
        Render.stop(render);
        render.canvas.remove();
        render.textures = {};
      }

      Composite.clear(engine.world, false);
      Engine.clear(engine);
      logos.forEach((logo) => {
        logo.node.remove();
        logo.putBack?.();
      });
      logos.length = 0;

      if (worldRef.current?.grab === grab) worldRef.current = null;

      onClearedRef.current?.();
    }

    /* No loop yet: the first grab starts it - see wake. */

    return retire;
    // logoClassName is a constant class name; the rest start a new world.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId, stageRef, obstacleRefs, outlines]);

  return (
    <>
      <div ref={groupRef} className={className} aria-hidden="true" />
      {SHOW_HITBOXES && <div ref={debugRef} className={debugClassName} aria-hidden="true" />}
    </>
  );
}
