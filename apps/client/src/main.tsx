import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { bootAssets } from './game/modelBoot';
import { applyRivalOverrides } from './game/rivalTuning';
import { scheduleBoot } from './game/scheduleBoot';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('missing #root element');

// DEV builds only: ?rivals=5&aggr=0.8&speed=1 tunes the next round's rivals; a production build ignores the query.
applyRivalOverrides(window.location.search, import.meta.env.DEV);

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// After the Title has rendered, load the physics engine and then the models, so the first paint never waits for either.
scheduleBoot(() => void bootAssets(), {
  requestIdleCallback: typeof requestIdleCallback === 'function' ? requestIdleCallback.bind(window) : undefined,
  setTimeout: setTimeout.bind(window),
});

// Test hooks for packages/e2e, present only in a build made with VITE_E2E=1; Vite removes this branch otherwise.
if (import.meta.env.VITE_E2E === '1') void import('./e2eHooks').then((m) => m.installE2eHooks());
