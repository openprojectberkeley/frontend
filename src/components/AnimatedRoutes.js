import { useLocation, useRoutes } from 'react-router-dom';
import { useLayoutEffect, useRef, useState } from 'react';
import HomePage from './HomePage';
import About from './About';
import Contact from './Contact';
import Apply from './Apply';
import Projects from './Projects';
import Board from './Board';
import MemberProfile from './MemberProfile';
import NotFound from './NotFound';
import Privacy from './Privacy';
import styles from '../css/AnimatedRoutes.module.css';
import { normalizePath } from './routeOrder';
import { requestWipe, wipeOn } from './wipeStore';

const routes = [
  { path: '/', element: <HomePage /> },
  { path: '/about', element: <About /> },
  { path: '/board', element: <Board /> },
  { path: '/board/:slug', element: <MemberProfile /> },
  { path: '/apply', element: <Apply /> },
  { path: '/projects', element: <Projects /> },
  { path: '/contact', element: <Contact /> },
  { path: '/privacy', element: <Privacy /> },
  { path: '*', element: <NotFound /> },
];

/*
 * The browser's own scroll restoring is off: it would move the old page as
 * soon as back or forward is pressed, while the wipe is still coming in over
 * it. Every page opens at its top instead - see below.
 */
if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
  window.history.scrollRestoration = 'manual';
}

/*
 * The page for the address, changed under the marquee wipe (see
 * TransitionWipe).
 *
 * The page shown runs behind the address. When the address moves to another
 * page - a link, back or forward, anything - the old page stays while the
 * wipe comes in over it, and the new one takes its place the moment the
 * screen is covered. Where the wipe doesn't play (lite mode, reduced motion)
 * the page changes at once. A change of query or hash on the same page
 * changes nothing here.
 */
export default function AnimatedRoutes() {
  const location = useLocation();
  const [shown, setShown] = useState(location);
  const latestRef = useRef(location);
  latestRef.current = location;
  /* A wipe is on its way to covering the screen: whatever the address is by
     then is the page it changes to. */
  const waitingRef = useRef(false);

  const element = useRoutes(routes, shown);
  const shownPath = normalizePath(shown.pathname);

  useLayoutEffect(() => {
    if (location === shown) return;

    const to = normalizePath(location.pathname);

    if (to === shownPath) {
      setShown(location);
      return;
    }

    if (waitingRef.current) return;

    const swap = () => setShown(latestRef.current);

    if (!wipeOn()) {
      swap();
      return;
    }

    waitingRef.current = true;

    const started = requestWipe({
      from: shownPath,
      to,
      onCovered: () => {
        waitingRef.current = false;
        swap();
      },
    });

    if (!started) {
      waitingRef.current = false;
      swap();
    }
    // Only a new address starts anything; `shown` follows from it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location]);

  /*
   * Every page opens at its top, once it is the page shown - not when the
   * address changes, which would jump the old page to its top while the wipe
   * is still coming in over it. A link to a place on the page is left to
   * whatever scrolls to it.
   */
  useLayoutEffect(() => {
    if (!shown.hash) window.scrollTo(0, 0);
  }, [shown]);

  return (
    <div className={styles.routeContainer}>
      <div key={shownPath} className={styles.page}>
        {element}
      </div>
    </div>
  );
}
