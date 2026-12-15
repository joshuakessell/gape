import { type CSSProperties, useEffect, useRef } from 'react';
import { startRound, toTitle } from '../game/session';
import type { HudSnapshot } from '../game/store';
import { resultsHeading, resultsSubline, statRows } from './format';

const row = (i: number): CSSProperties => ({ '--i': i }) as CSSProperties;

function Stats({ hud }: { hud: HudSnapshot }) {
  return (
    <dl className="stats">
      {statRows(hud).map((stat, k) => (
        <div key={stat.label} className="stats__row" style={row(k + 2)}>
          <dt>{stat.label}</dt>
          <dd>{stat.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Actions() {
  const againRef = useRef<HTMLButtonElement>(null);
  useEffect(() => againRef.current?.focus(), []);
  return (
    <div className="results__actions">
      <button ref={againRef} type="button" className="btn btn--primary" onClick={startRound}>
        Play Again
      </button>
      <button type="button" className="btn btn--secondary" onClick={toTitle}>
        Back to Title
      </button>
    </div>
  );
}

/** End-of-round card; values come straight from the final snapshot, no count-up. */
export function Results({ hud }: { hud: HudSnapshot }) {
  return (
    <div className="screen screen--results" role="dialog" aria-modal="true" aria-labelledby="results-heading">
      <div className="card card--results">
        <div className="results__summary">
          <h2 id="results-heading">{resultsHeading(hud)}</h2>
          <div className="score" style={row(0)}>
            <p className="score-label">Score</p>
            <p className="score-value">{hud.score}</p>
          </div>
          <p style={row(1)}>{resultsSubline(hud)}</p>
          <Stats hud={hud} />
        </div>
        <Actions />
      </div>
    </div>
  );
}
