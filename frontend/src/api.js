import mockPlanOk from '../mocks/plan-ok.json';
import mockPlanTooLate from '../mocks/plan-too-late.json';
import mockCard from '../mocks/card.json';

const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true';

const MOCK_PLACES = [
  { id: 'home', en: 'Home', mr: 'घर' },
  { id: 'station', en: 'Railway Station', mr: 'रेल्वे स्टेशन' },
];

async function requestJson(path, options = {}) {
  let response;
  try {
    response = await fetch(path, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch {
    const err = new Error('Could not reach the server. Check that the backend is running and try again.');
    err.code = 'NETWORK';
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
    err.status = response.status;
    throw err;
  }

  return data;
}

export async function getPlaces() {
  if (USE_MOCKS) {
    return MOCK_PLACES;
  }
  return requestJson('/api/places', { method: 'GET' });
}

export async function parse(text) {
  if (USE_MOCKS) {
    const lower = (text || '').toLowerCase();
    const lessWalking =
      lower.includes('walk') ||
      lower.includes('aaji') ||
      lower.includes('चालता') ||
      lower.includes('आजी');
    const budgetMatch = (text || '').match(/(?:₹|rs\.?|रुपये)?\s*(\d{2,5})/i);
    const hasTime = /(?:10|१०)/.test(text || '');
    return {
      from: 'home',
      to: 'station',
      arriveBy: hasTime ? '10:00' : null,
      lessWalking,
      maxFare: budgetMatch && !hasTime ? Number(budgetMatch[1]) : null,
      missing: hasTime ? [] : ['arriveBy'],
      source: 'fallback',
    };
  }
  return requestJson('/api/parse', {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
}

export async function plan(payload) {
  if (USE_MOCKS) {
    if (payload?.now && payload.now >= '09:35') {
      return mockPlanTooLate;
    }
    return mockPlanOk;
  }
  return requestJson('/api/plan', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function card(payload) {
  if (USE_MOCKS) {
    return mockCard;
  }
  return requestJson('/api/card', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
