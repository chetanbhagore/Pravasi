import React, { useCallback, useEffect, useRef, useState } from 'react';
import { card as fetchCard, getPlaces, parse as parseTrip, plan as fetchPlan } from './api.js';
import CardView from './components/CardView.jsx';
import ResultView from './components/ResultView.jsx';
import VoiceBar from './components/VoiceBar.jsx';
import {
  buildReachedUrl,
  buildWhatsAppShareUrl,
  decodeCardFromHash,
  SAMPLE_PROMPTS,
} from './copy.js';
import {
  buildSpokenCardSummary,
  buildSpokenPlanSummary,
  classifyVoiceUtterance,
  createRecognizer,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakText,
  stopSpeaking,
} from './voice.js';

const MAX_CHARS = 300;
const INITIAL_FORM = {
  from: 'home',
  to: 'station',
  arriveBy: '10:00',
  now: '08:00',
  lessWalking: false,
  maxFare: '',
};

function StandaloneCardPage() {
  const [{ card: cardData }] = useState(() => decodeCardFromHash(window.location.hash));
  const [lang, setLang] = useState('mr-IN');
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [statusKind, setStatusKind] = useState('info');
  const recognizerRef = useRef(null);

  const sttSupported = isSpeechRecognitionSupported();
  const ttsSupported = isSpeechSynthesisSupported();

  const handleReadAloud = useCallback(() => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    if (!cardData) return;
    setSpeaking(true);
    speakText(buildSpokenCardSummary(cardData), lang, () => setSpeaking(false));
  }, [cardData, lang, speaking]);

  const handleVoiceCommand = useCallback(
    (spoken) => {
      const classified = classifyVoiceUtterance(spoken);
      if (classified.type === 'command') {
        if (classified.action === 'stop') {
          stopSpeaking();
          setSpeaking(false);
          setStatusText('थांबलो.');
        } else if (classified.action === 'read_aloud') {
          handleReadAloud();
        } else if (classified.action === 'i_reached') {
          window.open(buildReachedUrl(), '_blank', 'noreferrer');
          setStatusText('WhatsApp उघडत आहे — पाठवण्यासाठी Send दाबा.');
        } else if (classified.action === 'lang_mr') {
          setLang('mr-IN');
        } else if (classified.action === 'lang_hi') {
          setLang('hi-IN');
        } else if (classified.action === 'lang_en') {
          setLang('en-IN');
        } else {
          setStatusText(`ऐकलं: "${spoken}"`);
        }
      } else {
        setStatusText(`ऐकलं: "${spoken}"`);
      }
    },
    [handleReadAloud]
  );

  const handleToggleListen = useCallback(() => {
    if (listening) {
      recognizerRef.current?.stop();
      setListening(false);
      return;
    }
    stopSpeaking();
    setSpeaking(false);
    setStatusKind('info');
    setStatusText('ऐकत आहे… बोला ("वाचून दाखवा" किंवा "पोहोचलो")');
    const rec = createRecognizer({
      lang,
      onResult: ({ finalText, interimText }) => {
        if (interimText) setStatusText(`ऐकत आहे: "${interimText}"`);
        if (finalText) {
          setStatusText(`ओळखलं: "${finalText}"`);
          handleVoiceCommand(finalText);
        }
      },
      onError: (code) => {
        setStatusKind('error');
        setStatusText(
          code === 'not-allowed'
            ? 'Microphone permission blocked. Allow mic access in browser settings.'
            : `Voice error (${code}). Try again or tap a button.`
        );
        setListening(false);
      },
      onEnd: () => setListening(false),
    });
    if (!rec) return;
    recognizerRef.current = rec;
    setListening(true);
    rec.start();
  }, [handleVoiceCommand, lang, listening]);

  useEffect(() => () => {
    recognizerRef.current?.stop();
    stopSpeaking();
  }, []);

  return (
    <main className="app-shell">
      <header className="topbar no-print">
        <div className="brand">
          <span className="brand-mr">नक्की पोहोचा</span>
          <span className="brand-en">Saathi Card</span>
        </div>
        <a className="badge-sample" href="/" style={{ textDecoration: 'none' }}>
          New trip
        </a>
      </header>

      {cardData && (
        <VoiceBar
          supported={sttSupported}
          ttsSupported={ttsSupported}
          lang={lang}
          onLangChange={setLang}
          listening={listening}
          speaking={speaking}
          statusText={statusText}
          statusKind={statusKind}
          onToggleListen={handleToggleListen}
          onReadAloud={handleReadAloud}
          canReadAloud={Boolean(cardData)}
          readLabel="कार्ड ऐका"
          compact
        />
      )}

      <CardView
        cardData={cardData}
        standalone
        onReadAloud={handleReadAloud}
        speaking={speaking}
        ttsSupported={ttsSupported}
      />
    </main>
  );
}

export default function App() {
  const isCardRoute = window.location.pathname === '/card';
  if (isCardRoute) {
    return <StandaloneCardPage />;
  }
  return <PlannerApp />;
}

function PlannerApp() {
  const [places, setPlaces] = useState([
    { id: 'home', en: 'Home', mr: 'घर' },
    { id: 'station', en: 'Railway Station', mr: 'रेल्वे स्टेशन' },
  ]);
  const [queryText, setQueryText] = useState('');
  const [form, setForm] = useState(INITIAL_FORM);
  const [missingFields, setMissingFields] = useState([]);
  const [parseNote, setParseNote] = useState('');

  const [parseLoading, setParseLoading] = useState(false);
  const [planLoading, setPlanLoading] = useState(false);
  const [cardLoading, setCardLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [lastAction, setLastAction] = useState(null);

  const [planData, setPlanData] = useState(null);
  const [cardData, setCardData] = useState(null);
  const [showCardPreview, setShowCardPreview] = useState(false);

  const [voiceLang, setVoiceLang] = useState('mr-IN');
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('');
  const [voiceStatusKind, setVoiceStatusKind] = useState('info');

  const recognizerRef = useRef(null);
  const resultRef = useRef(null);
  const cardRef = useRef(null);

  const sttSupported = isSpeechRecognitionSupported();
  const ttsSupported = isSpeechSynthesisSupported();

  useEffect(() => {
    let active = true;
    getPlaces()
      .then((list) => {
        if (active && Array.isArray(list) && list.length > 0) {
          setPlaces(list);
        }
      })
      .catch(() => {
        // Keep default placeholders; user gets clear retry error on submit
      });
    return () => {
      active = false;
      recognizerRef.current?.stop();
      stopSpeaking();
    };
  }, []);

  const buildPayload = useCallback(() => {
    const trimmedFare = String(form.maxFare ?? '').trim();
    const maxFareVal = trimmedFare === '' ? null : Number.parseInt(trimmedFare, 10);
    return {
      from: form.from,
      to: form.to,
      arriveBy: form.arriveBy,
      now: form.now && form.now.trim() ? form.now.trim() : null,
      lessWalking: Boolean(form.lessWalking),
      maxFare: Number.isFinite(maxFareVal) ? maxFareVal : null,
    };
  }, [form]);

  const handleParse = useCallback(
    async (textOverride, { fromVoice = false } = {}) => {
      const targetText = (textOverride ?? queryText).trim();
      if (!targetText) {
        setErrorMsg('Please enter or speak your trip request first.');
        return;
      }
      if (targetText.length > MAX_CHARS) {
        setErrorMsg(`Please keep the request under ${MAX_CHARS} characters.`);
        return;
      }
      setErrorMsg('');
      setLastAction('parse');
      setParseLoading(true);
      setParseNote('');
      try {
        const res = await parseTrip(targetText);
        setForm((prev) => ({
          ...prev,
          from: res.from ?? '',
          to: res.to ?? '',
          arriveBy: res.arriveBy ?? '',
          lessWalking: Boolean(res.lessWalking),
          maxFare: res.maxFare !== null && res.maxFare !== undefined ? String(res.maxFare) : '',
        }));
        const missing = Array.isArray(res.missing) ? res.missing : [];
        setMissingFields(missing);
        const sourceLabel = res.source === 'gemini' ? 'Gemini AI' : 'Keyword fallback';
        setParseNote(
          missing.length > 0
            ? `Filled via ${sourceLabel}. Please complete the highlighted field(s) before showing your plan.`
            : `Details filled via ${sourceLabel}. Review below and press "Show my plan".`
        );
        if (fromVoice) {
          const spokenConfirm =
            missing.length > 0
              ? 'काही माहिती अपूर्ण आहे. कृपया फॉर्म तपासा.'
              : 'माहिती भरली आहे. आता प्लॅन दाखवा म्हणा किंवा बटण दाबा.';
          setSpeaking(true);
          speakText(spokenConfirm, voiceLang, () => setSpeaking(false));
        }
      } catch (err) {
        setErrorMsg(err.message || 'Could not understand the request. You can fill the form below.');
      } finally {
        setParseLoading(false);
      }
    },
    [queryText, voiceLang]
  );

  const handlePlan = useCallback(async () => {
    const missing = [];
    if (!form.from) missing.push('from');
    if (!form.to) missing.push('to');
    if (!form.arriveBy) missing.push('arriveBy');
    if (missing.length > 0) {
      setMissingFields(missing);
      setErrorMsg('Please fill the highlighted required fields.');
      return;
    }

    setErrorMsg('');
    setMissingFields([]);
    setLastAction('plan');
    setPlanLoading(true);
    setShowCardPreview(false);
    setCardData(null);
    try {
      const res = await fetchPlan(buildPayload());
      setPlanData(res);
      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } catch (err) {
      setErrorMsg(err.message || 'Could not calculate the plan. Please try again.');
    } finally {
      setPlanLoading(false);
    }
  }, [buildPayload, form.arriveBy, form.from, form.to]);

  const handleMakeCard = useCallback(async () => {
    setErrorMsg('');
    setLastAction('card');
    setCardLoading(true);
    try {
      const res = await fetchCard(buildPayload());
      setCardData(res);
      setShowCardPreview(true);
      setTimeout(() => {
        cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } catch (err) {
      setErrorMsg(err.message || 'Could not create the Marathi card. Please try again.');
    } finally {
      setCardLoading(false);
    }
  }, [buildPayload]);

  const handleReadAloud = useCallback(() => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const textToSpeak = showCardPreview && cardData
      ? buildSpokenCardSummary(cardData)
      : buildSpokenPlanSummary(planData, voiceLang);
    if (!textToSpeak) return;
    setSpeaking(true);
    speakText(textToSpeak, voiceLang, () => setSpeaking(false));
  }, [cardData, planData, showCardPreview, speaking, voiceLang]);

  const handleReset = useCallback(() => {
    stopSpeaking();
    setSpeaking(false);
    setQueryText('');
    setForm(INITIAL_FORM);
    setMissingFields([]);
    setParseNote('');
    setErrorMsg('');
    setPlanData(null);
    setCardData(null);
    setShowCardPreview(false);
    setVoiceStatus('Cleared. Speak or type a new trip.');
  }, []);

  const handleVoiceUtterance = useCallback(
    (spoken) => {
      const result = classifyVoiceUtterance(spoken);
      if (result.type === 'command') {
        switch (result.action) {
          case 'stop':
            stopSpeaking();
            setSpeaking(false);
            setVoiceStatus('Stopped.');
            return;
          case 'show_plan':
            setVoiceStatus('Running your journey plan…');
            handlePlan();
            return;
          case 'make_card':
            if (planData) {
              setVoiceStatus('Creating Marathi family card…');
              handleMakeCard();
            } else {
              setVoiceStatus('First show a plan, then say "Make card".');
            }
            return;
          case 'read_aloud':
            handleReadAloud();
            return;
          case 'open_maps':
            if (planData?.map?.googleMapsUrl) {
              window.open(planData.map.googleMapsUrl, '_blank', 'noreferrer');
              setVoiceStatus('Opening route in Google Maps…');
            } else {
              setVoiceStatus('No Google Maps link available yet.');
            }
            return;
          case 'open_backup_maps':
            if (planData?.map?.backupMapsUrl) {
              window.open(planData.map.backupMapsUrl, '_blank', 'noreferrer');
              setVoiceStatus('Opening backup auto route in Google Maps…');
            } else {
              setVoiceStatus('No backup map link for this plan.');
            }
            return;
          case 'share_whatsapp':
            if (cardData) {
              window.open(buildWhatsAppShareUrl(cardData), '_blank', 'noreferrer');
              setVoiceStatus('Opening WhatsApp with your card ready to send.');
            } else {
              setVoiceStatus('Create the card first, then say "WhatsApp".');
            }
            return;
          case 'reset':
            handleReset();
            return;
          case 'lang_mr':
            setVoiceLang('mr-IN');
            setVoiceStatus('Voice language set to Marathi.');
            return;
          case 'lang_hi':
            setVoiceLang('hi-IN');
            setVoiceStatus('Voice language set to Hindi.');
            return;
          case 'lang_en':
            setVoiceLang('en-IN');
            setVoiceStatus('Voice language set to English.');
            return;
          default:
            break;
        }
      }

      setQueryText(result.text.slice(0, MAX_CHARS));
      setVoiceStatus(`Heard: "${result.text}" — filling form…`);
      handleParse(result.text.slice(0, MAX_CHARS), { fromVoice: true });
    },
    [cardData, handleMakeCard, handleParse, handlePlan, handleReadAloud, handleReset, planData]
  );

  const handleToggleListen = useCallback(() => {
    if (listening) {
      recognizerRef.current?.stop();
      setListening(false);
      setVoiceStatus('Stopped listening.');
      return;
    }
    stopSpeaking();
    setSpeaking(false);
    setVoiceStatusKind('info');
    setVoiceStatus('Listening… speak your trip or say "Show plan".');

    const rec = createRecognizer({
      lang: voiceLang,
      onResult: ({ finalText, interimText }) => {
        if (interimText) {
          setVoiceStatus(`Listening: "${interimText}"`);
        }
        if (finalText) {
          setVoiceStatus(`Heard: "${finalText}"`);
          handleVoiceUtterance(finalText);
        }
      },
      onError: (code) => {
        setVoiceStatusKind('error');
        setVoiceStatus(
          code === 'not-allowed'
            ? 'Microphone permission was blocked. Allow microphone access and try again.'
            : code === 'no-speech'
              ? 'No speech detected. Tap again and speak closer to the mic.'
              : `Voice error (${code}). You can type or tap a sample chip instead.`
        );
        setListening(false);
      },
      onEnd: () => {
        setListening(false);
      },
    });
    if (!rec) return;
    recognizerRef.current = rec;
    setListening(true);
    rec.start();
  }, [handleVoiceUtterance, listening, voiceLang]);

  const handleRetry = () => {
    if (lastAction === 'parse') handleParse();
    else if (lastAction === 'card') handleMakeCard();
    else handlePlan();
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mr">नक्की पोहोचा</span>
          <span className="brand-en">Unified Mobility · Reach for Sure</span>
        </div>
        <span className="badge-sample">Chhatrapati Sambhajinagar</span>
      </header>

      <h1 className="hero-title">तुमचा प्रवास ठरवा. पर्याय आधीच तयार ठेवा.</h1>
      <p className="hero-sub">
        Plan a trip for yourself or someone at home. We show when to stop waiting for the bus and what to take instead.
      </p>

      <VoiceBar
        supported={sttSupported}
        ttsSupported={ttsSupported}
        lang={voiceLang}
        onLangChange={setVoiceLang}
        listening={listening}
        speaking={speaking}
        statusText={voiceStatus}
        statusKind={voiceStatusKind}
        onToggleListen={handleToggleListen}
        onReadAloud={handleReadAloud}
        canReadAloud={Boolean(planData || cardData)}
        readLabel={showCardPreview ? 'कार्ड ऐका' : 'प्लॅन ऐका'}
      />

      <section className="panel" aria-label="Plain-language journey request">
        <label htmlFor="trip-query" className="field-label">
          तुमचा प्रवास लिहा किंवा बोला (Marathi, Hindi or English)
        </label>
        <textarea
          id="trip-query"
          className="textarea"
          maxLength={MAX_CHARS}
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder="उदा. आईला १० पर्यंत घरून स्टेशनला जायचं आहे, जास्त चालता येत नाही"
        />
        <div className="char-row">
          <span>Sample phrases (1 tap):</span>
          <span>
            {queryText.length}/{MAX_CHARS}
          </span>
        </div>

        <div className="chips">
          {SAMPLE_PROMPTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              className="chip"
              onClick={() => {
                setQueryText(sample.text);
                setErrorMsg('');
              }}
            >
              {sample.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => handleParse()}
          disabled={parseLoading}
        >
          {parseLoading ? 'Reading your request…' : 'Fill details · माहिती भरा'}
        </button>

        {parseNote && (
          <p className="small-note" role="status">
            {parseNote}
          </p>
        )}
      </section>

      <section className="panel" aria-label="Trip details form">
        <h2 className="panel-heading">Check details · माहिती तपासा</h2>

        <div className="form-grid two-col">
          <div className={missingFields.includes('from') ? 'field-missing' : ''}>
            <label htmlFor="from-select" className="field-label">
              From · कुठून
            </label>
            <select
              id="from-select"
              className="select"
              value={form.from}
              onChange={(e) => setForm((p) => ({ ...p, from: e.target.value }))}
            >
              <option value="">Choose place…</option>
              {places.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.mr} ({p.en})
                </option>
              ))}
            </select>
            {missingFields.includes('from') && (
              <span className="missing-hint">Please choose a starting place.</span>
            )}
          </div>

          <div className={missingFields.includes('to') ? 'field-missing' : ''}>
            <label htmlFor="to-select" className="field-label">
              To · कुठे
            </label>
            <select
              id="to-select"
              className="select"
              value={form.to}
              onChange={(e) => setForm((p) => ({ ...p, to: e.target.value }))}
            >
              <option value="">Choose place…</option>
              {places.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.mr} ({p.en})
                </option>
              ))}
            </select>
            {missingFields.includes('to') && (
              <span className="missing-hint">Please choose a destination.</span>
            )}
          </div>

          <div className={missingFields.includes('arriveBy') ? 'field-missing' : ''}>
            <label htmlFor="arrive-by" className="field-label">
              Arrive by · पोहोचायची वेळ
            </label>
            <input
              id="arrive-by"
              type="time"
              className="input"
              value={form.arriveBy}
              onChange={(e) => setForm((p) => ({ ...p, arriveBy: e.target.value }))}
            />
            {missingFields.includes('arriveBy') && (
              <span className="missing-hint">Please enter your arrival deadline.</span>
            )}
          </div>

          <div>
            <label htmlFor="max-fare" className="field-label">
              Max fare ₹ (optional)
            </label>
            <input
              id="max-fare"
              type="number"
              min="0"
              inputMode="numeric"
              className="input"
              placeholder="e.g. 150"
              value={form.maxFare}
              onChange={(e) => setForm((p) => ({ ...p, maxFare: e.target.value }))}
            />
          </div>

          <div>
            <label htmlFor="demo-now" className="field-label">
              Demo time (optional)
            </label>
            <input
              id="demo-now"
              type="time"
              className="input"
              value={form.now}
              onChange={(e) => setForm((p) => ({ ...p, now: e.target.value }))}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <label className="checkbox-row" style={{ width: '100%' }}>
              <input
                type="checkbox"
                checked={form.lessWalking}
                onChange={(e) => setForm((p) => ({ ...p, lessWalking: e.target.checked }))}
              />
              <span>Less walking · जास्त चालता येत नाही</span>
            </label>
          </div>
        </div>

        <div className="btn-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handlePlan}
            disabled={planLoading}
          >
            {planLoading ? 'Checking plan…' : 'Show my plan · माझा प्रवास ठरवा'}
          </button>
        </div>

        <p className="small-note">
          Uncertain details are always labelled TIMETABLE, ESTIMATE or UNKNOWN with the checked date.
        </p>
      </section>

      {errorMsg && (
        <div className="error-box" role="alert">
          <div>{errorMsg}</div>
          <div style={{ marginTop: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={handleRetry}>
              Try again · पुन्हा प्रयत्न करा
            </button>
          </div>
        </div>
      )}

      {planData && (
        <div ref={resultRef}>
          <ResultView
            planData={planData}
            onMakeCard={handleMakeCard}
            cardLoading={cardLoading}
            onReadPlan={handleReadAloud}
            speaking={speaking}
            ttsSupported={ttsSupported}
          />
        </div>
      )}

      {showCardPreview && cardData && (
        <div ref={cardRef} style={{ marginTop: 16 }}>
          <CardView
            cardData={cardData}
            checkedAt={planData?.checkedAt}
            onBack={() => setShowCardPreview(false)}
            onReadAloud={handleReadAloud}
            speaking={speaking}
            ttsSupported={ttsSupported}
          />
        </div>
      )}
    </main>
  );
}
