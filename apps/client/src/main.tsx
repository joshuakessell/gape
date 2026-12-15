import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ensurePhysics } from './game/physicsBoot';
import { applyRivalOverrides } from './game/rivalTuning';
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

// Load the physics engine after the Title has rendered, so the first paint never waits for it.
if (typeof requestIdleCallback === 'function') requestIdleCallback(() => void ensurePhysics());
else setTimeout(() => void ensurePhysics(), 0);
