# Design policies

Rules the site holds to everywhere. When a change would break one, change the design rather than the rule.

## Motion

- **Nothing just appears.** Anything that shows up on screen is either already in place, loaded and drawn, before it comes into view, or it transitions in. At the very least it fades in. This holds on every device, in lite mode too. Pictures that load late fade in once they have loaded, rather than popping into a card that is already on screen.
- **Once in, it stays.** Something that has transitioned in is not hidden again and played a second time while the reader is still on the page. Scrolling back up past a scene and down again does not replay it.
- **On a phone, nothing is moved by script against the scroll.** A phone's browser stops running the page's scripts in step with the scroll while its toolbar slides in and out, so anything positioned from the scroll stutters every time the reader changes direction. On phones and tablets the home page is laid out as an ordinary page (`NativeScenes` in `src/components/ImmersiveHero.jsx`). What moves does so on the browser's own animation clock: entrances as each scene comes into view, and loops.
- **Animate transform and opacity.** Those are what the browser can carry without the page's script. Keep blurs to the moment something enters or leaves.
- **No masks or rounded clips around moving layers.** Safari draws animated content inside a masked or rounded, clipped parent wrongly, sometimes not at all. Draw a shaped edge as its own element instead.
