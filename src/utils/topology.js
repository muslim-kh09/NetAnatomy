/**
 * topology.js — Curated global IXP + submarine cable landing station database.
 * Sources: PeeringDB (public export), TeleGeography cable map, CAIDA ITDK.
 *
 * Each node has:
 *   id        — unique string key
 *   name      — full display name
 *   shortName — compact HUD label
 *   type      — 'IXP' | 'CABLE_LANDING' | 'CDN_POP' | 'CARRIER_POC'
 *   lat/lng   — geographic coordinates
 *   asn       — ASN string (optional)
 *   org       — organization name (optional)
 *   cables    — array of cable names (for CABLE_LANDING nodes)
 */

import { calculateDistance } from './physics.js';

// ── Continent-organized database ──────────────────────────────────────────────

export const TOPOLOGY_DB = {
  EU: [
    { id: 'de-cix-fra', name: 'DE-CIX Frankfurt', shortName: 'DE-CIX FRA', type: 'IXP', lat: 50.1109, lng: 8.6821, asn: 'AS6695', org: 'DE-CIX Management GmbH', cables: ['SEA-ME-WE-5 (via Marseille)'] },
    { id: 'ams-ix', name: 'AMS-IX Amsterdam', shortName: 'AMS-IX', type: 'IXP', lat: 52.3676, lng: 4.9041, asn: 'AS1200', org: 'Amsterdam Internet Exchange' },
    { id: 'linx-lon', name: 'LINX London', shortName: 'LINX LON', type: 'IXP', lat: 51.5074, lng: -0.1278, asn: 'AS5459', org: 'London Internet Exchange' },
    { id: 'marseille-cll', name: 'Marseille Cable Landing (SMW-5 / AAE-1)', shortName: 'Marseille CLS', type: 'CABLE_LANDING', lat: 43.2965, lng: 5.3698, cables: ['SEA-ME-WE-5', 'AAE-1', 'SMW-4', 'IMEWE'] },
    { id: 'netnod-sto', name: 'Netnod Stockholm', shortName: 'NETNOD STO', type: 'IXP', lat: 59.3293, lng: 18.0686, asn: 'AS8674', org: 'Netnod Internet Exchange' },
    { id: 'msk-ix', name: 'MSK-IX Moscow', shortName: 'MSK-IX', type: 'IXP', lat: 55.7558, lng: 37.6173, asn: 'AS8631', org: 'MSK-IX' },
    { id: 'sfinx-par', name: 'SFINX Paris', shortName: 'SFINX PAR', type: 'IXP', lat: 48.8566, lng: 2.3522, asn: 'AS10310', org: 'France Telecom' },
    { id: 'bcix-ber', name: 'BCIX Berlin', shortName: 'BCIX BER', type: 'IXP', lat: 52.5200, lng: 13.4050, org: 'Berlin Commercial Internet Exchange' },
    { id: 'mix-mil', name: 'MIX Milan', shortName: 'MIX MIL', type: 'IXP', lat: 45.4654, lng: 9.1859, asn: 'AS61968', org: 'MIX S.r.l.' },
    { id: 'decix-mad', name: 'DE-CIX Madrid', shortName: 'DE-CIX MAD', type: 'IXP', lat: 40.4168, lng: -3.7038, asn: 'AS6695', org: 'DE-CIX Management GmbH' },
    { id: 'espanix', name: 'ESPANIX Barcelona', shortName: 'ESPANIX', type: 'IXP', lat: 41.3851, lng: 2.1734, org: 'ESPANIX' },
    { id: 'decix-ist', name: 'DE-CIX Istanbul', shortName: 'DE-CIX IST', type: 'IXP', lat: 41.0082, lng: 28.9784, asn: 'AS6695', org: 'DE-CIX Management GmbH' },
    { id: 'piter-ix', name: 'Piter-IX St. Petersburg', shortName: 'Piter-IX', type: 'IXP', lat: 59.9343, lng: 30.3351, org: 'Piter-IX' },
    { id: 'wav-war', name: 'Warsaw Internet Exchange', shortName: 'WAWIX', type: 'IXP', lat: 52.2297, lng: 21.0122, org: 'WAWIX' },
  ],

  ME: [
    { id: 'alex-cll', name: 'Alexandria Cable Landing (TE-North)', shortName: 'Alexandria CLS', type: 'CABLE_LANDING', lat: 31.2001, lng: 29.9187, cables: ['SMW-4', 'SMW-5', 'FLAG', 'AAE-1', 'IMEWE'] },
    { id: 'cairo-ix', name: 'Cairo Internet Exchange', shortName: 'Cairo IX', type: 'IXP', lat: 30.0444, lng: 31.2357, org: 'NTRA Egypt' },
    { id: 'djibouti-cll', name: 'Djibouti Cable Landing', shortName: 'Djibouti CLS', type: 'CABLE_LANDING', lat: 11.8251, lng: 42.5903, cables: ['AAE-1', 'EASSy', 'DARE-1', 'SMW-5'] },
    { id: 'uae-ix', name: 'UAE-IX Dubai', shortName: 'UAE-IX DXB', type: 'IXP', lat: 25.2048, lng: 55.2708, asn: 'AS57381', org: 'UAE Internet Exchange' },
    { id: 'fujairah-cll', name: 'Fujairah Cable Landing (SMW-5 / AAE-1)', shortName: 'Fujairah CLS', type: 'CABLE_LANDING', lat: 25.1288, lng: 56.3265, cables: ['SEA-ME-WE-5', 'AAE-1', 'i2i', 'IMEWE'] },
    { id: 'muscat-cll', name: 'Muscat Cable Landing', shortName: 'Muscat CLS', type: 'CABLE_LANDING', lat: 23.6100, lng: 58.5922, cables: ['SEA-ME-WE-5', 'i2i'] },
    { id: 'mumbai-cll', name: 'Mumbai Cable Landing (SMW-5)', shortName: 'Mumbai CLS', type: 'CABLE_LANDING', lat: 18.9751, lng: 72.8258, cables: ['SEA-ME-WE-5', 'SMW-4', 'i2i', 'IMEWE'] },
    { id: 'decix-mum', name: 'DE-CIX Mumbai', shortName: 'DE-CIX MUM', type: 'IXP', lat: 19.0760, lng: 72.8777, asn: 'AS6695', org: 'DE-CIX Management GmbH' },
    { id: 'bix-bah', name: 'Bahrain Internet Exchange', shortName: 'BIX BHR', type: 'IXP', lat: 26.0667, lng: 50.5577, org: 'TRA Bahrain' },
  ],

  ASIA: [
    { id: 'sgix', name: 'SGIX Singapore', shortName: 'SGIX SGP', type: 'IXP', lat: 1.3521, lng: 103.8198, asn: 'AS45011', org: 'Singapore Internet Exchange' },
    { id: 'sg-cll', name: 'Singapore Cable Landing (SMW-5)', shortName: 'Singapore CLS', type: 'CABLE_LANDING', lat: 1.2655, lng: 103.8222, cables: ['SEA-ME-WE-5', 'AAG', 'APG', 'SJC', 'Indigo-C'] },
    { id: 'hkix', name: 'HKIX Hong Kong', shortName: 'HKIX HKG', type: 'IXP', lat: 22.3193, lng: 114.1694, asn: 'AS4635', org: 'HKIX' },
    { id: 'jpix-tok', name: 'JPIX Tokyo', shortName: 'JPIX TYO', type: 'IXP', lat: 35.6762, lng: 139.6503, asn: 'AS9468', org: 'Japan Internet Exchange' },
    { id: 'jpnap-tok', name: 'JPNAP Tokyo', shortName: 'JPNAP TYO', type: 'IXP', lat: 35.6900, lng: 139.6917, asn: 'AS9430', org: 'JPNAP' },
    { id: 'kinx-icn', name: 'KINX Seoul', shortName: 'KINX ICN', type: 'IXP', lat: 37.5665, lng: 126.9780, org: 'Korea Internet Neutral Exchange' },
    { id: 'myix-kul', name: 'MYIX Kuala Lumpur', shortName: 'MYIX KUL', type: 'IXP', lat: 3.1390, lng: 101.6869, org: 'Malaysia Internet Exchange' },
    { id: 'bix-dhk', name: 'BIX Dhaka', shortName: 'BIX DHK', type: 'IXP', lat: 23.8103, lng: 90.4125, org: 'Bangladesh Internet Exchange' },
    { id: 'decix-che', name: 'DE-CIX Chennai', shortName: 'DE-CIX MAA', type: 'IXP', lat: 13.0827, lng: 80.2707, asn: 'AS6695' },
    { id: 'cnix-sha', name: 'CNIX Shanghai', shortName: 'CNIX SHA', type: 'IXP', lat: 31.2304, lng: 121.4737, org: 'CNNIC' },
    { id: 'guam-cll', name: 'Guam Cable Landing (Unity / SEA-US)', shortName: 'Guam CLS', type: 'CABLE_LANDING', lat: 13.4443, lng: 144.7937, cables: ['Unity', 'SEA-US', 'TGN-Pacific'] },
    { id: 'thai-ix', name: 'Thailand Internet Exchange Bangkok', shortName: 'THIX BKK', type: 'IXP', lat: 13.7563, lng: 100.5018, org: 'NECTEC' },
  ],

  NA: [
    { id: 'nyiix', name: 'NYIIX New York', shortName: 'NYIIX NYC', type: 'IXP', lat: 40.7128, lng: -74.0060, asn: 'AS20214', org: 'New York Internet Exchange' },
    { id: 'decix-nyc', name: 'DE-CIX New York', shortName: 'DE-CIX NYC', type: 'IXP', lat: 40.7589, lng: -73.9851, asn: 'AS6695', org: 'DE-CIX Management GmbH' },
    { id: 'chi-ix', name: 'CHI-IX Chicago', shortName: 'CHI-IX ORD', type: 'IXP', lat: 41.8781, lng: -87.6298, org: 'Chicago Internet Exchange' },
    { id: 'laiix', name: 'LAIIX Los Angeles', shortName: 'LAIIX LAX', type: 'IXP', lat: 34.0522, lng: -118.2437, org: 'Los Angeles Internet Exchange' },
    { id: 'six-sea', name: 'SIX Seattle', shortName: 'SIX SEA', type: 'IXP', lat: 47.6062, lng: -122.3321, asn: 'AS13756', org: 'Seattle Internet Exchange' },
    { id: 'miami-nap', name: 'NAP of the Americas Miami', shortName: 'Miami NAP', type: 'IXP', lat: 25.7617, lng: -80.1918, org: 'Equinix Miami' },
    { id: 'torix', name: 'TORIX Toronto', shortName: 'TORIX YYZ', type: 'IXP', lat: 43.6532, lng: -79.3832, org: 'Toronto Internet Exchange' },
    { id: 'equinix-da', name: 'Equinix Dallas', shortName: 'Equinix DFW', type: 'CDN_POP', lat: 32.7767, lng: -96.7970, org: 'Equinix' },
    { id: 'equinix-sv', name: 'Equinix Silicon Valley', shortName: 'Equinix SJC', type: 'CDN_POP', lat: 37.3382, lng: -121.8863, org: 'Equinix' },
    { id: 'tuckerton-cll', name: 'Tuckerton NJ Cable Landing (TAT-14)', shortName: 'Tuckerton CLS', type: 'CABLE_LANDING', lat: 39.6035, lng: -74.3502, cables: ['TAT-14', 'Yellow/AC-2', 'Apollo'] },
    { id: 'vabeach-cll', name: 'Virginia Beach Cable Landing (MAREA)', shortName: 'VA Beach CLS', type: 'CABLE_LANDING', lat: 36.8529, lng: -75.9780, cables: ['MAREA', 'SAC', 'TGN-Atlantic'] },
    { id: 'mia-cll', name: 'Miami Cable Landing (EllaLink / SAC)', shortName: 'Miami CLS', type: 'CABLE_LANDING', lat: 25.7600, lng: -80.2000, cables: ['EllaLink', 'SAC', 'SEABRAS-1'] },
    { id: 'la-cll', name: 'Los Angeles Cable Landing (Pacific Crossing)', shortName: 'LA CLS', type: 'CABLE_LANDING', lat: 34.0195, lng: -118.4912, cables: ['PC-1', 'SJC', 'Unity', 'TGN-Pacific'] },
    { id: 'van-cll', name: 'Vancouver Cable Landing', shortName: 'Vancouver CLS', type: 'CABLE_LANDING', lat: 49.2827, lng: -123.1207, cables: ['Cascades Express', 'Tata TGN'] },
  ],

  SA: [
    { id: 'ixbr-sp', name: 'IX.br São Paulo', shortName: 'IX.br GRU', type: 'IXP', lat: -23.5505, lng: -46.6333, asn: 'AS26162', org: 'NIC.br' },
    { id: 'ixbr-rio', name: 'IX.br Rio de Janeiro', shortName: 'IX.br GIG', type: 'IXP', lat: -22.9068, lng: -43.1729, asn: 'AS26162', org: 'NIC.br' },
    { id: 'ixparg', name: 'IXP Argentina Buenos Aires', shortName: 'IXP-AR EZE', type: 'IXP', lat: -34.6037, lng: -58.3816, org: 'IXP Argentina' },
    { id: 'nap-chile', name: 'NAP Chile Santiago', shortName: 'NAPChile SCL', type: 'IXP', lat: -33.4489, lng: -70.6693, org: 'NAP Chile' },
    { id: 'fortaleza-cll', name: 'Fortaleza Cable Landing (EllaLink / SEABRAS-1)', shortName: 'Fortaleza CLS', type: 'CABLE_LANDING', lat: -3.7172, lng: -38.5433, cables: ['EllaLink', 'SEABRAS-1', 'MONET'] },
    { id: 'peru-nap', name: 'NAP Peru Lima', shortName: 'NAP Peru LIM', type: 'IXP', lat: -12.0464, lng: -77.0428, org: 'NAP del Peru' },
  ],

  AF: [
    { id: 'ixpn-lag', name: 'IXPN Lagos', shortName: 'IXPN LOS', type: 'IXP', lat: 6.5244, lng: 3.3792, org: 'IXPN Nigeria' },
    { id: 'kixp-nai', name: 'KIXP Nairobi', shortName: 'KIXP NBO', type: 'IXP', lat: -1.2921, lng: 36.8219, org: 'Kenya Internet Exchange Point' },
    { id: 'napafrica-cpt', name: 'NAPAfrica Cape Town', shortName: 'NAPAfrica CPT', type: 'IXP', lat: -33.9249, lng: 18.4241, org: 'NAPAfrica' },
    { id: 'napafrica-jhb', name: 'NAPAfrica Johannesburg', shortName: 'NAPAfrica JHB', type: 'IXP', lat: -26.2041, lng: 28.0473, org: 'NAPAfrica' },
    { id: 'mombasa-cll', name: 'Mombasa Cable Landing (EASSy / SEACOM)', shortName: 'Mombasa CLS', type: 'CABLE_LANDING', lat: -4.0435, lng: 39.6682, cables: ['EASSy', 'SEACOM', 'DARE-1', 'TEAMS'] },
    { id: 'accra-cll', name: 'Accra Cable Landing (ACE / SAT-3)', shortName: 'Accra CLS', type: 'CABLE_LANDING', lat: 5.6037, lng: -0.1870, cables: ['ACE', 'SAT-3/WASC'] },
  ],

  OC: [
    { id: 'ix-au-syd', name: 'IX Australia Sydney', shortName: 'IX.au SYD', type: 'IXP', lat: -33.8688, lng: 151.2093, org: 'IX Australia' },
    { id: 'ix-au-mel', name: 'IX Australia Melbourne', shortName: 'IX.au MEL', type: 'IXP', lat: -37.8136, lng: 144.9631, org: 'IX Australia' },
    { id: 'nzix-akl', name: 'NZIX Auckland', shortName: 'NZIX AKL', type: 'IXP', lat: -36.8509, lng: 174.7645, org: 'NZIX' },
    { id: 'sydney-cll', name: 'Sydney Cable Landing (JGA / SJC2)', shortName: 'Sydney CLS', type: 'CABLE_LANDING', lat: -33.9000, lng: 151.2400, cables: ['JGA', 'SJC2', 'INDIGO-C', 'Hawaiki'] },
    { id: 'perth-cll', name: 'Perth Cable Landing (Indigo West)', shortName: 'Perth CLS', type: 'CABLE_LANDING', lat: -31.9505, lng: 115.8605, cables: ['Indigo West', 'Indigo Central', 'SEAIOCN'] },
  ],
};

// Flat array of all nodes for routing lookups
export const ALL_NODES = Object.values(TOPOLOGY_DB).flat();

// ── Type metadata for HUD display ─────────────────────────────────────────────

export const NODE_TYPE_META = {
  IXP:          { label: 'Internet Exchange Point', color: '#00F5FF', icon: '⬡' },
  CABLE_LANDING:{ label: 'Submarine Cable Landing', color: '#FF6B35', icon: '⬢' },
  CDN_POP:      { label: 'CDN Point of Presence',   color: '#7B61FF', icon: '◈' },
  CARRIER_POC:  { label: 'Carrier Point of Contact', color: '#A3FF70', icon: '◉' },
};

// ── TTL simulation ────────────────────────────────────────────────────────────

const LINUX_DEFAULT_TTL = 64;

// ── Smart hop count by distance ───────────────────────────────────────────────

export const getHopCount = (distKm) => {
  if (distKm < 800)  return 1;
  if (distKm < 2500) return 2;
  if (distKm < 6000) return 3;
  if (distKm < 12000) return 4;
  return 5;
};

// ── Core routing algorithm ────────────────────────────────────────────────────

/**
 * Returns an ordered array of intermediate IXP/cable nodes between origin and dest.
 * Uses a detour-ratio filter to keep only on-path nodes, then enforces minimum
 * spacing to avoid clustering (e.g. 3 Frankfurt nodes for 1 route).
 *
 * @param {Object} origin  - { lat, lng }
 * @param {Object} dest    - { lat, lng }
 * @param {number} count       - desired number of intermediate hops
 * @param {number} offsetIndex - used to force different routes to pick different nodes
 * @returns {Array}            - ordered array of topology nodes
 */
export const getTopologyAwareHops = (origin, dest, count, offsetIndex = 0) => {
  const directDist = calculateDistance(origin.lat, origin.lng, dest.lat, dest.lng);

  // Looser tolerance for very long routes (trans-oceanic) where detour is unavoidable
  const toleranceRatio = directDist > 8000 ? 1.5 : directDist > 4000 ? 1.4 : 1.3;
  const minDistFromEndpoint = Math.max(300, directDist * 0.08);

  // Step 1: Filter candidates that are geographically on the corridor
  let candidates = ALL_NODES.filter(n => {
    const dFromOrigin = calculateDistance(origin.lat, origin.lng, n.lat, n.lng);
    const dFromDest   = calculateDistance(dest.lat, dest.lng, n.lat, n.lng);
    const detour = (dFromOrigin + dFromDest) / directDist;

    return (
      detour < toleranceRatio &&
      dFromOrigin > minDistFromEndpoint &&
      dFromDest   > minDistFromEndpoint
    );
  });

  // Step 2: Fallback — if no candidates, relax constraints significantly
  if (candidates.length < count) {
    candidates = ALL_NODES.filter(n => {
      const dFromOrigin = calculateDistance(origin.lat, origin.lng, n.lat, n.lng);
      const dFromDest   = calculateDistance(dest.lat, dest.lng, n.lat, n.lng);
      return dFromOrigin > 150 && dFromDest > 150;
    });
  }

  // Step 3: Sort by total path length through each candidate (minimize detour)
  candidates.sort((a, b) => {
    const lenA = calculateDistance(origin.lat, origin.lng, a.lat, a.lng)
               + calculateDistance(a.lat, a.lng, dest.lat, dest.lng);
    const lenB = calculateDistance(origin.lat, origin.lng, b.lat, b.lng)
               + calculateDistance(b.lat, b.lng, dest.lat, dest.lng);
    return lenA - lenB;
  });

  // Step 4: Greedily select diverse hops (minimum 500 km between any two selected nodes)
  const MIN_HOP_SPACING_KM = 500;
  const selected = [];
  let skipped = 0;

  for (const candidate of candidates) {
    if (selected.length >= count) break;
    
    // Skip best candidates based on offsetIndex to force path diversity across the 3 options
    if (skipped < offsetIndex * 2) {
      skipped++;
      continue;
    }
    
    const tooClose = selected.some(s =>
      calculateDistance(s.lat, s.lng, candidate.lat, candidate.lng) < MIN_HOP_SPACING_KM
    );
    if (!tooClose) selected.push(candidate);
  }

  // Step 5: Order selected hops from origin → dest by distance from origin
  selected.sort((a, b) =>
    calculateDistance(origin.lat, origin.lng, a.lat, a.lng) -
    calculateDistance(origin.lat, origin.lng, b.lat, b.lng)
  );

  // DIRECTIVE 3: Strict maximum of 3 intermediate hops — keeps the globe readable.
  return selected.slice(0, 3);
};

// ── Per-hop metric enrichment ─────────────────────────────────────────────────

/**
 * Augments each hop with computed latency, TTL, segment distance, and ASN info.
 *
 * @param {Array}  hops     - array of topology nodes
 * @param {Object} origin   - { lat, lng }
 * @param {number} baseLatencyMs - base latency offset for the route type (0 for direct, 40 for VPN, etc.)
 * @returns {Array} - enriched hop objects
 */
export const enrichHopsWithMetrics = (hops, origin, baseLatencyMs = 0) => {
  let cumDist = 0;
  let prev = origin;
  let cumLatency = baseLatencyMs;

  return hops.map((hop, i) => {
    const segDist = calculateDistance(prev.lat, prev.lng, hop.lat, hop.lng);
    cumDist += segDist;
    prev = hop;

    // One-way propagation delay (fiber speed ~200,000 km/s)
    const propMs = (segDist / 200000) * 1000;
    // Per-hop processing jitter (router/switch queuing)
    const jitterMs = 3 + Math.floor(Math.random() * 10);
    cumLatency += propMs + jitterMs;

    return {
      ...hop,
      segmentDistKm: Math.round(segDist),
      cumDistKm:     Math.round(cumDist),
      segPropMs:     Math.round(propMs),
      jitterMs,
      latencyMs:     Math.round(cumLatency),
      ttl:           LINUX_DEFAULT_TTL - (i + 1),
    };
  });
};

// ── Route variant builder ─────────────────────────────────────────────────────

/**
 * Builds 3 route options (Direct Fiber, VPN IPsec, Satellite LEO)
 * from the given origin/dest pair.
 */
export const buildRouteOptions = (origin, dest) => {
  const directDist = calculateDistance(origin.lat, origin.lng, dest.lat, dest.lng);
  const baseHops   = getHopCount(directDist);

  const buildRoute = (id, name, type, hopCountMod, distMult, latencyOffset, color, particleColor, offsetIndex) => {
    // Cap at 3 regardless of route type modifier
    const hopCount = Math.min(3, Math.max(1, baseHops + hopCountMod));
    const hops = getTopologyAwareHops(origin, dest, hopCount, offsetIndex);
    const dist = directDist * distMult;

    // Rough total latency: 2 × one-way propagation (RTT) + per-hop delays
    const propRtt = (dist / 200000) * 2000;
    const hopOverhead = hops.length * 7; // avg 7ms per hop
    const totalLatency = Math.round(propRtt + hopOverhead + latencyOffset);

    return {
      id,
      name,
      type,
      hops: enrichHopsWithMetrics(hops, origin, latencyOffset),
      distanceKm: Math.round(dist),
      latencyMs: totalLatency,
      color,
      particleColor,
      glowColor: color,
    };
  };

  return [
    buildRoute('opt-fiber', 'Direct Fiber',    'Optimal',    0,  1.05, 0,   '#00F5FF', '#00CFFF', 0),
    buildRoute('opt-vpn',   'VPN IPsec',       'Encrypted',  1,  1.70, 40,  '#7B61FF', '#9D8AFF', 1),
    buildRoute('opt-leo',   'Satellite Relay', 'LEO Orbit', -1,  1.02, 120, '#3DFF8F', '#00CC6A', 2),
  ];
};
