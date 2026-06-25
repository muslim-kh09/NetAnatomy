/**
 * App.jsx — VFX CHOREOGRAPHY PASS
 *
 * DIRECTIVES:
 *   1. GeoJSON polygon area validation — polygons > 3° span rejected → geodesic circle fallback
 *   2. Progressive base-line (pencil): arcsTransitionDuration(2500) → draw → then photon fires
 *   3. Smooth node entrance: stable ringsRef objects so existing rings don't reset
 *   4. Master choreography:
 *        a. camera pans to node
 *        b. base thread draws (camera tracks simultaneously)
 *        c. photon fires along established path
 *        d. pause + ring + card reveal
 *        e. repeat for each hop
 *        f. destination dive + city polygon
 *        g. return path drawn silently
 *        h. majestic pullback
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import Globe from 'globe.gl';
import gsap from 'gsap';

import { buildRouteOptions }               from './utils/topology.js';
import { calculateDistance }               from './utils/physics.js';
import { fetchCityPolygon, circlePolygon } from './utils/geo.js';
import CardOverlay                         from './components/CardOverlay.jsx';
import InputPanel                          from './components/InputPanel.jsx';
import './index.css';

// ── Helpers ───────────────────────────────────────────────────────────────────

const hexToRgba = (hex, alpha) => {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
};

/** Distance-based arc altitude — short hops flat, intercontinental high. */
const segAlt = (startLat, startLng, endLat, endLng) => {
  const d = calculateDistance(startLat, startLng, endLat, endLng);
  return Math.max(0.02, Math.min(0.30, d * 0.000045));
};

/** Longitude lerp with 180° wrap handling. */
const lerpLng = (a, b, t) => {
  let diff = b - a;
  if (diff >  180) diff -= 360;
  if (diff < -180) diff += 360;
  return a + diff * t;
};

// ── DIRECTIVE 1: Polygon area guard ──────────────────────────────────────────

/**
 * Returns true if the polygon bounding box spans more than MAX_DEGREES in any
 * direction — this catches country/state-level returns from Nominatim that would
 * invert-render and highlight the whole globe.
 */
const MAX_POLYGON_DEGREES = 3.0;

const isPolygonTooBig = (geojson) => {
  try {
    let ring;
    let totalPoints = 0;
    if (geojson.type === 'Polygon') {
      ring = geojson.coordinates[0];
      totalPoints = ring.length;
    } else if (geojson.type === 'MultiPolygon') {
      // Pick the largest ring
      ring = geojson.coordinates
        .map(poly => poly[0])
        .sort((a, b) => b.length - a.length)[0];
      totalPoints = geojson.coordinates.reduce((sum, poly) => sum + poly[0].length, 0);
    }
    if (!ring || ring.length === 0) return true;

    // DIRECTIVE: Limit max vertices to prevent WebGL freezing on complex coastlines
    if (totalPoints > 400) {
      console.info(`[NetAnatomy] Polygon too complex (${totalPoints} pts) — falling back to circle.`);
      return true;
    }

    const lngs  = ring.map(c => c[0]);
    const lats  = ring.map(c => c[1]);
    const lngSpan = Math.max(...lngs) - Math.min(...lngs);
    const latSpan  = Math.max(...lats)  - Math.min(...lats);
    return lngSpan > MAX_POLYGON_DEGREES || latSpan > MAX_POLYGON_DEGREES;
  } catch {
    return true; // if we can't measure it, reject it
  }
};

// ── DIRECTIVE 2: Separated arc builders ──────────────────────────────────────

/**
 * Thin static base thread — added first with arcsTransitionDuration(2500)
 * so it "draws" itself from A to B before the photon fires.
 */
const buildBaseThread = (startLat, startLng, endLat, endLng) => ({
  startLat, startLng, endLat, endLng,
  altitude:       segAlt(startLat, startLng, endLat, endLng),
  color:          'rgba(255,255,255,0.14)',
  stroke:         0.28,
  dashLength:     1,
  dashGap:        0,
  dashInitialGap: 0,
  dashAnimateTime:0,
  _type:          'thread',
});

/**
 * Photon beam — added AFTER the base thread has finished drawing.
 * Uses arcDashAnimateTime (native globe.gl) for a zero-Three.js-overhead photon.
 */
const buildPhoton = (startLat, startLng, endLat, endLng) => ({
  startLat, startLng, endLat, endLng,
  altitude:       segAlt(startLat, startLng, endLat, endLng),
  color:          '#FFFFFF',
  stroke:         0.70,
  dashLength:     0.04,
  dashGap:        1.5,
  dashInitialGap: 0,
  dashAnimateTime:2500,
  _type:          'photon',
});

/**
 * DIRECTIVE 4: Asymmetric return path — thin amber, static, no photon.
 */
const buildReturnSegment = (startLat, startLng, endLat, endLng) => ({
  startLat, startLng, endLat, endLng,
  altitude:       0.06,
  color:          hexToRgba('#FF8C00', 0.40),
  stroke:         0.30,
  dashLength:     0.05,
  dashGap:        0.10,
  dashInitialGap: 0,
  dashAnimateTime:0,
  _type:          'return',
});

const wait = ms => new Promise(r => setTimeout(r, ms));

// ─────────────────────────────────────────────────────────────────────────────
// Main App
// ─────────────────────────────────────────────────────────────────────────────

function App() {
  const globeEl     = useRef(null);
  const globeInst   = useRef(null);
  const polygonsRef = useRef([]);  // stable polygon datums
  const ringsRef    = useRef([]);  // DIRECTIVE 3: stable ring datums (no re-animation)

  const [origin, setOrigin] = useState({
    city: 'Locating…', country_name: '', ip: '…', lat: 0, lng: 0,
  });
  const [targetInput, setTargetInput]   = useState('');
  const [isTracing,   setIsTracing]     = useState(false);
  const [errorMsg,    setErrorMsg]      = useState('');
  const [routeOptions,setRouteOptions]  = useState(null);
  const [tracePhase,  setTracePhase]    = useState('idle');
  const [activeHops,  setActiveHops]    = useState([]);
  const [activeDest,  setActiveDest]    = useState(null);

  // ── Globe init ────────────────────────────────────────────────────────────

  useEffect(() => {
    const globe = Globe()(globeEl.current)
      .globeImageUrl('https://unpkg.com/three-globe/example/img/earth-night.jpg')
      .bumpImageUrl('https://unpkg.com/three-globe/example/img/earth-topology.png')
      .backgroundColor('#000000')
      .showAtmosphere(true)
      .atmosphereColor('#091c3a')
      .atmosphereAltitude(0.22)
      .width(window.innerWidth)
      .height(window.innerHeight)

      // ── Arc layer — native arcDashAnimateTime for photon ──
      .arcsTransitionDuration(0)   // default: instant; changed per-step during trace
      .arcColor(d => d.color)
      .arcStroke(d => d.stroke ?? 0.5)
      .arcAltitude(d => d.altitude ?? 0.15)
      .arcDashLength(d => d.dashLength ?? 1)
      .arcDashGap(d => d.dashGap ?? 0)
      .arcDashInitialGap(d => d.dashInitialGap ?? 0)
      .arcDashAnimateTime(d => d.dashAnimateTime ?? 0)

      // ── Ring layer ──
      .ringColor(() => 'rgba(255, 255, 255, 0.55)')
      .ringMaxRadius(2.5)
      .ringPropagationSpeed(1.2)
      .ringRepeatPeriod(900)

      // ── City polygon layer ──
      .polygonsData([])
      .polygonCapColor(() => 'rgba(0,0,0,0)')          // fully transparent fill
      .polygonSideColor(() => 'rgba(0,0,0,0)')
      .polygonStrokeColor(() => '#FF2222')
      .polygonAltitude(() => 0.004)
      .polygonsTransitionDuration(700)

      .pointOfView({ lat: 20, lng: 0, altitude: 2.5 });

    globe.controls().autoRotate      = true;
    globe.controls().autoRotateSpeed = 0.14;
    globeInst.current = globe;

    const onResize = () => globe.width(window.innerWidth).height(window.innerHeight);
    window.addEventListener('resize', onResize);

    fetch('https://ipinfo.io/json')
      .then(r => r.json())
      .then(data => {
        if (!data.loc) throw new Error();
        const [lat, lng] = data.loc.split(',').map(Number);
        setOrigin({ city: data.city ?? 'Unknown', country_name: data.country ?? '', ip: data.ip ?? '0.0.0.0', lat, lng });
        globe.pointOfView({ lat, lng, altitude: 2.0 }, 2000);
      })
      .catch(() => setOrigin({ city: 'Cairo', country_name: 'Egypt', ip: '192.168.1.1', lat: 26.82, lng: 30.80 }));

    return () => window.removeEventListener('resize', onResize);
  }, []);

  // ── Complete WebGL flush ──────────────────────────────────────────────────

  const resetGlobe = useCallback(() => {
    const g = globeInst.current;
    if (!g) return;
    g.arcsTransitionDuration(0);
    g.arcsData([]);
    g.ringsData([]);
    g.polygonsData([]);
    polygonsRef.current = [];
    ringsRef.current    = [];
    setActiveHops([]);
    setActiveDest(null);
  }, []);

  const handleReset = useCallback(() => {
    resetGlobe();
    setRouteOptions(null);
    setTargetInput('');
    setErrorMsg('');
    setTracePhase('idle');
    const g = globeInst.current;
    if (g) { g.controls().autoRotate = true; g.controls().autoRotateSpeed = 0.14; }
  }, [resetGlobe]);

  // ── DIRECTIVE 3: Stable ring add ─────────────────────────────────────────

  /**
   * Pushes a new stable ring datum into ringsRef and updates the globe.
   * Existing ring objects keep the same reference → they don't restart their animation.
   */
  const addRing = useCallback((lat, lng) => {
    const g = globeInst.current;
    if (!g) return;
    const datum = { lat, lng }; // created once, kept stable
    ringsRef.current = [...ringsRef.current, datum];
    g.ringsData([...ringsRef.current]);
  }, []);

  // ── DIRECTIVE 1: City polygon with area guard ─────────────────────────────

  const showCityPolygon = useCallback(async (cityName, country, lat, lng) => {
    const g = globeInst.current;
    if (!g) return;
    try {
      let geojson = await fetchCityPolygon(cityName, country);

      // Reject country/continent-level polygons that would invert the globe
      if (geojson && isPolygonTooBig(geojson)) {
        console.info(`[NetAnatomy] ${cityName} polygon too large — using circle fallback`);
        geojson = null;
      }

      // Fallback: small geodesic circle around city centre
      if (!geojson) geojson = circlePolygon(lat, lng, 28);

      polygonsRef.current = [...polygonsRef.current, { geometry: geojson }];
      g.polygonsData([...polygonsRef.current]);
    } catch (e) {
      console.warn('[NetAnatomy] City polygon:', e?.message);
    }
  }, []);

  // ── Camera helpers ────────────────────────────────────────────────────────

  /** Smooth pan to a fixed point. */
  const moveTo = useCallback((lat, lng, altitude, durationMs, ease = 'power2.inOut') => {
    const g = globeInst.current;
    if (!g) return Promise.resolve();
    return new Promise(resolve => {
      const pov = { ...g.pointOfView() };
      gsap.to(pov, {
        lat, lng, altitude,
        duration:   durationMs / 1000,
        ease,
        onUpdate:   () => g.pointOfView(pov),
        onComplete: resolve,
      });
    });
  }, []);

  /**
   * DIRECTIVE 3 + 4: Drone tracking camera.
   * Camera follows the great-circle with a 12% lag behind the "packet",
   * altitude riding a sin curve (dips at mid-arc for horizon-level viewing).
   */
  const trackCamera = useCallback((startLat, startLng, endLat, endLng, durationMs) => {
    const g = globeInst.current;
    if (!g) return Promise.resolve();
    return new Promise(resolve => {
      const state = { t: 0 };
      gsap.to(state, {
        t: 1,
        duration:  durationMs / 1000,
        ease:      'none',
        onUpdate: () => {
          const t    = state.t;
          const camT = Math.max(0, t - 0.12);        // camera lags packet
          const lat  = startLat + (endLat - startLat) * camT;
          const lng  = lerpLng(startLng, endLng, camT);
          const alt  = 1.0 + 0.6 * Math.sin(t * Math.PI); // horizon view at midpoint
          g.pointOfView({ lat, lng, altitude: alt });
        },
        onComplete: resolve,
      });
    });
  }, []);

  // ── FIND ROUTES ───────────────────────────────────────────────────────────

  const handleTraceRoute = useCallback(async () => {
    if (isTracing || !targetInput.trim()) return;
    setIsTracing(true);
    setErrorMsg('');
    setRouteOptions(null);
    setTracePhase('resolving');

    const g = globeInst.current;
    g.controls().autoRotate = false;
    resetGlobe();

    try {
      const domain = (() => {
        try {
          let s = targetInput.trim();
          if (!s.startsWith('http')) s = 'http://' + s;
          return new URL(s).hostname;
        } catch { return targetInput.trim(); }
      })();

      let targetIp = domain;
      if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(domain)) {
        const dns = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=A`);
        if (!dns.ok) throw new Error('DNS resolution failed');
        const dnsData = await dns.json();
        const aRec = dnsData.Answer?.find(a => a.type === 1);
        if (!aRec) throw new Error(`No A record found for "${domain}"`);
        targetIp = aRec.data;
      }

      setTracePhase('routing');

      const geo = await fetch(`https://ipinfo.io/${targetIp}/json`).then(r => r.json()).catch(() => ({}));
      if (!geo.loc) throw new Error('Could not geolocate target IP');

      const [destLat, destLng] = geo.loc.split(',').map(Number);
      const dest = {
        name:    geo.city ? `${geo.city}, ${geo.country}` : (geo.country ?? 'Unknown'),
        city:    geo.city ?? geo.country ?? 'Unknown',
        country: geo.country ?? '',
        ip:      targetIp,
        lat:     destLat,
        lng:     destLng,
      };

      const options = buildRouteOptions(origin, dest);
      dest.totalLatencyMs = options[0].latencyMs;

      // Preview: static dashed coloured routes, offset by altitude so they don't perfectly overlap
      const prevArcs = [];
      options.forEach((opt, optIdx) => {
        let cur = { lat: origin.lat, lng: origin.lng };
        // Offset altitude slightly for each option so they separate visually
        const altOffset = optIdx * 0.04;
        
        [...opt.hops, dest].forEach(node => {
          prevArcs.push({
            startLat: cur.lat, startLng: cur.lng, endLat: node.lat, endLng: node.lng,
            altitude:       segAlt(cur.lat, cur.lng, node.lat, node.lng) + altOffset,
            color:          hexToRgba(opt.color, 0.45), // increased opacity for visibility
            stroke:         0.7, // slightly thicker preview lines
            dashLength:     0.15,
            dashGap:        0.05,
            dashInitialGap: optIdx * 0.05, // offset dashes to prevent merging
            dashAnimateTime: 4000, // slow crawl to make it feel alive
          });
          cur = node;
        });
      });
      g.arcsTransitionDuration(2500); // Draw preview arcs smoothly (pencil effect)
      g.arcsData(prevArcs);

      const midLat = (origin.lat + destLat) / 2;
      const midLng = lerpLng(origin.lng, destLng, 0.5);
      const dist   = calculateDistance(origin.lat, origin.lng, destLat, destLng);
      g.pointOfView({ lat: midLat, lng: midLng, altitude: Math.min(3.4, Math.max(1.8, dist / 3800)) }, 2000);

      setRouteOptions({ options, dest });
      setTracePhase('idle');
      setIsTracing(false);

    } catch (err) {
      setErrorMsg(err.message ?? 'Trace failed. Check target and retry.');
      setTracePhase('idle');
      setIsTracing(false);
      if (globeInst.current) globeInst.current.controls().autoRotate = true;
    }
  }, [isTracing, targetInput, origin, resetGlobe]);

  // ── EXECUTE ROUTE — master choreography ───────────────────────────────────

  const executeRoute = useCallback(async (option, dest) => {
    setRouteOptions(null);
    setIsTracing(true);
    setTracePhase('tracing');

    const g = globeInst.current;

    // Complete flush
    g.arcsTransitionDuration(0);
    g.arcsData([]);
    g.ringsData([]);
    g.polygonsData([]);
    polygonsRef.current = [];
    ringsRef.current    = [];
    setActiveHops([]);
    setActiveDest(null);
    await wait(700);

    const allArcs = [];
    const pushArcs = () => g.arcsData([...allArcs]);

    try {
      // ════════════════════════════════════════════════════════════════════
      // ACT 1 — ORIGIN REVEAL
      // ════════════════════════════════════════════════════════════════════

      // Camera pans to origin
      await moveTo(origin.lat, origin.lng, 2.0, 4500, 'power2.inOut');
      await wait(1200);

      // City polygon (Nominatim → validated → circle fallback)
      showCityPolygon(origin.city, origin.country_name, origin.lat, origin.lng);
      await wait(600);

      // DIRECTIVE 3: Smooth ring entrance (stable datum, natural pulse)
      addRing(origin.lat, origin.lng);
      await wait(1000);

      // Cinematic dive into origin city
      await moveTo(origin.lat, origin.lng, 0.48, 5500, 'power3.inOut');
      await wait(1800);

      // ════════════════════════════════════════════════════════════════════
      // ACT 2 — HOP-BY-HOP MASTER CHOREOGRAPHY
      //
      // DIRECTIVE 4 sequence per segment:
      //   a. arcsTransitionDuration(2500) → add base thread → it draws itself
      //   b. camera tracks simultaneously (2600ms) ← synced with draw duration
      //   c. arcsTransitionDuration(0) → add photon → it fires immediately
      //   d. wait 2000ms (user watches photon travel the drawn path)
      //   e. pause at node, ring entrance, card reveal
      // ════════════════════════════════════════════════════════════════════

      let cur = { lat: origin.lat, lng: origin.lng };
      const hopsForCards = [];

      for (let i = 0; i < option.hops.length; i++) {
        const hop = { ...option.hops[i], direction: 'forward' };

        // ── a. Base thread draws progressively (pencil effect) ──
        g.arcsTransitionDuration(2500);
        allArcs.push(buildBaseThread(cur.lat, cur.lng, hop.lat, hop.lng));
        pushArcs();

        // ── b. Camera tracks WHILE thread is drawing ──
        //    (trackCamera returns after 2600ms — thread is done at 2500ms)
        await trackCamera(cur.lat, cur.lng, hop.lat, hop.lng, 2600);

        // ── c. Thread is fully drawn — fire photon ──
        g.arcsTransitionDuration(0);
        allArcs.push(buildPhoton(cur.lat, cur.lng, hop.lat, hop.lng));
        pushArcs();

        // ── d. Watch photon travel ──
        await wait(2000);

        // ── e. Node arrival ──
        await wait(1200);
        addRing(hop.lat, hop.lng);

        hopsForCards.push(hop);
        setActiveHops([...hopsForCards]);

        await wait(1500);
        cur = hop;
      }

      // ════════════════════════════════════════════════════════════════════
      // ACT 3 — FINAL SEGMENT + DESTINATION REVEAL
      // ════════════════════════════════════════════════════════════════════

      // Draw last base thread
      g.arcsTransitionDuration(2500);
      allArcs.push(buildBaseThread(cur.lat, cur.lng, dest.lat, dest.lng));
      pushArcs();

      // Camera tracks to destination
      await trackCamera(cur.lat, cur.lng, dest.lat, dest.lng, 2600);

      // Photon fires along final segment
      g.arcsTransitionDuration(0);
      allArcs.push(buildPhoton(cur.lat, cur.lng, dest.lat, dest.lng));
      pushArcs();

      await wait(2000);

      // City polygon for destination
      showCityPolygon(dest.city ?? dest.name, dest.country ?? '', dest.lat, dest.lng);
      await wait(700);

      // Ring at destination
      addRing(dest.lat, dest.lng);

      // Cinematic destination city dive
      await moveTo(dest.lat, dest.lng, 0.42, 5500, 'power3.inOut');
      await wait(2000);

      setActiveDest({ ...dest, totalLatencyMs: option.latencyMs });
      await wait(1500);

      // ════════════════════════════════════════════════════════════════════
      // ACT 4 — RETURN PATH
      // Thin amber dashes, drawn instantly. Camera ignores them.
      // ════════════════════════════════════════════════════════════════════

      g.arcsTransitionDuration(1200); // gentle fade-in for return path
      const retPath = [...option.hops].reverse();
      let rCur = dest;
      for (const rHop of retPath) {
        allArcs.push(buildReturnSegment(rCur.lat, rCur.lng, rHop.lat, rHop.lng));
        rCur = rHop;
      }
      allArcs.push(buildReturnSegment(rCur.lat, rCur.lng, origin.lat, origin.lng));
      pushArcs();
      g.arcsTransitionDuration(0);

      await wait(1200);

      // ════════════════════════════════════════════════════════════════════
      // ACT 5 — MAJESTIC PULL-BACK to view the completed circuit
      // ════════════════════════════════════════════════════════════════════

      const midLat  = (origin.lat + dest.lat) / 2;
      const midLng  = lerpLng(origin.lng, dest.lng, 0.5);
      const dist    = calculateDistance(origin.lat, origin.lng, dest.lat, dest.lng);
      const finAlt  = Math.min(3.2, Math.max(1.8, dist / 3600));

      await moveTo(midLat, midLng, finAlt, 4500, 'power2.inOut');
      await wait(800);

      g.controls().autoRotate      = true;
      g.controls().autoRotateSpeed = 0.18;
      setTracePhase('complete');

    } catch (err) {
      console.error('[NetAnatomy] Trace error:', err);
      setTracePhase('idle');
    }

    setIsTracing(false);
  }, [origin, moveTo, trackCamera, addRing, showCityPolygon]);

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <>
      <div
        ref={globeEl}
        style={{
          position: 'fixed', inset: 0, zIndex: 1,
          width: '100vw', height: '100vh', overflow: 'hidden',
        }}
      />

      <InputPanel
        origin={origin}
        targetInput={targetInput}
        setTargetInput={setTargetInput}
        isTracing={isTracing}
        errorMsg={errorMsg}
        routeOptions={routeOptions}
        tracePhase={tracePhase}
        onTrace={handleTraceRoute}
        onSelectRoute={executeRoute}
        onReset={handleReset}
      />

      <CardOverlay
        hops={activeHops}
        dest={activeDest}
        globeRef={globeInst}
      />
    </>
  );
}

export default App;
