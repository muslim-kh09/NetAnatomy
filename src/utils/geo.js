/**
 * geo.js — City/region geographic boundary resolution.
 *
 * Strategy (escalating):
 *   1. Nominatim OpenStreetMap API  → returns real GeoJSON polygon
 *   2. Circle approximation fallback → generates a smooth 64-point circle
 *
 * Three.js integration:
 *   buildCityBorderObject() → returns a THREE.Group containing:
 *     - a LINE_LOOP geometry for the "marching ants" dashed border
 *     - a second, dimmer LINE_LOOP for the outer glow halo
 *   Call animateCityBorder(group) each frame (inside customThreeObjectUpdate)
 *   to advance the dashOffset for the marching-ants animation.
 */

import * as THREE from 'three';

// ── City radius lookup (km) for the circle-approximation fallback ─────────────
// Radius chosen to wrap the metro area generously, not just the city centre.
const CITY_RADIUS_KM = {
  'New York':      45,  'Los Angeles':   55,  'Chicago':       35,
  'Houston':       40,  'London':        40,  'Paris':         30,
  'Berlin':        30,  'Madrid':        25,  'Rome':          25,
  'Amsterdam':     20,  'Frankfurt':     25,  'Istanbul':      40,
  'Moscow':        45,  'Tokyo':         60,  'Seoul':         35,
  'Shanghai':      55,  'Beijing':       55,  'Hong Kong':     25,
  'Singapore':     25,  'Mumbai':        45,  'Delhi':         50,
  'Karachi':       40,  'Dhaka':         30,  'Bangkok':       40,
  'Kuala Lumpur':  30,  'Jakarta':       40,  'Sydney':        40,
  'Melbourne':     35,  'Auckland':      25,  'Cairo':         45,
  'Lagos':         40,  'Nairobi':       30,  'Johannesburg':  35,
  'Cape Town':     30,  'Dubai':         35,  'Riyadh':        35,
  'São Paulo':     55,  'Buenos Aires':  50,  'Lima':          30,
  'Santiago':      35,  'Bogotá':        30,  'Mexico City':   55,
  'Toronto':       40,  'Vancouver':     30,  'Montreal':      35,
  'Miami':         30,  'Dallas':        40,  'Seattle':       30,
  'San Francisco': 30,  'Boston':        25,  'Atlanta':       35,
};

const DEFAULT_RADIUS_KM = 30;

// ── Geodesic circle → GeoJSON Polygon ────────────────────────────────────────

/**
 * Generates a smooth circle on the Earth's surface around (centerLat, centerLng)
 * with the given radius in km. Returns a GeoJSON Polygon object.
 */
export const circlePolygon = (centerLat, centerLng, radiusKm, numPoints = 72) => {
  const R_EARTH = 6371;
  const coordinates = [];

  for (let i = 0; i <= numPoints; i++) {
    const angle = (i / numPoints) * 2 * Math.PI;
    // Offset in lat/lng degrees
    const dLat = ((radiusKm / R_EARTH) * Math.cos(angle)) * (180 / Math.PI);
    const dLng = ((radiusKm / R_EARTH) * Math.sin(angle) / Math.cos((centerLat * Math.PI) / 180)) * (180 / Math.PI);
    coordinates.push([centerLng + dLng, centerLat + dLat]); // GeoJSON: [lng, lat]
  }

  return { type: 'Polygon', coordinates: [coordinates] };
};

// ── Nominatim fetch ───────────────────────────────────────────────────────────

/**
 * Fetches the city-level administrative boundary polygon from Nominatim.
 *
 * DIRECTIVE 1 FIX: Added addressdetails=1 so we can filter by addresstype.
 * Strict priority: prefer results where addresstype is a genuine city/town/suburb.
 * If only country/state-level results exist, return null (force circle fallback).
 */

// Address types we accept as "city level"
const CITY_LEVEL_TYPES = new Set([
  'city', 'town', 'suburb', 'village', 'borough',
  'municipality', 'quarter', 'neighbourhood',
]);

export const fetchCityPolygon = async (cityName, countryCode) => {
  try {
    const query = `${encodeURIComponent(cityName)}${countryCode ? `,${countryCode}` : ''}`;
    // addressdetails=1 lets us inspect addresstype to reject country/state-level hits
    const url = `https://nominatim.openstreetmap.org/search?q=${query}&format=json&polygon_geojson=1&limit=5&addressdetails=1`;

    const res = await fetch(url, {
      headers: { 'Accept-Language': 'en', 'User-Agent': 'NetAnatomy/1.0 (educational tool)' },
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) return null;
    const data = await res.json();

    // 1st pass: strict city-level addresstype with a real polygon
    let poly = data.find(r =>
      r.geojson &&
      (r.geojson.type === 'Polygon' || r.geojson.type === 'MultiPolygon') &&
      CITY_LEVEL_TYPES.has(r.addresstype)
    );

    // 2nd pass: any polygon — but only if addresstype is NOT country/state/continent
    const REJECT_TYPES = new Set(['country', 'state', 'region', 'continent', 'ocean']);
    if (!poly) {
      poly = data.find(r =>
        r.geojson &&
        (r.geojson.type === 'Polygon' || r.geojson.type === 'MultiPolygon') &&
        !REJECT_TYPES.has(r.addresstype)
      );
    }

    return poly?.geojson ?? null;
  } catch {
    return null;
  }
};

// ── GeoJSON → Three.js point array on the globe surface ──────────────────────

/**
 * Converts GeoJSON polygon coordinates to a flat array of THREE.Vector3
 * points projected onto the globe sphere at a slight altitude.
 *
 * @param {Array}  coords     - GeoJSON coordinate ring [[lng, lat], ...]
 * @param {number} globeRadius - from globe.getGlobeRadius()
 * @param {number} altitude   - fractional altitude above surface (0.001 = just above)
 */
const coordsToVectors = (coords, globeRadius, altitude = 0.0015) => {
  const R = globeRadius * (1 + altitude);
  return coords.map(([lng, lat]) => {
    const phi   = (90 - lat)  * (Math.PI / 180);
    const theta = (lng + 180) * (Math.PI / 180);
    return new THREE.Vector3(
      -R * Math.sin(phi) * Math.cos(theta),
       R * Math.cos(phi),
       R * Math.sin(phi) * Math.sin(theta)
    );
  });
};

// ── Extract the largest outer ring from any GeoJSON geometry ─────────────────

const extractOuterRing = (geojson) => {
  if (geojson.type === 'Polygon') {
    return geojson.coordinates[0];
  }
  if (geojson.type === 'MultiPolygon') {
    // Pick the largest ring by number of vertices
    return geojson.coordinates
      .map(poly => poly[0])
      .sort((a, b) => b.length - a.length)[0];
  }
  return [];
};

// ── Simplify ring: reduce vertex count for very dense polygons ───────────────

const simplifyRing = (ring, targetCount = 180) => {
  if (ring.length <= targetCount) return ring;
  const step = Math.ceil(ring.length / targetCount);
  const simplified = ring.filter((_, i) => i % step === 0);
  // Close the ring
  if (simplified[0] !== simplified[simplified.length - 1]) {
    simplified.push(simplified[0]);
  }
  return simplified;
};

// ── Build THREE.js border Group ───────────────────────────────────────────────

/**
 * Returns a THREE.Group with two Line objects:
 *   - group.children[0]: inner animated dashed border (vivid red)
 *   - group.children[1]: outer soft glow (dim red halo)
 *
 * Both use LineDashedMaterial. Call group.userData.animate() each frame.
 *
 * @param {Object} geojson     - GeoJSON Polygon or MultiPolygon
 * @param {number} globeRadius - from globe.getGlobeRadius()
 * @param {string} colorHex    - border color (default: red)
 */
export const buildCityBorderObject = (geojson, globeRadius, colorHex = '#FF2222') => {
  const ring   = simplifyRing(extractOuterRing(geojson));
  if (ring.length < 3) return null;

  const vectors  = coordsToVectors(ring, globeRadius);
  const geometry = new THREE.BufferGeometry().setFromPoints(vectors);

  const colorNum = new THREE.Color(colorHex).getHex();

  // ── Inner: vivid dashed border (marching ants) ──
  const borderMat = new THREE.LineDashedMaterial({
    color:       colorNum,
    dashSize:    globeRadius * 0.04,
    gapSize:     globeRadius * 0.025,
    opacity:     0.95,
    transparent: true,
    depthWrite:  false,
  });
  const borderLine = new THREE.Line(geometry, borderMat);
  borderLine.computeLineDistances();

  // ── Outer: soft glow (slightly thicker via scale, lower alpha) ──
  const glowGeo = geometry.clone();
  const glowMat = new THREE.LineDashedMaterial({
    color:       colorNum,
    dashSize:    globeRadius * 0.06,
    gapSize:     globeRadius * 0.04,
    opacity:     0.25,
    transparent: true,
    depthWrite:  false,
  });
  const glowLine = new THREE.Line(glowGeo, glowMat);
  glowLine.computeLineDistances();
  // Scale slightly outward for halo effect
  glowLine.scale.setScalar(1.003);

  const group = new THREE.Group();
  group.add(borderLine);
  group.add(glowLine);

  // Animation state stored on userData
  group.userData = {
    speed: 0.0003,        // dashOffset increment per frame
    pulsePhase: 0,        // for opacity pulsing
    animate: () => {
      // Marching ants
      borderMat.dashOffset -= group.userData.speed;
      glowMat.dashOffset   -= group.userData.speed * 0.5;

      // Subtle opacity pulse
      group.userData.pulsePhase += 0.025;
      const pulse = 0.7 + 0.3 * Math.sin(group.userData.pulsePhase);
      borderMat.opacity = 0.95 * pulse;
      glowMat.opacity   = 0.25 * pulse;
    },
  };

  return group;
};

// ── High-level helper: resolve polygon + build border ────────────────────────

/**
 * Resolves a city's GeoJSON boundary (Nominatim → circle fallback)
 * and builds a ready-to-use THREE.Group border object.
 *
 * @param {string} cityName    - e.g. "London"
 * @param {string} country     - country code e.g. "GB" (optional)
 * @param {number} lat         - fallback center latitude
 * @param {number} lng         - fallback center longitude
 * @param {number} globeRadius - from globe.getGlobeRadius()
 * @param {string} colorHex    - border color
 */
export const resolveCityBorder = async (cityName, country, lat, lng, globeRadius, colorHex = '#FF2222') => {
  // 1. Try Nominatim
  let geojson = await fetchCityPolygon(cityName, country);

  // 2. Fallback: geodesic circle
  if (!geojson) {
    const radiusKm = CITY_RADIUS_KM[cityName] ?? DEFAULT_RADIUS_KM;
    geojson = circlePolygon(lat, lng, radiusKm);
  }

  return buildCityBorderObject(geojson, globeRadius, colorHex);
};
