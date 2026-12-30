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

export function findNearestPlaceId(lat, lng, placesWithCoords) {
  // Known coordinates for our 22 hub stops (used when a user picks any custom live OSM pin)
  const FALLBACK_COORDS = {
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
