import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ensurePhysics } from './game/physicsBoot';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('missing #root element');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Load the physics engine after the Title has rendered, so the first paint never waits for it.
if (typeof requestIdleCallback === 'function') requestIdleCallback(() => void ensurePhysics());
else setTimeout(() => void ensurePhysics(), 0);
