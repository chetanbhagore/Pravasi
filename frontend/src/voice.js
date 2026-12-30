export const VOICE_LANGUAGES = [
  { code: 'mr-IN', label: 'मराठी', short: 'MR' },
  { code: 'hi-IN', label: 'हिंदी', short: 'HI' },
  { code: 'en-IN', label: 'English', short: 'EN' },
];

export function isSpeechRecognitionSupported() {
  return typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function isSpeechSynthesisSupported() {
  return typeof window !== 'undefined' && Boolean(window.speechSynthesis);
}

export function createRecognizer({ lang, onResult, onError, onEnd }) {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) return null;

  const rec = new SpeechRec();
  rec.lang = lang || 'mr-IN';
  rec.interimResults = true;
  rec.continuous = false;
  rec.maxAlternatives = 1;

  rec.onresult = (event) => {
    let finalText = '';
    let interimText = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const part = event.results[i][0]?.transcript || '';
      if (event.results[i].isFinal) {
        finalText += part;
      } else {
        interimText += part;
      }
    }
    onResult?.({ finalText: finalText.trim(), interimText: interimText.trim() });
  };

  rec.onerror = (event) => {
    onError?.(event.error || 'unknown');
  };

  rec.onend = () => {
    onEnd?.();
  };

  return rec;
}

export function stopSpeaking() {
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(text, lang = 'mr-IN', onEnd) {
  if (!isSpeechSynthesisSupported() || !text) {
    onEnd?.();
    return false;
  }
  stopSpeaking();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = lang;
  utter.rate = 0.95;

  const voices = window.speechSynthesis.getVoices() || [];
  const exact = voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase());
  const prefix = voices.find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase()));
  if (exact || prefix) {
    utter.voice = exact || prefix;
  }

  utter.onend = () => onEnd?.();
  utter.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utter);
  return true;
}

function matchesAny(text, phrases) {
  return phrases.some((p) => text.includes(p));
}

/**
 * Deterministic zero-AI voice command classifier for operating the web app hands-free.
 * Returns { type: 'command', action } for direct UI actions,
 * or { type: 'trip_query', text } when the user speaks a journey description.
 */
export function classifyVoiceUtterance(rawText) {
  const cleaned = (rawText || '').trim();
  const lower = cleaned.toLowerCase();

  // Ignore long sentences containing destination/time hints — treat them as trip queries
  const wordCount = cleaned.split(/\s+/).filter(Boolean).length;
  const looksLikeTrip =
    /\d/.test(cleaned) ||
    /[०-९]/.test(cleaned) ||
    matchesAny(lower, ['station', 'स्टेशन', 'home', 'घर', 'घरून', 'from ', ' ते ', 'पर्यंत', 'बजे']);

  if (wordCount <= 5 && !looksLikeTrip) {
    if (matchesAny(lower, ['stop listening', 'stop speaking', 'stop', 'थांबा', 'बंद करा', 'रुको', 'चुप'])) {
      return { type: 'command', action: 'stop' };
    }
    if (matchesAny(lower, ['i reached', 'reached', 'पोहोचलो', 'पोहोचले', 'पोहोचल्याचं', 'पहुंच गया', 'पहुंच गई'])) {
      return { type: 'command', action: 'i_reached' };
    }
    if (matchesAny(lower, ['whatsapp', 'व्हॉट्सॲप', 'व्हॉट्सअॅप', 'send card', 'share card', 'पाठवा', 'शेअर', 'भेजो'])) {
      return { type: 'command', action: 'share_whatsapp' };
    }
    if (matchesAny(lower, ['make card', 'create card', 'family card', 'saathi card', 'कार्ड बनवा', 'कार्ड दाखवा', 'कार्ड', 'कार्ड बनाओ'])) {
      return { type: 'command', action: 'make_card' };
    }
    if (matchesAny(lower, ['backup map', 'auto map', 'पर्यायी नकाशा'])) {
      return { type: 'command', action: 'open_backup_maps' };
    }
    if (matchesAny(lower, ['open map', 'google map', 'show map', 'maps', 'नकाशा', 'मैप'])) {
      return { type: 'command', action: 'open_maps' };
    }
    if (matchesAny(lower, ['read aloud', 'read plan', 'read card', 'speak', 'वाचून दाखवा', 'वाच', 'ऐकवा', 'बोल', 'पढ़कर सुनाओ', 'सुनाओ'])) {
      return { type: 'command', action: 'read_aloud' };
    }
    if (matchesAny(lower, ['show plan', 'my plan', 'plan', 'प्रवास ठरवा', 'प्लॅन दाखवा', 'प्लॅन', 'योजना दिखाओ'])) {
      return { type: 'command', action: 'show_plan' };
    }
    if (matchesAny(lower, ['reset', 'clear', 'start over', 'new trip', 'नवीन प्रवास', 'पुन्हा', 'साफ'])) {
      return { type: 'command', action: 'reset' };
    }
    if (matchesAny(lower, ['marathi', 'मराठी'])) {
      return { type: 'command', action: 'lang_mr' };
    }
    if (matchesAny(lower, ['hindi', 'हिंदी'])) {
      return { type: 'command', action: 'lang_hi' };
    }
    if (matchesAny(lower, ['english', 'इंग्रजी', 'इंग्लिश'])) {
      return { type: 'command', action: 'lang_en' };
    }
  }

  return { type: 'trip_query', text: cleaned };
}

export function buildSpokenPlanSummary(plan, lang = 'mr-IN') {
  if (!plan) return '';
  const fromEn = plan.from?.en || 'origin';
  const toEn = plan.to?.en || 'destination';
  const fromMr = plan.from?.mr || fromEn;
  const toMr = plan.to?.mr || toEn;
  const steps = plan.main?.steps || [];

  if (lang === 'en-IN') {
    const header = `Trip from ${fromEn} to ${toEn}, to reach by ${plan.arriveBy}. `;
    if (plan.status === 'TOO_LATE') {
      return `${header}Too late to reach by ${plan.arriveBy}. Earliest estimated arrival by auto is ${plan.earliestArrival}.`;
    }
    if (plan.status === 'OK') {
      const stepSummary = steps
        .map((s, i) => `Step ${i + 1}: ${s.title?.en || s.type} (${s.minutes} min)`)
        .join('. ');
      const switchPart =
        plan.switchAt && plan.backup
          ? ` Stop waiting for the bus at ${plan.switchAt} and take an auto for estimated rupees ${plan.backup.fareRs}.`
          : '';
      return `${header}Leave by ${plan.leaveBy}. ${stepSummary}.${switchPart}${plan.sample ? ' This is sample data.' : ''}`;
    }
    return `${header}Take an auto now. Estimated fare is rupees ${plan.main?.fareRs}.`;
  }

  const headerMr = `${fromMr} पासून ${toMr} पर्यंत, ${plan.arriveBy} वाजेपर्यंत पोहोचण्याचा प्रवास प्लॅन. `;
  if (plan.status === 'TOO_LATE') {
    return `${headerMr}दिलेल्या वेळेत पोहोचणे शक्य नाही. रिक्षाने सर्वात लवकर ${plan.earliestArrival} वाजता पोहोचाल.`;
  }
  if (plan.status === 'OK') {
    const stepSummaryMr = steps
      .map((s, i) => `टप्पा ${i + 1}: ${s.title?.mr || s.title?.en || s.type} (${s.minutes} मिनिटे)`)
      .join('. ');
    const switchMr =
      plan.switchAt && plan.backup
        ? ` ${plan.switchAt} पर्यंत बस आली नाही, तर रिक्षा घ्या — अंदाजे भाडे ${plan.backup.fareRs} रुपये.`
        : '';
    return `${headerMr}${plan.leaveBy} वाजता निघा. ${stepSummaryMr}.${switchMr}${plan.sample ? ' ही नमुना माहिती आहे.' : ''}`;
  }
  return `${headerMr}आत्ताच रिक्षा घ्या. अंदाजे भाडे ${plan.main?.fareRs} रुपये.`;
}

export function buildSpokenCardSummary(card) {
  if (!card) return '';
  const parts = [card.title, ...(card.lines || [])];
  if (card.switchLine) parts.push(card.switchLine);
  if (card.sampleNote) parts.push(card.sampleNote);
  return parts.join(' ');
}
