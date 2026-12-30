// Real-time place search via OpenStreetMap Nominatim (free, zero API key).
// Scoped to Chhatrapati Sambhajinagar bounding box.

const VIEWBOX = '75.15,19.96,75.48,19.77'; // left,top,right,bottom

export async function searchLivePlaces(query, signal) {
  const q = (query || '').trim();
  if (q.length < 3) return [];

  const url =
    'https://nominatim.openstreetmap.org/search?format=json&addressdetails=0&limit=5' +
    `&countrycodes=in&viewbox=${VIEWBOX}&bounded=1` +
    `&q=${encodeURIComponent(`${q}, Chhatrapati Sambhajinagar`)}`;

  const resp = await fetch(url, {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!resp.ok) return [];
  const data = await resp.json();
  if (!Array.isArray(data)) return [];

  return data.map((item) => ({
    id: `osm:${item.place_id}`,
    name: item.name || item.display_name.split(',')[0],
    subtitle: item.display_name.split(',').slice(1, 3).join(',').trim() || 'Chhatrapati Sambhajinagar',
    lat: Number.parseFloat(item.lat),
    lng: Number.parseFloat(item.lon),
    source: 'nominatim',
  }));
}

export const FALLBACK_COORDS = {
  home: [19.8679, 75.3274],
  station: [19.8598, 75.3114],
  cbs: [19.8809, 75.3168],
  cidco: [19.8747, 75.3669],
  kranti: [19.8732, 75.3286],
  mit: [19.8507, 75.3232],
  airport: [19.8628, 75.3981],
  prozone: [19.8767, 75.3722],
  bibi: [19.9013, 75.3202],
  bamu: [19.905, 75.3121],
  mgm: [19.8778, 75.3519],
  ghati: [19.889, 75.322],
  paithan_gate: [19.8808, 75.3292],
  waluj: [19.8317, 75.2186],
  seven_hills: [19.8753, 75.3519],
  tv_center: [19.9028, 75.3522],
  gulmandi: [19.885, 75.3317],
  nirala_bazar: [19.8784, 75.3262],
  mondha_naka: [19.8796, 75.3377],
  sutgirni: [19.859, 75.3462],
  chikalthana: [19.884, 75.3806],
  osmanpura: [19.8679, 75.3274],
};

export function findNearestPlaceId(lat, lng, placesWithCoords) {
  // Known coordinates for our 22 hub stops (used when a user picks any custom live OSM pin)

  let bestId = 'kranti';
  let bestDist = Infinity;
  const list = placesWithCoords?.length ? placesWithCoords : Object.keys(FALLBACK_COORDS).map((id) => ({ id }));
  for (const p of list) {
    const coords = FALLBACK_COORDS[p.id];
    if (!coords) continue;
    const d = (coords[0] - lat) ** 2 + (coords[1] - lng) ** 2;
    if (d < bestDist) {
      bestDist = d;
      bestId = p.id;
    }
  }
  return bestId;
}

const ERRAND_SYNONYMS = {
  cake: ['bakery', 'pastry'],
  केक: ['bakery', 'pastry'],
  bakery: ['bakery', 'pastry'],
  pastry: ['bakery', 'pastry'],
  food: ['restaurant', 'cafe', 'fast_food'],
  eat: ['restaurant', 'cafe', 'fast_food'],
  lunch: ['restaurant', 'fast_food'],
  dinner: ['restaurant', 'fast_food'],
  breakfast: ['cafe', 'restaurant'],
  snacks: ['cafe', 'fast_food'],
  restaurant: ['restaurant'],
  जेवण: ['restaurant', 'fast_food'],
  नाश्ता: ['cafe', 'restaurant'],
  sweet: ['bakery', 'confectionery'],
  mithai: ['bakery', 'confectionery'],
  medicine: ['pharmacy'],
  pharmacy: ['pharmacy'],
  chemist: ['pharmacy'],
  औषध: ['pharmacy'],
  medical: ['pharmacy'],
  hospital: ['hospital', 'clinic'],
  clinic: ['clinic', 'hospital'],
  atm: ['atm'],
  cash: ['atm'],
  bank: ['bank', 'atm'],
  tea: ['cafe'],
  coffee: ['cafe'],
  चहा: ['cafe'],
  cafe: ['cafe'],
  grocery: ['supermarket', 'grocery'],
  kirana: ['supermarket', 'grocery'],
  supermarket: ['supermarket'],
  flowers: ['florist'],
  flower: ['florist'],
  petrol: ['fuel'],
  fuel: ['fuel'],
};

const FILLER_WORDS_RE =
  /\b(i|want|to|need|buy|purchase|get|find|stop|at|near|on|the|way|for|a|an|some|me|please)\b/gi;

function resolveErrandTerms(raw) {
  const lower = raw.toLowerCase();
  for (const [kw, terms] of Object.entries(ERRAND_SYNONYMS)) {
    if (lower.includes(kw)) {
      return terms;
    }
  }
  const cleaned = raw.replace(FILLER_WORDS_RE, ' ').replace(/\s+/g, ' ').trim();
  return [cleaned || raw];
}

function sqDist(aLat, aLng, bLat, bLng) {
  return (aLat - bLat) ** 2 + (aLng - bLng) ** 2;
}

async function fetchNominatim(query, box, signal, limit = 6) {
  const url =
    `https://nominatim.openstreetmap.org/search?format=json&addressdetails=0&limit=${limit}` +
    `&countrycodes=in&viewbox=${box}&bounded=1` +
    `&q=${encodeURIComponent(query)}`;
  const resp = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!resp.ok) return [];
  const data = await resp.json();
  return Array.isArray(data) ? data : [];
}

/**
 * Search real shops / POIs along the route corridor using free OpenStreetMap Nominatim.
 * Works for generic needs ("cake", "pharmacy", "ATM") or specific shop names ("Monginis").
 */
export async function searchAlongRoute(needText, originPt, destPt, signal, focusAreaPt = null) {
  const raw = (needText || '').trim();
  if (raw.length < 2) return [];

  const terms = resolveErrandTerms(raw);

  const pad = focusAreaPt ? 0.012 : 0.015;
  const anchorA = focusAreaPt || originPt;
  const anchorB = focusAreaPt || destPt;
  const minLat = Math.min(anchorA[0], anchorB[0]) - pad;
  const maxLat = Math.max(anchorA[0], anchorB[0]) + pad;
  const minLng = Math.min(anchorA[1], anchorB[1]) - pad;
  const maxLng = Math.max(anchorA[1], anchorB[1]) + pad;
  const box = `${minLng.toFixed(4)},${maxLat.toFixed(4)},${maxLng.toFixed(4)},${minLat.toFixed(4)}`;

  const seen = new Set();
  const collected = [];
  const collect = (items) => {
    for (const item of items) {
      if (seen.has(item.place_id)) continue;
      seen.add(item.place_id);
      collected.push(item);
    }
  };

  for (const term of terms) {
    collect(await fetchNominatim(term, box, signal, 6));
  }

  // Fallback to wider city viewbox if narrow corridor had 0 hits
  if (collected.length === 0) {
    for (const term of terms) {
      collect(await fetchNominatim(term, VIEWBOX, signal, 6));
    }
  }

  const midLat = focusAreaPt ? focusAreaPt[0] : (originPt[0] + destPt[0]) / 2;
  const midLng = focusAreaPt ? focusAreaPt[1] : (originPt[1] + destPt[1]) / 2;

  return collected
    .map((item) => {
      const lat = Number.parseFloat(item.lat);
      const lng = Number.parseFloat(item.lon);
      const parts = (item.display_name || '').split(',').map((s) => s.trim()).filter(Boolean);
      const fallbackType = item.type ? item.type.charAt(0).toUpperCase() + item.type.slice(1) : 'Shop';
      const name = item.name || (parts[0] ? `${fallbackType} · ${parts[0]}` : fallbackType);
      const subtitle = parts.slice(1, 3).join(', ') || 'Chhatrapati Sambhajinagar';
      return {
        id: `poi:${item.place_id}`,
        name,
        subtitle,
        lat,
        lng,
        score: sqDist(lat, lng, midLat, midLng),
      };
    })
    .sort((a, b) => a.score - b.score)
    .slice(0, 4);
}
