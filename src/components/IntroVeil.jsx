import styles from '../css/ImmersiveHero.module.css';

/*
 * The home page's backdrop coming up out of black - see homeIntro.js.
 *
 * Two layers over the site's backdrop and under everything else on the
 * stage: black, lifting away, and over it the backdrop's own navy glow in the
 * bottom right, swelling past its usual strength with its grain set moving,
 * then settling back into the page as it always is.
 *
 * Stylesheet only, and always in the tree, so the pre-rendered markup is the
 * same whether the opening plays or not; both layers show only under
 * op-intro, the black from the first paint.
 */
export default function IntroVeil() {
  return (
    <>
      <span className={styles.introVeil} aria-hidden="true" />
      <span className={styles.introGlow} aria-hidden="true" />
    </>
  );
}
