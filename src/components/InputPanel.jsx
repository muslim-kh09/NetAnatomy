/**
 * InputPanel.jsx — Left-side control panel.
 *
 * Shows:
 *   • Origin IP / city / country (auto-detected)
 *   • Target URL/IP input
 *   • "Find Routes" button
 *   • Route selector cards (3 options)
 *   • Error message
 *   • Trace phase status label
 */

import React from 'react';

// ── Phase status label map ────────────────────────────────────────────────────

const PHASE_LABELS = {
  idle:      '',
  resolving: 'Resolving DNS...',
  routing:   'Computing optimal paths...',
  tracing:   'Tracing route...',
  complete:  'Trace complete.',
};

// ── Origin info rows ──────────────────────────────────────────────────────────

const InfoRow = ({ label, value, mono }) => (
  <div className="info-row">
    <span className="info-label">{label}</span>
    <span style={mono ? { fontFamily: 'JetBrains Mono, monospace', fontSize: '0.78rem' } : {}}>
      {value}
    </span>
  </div>
);

// ── Route option card ─────────────────────────────────────────────────────────

const RouteCard = ({ option, onClick }) => (
  <div
    className="route-card"
    style={{ '--card-color': option.particleColor }}
    onClick={onClick}
    role="button"
    tabIndex={0}
    onKeyDown={e => e.key === 'Enter' && onClick()}
  >
    <div className="route-card-header">
      <span className="route-card-name">{option.name}</span>
      <span className="route-card-type" style={{ color: option.particleColor }}>{option.type}</span>
    </div>
    <div className="route-card-metrics">
      <span>
        <span className="metric-label">DIST</span>
        <span className="metric-value">{option.distanceKm.toLocaleString()} km</span>
      </span>
      <span>
        <span className="metric-label">RTT</span>
        <span className="metric-value">{option.latencyMs} ms</span>
      </span>
      <span>
        <span className="metric-label">HOPS</span>
        <span className="metric-value">{option.hops.length}</span>
      </span>
    </div>
    <div className="route-card-arrow">EXECUTE ↗</div>
  </div>
);

// ── Main panel ────────────────────────────────────────────────────────────────

const InputPanel = ({
  origin,
  targetInput,
  setTargetInput,
  isTracing,
  errorMsg,
  routeOptions,
  tracePhase,
  onTrace,
  onSelectRoute,
  onReset,
}) => {
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !isTracing && targetInput.trim()) onTrace();
  };

  const phaseLabel = PHASE_LABELS[tracePhase] ?? '';

  return (
    <div className="input-panel-wrapper">
      <div className="input-panel-core">

        {/* ── Header ── */}
        <div className="panel-header">
          <span className="panel-logo-dot" />
          NetAnatomy
        </div>
        <div className="panel-sub">Real-Time Global Trace</div>

        {/* ── Origin info ── */}
        <div className="origin-section">
          <InfoRow label="Origin"    value={`${origin.city}, ${origin.country_name}`} />
          <InfoRow label="Public IP" value={origin.ip} mono />
        </div>

        {/* ── Error ── */}
        {errorMsg && (
          <div className="panel-error">
            <span className="error-icon">⚠</span> {errorMsg}
          </div>
        )}

        {/* ── Phase status ── */}
        {phaseLabel && (
          <div className="panel-phase-label">
            <span className="phase-spinner" />
            {phaseLabel}
          </div>
        )}

        {/* ── Input + CTA (shown when not in route-select mode) ── */}
        {!routeOptions && (
          <>
            <input
              id="target-input"
              type="text"
              className="cyber-input"
              placeholder="Target URL or IP  (e.g. google.com)"
              value={targetInput}
              onChange={e => setTargetInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isTracing}
              autoComplete="off"
              spellCheck={false}
            />

            <button
              id="find-routes-btn"
              className="btn-premium"
              onClick={onTrace}
              disabled={isTracing || !targetInput.trim()}
            >
              <span>{isTracing ? 'Working…' : 'Find Routes'}</span>
              <div className="btn-icon-wrapper">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
                </svg>
              </div>
            </button>
          </>
        )}

        {/* ── Route selector ── */}
        {routeOptions && (
          <div className="route-selector-container">
            <div className="route-selector-heading">
              Select a route path to trace:
            </div>
            {routeOptions.options.map(opt => (
              <RouteCard
                key={opt.id}
                option={opt}
                onClick={() => onSelectRoute(opt, routeOptions.dest)}
              />
            ))}
            <button className="btn-ghost" onClick={onReset}>
              ← New trace
            </button>
          </div>
        )}

        {/* ── Reset button (after trace is complete) ── */}
        {tracePhase === 'complete' && !routeOptions && (
          <button className="btn-ghost" onClick={onReset} style={{ marginTop: '1rem' }}>
            ← New trace
          </button>
        )}

      </div>
    </div>
  );
};

export default InputPanel;
