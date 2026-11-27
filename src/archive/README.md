# Archive

Pages and content that are no longer routed, kept here so the writing and the
screenshots survive. Nothing in this folder is imported by the app, so CRA never
bundles it — these files are reference material, not dead code paths.

- `CoffeeChats.js` — Airtable-embedded coffee chat signup page.
- `Resources.js`, `ResourcesButton.js`, `resources-content/` — the resources
  page: start-here, Git/GitHub, web dev, data science and design guides. It still
  imports `../css/Resources.module.css`, `../css/ResourcesButton.module.css` and
  `../../images/*`, all of which stay in `src/`, so dropping any of these back
  into `src/components/` and re-adding a route is all it takes to bring the page
  back.
- `LogoSpill.jsx`, `LogoSpill.module.css` — the logo
  gravity spill that used to run in the home hero: the "Where We Work" logos
  dropped off the band into a matter-js pile that the Community panel pushed up
  the page. Taken off the home page; kept for somewhere it fits better.
  `matter-js` is still in `package.json` (nothing imports it now, so it isn't
  bundled). `LogoSpill` imports `../components/logoSource` and
  `../components/alphaOutline`, which live in `src/components/` because
  `ArcTicker` and `LogoToss` use them. `LogoToss` (logos dragged off the band
  in scene three) is this file's engine and settling, cut down to one logo at
  a time.

  To bring it back, move the two files into `src/components/` (and the CSS
  into the host's stylesheet, or import it directly), then wire it up:

  ```jsx
  <LogoSpill
    className={spillStyles.spill}
    logoClassName={spillStyles.spillLogo}
    debugClassName={spillStyles.spillDebug} // ?hitboxes shows the bodies
    items={whereWeWork}                     // logo srcs
    scales={whereWeWorkScale}               // per-src size multipliers
    roundSet={whereWeWorkRound}             // logos that collide as circles
    sizeScale={spillScale}                  // min(1, max(0.6, holderWidth / 600))
    obstacleRefs={[{ ref: starRef, outline: starSrc }, titleRef, bodyRef]}
    running={pastSpillMark}                 // rising edge starts a world
    gravity={pastGravityMark}               // asks takeLogos() for what falls
    stageRef={stageRef}                     // the box the pile lives in
    takeLogos={takeLogos}                   // () => [{ index, rect }]
  />
  ```

  `takeLogos` came from the two `ArcTicker` rows: pass each a `handleRef` and
  call `handleRef.current.takeVisible()` (mapping row slot `k` back to
  `whereWeWork[2k]` / `[2k + 1]`), and `handleRef.current.restore()` when
  scrolling back above the spill mark. `ArcTicker` still supports both.
