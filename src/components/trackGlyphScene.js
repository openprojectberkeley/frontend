import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  ConeGeometry,
  Quaternion,
  Vector3,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  PerspectiveCamera,
  Scene,
  Shape,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Color,
  Euler,
  WebGLRenderer,
  Path,
} from 'three';

/*
 * The project tracks' glyphs - a gear, a lightbulb, and a book with a pencil
 * on it - as small 3D objects drawn the way the site draws pixels: at a
 * fraction of their size and scaled up hard, in two inks only. Loaded on its own (see TrackGlyph), so
 * three.js is fetched only by the about page, and only as the tracks near the
 * screen.
 *
 * Every shape is built here rather than loaded, and every one shares the same
 * material: light from the lower right, worked out per pixel, then dithered
 * with a 4 by 4 ordered pattern into the tracks' green or a pale wash of it.
 * The pattern is fixed to the screen's pixels, so as a glyph turns its
 * shading crawls across the grid like an old screen rather than sliding.
 */

/* How many screen pixels each of the glyph's pixels covers. */
export const PIXEL = 4;

/* A deeper take on the tracks' green for the shade and a softer wash of it
   for the light, so the glyph reads as one colour lit, not as a dark object. */
const INK_DARK = '#3A9389';
const INK_LIGHT = '#8FD0C7';

/*
 * The axis it turns about: up and across, tipped toward the reader, so a
 * round glyph - the bulb, the flask - tumbles end over end on a diagonal
 * rather than turning on its own axis, where it would look still.
 */
const SPIN_AXIS = new Vector3(1, 1.4, 0.35).normalize();
const TILT_AXIS = new Vector3(1, 0, 0);

/* How fast it tumbles on its own, in radians a second: slowly. */
const SPIN_SPEED = 0.55;

/*
 * The cursor's pull, laid over the tumble on other axes: each glyph turns to
 * look toward wherever the cursor is in the window - across about the
 * upright, up and down about the level - and rolls a little the way it leans,
 * so the two motions braid rather than one simply speeding the other. Eased,
 * so it drifts after the cursor rather than snapping to it. The angles are
 * what a cursor a whole half-window away gets; nearer, proportionally less.
 */
const AIM_YAW = 0.75;
const AIM_PITCH = 0.55;
const AIM_ROLL = 0.3;
const AIM_EASE = 2.6;

const vertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;

  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uDark;
  uniform vec3 uLight;
  varying vec3 vNormal;
  varying vec3 vView;

  float bayer4(vec2 p) {
    int x = int(mod(p.x, 4.0));
    int y = int(mod(p.y, 4.0));
    int i = x + y * 4;
    float m[16];
    m[0] = 0.0;  m[1] = 8.0;  m[2] = 2.0;  m[3] = 10.0;
    m[4] = 12.0; m[5] = 4.0;  m[6] = 14.0; m[7] = 6.0;
    m[8] = 3.0;  m[9] = 11.0; m[10] = 1.0; m[11] = 9.0;
    m[12] = 15.0; m[13] = 7.0; m[14] = 13.0; m[15] = 5.0;
    float v = 0.0;
    for (int k = 0; k < 16; k++) {
      if (k == i) v = m[k];
    }
    return (v + 0.5) / 16.0;
  }

  void main() {
    vec3 n = normalize(vNormal);
    if (!gl_FrontFacing) n = -n;
    vec3 l = normalize(vec3(0.6, -0.7, 0.6));
    float diffuse = max(dot(n, l), 0.0);
    float spec = pow(max(dot(reflect(-l, n), normalize(vView)), 0.0), 18.0);
    float rim = pow(1.0 - max(dot(n, normalize(vView)), 0.0), 2.5);
    float lum = clamp(0.14 + 0.78 * diffuse + 0.45 * spec + 0.3 * rim, 0.0, 1.0);
    vec3 ink = lum > bayer4(gl_FragCoord.xy) ? uLight : uDark;
    gl_FragColor = vec4(ink, 1.0);
  }
`;

function material() {
  return new ShaderMaterial({
    uniforms: {
      uDark: { value: new Color(INK_DARK) },
      uLight: { value: new Color(INK_LIGHT) },
    },
    vertexShader,
    fragmentShader,
  });
}

/* A profile turned about the upright axis, from points given bottom up. */
const lathe = (points, segments = 40) =>
  new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), segments);

/* A cog of twelve square-shouldered teeth, with a hole through its middle. */
function gear() {
  const teeth = 12;
  const inner = 0.78;
  const outer = 1;
  const shape = new Shape();

  for (let i = 0; i < teeth; i += 1) {
    const at = (i / teeth) * Math.PI * 2;
    const step = (Math.PI * 2) / teeth;
    const points = [
      [inner, at],
      [inner, at + step * 0.18],
      [outer, at + step * 0.3],
      [outer, at + step * 0.62],
      [inner, at + step * 0.74],
    ];

    points.forEach(([r, a], index) => {
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;

      if (i === 0 && index === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
  }

  shape.closePath();

  const hole = new Path();
  hole.absarc(0, 0, 0.3, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geometry = new ExtrudeGeometry(shape, {
    depth: 0.32,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 24,
  });

  geometry.center();

  const group = new Group();

  group.add(new Mesh(geometry, material()));
  return group;
}

/* A bulb on a neck, with a screw cap of three rings and a tip. */
function bulb() {
  const group = new Group();
  const glass = lathe([
    [0.0, -0.2],
    [0.28, -0.2],
    [0.3, -0.05],
    [0.42, 0.18],
    [0.62, 0.45],
    [0.72, 0.75],
    [0.7, 1.0],
    [0.58, 1.22],
    [0.36, 1.36],
    [0.0, 1.4],
  ]);
  const cap = new CylinderGeometry(0.3, 0.27, 0.4, 32);

  group.add(new Mesh(glass, material()));

  const capMesh = new Mesh(cap, material());

  capMesh.position.y = -0.4;
  group.add(capMesh);

  [-0.28, -0.4, -0.52].forEach((y) => {
    const ring = new Mesh(new TorusGeometry(0.3, 0.045, 10, 32), material());

    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    group.add(ring);
  });

  const tip = new Mesh(new SphereGeometry(0.13, 16, 12), material());

  tip.position.y = -0.62;
  group.add(tip);
  return group;
}

/* A mesh of `geometry` placed at x, y, z. */
function part(geometry, x = 0, y = 0, z = 0) {
  const mesh = new Mesh(geometry, material());

  mesh.position.set(x, y, z);
  return mesh;
}

/*
 * A closed book lying flat - two covers over a block of pages, set in a
 * little from them, and a rounded spine down the left - with a pencil lying
 * across it at an angle: a six-sided body, a sharpened tip with its lead, a
 * metal band and an eraser.
 */
function book() {
  const group = new Group();

  group.add(part(new BoxGeometry(1.4, 0.06, 1.0), 0, -0.13, 0));
  group.add(part(new BoxGeometry(1.32, 0.2, 0.92), 0.03, 0, 0));
  group.add(part(new BoxGeometry(1.4, 0.06, 1.0), 0, 0.13, 0));

  /* Half a cylinder, the outer half, along the book's left edge. */
  const spine = part(new CylinderGeometry(0.16, 0.16, 1.0, 16, 1, false, Math.PI, Math.PI), -0.7, 0, 0);

  spine.rotation.x = Math.PI / 2;
  group.add(spine);

  /* The pencil, built upright then laid across the front cover. */
  const pencil = new Group();

  /* Thick for a pencil, so it still reads a few pixels wide once drawn. */
  pencil.add(part(new CylinderGeometry(0.12, 0.12, 1.5, 6), 0, 0, 0));
  pencil.add(part(new ConeGeometry(0.12, 0.3, 6), 0, 0.9, 0));
  pencil.add(part(new ConeGeometry(0.045, 0.1, 6), 0, 1.08, 0));
  pencil.add(part(new CylinderGeometry(0.13, 0.13, 0.12, 12), 0, -0.81, 0));
  pencil.add(part(new CylinderGeometry(0.12, 0.12, 0.16, 12), 0, -0.95, 0));
  pencil.rotation.z = -Math.PI / 2;
  pencil.rotation.y = 0.6;
  pencil.position.set(0.05, 0.3, 0.05);
  group.add(pencil);
  return group;
}

const BUILDERS = { gear, bulb, book };

/*
 * Sets a glyph up on `canvas`, which is scaled up in CSS by PIXEL. Returns
 * hooks for the component: where the cursor is, whether it is on screen, and
 * to take it down. With `still` it draws once and never moves.
 */
export function createGlyph(canvas, kind, { still = false } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true });
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 50);
  const object = BUILDERS[kind]();

  /*
   * Turned about its own middle, and every glyph brought to the same size:
   * centred in a pivot and scaled to fit a ball of radius one, so whichever
   * way it tumbles it stays in frame.
   */
  const pivot = new Group();
  const bounds = new Box3().setFromObject(object);
  const centre = bounds.getCenter(new Vector3());
  const radius = bounds.getSize(new Vector3()).length() / 2;

  object.position.sub(centre);
  pivot.add(object);
  pivot.scale.setScalar(1 / Math.max(0.01, radius));
  scene.add(pivot);

  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  camera.position.set(0, 0, 4.1);
  camera.lookAt(0, 0, 0);

  /* Where each starts on its tumble, so lite mode's still frame reads well:
     the gear nearly face on, the bulb caught partway over, the book tipped
     toward the reader so its cover and the pencil on it show. */
  const tilt = { gear: -0.22, bulb: 0.12, book: 0.5 }[kind];
  const spin = { yaw: kind === 'gear' ? 0.28 : 0.9 };
  const spinTurn = new Quaternion();
  const tiltTurn = new Quaternion().setFromAxisAngle(TILT_AXIS, tilt);
  /* Where the cursor pulls it, -1 to 1 each way, and where it has got to. */
  const aim = { x: 0, y: 0, toX: 0, toY: 0 };
  const aimAngles = new Euler(0, 0, 0, 'YXZ');
  const aimTurn = new Quaternion();

  const size = () => {
    const width = Math.max(1, Math.round(canvas.clientWidth / PIXEL));
    const height = Math.max(1, Math.round(canvas.clientHeight / PIXEL));

    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };

  const draw = () => {
    spinTurn.setFromAxisAngle(SPIN_AXIS, spin.yaw);
    aimAngles.set(aim.y * AIM_PITCH, aim.x * AIM_YAW, -aim.x * AIM_ROLL);
    aimTurn.setFromEuler(aimAngles);
    pivot.quaternion.multiplyQuaternions(aimTurn, tiltTurn).multiply(spinTurn);
    renderer.render(scene, camera);
  };

  size();
  draw();

  const resizer = new ResizeObserver(() => {
    size();
    draw();
  });

  resizer.observe(canvas);

  let frame = null;
  let last = 0;

  const step = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);

    last = now;
    spin.yaw += SPIN_SPEED * dt;
    aim.x += (aim.toX - aim.x) * Math.min(1, AIM_EASE * dt);
    aim.y += (aim.toY - aim.y) * Math.min(1, AIM_EASE * dt);
    draw();
    frame = window.requestAnimationFrame(step);
  };

  const start = () => {
    if (still || frame !== null) return;
    last = performance.now();
    frame = window.requestAnimationFrame(step);
  };

  const stop = () => {
    if (frame !== null) window.cancelAnimationFrame(frame);
    frame = null;
  };

  return {
    /* Where the cursor is from the glyph's middle, -1 to 1 each way: a
       half-window off is the whole of it. */
    aimAt(x, y) {
      aim.toX = Math.max(-1, Math.min(1, x));
      aim.toY = Math.max(-1, Math.min(1, y));
    },
    setVisible(visible) {
      if (visible) start();
      else stop();
    },
    dispose() {
      stop();
      resizer.disconnect();
      scene.traverse((node) => {
        if (node.geometry instanceof BufferGeometry) node.geometry.dispose();
        if (node.material) node.material.dispose();
      });
      renderer.dispose();
    },
  };
}
