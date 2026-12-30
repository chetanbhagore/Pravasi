import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MapPin, Navigation } from 'lucide-react';
import { getPlaces, parse, plan, card } from './api.js';
import PlanForm from './components/PlanForm.jsx';
import PlanResult from './components/PlanResult.jsx';
import CardPreview from './components/CardPreview.jsx';
import CardPage from './components/CardPage.jsx';
import VoiceBar from './components/VoiceBar.jsx';
import { buildWhatsAppShareUrl } from './copy.js';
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

const INITIAL_FORM = {
  from: 'home',
  to: 'station',
  arriveBy: '10:00',
  lessWalking: false,
  maxFare: '',
  now: '08:00',
};

const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true';

export default function App() {
  if (window.location.pathname === '/card') {
    return <CardPage />;
  }
  return <MainApp />;
}

function MainApp() {
  const [places, setPlaces] = useState([]);
  const [placesLoading, setPlacesLoading] = useState(true);
  const [placesError, setPlacesError] = useState('');

  const [text, setText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState('');

  const [form, setForm] = useState(INITIAL_FORM);
  const [activeFilter, setActiveFilter] = useState('cheapest');
  const [missingFields, setMissingFields] = useState([]);

  const [planning, setPlanning] = useState(false);
  const [planError, setPlanError] = useState('');
  const [planResult, setPlanResult] = useState(null);

  const [makingCard, setMakingCard] = useState(false);
  const [cardError, setCardError] = useState('');
  const [cardData, setCardData] = useState(null);

  // Voice Mode state (zero-AI Web Speech API)
  const [voiceLang, setVoiceLang] = useState('mr-IN');
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('');
  const [voiceStatusKind, setVoiceStatusKind] = useState('info');
  const recognizerRef = useRef(null);

  const sttSupported = isSpeechRecognitionSupported();
  const ttsSupported = isSpeechSynthesisSupported();

  const loadPlaces = async () => {
    setPlacesLoading(true);
    setPlacesError('');
    try {
      const data = await getPlaces();
      setPlaces(Array.isArray(data) ? data : []);
    } catch (err) {
      setPlacesError(err.message || 'Could not load places.');
    } finally {
      setPlacesLoading(false);
    }
  };

  useEffect(() => {
    loadPlaces();
    return () => {
      recognizerRef.current?.stop();
      stopSpeaking();
    };
  }, []);

  const handleFormChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setMissingFields((prev) => prev.filter((item) => item !== field));
    setPlanError('');
  };

  const handleSwapPlaces = () => {
    setForm((prev) => ({
      ...prev,
      from: prev.to,
      to: prev.from,
    }));
    setPlanError('');
  };

  const handleApplyFilter = (filterKey) => {
    setActiveFilter(filterKey);
    if (filterKey === 'cheapest') {
      setForm((prev) => ({ ...prev, lessWalking: false, maxFare: '' }));
    } else if (filterKey === 'less_walk') {
      setForm((prev) => ({ ...prev, lessWalking: true, maxFare: '' }));
    } else if (filterKey === 'budget_150') {
      setForm((prev) => ({ ...prev, lessWalking: false, maxFare: '150' }));
    }
  };

  const handleFillDetails = useCallback(
    async (textOverride, { fromVoice = false } = {}) => {
      const targetText = (textOverride ?? text).trim();
      if (!targetText) return;
      setParsing(true);
      setParseError('');
      try {
        const parsed = await parse(targetText);
        setForm((prev) => ({
          ...prev,
          from: parsed.from ?? '',
          to: parsed.to ?? '',
          arriveBy: parsed.arriveBy ?? '',
          lessWalking: Boolean(parsed.lessWalking),
          maxFare: parsed.maxFare != null ? String(parsed.maxFare) : '',
        }));
        if (parsed.lessWalking) {
          setActiveFilter('less_walk');
        }
        const missing = Array.isArray(parsed.missing) ? parsed.missing : [];
        setMissingFields(missing);
        if (fromVoice) {
          const msg =
            missing.length > 0
              ? 'काही माहिती अपूर्ण आहे. कृपया फॉर्म तपासा.'
              : 'माहिती भरली आहे. आता प्लॅन दाखवा म्हणा.';
          setSpeaking(true);
          speakText(msg, voiceLang, () => setSpeaking(false));
        }
      } catch (err) {
        setParseError(err.message || 'Could not fill details.');
      } finally {
        setParsing(false);
      }
    },
    [text, voiceLang]
  );

  const buildPlanPayload = useCallback(
    (overrideForm = form) => {
      const trimmedFare = String(overrideForm.maxFare).trim();
      const parsedFare = trimmedFare === '' ? null : Number.parseInt(trimmedFare, 10);
      const payload = {
        from: overrideForm.from,
        to: overrideForm.to,
        arriveBy: overrideForm.arriveBy,
        lessWalking: Boolean(overrideForm.lessWalking),
        maxFare: Number.isNaN(parsedFare) ? null : parsedFare,
      };
      if (overrideForm.now && overrideForm.now.trim() !== '') {
        payload.now = overrideForm.now.trim();
      }
      return payload;
    },
    [form]
  );

  const handleShowPlan = useCallback(async () => {
    const missing = [];
    if (!form.from) missing.push('from');
    if (!form.to) missing.push('to');
    if (!form.arriveBy) missing.push('arriveBy');

    if (missing.length > 0) {
      setMissingFields(missing);
      setPlanError('Please fill the highlighted fields.');
      return;
    }

    setPlanning(true);
    setPlanError('');
    setCardData(null);
    setCardError('');
    try {
      const res = await plan(buildPlanPayload());
      setPlanResult(res);
    } catch (err) {
      setPlanError(err.message || 'Could not get a plan. Try again.');
    } finally {
      setPlanning(false);
    }
  }, [buildPlanPayload, form.arriveBy, form.from, form.to]);

  const handleMakeCard = useCallback(async () => {
    setMakingCard(true);
    setCardError('');
    try {
      const res = await card(buildPlanPayload());
      setCardData(res);
    } catch (err) {
      setCardError(err.message || 'Could not make the card. Try again.');
    } finally {
      setMakingCard(false);
    }
  }, [buildPlanPayload]);

  const handleReadAloud = useCallback(() => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const summary = cardData
      ? buildSpokenCardSummary(cardData)
      : buildSpokenPlanSummary(planResult, voiceLang);
    if (!summary) return;
    setSpeaking(true);
    speakText(summary, voiceLang, () => setSpeaking(false));
  }, [cardData, planResult, speaking, voiceLang]);

  const handleVoiceUtterance = useCallback(
    (spoken) => {
      const res = classifyVoiceUtterance(spoken);
      if (res.type === 'command') {
        if (res.action === 'stop') {
          stopSpeaking();
          setSpeaking(false);
          setVoiceStatus('Stopped.');
          return;
        }
        if (res.action === 'show_plan') {
          setVoiceStatus('Running your journey plan…');
          handleShowPlan();
          return;
        }
        if (res.action === 'make_card') {
          if (planResult) {
            setVoiceStatus('Generating Marathi card…');
            handleMakeCard();
          } else {
            setVoiceStatus('First show a plan, then say "Make card".');
          }
          return;
        }
        if (res.action === 'read_aloud') {
          handleReadAloud();
          return;
        }
        if (res.action === 'open_maps' && planResult?.map?.googleMapsUrl) {
          window.open(planResult.map.googleMapsUrl, '_blank', 'noreferrer');
          setVoiceStatus('Opening Google Maps…');
          return;
        }
        if (res.action === 'open_backup_maps' && planResult?.map?.backupMapsUrl) {
          window.open(planResult.map.backupMapsUrl, '_blank', 'noreferrer');
          setVoiceStatus('Opening backup auto route in Google Maps…');
          return;
        }
        if (res.action === 'share_whatsapp' && cardData) {
          window.open(buildWhatsAppShareUrl(cardData), '_blank', 'noreferrer');
          setVoiceStatus('Opening WhatsApp with your card…');
          return;
        }
        if (res.action === 'reset') {
          setText('');
          setForm(INITIAL_FORM);
          setMissingFields([]);
          setPlanResult(null);
          setCardData(null);
          setVoiceStatus('Cleared. Speak or type a new trip.');
          return;
        }
        if (res.action === 'lang_mr') {
          setVoiceLang('mr-IN');
          return;
        }
        if (res.action === 'lang_hi') {
          setVoiceLang('hi-IN');
          return;
        }
        if (res.action === 'lang_en') {
          setVoiceLang('en-IN');
          return;
        }
      }
      const clipped = (res.text || spoken).slice(0, 300);
      setText(clipped);
      setVoiceStatus(`Heard: "${clipped}" — filling details…`);
      handleFillDetails(clipped, { fromVoice: true });
    },
    [cardData, handleFillDetails, handleMakeCard, handleReadAloud, handleShowPlan, planResult]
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
        if (interimText) setVoiceStatus(`Listening: "${interimText}"`);
        if (finalText) {
          setVoiceStatus(`Heard: "${finalText}"`);
          handleVoiceUtterance(finalText);
        }
      },
      onError: (code) => {
        setVoiceStatusKind('error');
        setVoiceStatus(
          code === 'not-allowed'
            ? 'Microphone blocked. Allow mic access in browser settings.'
            : `Voice error (${code}). Type or tap a sample chip instead.`
        );
        setListening(false);
      },
      onEnd: () => setListening(false),
    });
    if (!rec) return;
    recognizerRef.current = rec;
    setListening(true);
    rec.start();
  }, [handleVoiceUtterance, listening, voiceLang]);

  return (
    <div>
      <header className="topbar">
        <div className="topbar-inner">
          <a href="/" className="brand">
            <span className="brand-mark" aria-hidden="true">
              <Navigation size={16} />
            </span>
            <div>
              <div className="brand-name">Pravasi · नक्की पोहोचा</div>
              <div className="brand-sub">Stop-waiting &amp; backup transit planner</div>
            </div>
          </a>

          <div className="topbar-meta">
            <span className="meta-tag">
              <MapPin size={12} />
              Chhatrapati Sambhajinagar
            </span>
            <span className="meta-tag">{USE_MOCKS ? 'Sample Mode' : 'API Connected'}</span>
          </div>
        </div>
      </header>

      <main className="page-container">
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
          canReadAloud={Boolean(planResult || cardData)}
          readLabel={cardData ? 'कार्ड ऐका' : 'प्लॅन ऐका'}
        />

        <div className="workspace-grid">
          <PlanForm
            places={places}
            placesLoading={placesLoading}
            placesError={placesError}
            onRetryPlaces={loadPlaces}
            text={text}
            onTextChange={setText}
            onFillDetails={() => handleFillDetails()}
            parsing={parsing}
            parseError={parseError}
            form={form}
            onFormChange={handleFormChange}
            onSwapPlaces={handleSwapPlaces}
            activeFilter={activeFilter}
            onApplyFilter={handleApplyFilter}
            missingFields={missingFields}
            onShowPlan={handleShowPlan}
            planning={planning}
            planError={planError}
          />

          <div>
            <PlanResult
              result={planResult}
              previewFrom={form.from}
              previewTo={form.to}
              places={places}
              onMakeCard={handleMakeCard}
              makingCard={makingCard}
              cardError={cardError}
            />
            <CardPreview cardData={cardData} onClose={() => setCardData(null)} />
          </div>
        </div>
      </main>
    </div>
  );
}
