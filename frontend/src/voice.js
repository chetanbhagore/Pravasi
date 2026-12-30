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

export function createRecognizer({ lang, continuous = false, onResult, onError, onEnd }) {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) return null;

  const rec = new SpeechRec();
  rec.lang = lang || 'mr-IN';
  rec.interimResults = true;
  rec.continuous = continuous;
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

export function hasVoiceForLang(lang = 'mr-IN') {
  if (!isSpeechSynthesisSupported()) return false;
  const voices = window.speechSynthesis.getVoices() || [];
  if (voices.length === 0) return true; // Voices not loaded yet; let browser try requested lang
  const code = lang.slice(0, 2).toLowerCase();
  return voices.some((v) => v.lang.toLowerCase().startsWith(code));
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
  const totalMin = steps.reduce((sum, s) => sum + (s.minutes || 0), 0);
  const mainFare = plan.main?.fareRs;
  const backupFare = plan.backup?.fareRs;
  const backupMin = plan.backup ? (plan.backup.findMin || 0) + (plan.backup.rideMin || 0) : null;
  const refFare = backupFare || mainFare || 0;
  const cabLow = Math.round((refFare * 1.25) / 10) * 10;
  const cabHigh = Math.round((refFare * 1.55) / 10) * 10;

  if (lang === 'en-IN') {
    const header = `Going from ${fromEn} to ${toEn}, target arrival ${plan.arriveBy}. `;
    if (plan.status === 'TOO_LATE') {
      return `${header}You should choose Direct Auto because the bus will be too late for ${plan.arriveBy}. Direct Auto costs about ${refFare} rupees and reaches earliest by ${plan.earliestArrival}. Cab sample range is ${cabLow} to ${cabHigh} rupees.`;
    }
    if (plan.status === 'OK') {
      const how = steps.map((s) => `${s.title?.en || s.type} (${s.minutes} min)`).join(', then ');
      const choice = `What you should choose: Walk plus Bus is cheapest at ${mainFare} rupees taking ${totalMin} minutes. `;
      const alts = backupFare
        ? `If you want faster travel, Direct Auto is ${backupFare} rupees in ${backupMin} minutes, and Cab sample range is ${cabLow} to ${cabHigh} rupees. `
        : '';
      const cutoff =
        plan.switchAt && backupFare
          ? `Leave by ${plan.leaveBy}. Stop waiting for the bus at ${plan.switchAt} and switch to an auto. `
          : `Leave by ${plan.leaveBy}. `;
      return `${header}${choice}${alts}${cutoff}Step-by-step plan: ${how}.`;
    }
    return `${header}You should choose Direct Auto now. Estimated fare is ${mainFare} rupees taking ${totalMin || 25} minutes, and Cab sample range is ${cabLow} to ${cabHigh} rupees.`;
  }

  const headerMr = `${fromMr} पासून ${toMr} पर्यंत, ${plan.arriveBy} वाजेपर्यंत पोहोचायचे आहे. `;
  if (plan.status === 'TOO_LATE') {
    return `${headerMr}तुम्ही थेट रिक्षा निवडा कारण बसने वेळेत पोहोचणे शक्य नाही. रिक्षाचे अंदाजे भाडे ${refFare} रुपये, सर्वात लवकर ${plan.earliestArrival} वाजता पोहोचाल. कॅबचा नमुना अंदाज ${cabLow} ते ${cabHigh} रुपये.`;
  }
  if (plan.status === 'OK') {
    const howMr = steps
      .map((s) => `${s.title?.mr || s.title?.en || s.type} (${s.minutes} मिनिटे)`)
      .join(', नंतर ');
    const choiceMr = `तुम्ही काय निवडावे: चालणे आणि बस सर्वात स्वस्त पर्याय आहे — भाडे ${mainFare} रुपये आणि एकूण वेळ ${totalMin} मिनिटे. `;
    const altsMr = backupFare
      ? `जलद पोहोचायचे असल्यास थेट रिक्षा ${backupFare} रुपये (${backupMin} मिनिटे), आणि कॅबचा नमुना अंदाज ${cabLow} ते ${cabHigh} रुपये आहे. `
      : '';
    const cutoffMr =
      plan.switchAt && backupFare
        ? `${plan.leaveBy} वाजता निघा. ${plan.switchAt} पर्यंत बस आली नाही तर रिक्षा घ्या. `
        : `${plan.leaveBy} वाजता निघा. `;
    return `${headerMr}${choiceMr}${altsMr}${cutoffMr}मार्ग: ${howMr}.`;
  }
  return `${headerMr}तुम्ही आत्ता थेट रिक्षा निवडा — अंदाजे भाडे ${mainFare} रुपये, एकूण वेळ ${totalMin || 25} मिनिटे. कॅब अंदाज ${cabLow} ते ${cabHigh} रुपये.`;
}

export function matchWakeWord(rawText) {
  const cleaned = (rawText || '').trim();
  const wakeRe = /(?:hey|hi|ok|hello|a|हे|ओके)?\s*(?:chalak|chaalak|charlie|chalk|चालक|चालाक)\b[,.:!]?\s*(.*)$/i;
  const match = cleaned.match(wakeRe);
  if (!match) return { matched: false, remainder: '' };
  return { matched: true, remainder: (match[1] || '').trim() };
}

export function isScreenQuestion(rawText) {
  const t = (rawText || '').trim().toLowerCase();
  if (!t) return false;
  if (t.includes('?')) return true;
  return [
    'what ',
    'which ',
    'when ',
    'how ',
    'price',
    'fare',
    'cost',
    'bus',
    'route',
    'screen',
    'explain',
    'tell me',
    'should i',
    'wheelchair',
    'auto',
    'switch',
    'stop waiting',
    'काय',
    'कोणती',
    'किती',
    'कधी',
    'सांगा',
    'समजावून',
    'भाडे',
    'बस',
    'कौन',
    'कब',
    'कितना',
    'बताओ',
  ].some((kw) => t.includes(kw));
}

export function buildSpokenCardSummary(card) {
  if (!card) return '';
  const parts = [card.title, ...(card.lines || [])];
  if (card.switchLine) parts.push(card.switchLine);
  if (card.sampleNote) parts.push(card.sampleNote);
  return parts.join(' ');
}
