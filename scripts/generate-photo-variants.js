#!/usr/bin/env node
/*
 * Smaller copies of the parallax photos, for phones: the Board page's team
 * carousel and the About page's cover, both as their layers
 * (images/about/<semester>/carousel_<code>/, .../fall2026/banner_fa26/) and
 * as the flat photos the layers were cut from (<semester>/carousel.jpg,
 * fall2026/banner.jpg), which are what lite mode - every phone and tablet -
 * and reduced motion get.
 *
 * Both photos are drawn the width of the screen (a little over, on a phone,
 * for the cover), so a 2000px photo is about right on a desktop and three or
 * four times the pixels a phone draws. Each one gets a copy at every width in
 * WIDTHS narrower than itself, named <name>-<width>w.<ext> beside it, and the
 * pages offer them in a srcset (see photoSource in parallaxLayers).
 *
 * Every layer of a photo is scaled by the same factor, so the cut-outs still
 * sit exactly over the background. A layer is made from its PNG source where
 * there is one, else from the full-size WebP (the cover's layers have no
 * PNGs), with alpha at full quality: the cut-outs' edges are what show a
 * seam. A flat photo is made from itself.
 *
 * Each folder also gets variants.json: for each photo in it, its own size and
 * the widths made, which the pages read to write the srcset.
 *
 * Re-run with `npm run thumbs:photos` after adding or changing a photo. A
 * copy newer than its source is left alone; --force remakes them all.
 */

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const ABOUT_DIR = path.join('src', 'images', 'about');
// 2000 only for a photo bigger than that: the cover's flat photo, 2400px.
const WIDTHS = [1000, 1400, 2000];
// About what the full-size photos were saved at, so a phone gets the same
// quality, only fewer pixels.
const QUALITY = 90;
const LAYER = /^layer(\d+)\.webp$/;
const FLAT = /^(carousel|banner)\.jpg$/;
const force = process.argv.includes('--force');

const subfolders = (dir) =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(dir, entry.name))
    .sort();

const newer = (a, b) => fs.existsSync(b) && fs.statSync(b).mtimeMs >= fs.statSync(a).mtimeMs;

const mb = (file) => `${(fs.statSync(file).size / 1024).toFixed(0)}KB`;

/*
 * Makes `photo`'s copies, from `source`, encoded by `encode`, and returns its
 * entry for variants.json.
 */
async function generatePhoto(photo, source, encode) {
  const { width, height } = await sharp(photo).metadata();
  const widths = WIDTHS.filter((w) => w < width);
  const ext = path.extname(photo);

  for (const w of widths) {
    const output = photo.slice(0, -ext.length) + `-${w}w${ext}`;
    if (!force && newer(source, output)) continue;

    await encode(sharp(source).resize({ width: w })).toFile(output);
    console.log(
      `✓ ${path.relative(ABOUT_DIR, output)}  ${mb(photo)} → ${mb(output)}` +
        (source === photo && ext === '.webp' ? '  (from the WebP: no PNG source)' : ''),
    );
  }

  return { width, height, widths };
}

const writeVariants = (folder, entries) => {
  if (Object.keys(entries).length === 0) return;
  fs.writeFileSync(path.join(folder, 'variants.json'), `${JSON.stringify(entries, null, 2)}\n`);
};

/* A carousel_<code> or banner_<code> folder's layers. */
async function generateLayers(folder) {
  const layers = fs
    .readdirSync(folder)
    .filter((file) => LAYER.test(file))
    .sort((a, b) => Number(a.match(LAYER)[1]) - Number(b.match(LAYER)[1]));
  const entries = {};

  for (const layer of layers) {
    const webp = path.join(folder, layer);
    const png = webp.replace(/\.webp$/, '.png');
    entries[layer] = await generatePhoto(webp, fs.existsSync(png) ? png : webp, (image) =>
      image.webp({ quality: QUALITY, alphaQuality: 100, effort: 6 }),
    );
  }

  // The layers of a photo must all share its size, or they would not line up.
  const sizes = new Set(Object.values(entries).map(({ width, height }) => `${width}x${height}`));
  if (sizes.size > 1) throw new Error(`${folder}'s layers are not all one size: ${[...sizes].join(', ')}`);

  writeVariants(folder, entries);
}

/* A semester folder's flat photos. */
async function generateFlats(folder) {
  const entries = {};

  for (const file of fs.readdirSync(folder).filter((name) => FLAT.test(name)).sort()) {
    const photo = path.join(folder, file);
    entries[file] = await generatePhoto(photo, photo, (image) =>
      image.jpeg({ quality: QUALITY, mozjpeg: true }),
    );
  }

  writeVariants(folder, entries);
}

async function generatePhotoVariants() {
  for (const semester of subfolders(ABOUT_DIR)) {
    await generateFlats(semester);
    for (const folder of subfolders(semester)) {
      if (/^(carousel|banner)_\w+$/.test(path.basename(folder))) await generateLayers(folder);
    }
  }
}

generatePhotoVariants().catch((err) => {
  console.error('Photo variant generation failed:', err);
  process.exit(1);
});
