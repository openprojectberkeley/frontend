import { BrowserRouter, useLocation } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import AnimatedRoutes from './components/AnimatedRoutes';
import Seo from './components/Seo';
import { isLite } from './components/liteMode';
import { snapshotLayout } from './components/snapshotLayout';
import TransitionWipe from './components/TransitionWipe';

function SnapshotRouteMarker() {
  const location = useLocation();

  return (
    <div
      data-snapshot-route={location.pathname}
      data-snapshot-lite={isLite ? '1' : '0'}
      data-snapshot-layout={snapshotLayout()}
      style={{ display: 'none' }}
      aria-hidden="true"
    />
  );
}

function App() {
  return (
    <BrowserRouter>
        <SnapshotRouteMarker />
        <Seo />
        <Header />
        <main>
          <AnimatedRoutes />
        </main>
        <Footer />
        {/* The page change, played over everything - see AnimatedRoutes. */}
        <TransitionWipe />
    </BrowserRouter>
  );
}

export default App;
