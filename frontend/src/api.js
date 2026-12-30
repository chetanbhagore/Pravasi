import planOkMock from '../mocks/plan-ok.json';
import planTooLateMock from '../mocks/plan-too-late.json';
import cardMock from '../mocks/card.json';

const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true';
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

const MOCK_PLACES = [
  { id: 'home', en: 'Home', mr: 'घर' },
  { id: 'station', en: 'Railway Station', mr: 'रेल्वे स्टेशन' },
  { id: 'cidco', en: 'CIDCO Bus Stand', mr: 'सिडको बस स्थानक' },
  { id: 'kranti', en: 'Kranti Chowk', mr: 'क्रांती चौक' },
];

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch {
    const err = new Error('Could not reach the server. Check your connection and try again.');
    err.code = 'NETWORK_ERROR';
    throw err;
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message = data?.error?.message || `Request failed (${response.status}).`;
    const err = new Error(message);
    err.code = data?.error?.code || 'INTERNAL';
    throw err;
  }

  return data;
}

function mockDelay(value) {
  return new Promise((resolve) => {
    setTimeout(() => resolve(structuredClone(value)), 220);
  });
}

function findPlace(id, fallbackId) {
  return MOCK_PLACES.find((p) => p.id === id) || MOCK_PLACES.find((p) => p.id === fallbackId);
}

export async function getPlaces() {
  if (USE_MOCKS) {
    return mockDelay(MOCK_PLACES);
  }
  return request('/api/places');
}

export async function parse(text) {
  if (USE_MOCKS) {
    const trimmed = (text || '').trim();
    if (!trimmed) {
      return mockDelay({
        from: null,
        to: null,
        arriveBy: null,
        lessWalking: false,
        maxFare: null,
        missing: ['from', 'to', 'arriveBy'],
        source: 'fallback',
      });
    }

    const lower = trimmed.toLowerCase();
    let from = null;
    let to = null;

    if (lower.includes('home') || trimmed.includes('घर')) from = 'home';
    else if (lower.includes('cidco') || trimmed.includes('सिडको')) from = 'cidco';

    if (lower.includes('station') || trimmed.includes('स्टेशन')) to = 'station';
    else if (lower.includes('kranti') || trimmed.includes('क्रांती')) to = 'kranti';

    const lessWalking =
      lower.includes('walk') ||
      trimmed.includes('चालता') ||
      trimmed.includes('जास्त चाल');
    const hasTen = lower.includes('10') || trimmed.includes('१०');
    const hasNine = lower.includes('9') || trimmed.includes('९');

    let maxFare = null;
    const fareMatch = lower.match(/(?:under|max|rs|₹)\s*(\d+)/);
    if (fareMatch) {
      maxFare = Number.parseInt(fareMatch[1], 10);
    }

    const result = {
      from,
      to,
      arriveBy: hasTen ? '10:00' : hasNine ? '09:00' : null,
      lessWalking,
      maxFare,
      missing: [],
      source: 'gemini',
    };

    if (!result.from) result.missing.push('from');
    if (!result.to) result.missing.push('to');
    if (!result.arriveBy) result.missing.push('arriveBy');

    return mockDelay(result);
  }

  return request('/api/parse', {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
}

export async function plan(payload) {
  if (USE_MOCKS) {
    const now = payload?.now || '';
    const arriveBy = payload?.arriveBy || '10:00';
    const fromPlace = findPlace(payload?.from, 'home');
    const toPlace = findPlace(payload?.to, 'station');

    if (now && (now >= '09:35' || now >= arriveBy)) {
      const late = structuredClone(planTooLateMock);
      late.from = fromPlace;
      late.to = toPlace;
      late.arriveBy = arriveBy;
      return mockDelay(late);
    }

    if (payload?.lessWalking || (now >= '09:00' && now < '09:35')) {
      const autoPlan = {
        status: payload?.lessWalking ? 'BACKUP_ONLY' : 'TIGHT',
        sample: true,
        checkedAt: '2026-12-30',
        from: fromPlace,
        to: toPlace,
        arriveBy,
        leaveBy: now || '09:05',
        switchAt: null,
        earliestArrival: null,
        main: {
          mode: 'AUTO',
          fareRs: 150,
          steps: [
            {
              type: 'AUTO',
              minutes: 25,
              label: 'ESTIMATE',
              title: { en: `Direct Auto to ${toPlace.en}`, mr: `${toPlace.mr} कडे थेट रिक्षा घ्या` },
              note: { en: 'Pickup at main road (~5 min wait)', mr: 'मुख्य रस्त्यावरून रिक्षा (~५ मिनिटे)' },
            },
          ],
        },
        backup: null,
        warnings: payload?.lessWalking ? ['LESS_WALKING_AUTO'] : ['SHORT_MARGIN'],
      };
      if (payload?.maxFare != null && payload.maxFare < 150) {
        autoPlan.warnings.push('BACKUP_OVER_BUDGET');
      }
      return mockDelay(autoPlan);
    }

    const ok = structuredClone(planOkMock);
    ok.from = fromPlace;
    ok.to = toPlace;
    ok.arriveBy = arriveBy;
    ok.busEtaMin = 12;
    ok.nextBusAt = '08:45';
    if (payload?.maxFare != null && payload.maxFare < 150) {
      ok.warnings = ['BACKUP_OVER_BUDGET'];
    }
    return mockDelay(ok);
  }

  return request('/api/plan', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function card(payload) {
  if (USE_MOCKS) {
    const fromPlace = findPlace(payload?.from, 'home');
    const toPlace = findPlace(payload?.to, 'station');
    const mockCard = structuredClone(cardMock);
    mockCard.title = `${toPlace.mr}ला ${payload?.arriveBy || '१०:००'} पर्यंत पोहोचा`;
    if (fromPlace.id !== 'home') {
      mockCard.lines[0] = `०८:३३ वाजता ${fromPlace.mr} येथून निघा.`;
    }
    return mockDelay(mockCard);
  }

  return request('/api/card', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function ask(question, planContext = null) {
  if (USE_MOCKS) {
    return mockDelay({
      answer: 'Sample mode: Route 36 runs Railway Station ↔ Caves via Bibi Ka Maqbara (~every 38 min).',
      matchedRoutes: ['36'],
      source: 'fallback',
      timetableDate: '2022-08-15',
    });
  }
  return request('/api/ask', {
    method: 'POST',
    body: JSON.stringify({ question, planContext }),
  });
}

export async function getSmartCityRoutes() {
  if (USE_MOCKS) {
    return mockDelay({ checkedAt: '2022-08-15', routes: [] });
  }
  return request('/api/smart-city-routes');
}
