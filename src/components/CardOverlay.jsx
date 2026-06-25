/**
 * CardOverlay.jsx
 *
 * Renders floating hop-info cards in a position:fixed overlay that sits on top
 * of the WebGL canvas. Card positions are updated every animation frame using
 * globe.getScreenCoords(lat, lng) — which gives correct 2D screen coordinates
 * derived from the Three.js camera projection.
 *
 * This entirely bypasses globe.gl's .htmlElement() system, which is prone to
 * offset bugs whenever the canvas parent has any transforms or positional offsets.
 *
 * Rules:
 *   • Cards only appear on the FORWARD path. Return hops pass direction='return'
 *     and are rendered as invisible (display:none) — keeping the return path clean.
 *   • When two or more card centres are within CLUSTER_THRESHOLD_PX of each other,
 *     they collapse into a single "cluster pill" showing hop count.
 *   • Cards behind the globe (getScreenCoords returns null) are hidden.
 */

import React, { useRef, useEffect, useCallback } from 'react';
import { NODE_TYPE_META } from '../utils/topology.js';

const CLUSTER_THRESHOLD_PX = 70; // px — cards closer than this merge into a pill

// ── Utility ───────────────────────────────────────────────────────────────────

const dist2D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// ── Individual Hop Card ───────────────────────────────────────────────────────

const HopCard = React.forwardRef(({ hop, index }, ref) => {
  const meta  = NODE_TYPE_META[hop.type] ?? NODE_TYPE_META['IXP'];
  const color = meta.color;

  return (
    <div
      ref={ref}
      className="hop-card"
      style={{
        position: 'absolute',
        transform: 'translate(-50%, -110%)',
        '--card-accent': color,
      }}
    >
      {/* Collapsed pill (always visible) */}
      <div className="hop-card-pill">
        <span className="hop-card-dot" />
        <span className="hop-card-hop-label">HOP {String(index + 1).padStart(2, '0')}</span>
      </div>

      {/* Expanded body (on hover) */}
      <div className="hop-card-body">
        <div className="hop-card-title">{hop.shortName ?? hop.name}</div>
        <div className="hop-card-type" style={{ color }}>{meta.label}</div>
        <div className="hop-card-divider" />
        <div className="hop-card-rows">
          <HopRow label="ASN"      value={hop.asn  ?? '—'} mono />
          <HopRow label="Org"      value={hop.org?.slice(0, 24) ?? '—'} />
          <HopRow label="Latency"  value={`+${hop.latencyMs ?? '—'} ms`} mono accent />
          <HopRow label="TTL"      value={hop.ttl ?? '—'} mono />
          <HopRow label="Dist"     value={`${hop.cumDistKm ?? '—'} km`} mono />
          {hop.cables?.length > 0 && (
            <HopRow label="Cable" value={hop.cables[0]} />
          )}
        </div>
      </div>

      {/* Connector stem pointing down to globe point */}
      <div className="hop-card-stem" />
    </div>
  );
});
HopCard.displayName = 'HopCard';

const HopRow = ({ label, value, mono, accent }) => (
  <div className="hop-row">
    <span className="hop-row-label">{label}</span>
    <span
      className={`hop-row-value ${mono ? 'mono' : ''} ${accent ? 'accent' : ''}`}
    >
      {value}
    </span>
  </div>
);

// ── Cluster Pill ──────────────────────────────────────────────────────────────

const ClusterPill = React.forwardRef(({ count }, ref) => (
  <div ref={ref} className="hop-cluster-pill" style={{ position: 'absolute', transform: 'translate(-50%, -50%)' }}>
    <span className="hop-cluster-dot" />
    {count} HOPS
  </div>
));
ClusterPill.displayName = 'ClusterPill';

// ── Target Card (always expanded) ────────────────────────────────────────────

const TargetCard = React.forwardRef(({ dest }, ref) => (
  <div ref={ref} className="target-card" style={{ position: 'absolute', transform: 'translate(-50%, -120%)' }}>
    <div className="target-card-label">TARGET</div>
    <div className="target-card-name">{dest.name}</div>
    <div className="hop-card-divider" />
    <div className="hop-card-rows">
      <HopRow label="IP"       value={dest.ip}           mono />
      <HopRow label="Location" value={dest.name}                />
      <HopRow label="Protocol" value="TLS 1.3"           mono />
      <HopRow label="BGP"      value="Configured"        mono />
      <HopRow label="Total"    value={dest.totalLatencyMs ? `${dest.totalLatencyMs} ms RTT` : '—'} mono accent />
    </div>
    <div className="hop-card-stem" />
  </div>
));
TargetCard.displayName = 'TargetCard';

// ── Main Overlay ──────────────────────────────────────────────────────────────

/**
 * @param {Object}   props
 * @param {Array}    props.hops         - array of enriched hop objects with { lat, lng, direction, ...metrics }
 * @param {Object|null} props.dest      - dest object { lat, lng, name, ip, totalLatencyMs }
 * @param {Object}   props.globeRef     - ref to globe.gl instance
 */
const CardOverlay = ({ hops, dest, globeRef }) => {
  const cardRefs    = useRef([]);
  const targetRef   = useRef(null);
  const clusterRefs = useRef([]);
  const rafRef      = useRef(null);

  // Compute clustered groups from forward hops
  const forwardHops = hops.filter(h => h.direction !== 'return');

  const computeClusters = useCallback((positions) => {
    // positions: [{ index, x, y }]
    const clusters = [];
    const assigned = new Set();

    for (let i = 0; i < positions.length; i++) {
      if (assigned.has(i)) continue;
      const group = [i];
      for (let j = i + 1; j < positions.length; j++) {
        if (assigned.has(j)) continue;
        if (dist2D(positions[i], positions[j]) < CLUSTER_THRESHOLD_PX) {
          group.push(j);
          assigned.add(j);
        }
      }
      assigned.add(i);
      clusters.push(group);
    }
    return clusters;
  }, []);

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe) return;

    const updatePositions = () => {
      if (!globe.getScreenCoords) { rafRef.current = requestAnimationFrame(updatePositions); return; }

      const positions = [];

      // ── Position individual hop cards ──
      forwardHops.forEach((hop, i) => {
        const card = cardRefs.current[i];
        if (!card) return;
        const coords = globe.getScreenCoords(hop.lat, hop.lng, 0);
        if (!coords) {
          card.style.display = 'none';
          positions.push(null);
        } else {
          positions.push({ index: i, x: coords.x, y: coords.y });
          card.style.left    = `${coords.x}px`;
          card.style.top     = `${coords.y}px`;
          card.style.display = '';
        }
      });

      // ── Cluster overlap resolution ──
      const validPositions = positions.filter(Boolean);
      const clusters = computeClusters(validPositions);

      clusters.forEach((group, ci) => {
        if (group.length === 1) {
          // No cluster — show individual card normally
          const cardEl = cardRefs.current[validPositions[group[0]].index];
          if (cardEl) cardEl.style.opacity = '1';
          if (clusterRefs.current[ci]) clusterRefs.current[ci].style.display = 'none';
        } else {
          // Multiple cards overlap — hide individuals, show cluster pill
          const avgX = group.reduce((s, g) => s + validPositions[g].x, 0) / group.length;
          const avgY = group.reduce((s, g) => s + validPositions[g].y, 0) / group.length;
          group.forEach(g => {
            const cardEl = cardRefs.current[validPositions[g].index];
            if (cardEl) cardEl.style.opacity = '0';
          });
          const pill = clusterRefs.current[ci];
          if (pill) {
            pill.style.display = '';
            pill.style.left    = `${avgX}px`;
            pill.style.top     = `${avgY}px`;
          }
        }
      });

      // ── Position target card ──
      if (dest && targetRef.current) {
        const coords = globe.getScreenCoords(dest.lat, dest.lng, 0);
        if (!coords) {
          targetRef.current.style.display = 'none';
        } else {
          targetRef.current.style.display = '';
          targetRef.current.style.left    = `${coords.x}px`;
          targetRef.current.style.top     = `${coords.y}px`;
        }
      }

      rafRef.current = requestAnimationFrame(updatePositions);
    };

    rafRef.current = requestAnimationFrame(updatePositions);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [forwardHops, dest, globeRef, computeClusters]);

  // Reset refs array length when hop count changes
  cardRefs.current    = cardRefs.current.slice(0, forwardHops.length);
  clusterRefs.current = clusterRefs.current.slice(0, forwardHops.length);

  if (forwardHops.length === 0 && !dest) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 50,
        overflow: 'hidden',
      }}
    >
      {/* Hop cards (forward path only) */}
      {forwardHops.map((hop, i) => (
        <HopCard
          key={hop.id || i}
          hop={hop}
          index={i}
          ref={el => { cardRefs.current[i] = el; }}
        />
      ))}

      {/* Cluster pills (rendered for potential overlaps — hidden by default) */}
      {forwardHops.map((_, ci) => (
        <ClusterPill
          key={`cluster-${ci}`}
          count={2}
          ref={el => { clusterRefs.current[ci] = el; }}
        />
      ))}

      {/* Destination target card */}
      {dest && <TargetCard dest={dest} ref={targetRef} />}
    </div>
  );
};

export default CardOverlay;
