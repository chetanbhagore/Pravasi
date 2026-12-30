import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Accessibility,
  AlertCircle,
  ArrowRight,
  ArrowUpDown,
  Bus,
  CarTaxiFront,
  ChevronRight,
  Clock,
  Ear,
  FileText,
  Footprints,
  MapPin,
  Mic,
  MicOff,
  Search,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ask, getPlaces, getSmartCityRoutes, parse, plan, card } from './api.js';
import { findNearestPlaceId, searchLivePlaces } from './nominatim.js';
import {
  applyVisualPrefsToDom,
  clearSavedPrefs,
  countActivePrefs,
  DEFAULT_A11Y_PREFS,
  loadSavedPrefs,
  savePrefsToDevice,
  toPlanA11yPayload,
  triggerVibrationAlert,
} from './accessibility.js';
import AccessibilitySheet from './components/AccessibilitySheet.jsx';
import AskTimetable from './components/AskTimetable.jsx';
import BottomNav from './components/BottomNav.jsx';
import CardPage from './components/CardPage.jsx';
import CardPreview from './components/CardPreview.jsx';
import MoreTab from './components/MoreTab.jsx';
import PlanResult from './components/PlanResult.jsx';
import RouteMap from './components/RouteMap.jsx';
import { buildWhatsAppShareUrl } from './copy.js';
import {
  buildSpokenCardSummary,
  buildSpokenPlanSummary,
  classifyVoiceUtterance,
  createRecognizer,
  hasVoiceForLang,
  isScreenQuestion,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  matchWakeWord,
  speakText,
  stopSpeaking,
} from './voice.js';

function currentHHMM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function addMinutesHHMM(offsetMin) {
  const d = new Date(Date.now() + offsetMin * 60000);
  const rounded = Math.ceil(d.getMinutes() / 5) * 5;
  d.setMinutes(rounded);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const INITIAL_FORM = {
  from: 'home',
  to: 'station',
  arriveBy: addMinutesHHMM(60),
  lessWalking: false,
  maxFare: '',
  now: '',
};

const QUICK_DESTINATIONS = [
  { id: 'station', title: 'Railway Station', sub: 'रेल्वे स्टेशन · Transit hub' },
  { id: 'cidco', title: 'CIDCO Bus Stand', sub: 'सिडको बस स्थानक · Jalgaon Rd' },
  { id: 'airport', title: 'Airport (IXU)', sub: 'विमानतळ · Chikalthana' },
  { id: 'mit', title: 'MIT College', sub: 'एमआयटी कॉलेज · Beed Bypass' },
  { id: 'kranti', title: 'Kranti Chowk', sub: 'क्रांती चौक · Central' },
  { id: 'bibi', title: 'Bibi Ka Maqbara', sub: 'बीबी का मकबरा · Heritage' },
];

export default function App() {
  if (window.location.pathname === '/card') {
    return <CardPage />;
  }
  return <MobileFirstApp />;
}

function MobileFirstApp() {
  const [activeTab, setActiveTab] = useState('plan');

  const [places, setPlaces] = useState([]);
  const [cityRoutes, setCityRoutes] = useState([]);
  const [placesLoading, setPlacesLoading] = useState(true);
  const [placesError, setPlacesError] = useState('');

  const todayIso = new Date().toISOString().slice(0, 10);
  const [searchText, setSearchText] = useState('');
  const [liveResults, setLiveResults] = useState([]);
  const [liveSearching, setLiveSearching] = useState(false);
  const [customDestLabel, setCustomDestLabel] = useState('');
  const [customDestCoords, setCustomDestCoords] = useState(null);
  const [tripMode, setTripMode] = useState('now'); // 'now' | 'schedule'
  const [tripDate, setTripDate] = useState(todayIso);
  const [quickEta, setQuickEta] = useState(null);
  const [quickEtaLoading, setQuickEtaLoading] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState('');

  const [form, setForm] = useState(INITIAL_FORM);
  const [missingFields, setMissingFields] = useState([]);

  const [planning, setPlanning] = useState(false);
  const [planError, setPlanError] = useState('');
  const [planResult, setPlanResult] = useState(null);

  const [makingCard, setMakingCard] = useState(false);
  const [cardError, setCardError] = useState('');
  const [cardData, setCardData] = useState(null);

  // Inclusive Mobility preferences (saved locally on device only — optional, no login)
  const [a11yPrefs, setA11yPrefs] = useState(() => loadSavedPrefs().prefs);
  const [a11ySaved, setA11ySaved] = useState(() => loadSavedPrefs().saved);
  const [a11yOpen, setA11yOpen] = useState(false);
  const [hearingAlert, setHearingAlert] = useState('');

  // Voice Mode (zero-AI Web Speech API)
  const [voiceLang, setVoiceLang] = useState('mr-IN');
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('');
  const [voiceError, setVoiceError] = useState(false);
  const [parseSource, setParseSource] = useState('');
  const [pendingErrand, setPendingErrand] = useState(null);
  const [planStopNeed, setPlanStopNeed] = useState('');
  const [planStopArea, setPlanStopArea] = useState('');
  const fromVoiceRef = useRef(false);
  const [voiceGuideOpen, setVoiceGuideOpen] = useState(false);
  const [heyChalakOn, setHeyChalakOn] = useState(false);
  const wakeRef = useRef(null);
  const [interimTranscript, setInterimTranscript] = useState('');
  const recognizerRef = useRef(null);
  const skipNextNominatimRef = useRef(false);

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
    const q = searchText.trim();
    if (skipNextNominatimRef.current) {
      skipNextNominatimRef.current = false;
      setLiveResults([]);
      setLiveSearching(false);
      return undefined;
    }
    if (q.length < 3 || listening) {
      setLiveResults([]);
      setLiveSearching(false);
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLiveSearching(true);
      try {
        const hits = await searchLivePlaces(q, controller.signal);
        setLiveResults(hits);
      } catch {
        // Ignore abort / offline gracefully
      } finally {
        setLiveSearching(false);
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [listening, searchText]);

  // Auto-dismiss non-listening voice toast so it never stays stuck over the map
  useEffect(() => {
    if (listening || parsing || !voiceStatus) return undefined;
    const t = setTimeout(() => {
      setVoiceStatus('');
      setVoiceError(false);
    }, 5000);
    return () => clearTimeout(t);
  }, [listening, parsing, voiceStatus]);

  useEffect(() => {
    applyVisualPrefsToDom(a11yPrefs);
  }, [a11yPrefs]);

  // Fetch instant approx travel-time preview from backend whenever From/To changes (zero math in React)
  useEffect(() => {
    if (!form.from || !form.to || form.from === form.to) {
      setQuickEta(null);
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setQuickEtaLoading(true);
      try {
        const preview = await plan({
          from: form.from,
          to: form.to,
          arriveBy: '23:59',
          now: '08:00',
          lessWalking: false,
          maxFare: null,
        });
        if (!cancelled) {
          const busMin = (preview.main?.steps || []).reduce((sum, s) => sum + (s.minutes || 0), 0);
          const autoMin = preview.backup
            ? preview.backup.findMin + preview.backup.rideMin
            : busMin;
          setQuickEta({
            busMin: preview.main?.mode === 'BUS' ? busMin : null,
            busFare: preview.main?.mode === 'BUS' ? preview.main.fareRs : null,
            autoMin,
            autoFare: preview.backup ? preview.backup.fareRs : preview.main?.fareRs,
          });
        }
      } catch {
        if (!cancelled) setQuickEta(null);
      } finally {
        if (!cancelled) setQuickEtaLoading(false);
      }
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [form.from, form.to]);

  useEffect(() => {
    loadPlaces();
    getSmartCityRoutes()
      .then((res) => {
        if (Array.isArray(res?.routes)) setCityRoutes(res.routes);
      })
      .catch(() => {});
    return () => {
      recognizerRef.current?.stop();
      stopSpeaking();
    };
  }, []);

  const notifyHearing = useCallback(
    (msg) => {
      if (a11yPrefs.hearingAssistance || a11yPrefs.visualAlerts) {
        const vibrated = triggerVibrationAlert();
        setHearingAlert(vibrated ? `${msg} (vibrated)` : msg);
      }
    },
    [a11yPrefs.hearingAssistance, a11yPrefs.visualAlerts]
  );

  const a11yActiveCount = countActivePrefs(a11yPrefs);

  const originPlace = places.find((p) => p.id === form.from);
  const originLabel = originPlace ? `${originPlace.en} · ${originPlace.mr}` : 'Chhatrapati Sambhajinagar';

  const handleFormChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setMissingFields((prev) => prev.filter((item) => item !== field));
    setPlanError('');
  };

  const handleSwapPlaces = () => {
    setForm((prev) => ({ ...prev, from: prev.to, to: prev.from }));
    setPlanError('');
  };

  const buildPlanPayload = useCallback(
    (overrideForm = form, overrideA11y = a11yPrefs) => {
      const trimmedFare = String(overrideForm.maxFare ?? '').trim();
      const parsedFare = trimmedFare === '' ? null : Number.parseInt(trimmedFare, 10);
      const a11yPayload = toPlanA11yPayload(overrideA11y);
      const payload = {
        from: overrideForm.from,
        to: overrideForm.to,
        arriveBy: overrideForm.arriveBy,
        maxFare: Number.isNaN(parsedFare) ? null : parsedFare,
        ...a11yPayload,
        lessWalking: Boolean(overrideForm.lessWalking || a11yPayload.lessWalking),
      };
      if (tripMode === 'schedule' && tripDate > todayIso) {
        // Future date: plan against 2 hours before chosen arrival so cutoff window is computed honestly
        const [ah, am] = (overrideForm.arriveBy || '10:00').split(':').map(Number);
        const startMin = Math.max(0, (ah * 60 + am) - 120);
        const sh = String(Math.floor(startMin / 60)).padStart(2, '0');
        const sm = String(startMin % 60).padStart(2, '0');
        payload.now = `${sh}:${sm}`;
      } else if (overrideForm.now && overrideForm.now.trim() !== '') {
        payload.now = overrideForm.now.trim();
      }
      return payload;
    },
    [a11yPrefs, form, todayIso, tripDate, tripMode]
  );

  const runPlan = useCallback(
    async (overrideForm, overrideA11y) => {
      const target = overrideForm || form;
      const targetA11y = overrideA11y || a11yPrefs;
      const missing = [];
      if (!target.from) missing.push('from');
      if (!target.to) missing.push('to');
      if (!target.arriveBy) missing.push('arriveBy');
      if (missing.length > 0) {
        setMissingFields(missing);
        setPlanError('Please choose origin, destination, and arrival time.');
        setActiveTab('plan');
        return;
      }

      if (planStopNeed.trim()) {
        setPendingErrand({
          need: planStopNeed.trim(),
          area: planStopArea || null,
          ts: Date.now(),
        });
      }
      setPlanning(true);
      setPlanError('');
      setCardData(null);
      setCardError('');
      try {
        const res = await plan(buildPlanPayload(target, targetA11y));
        const enriched = {
          ...res,
          scheduledDate: tripMode === 'schedule' ? tripDate : null,
          customDestNote: customDestLabel
            ? `Live search "${customDestLabel}" matched to nearest hub "${res.to?.en}" (estimate).`
            : null,
          map: customDestCoords && res.map
            ? {
                ...res.map,
                coords: res.map.coords
                  ? { ...res.map.coords, destination: customDestCoords }
                  : null,
              }
            : res.map,
        };
        setPlanResult(enriched);
        setActiveTab('route');
        notifyHearing(
          res.switchAt
            ? `Route ready: stop waiting at ${res.switchAt}`
            : `Route ready: ${res.status}`
        );
        if (a11yPrefs.visualAssistance || a11yPrefs.voiceGuidance || fromVoiceRef.current) {
          fromVoiceRef.current = false;
          const useLang = hasVoiceForLang(voiceLang) ? voiceLang : 'en-IN';
          const summary = buildSpokenPlanSummary(res, useLang);
          if (summary) {
            setVoiceStatus(summary);
            setSpeaking(true);
            speakText(summary, useLang, () => setSpeaking(false));
          }
        }
      } catch (err) {
        setPlanError(err.message || 'Could not calculate route.');
      } finally {
        setPlanning(false);
      }
    },
    [
      a11yPrefs.visualAssistance,
      a11yPrefs.voiceGuidance,
      buildPlanPayload,
      customDestCoords,
      customDestLabel,
      form,
      notifyHearing,
      planStopArea,
      planStopNeed,
      tripDate,
      tripMode,
      voiceLang,
    ]
  );

  const handleMakeCard = useCallback(
    async (overrideForm) => {
      const target = overrideForm || form;
      setMakingCard(true);
      setCardError('');
      try {
        const res = await card(buildPlanPayload(target));
        setCardData(res);
        setActiveTab('card');
      } catch (err) {
        setCardError(err.message || 'Could not create the Marathi card.');
      } finally {
        setMakingCard(false);
      }
    },
    [buildPlanPayload, form]
  );

  const handleSearchParse = useCallback(
    async (rawOverride, { fromVoice = false, autoPlan = false } = {}) => {
      const query = (rawOverride ?? searchText).trim();
      if (!query) return;
      setParsing(true);
      setParseError('');
      try {
        const parsed = await parse(query);
        setParseSource(parsed.source || 'fallback');
        if (parsed.stopNeed) {
          setPendingErrand({
            need: parsed.stopNeed,
            area: parsed.stopArea || null,
            ts: Date.now(),
          });
        } else {
          setPendingErrand(null);
        }
        const nextForm = {
          ...form,
          from: parsed.from || form.from,
          to: parsed.to || form.to,
          arriveBy: parsed.arriveBy || form.arriveBy,
          lessWalking: Boolean(parsed.lessWalking),
          maxFare: parsed.maxFare != null ? String(parsed.maxFare) : form.maxFare,
        };
        setForm(nextForm);
        if (
          parsed.wheelchairMode ||
          parsed.avoidStairs ||
          parsed.fewerTransfers ||
          parsed.visualAssistance ||
          parsed.hearingAssistance
        ) {
          setA11yPrefs((prev) => ({
            ...prev,
            wheelchairMode: Boolean(prev.wheelchairMode || parsed.wheelchairMode),
            avoidStairs: Boolean(prev.avoidStairs || parsed.avoidStairs),
            fewerTransfers: Boolean(prev.fewerTransfers || parsed.fewerTransfers),
            visualAssistance: Boolean(prev.visualAssistance || parsed.visualAssistance),
            hearingAssistance: Boolean(prev.hearingAssistance || parsed.hearingAssistance),
            lessWalking: Boolean(prev.lessWalking || parsed.lessWalking),
          }));
        }
        const missing = Array.isArray(parsed.missing) ? parsed.missing : [];
        setMissingFields(missing);

        if (autoPlan && nextForm.from && nextForm.to && nextForm.arriveBy) {
          fromVoiceRef.current = Boolean(fromVoice);
          await runPlan(nextForm);
          if (fromVoice) {
            setVoiceStatus(`Planned ${nextForm.from} → ${nextForm.to}`);
          }
        } else if (fromVoice) {
          setSpeaking(true);
          speakText(
            missing.length > 0
              ? 'काही माहिती अपूर्ण आहे. कृपया तपासा.'
              : 'माहिती भरली आहे. आता प्लॅन दाखवा.',
            voiceLang,
            () => setSpeaking(false)
          );
        }
      } catch (err) {
        setParseError(err.message || 'Could not understand request.');
      } finally {
        setParsing(false);
      }
    },
    [form, runPlan, searchText, voiceLang]
  );

  const handleReadAloud = useCallback(() => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const useLang =
      activeTab === 'card'
        ? voiceLang
        : hasVoiceForLang(voiceLang)
          ? voiceLang
          : 'en-IN';
    const summary =
      activeTab === 'card' && cardData
        ? buildSpokenCardSummary(cardData)
        : buildSpokenPlanSummary(planResult, useLang);
    if (!summary) return;
    setVoiceStatus(summary);
    setSpeaking(true);
    speakText(summary, useLang, () => setSpeaking(false));
  }, [activeTab, cardData, planResult, speaking, voiceLang]);

  const handleVoiceUtterance = useCallback(
    (spoken) => {
      const res = classifyVoiceUtterance(spoken);
      if (res.type === 'command') {
        if (res.action === 'stop') {
          stopSpeaking();
          setSpeaking(false);
          setVoiceStatus('थांबलो · Stopped');
          return;
        }
        if (res.action === 'show_plan') {
          setVoiceStatus('प्लॅन दाखवत आहे…');
          runPlan();
          return;
        }
        if (res.action === 'make_card') {
          setVoiceStatus('कार्ड बनवत आहे…');
          handleMakeCard();
          return;
        }
        if (res.action === 'read_aloud') {
          handleReadAloud();
          return;
        }
        if (res.action === 'open_maps' && planResult?.map?.googleMapsUrl) {
          window.open(planResult.map.googleMapsUrl, '_blank', 'noreferrer');
          return;
        }
        if (res.action === 'share_whatsapp' && cardData) {
          window.open(buildWhatsAppShareUrl(cardData), '_blank', 'noreferrer');
          return;
        }
        if (res.action === 'reset') {
          setSearchText('');
          setForm(INITIAL_FORM);
          setPlanResult(null);
          setCardData(null);
          setActiveTab('plan');
          setVoiceStatus('नवीन प्रवास सुरू करा.');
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

      if (isScreenQuestion(spoken) && (planResult || activeTab !== 'plan' || !spoken.toLowerCase().includes(' to '))) {
        setVoiceStatus(`Chalak checking screen: "${spoken}"`);
        const ctx = planResult
          ? {
              activeTab,
              from: planResult.from?.en,
              to: planResult.to?.en,
              status: planResult.status,
              leaveBy: planResult.leaveBy,
              switchAt: planResult.switchAt,
              arriveBy: planResult.arriveBy,
              mainMode: planResult.main?.mode,
              mainFareRs: planResult.main?.fareRs,
              backupFareRs: planResult.backup?.fareRs ?? null,
              busStep: planResult.main?.steps?.find((s) => s.type === 'BUS')?.title?.en ?? null,
              a11y: a11yPrefs,
            }
          : { activeTab, origin: form.from, destination: form.to, arriveBy: form.arriveBy };
        ask(spoken, ctx)
          .then((ans) => {
            const replyText = ans?.answer || 'No answer available.';
            setVoiceStatus(replyText);
            const useLang = hasVoiceForLang(voiceLang) ? voiceLang : 'en-IN';
            setSpeaking(true);
            speakText(replyText, useLang, () => setSpeaking(false));
          })
          .catch(() => {
            setVoiceStatus('Could not answer screen question right now.');
          });
        return;
      }

      const clipped = (res.text || spoken).slice(0, 300);
      skipNextNominatimRef.current = true;
      setSearchText(clipped);
      setInterimTranscript('');
      setVoiceStatus(`ऐकलं: "${clipped}"`);
      handleSearchParse(clipped, { fromVoice: true, autoPlan: true });
    },
    [a11yPrefs, activeTab, cardData, form.arriveBy, form.from, form.to, handleMakeCard, handleReadAloud, handleSearchParse, planResult, runPlan, voiceLang]
  );

  const handleToggleVoice = useCallback(() => {
    if (!sttSupported) {
      setVoiceGuideOpen(true);
      setVoiceError(true);
      setVoiceStatus('Voice needs Chrome or Android Chrome. Tap a sample phrase below.');
      return;
    }
    if (listening) {
      recognizerRef.current?.stop();
      setListening(false);
      setVoiceGuideOpen(false);
      setVoiceStatus('Stopped listening.');
      return;
    }
    stopSpeaking();
    setSpeaking(false);
    setVoiceError(false);
    setInterimTranscript('');
    setVoiceGuideOpen(true);
    setVoiceStatus('ऐकत आहे… खालीलप्रमाणे बोला:');
    const rec = createRecognizer({
      lang: voiceLang,
      onResult: ({ finalText, interimText }) => {
        if (interimText) {
          setInterimTranscript(interimText);
          setVoiceStatus(`ऐकत आहे: "${interimText}"`);
        }
        if (finalText) {
          setInterimTranscript('');
          setVoiceStatus(`ओळखलं: "${finalText}"`);
          setVoiceGuideOpen(false);
          handleVoiceUtterance(finalText);
        }
      },
      onError: (code) => {
        setVoiceError(true);
        setVoiceStatus(
          code === 'not-allowed'
            ? 'Mic blocked — allow microphone access in Chrome.'
            : code === 'no-speech'
              ? 'आवाज ऐकू आला नाही. खालील उदाहरणाप्रमाणे पुन्हा बोला किंवा टॅप करा.'
              : `Voice error (${code}). Tap an example below.`
        );
        setListening(false);
      },
      onEnd: () => setListening(false),
    });
    if (!rec) return;
    recognizerRef.current = rec;
    setListening(true);
    rec.start();
  }, [handleVoiceUtterance, listening, sttSupported, voiceLang]);

  // "Hey Chalak" continuous wake-word listener (pauses automatically while listening or speaking)
  useEffect(() => {
    if (!heyChalakOn || !sttSupported || listening || speaking) {
      wakeRef.current?.stop();
      wakeRef.current = null;
      return;
    }

    let cancelled = false;
    let restartTimer = null;
    const rec = createRecognizer({
      lang: voiceLang || 'en-IN',
      continuous: true,
      onResult: ({ finalText, interimText }) => {
        const heard = finalText || interimText;
        if (!heard) return;
        const { matched, remainder } = matchWakeWord(heard);
        if (!matched) return;

        cancelled = true;
        clearTimeout(restartTimer);
        try {
          rec.stop();
        } catch {
          // ignore
        }
        wakeRef.current = null;

        if (remainder && remainder.length >= 4) {
          setVoiceStatus(`Chalak heard: "${remainder}"`);
          setTimeout(() => handleVoiceUtterance(remainder), 150);
          return;
        }

        const greetText =
          voiceLang === 'mr-IN' && hasVoiceForLang('mr-IN')
            ? 'बोला सर, मी तुमची कशी मदत करू?'
            : 'How can we help you, sir?';
        const greetLang = greetText.startsWith('How') ? 'en-IN' : 'mr-IN';
        setVoiceStatus('Chalak: How can we help you, sir?');
        setSpeaking(true);
        speakText(greetText, greetLang, () => {
          setSpeaking(false);
          if (heyChalakOn) {
            setTimeout(() => handleToggleVoice(), 200);
          }
        });
      },
      onError: (err) => {
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          cancelled = true;
          setHeyChalakOn(false);
          setVoiceError(true);
          setVoiceStatus('Mic permission needed for Hey Chalak.');
        }
      },
      onEnd: () => {
        if (!cancelled && heyChalakOn && !listening && !speaking) {
          restartTimer = setTimeout(() => {
            if (!cancelled && heyChalakOn && !listening && !speaking) {
              try {
                rec.start();
              } catch {
                // ignore rapid restart guard
              }
            }
          }, 350);
        }
      },
    });

    if (rec) {
      wakeRef.current = rec;
      try {
        rec.start();
      } catch {
        // ignore
      }
    }

    return () => {
      cancelled = true;
      clearTimeout(restartTimer);
      try {
        rec?.stop();
      } catch {
        // ignore
      }
      wakeRef.current = null;
    };
  }, [heyChalakOn, sttSupported, listening, speaking, voiceLang, handleVoiceUtterance, handleToggleVoice]);

  const handleQuickDestination = (destId) => {
    setCustomDestLabel('');
    setCustomDestCoords(null);
    const nextFrom = form.from === destId ? (destId === 'home' ? 'mit' : 'home') : form.from || 'home';
    const nextForm = { ...form, from: nextFrom, to: destId };
    setForm(nextForm);
    runPlan(nextForm);
  };

  const handleApplyPersona = (personaKey) => {
    let nextPrefs = { ...DEFAULT_A11Y_PREFS };
    let nextLessWalk = false;
    if (personaKey === 'wheelchair') {
      nextPrefs = { ...DEFAULT_A11Y_PREFS, wheelchairMode: true, avoidStairs: true, fewerTransfers: true, lessWalking: true };
      nextLessWalk = true;
    } else if (personaKey === 'elderly') {
      nextPrefs = { ...DEFAULT_A11Y_PREFS, lessWalking: true, fewerTransfers: true, largeText: true };
      nextLessWalk = true;
    } else if (personaKey === 'visual') {
      nextPrefs = { ...DEFAULT_A11Y_PREFS, visualAssistance: true, voiceGuidance: true, largeText: true, highContrast: true };
    } else if (personaKey === 'hearing') {
      nextPrefs = { ...DEFAULT_A11Y_PREFS, hearingAssistance: true, visualAlerts: true };
    }
    const nextForm = { ...form, lessWalking: nextLessWalk };
    setA11yPrefs(nextPrefs);
    setForm(nextForm);
    if (nextForm.from && nextForm.to && nextForm.arriveBy) {
      runPlan(nextForm, nextPrefs);
    }
  };

  const handleExplore = (mode) => {
    if (mode === 'bus') {
      const next = { ...form, lessWalking: false, now: '08:00' };
      setForm(next);
      runPlan(next);
    } else if (mode === 'auto') {
      const next = { ...form, lessWalking: true, now: '09:05' };
      setForm(next);
      runPlan(next);
    } else if (mode === 'walk') {
      const next = { ...form, lessWalking: true };
      setForm(next);
      runPlan(next);
    } else if (mode === 'card') {
      handleMakeCard();
    }
  };

  return (
    <div className="mobile-app">
      {/* Slim app header */}
      <header className="m-topbar">
        <div className="m-brand-row">
          <img
            src="/pravasi-logo.jpg"
            alt="Pravasi · नक्की पोहोचा"
            className="m-brand-logo"
          />
          <div className="m-brand">
            <span className="m-brand-name">Pravasi · नक्की पोहोचा</span>
            <span className="m-brand-sub">Chhatrapati Sambhajinagar</span>
          </div>
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {sttSupported && (
            <button
              type="button"
              className={`chalak-pill ${heyChalakOn ? 'active' : ''}`}
              onClick={() => {
                setHeyChalakOn((prev) => {
                  const next = !prev;
                  setVoiceStatus(
                    next
                      ? 'Say "Hey Chalak" anytime…'
                      : 'Hey Chalak hands-free off.'
                  );
                  return next;
                });
              }}
              aria-pressed={heyChalakOn}
              title='Hands-free wake word: say "Hey Chalak"'
            >
              <Mic size={13} />
              <span>{heyChalakOn ? 'Chalak ON' : 'Hey Chalak'}</span>
            </button>
          )}
          <div className="lang-pill-group" role="group" aria-label="Language">
            {[
              ['en-IN', 'EN'],
              ['mr-IN', 'मर'],
              ['hi-IN', 'हिं'],
            ].map(([code, label]) => (
              <button
                key={code}
                type="button"
                className={`lang-pill-btn ${voiceLang === code ? 'active' : ''}`}
                onClick={() => setVoiceLang(code)}
                aria-pressed={voiceLang === code}
              >
                {label}
              </button>
            ))}
          </div>
          {ttsSupported && (planResult || cardData) && (
            <button
              type="button"
              className="m-icon-pill"
              onClick={handleReadAloud}
              aria-label={speaking ? 'Stop reading' : 'Read aloud'}
            >
              {speaking ? <VolumeX size={16} /> : <Volume2 size={16} />}
              <span>{speaking ? 'Stop' : voiceLang === 'en-IN' ? 'Listen' : 'ऐका'}</span>
            </button>
          )}
        </div>
      </header>

      {hearingAlert && (
        <div className="hearing-toast" role="status" aria-live="assertive">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Ear size={18} color="#FFC400" />
            {hearingAlert}
          </span>
          <button
            type="button"
            aria-label="Dismiss visual alert"
            onClick={() => setHearingAlert('')}
            style={{ background: 'transparent', border: 0, color: '#FFFFFF', cursor: 'pointer' }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="m-layout">
        {/* Top live map preview on mobile (right pane on desktop when on Plan tab) */}
        {activeTab === 'plan' && (
          <div className="m-hero-map-col">
            <RouteMap compactHero originLabelText={originLabel} />
          </div>
        )}

        {/* Rounded bottom-sheet workspace */}
        <main className={`m-sheet ${activeTab !== 'plan' ? 'm-sheet-full' : ''}`}>
          <div className="sheet-handle" aria-hidden="true" />

          {/* TAB 1: PLAN (Rapido-inspired search + बोलें + pickup/drop + quick list + explore) */}
          {activeTab === 'plan' && (
            <div className="fade-in">
              {/* Signature Search + Yellow बोलें Pill */}
              <form
                className="search-bole-bar"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSearchParse(searchText, { autoPlan: true });
                }}
              >
                <Search size={18} className="search-bole-icon" aria-hidden="true" />
                <input
                  type="text"
                  className="search-bole-input"
                  maxLength={300}
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Where are you going? / कुठे जायचं?"
                  aria-label="Search or describe your trip"
                />
                <button
                  type="button"
                  className={`bole-pill ${listening ? 'listening' : ''}`}
                  onClick={handleToggleVoice}
                  aria-pressed={listening}
                >
                  {listening ? <MicOff size={15} /> : <Mic size={15} />}
                  <span>{listening ? 'थांबा' : 'बोलें'}</span>
                </button>
              </form>

              {(voiceStatus || parseError || parsing) && (
                <p
                  className={`bole-status ${voiceError || parseError ? 'is-error' : ''}`}
                  role="status"
                  aria-live="polite"
                >
                  {parsing ? 'Understanding your request…' : parseError || voiceStatus}
                </p>
              )}

              {/* Live OpenStreetMap Nominatim autocomplete dropdown */}
              {(liveSearching || liveResults.length > 0) && (
                <div className="live-search-box" role="listbox" aria-label="Live place suggestions">
                  {liveSearching && (
                    <div className="live-search-meta">Searching OpenStreetMap live…</div>
                  )}
                  {liveResults.map((hit) => (
                    <button
                      key={hit.id}
                      type="button"
                      className="live-search-item"
                      onClick={() => {
                        const nearestId = findNearestPlaceId(hit.lat, hit.lng, places);
                        const nextFrom = form.from === nearestId ? 'home' : form.from || 'home';
                        const nextForm = { ...form, from: nextFrom, to: nearestId };
                        setCustomDestLabel(hit.name);
                        setCustomDestCoords({ lat: hit.lat, lng: hit.lng });
                        setSearchText(hit.name);
                        setLiveResults([]);
                        setForm(nextForm);
                        runPlan(nextForm);
                      }}
                    >
                      <MapPin size={15} color="#0B6E4F" />
                      <span className="live-search-text">
                        <strong>{hit.name}</strong>
                        <span>{hit.subtitle}</span>
                      </span>
                      <span className="label-pill">OSM MAP</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Prominent Inclusive Mobility trigger */}
              <button
                type="button"
                className={`a11y-trigger-btn ${a11yActiveCount > 0 ? 'has-active' : ''}`}
                onClick={() => setA11yOpen(true)}
              >
                <span className="a11y-trigger-left">
                  <Accessibility size={18} />
                  <span>Accessibility &amp; Mobility Preferences</span>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {a11yActiveCount > 0 && (
                    <span className="a11y-count-pill">{a11yActiveCount} ON</span>
                  )}
                  <ChevronRight size={16} />
                </span>
              </button>

              {/* Pickup / Drop Switch Card */}
              <section className="pickup-drop-card" aria-label="Choose origin and destination">
                <div className="pd-row">
                  <span className="pd-dot pd-dot-green" aria-hidden="true" />
                  <div className="pd-field">
                    <span className="pd-label">Pickup · कुठून</span>
                    <select
                      aria-label="Origin"
                      className={`pd-select ${missingFields.includes('from') ? 'is-missing' : ''}`}
                      value={form.from}
                      onChange={(e) => handleFormChange('from', e.target.value)}
                      disabled={placesLoading}
                    >
                      <option value="">{placesLoading ? 'Loading…' : 'Choose origin'}</option>
                      {places.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.en} ({p.mr})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="pd-divider">
                  <button
                    type="button"
                    className="pd-switch-pill"
                    onClick={handleSwapPlaces}
                    aria-label="Switch origin and destination"
                  >
                    <ArrowUpDown size={13} />
                    Switch
                  </button>
                </div>

                <div className="pd-row">
                  <span className="pd-dot pd-dot-red" aria-hidden="true" />
                  <div className="pd-field">
                    <span className="pd-label">Drop to · कुठे</span>
                    <select
                      aria-label="Destination"
                      className={`pd-select ${missingFields.includes('to') ? 'is-missing' : ''}`}
                      value={form.to}
                      onChange={(e) => handleFormChange('to', e.target.value)}
                      disabled={placesLoading}
                    >
                      <option value="">{placesLoading ? 'Loading…' : 'Choose destination'}</option>
                      {places.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.en} ({p.mr})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="pd-divider" aria-hidden="true" />

                <div className="pd-row">
                  <span className="pd-dot pd-dot-orange" aria-hidden="true" />
                  <div className="pd-field" style={{ gap: 6 }}>
                    <span className="pd-label">Add stop / need on the way (optional) · वाटेत थांबा</span>
                    <div className="plan-stop-row">
                      <input
                        type="text"
                        className="plan-stop-input"
                        value={planStopNeed}
                        onChange={(e) => setPlanStopNeed(e.target.value)}
                        placeholder="e.g. food, cake, pharmacy, ATM, Monginis…"
                        aria-label="Optional stop or item to buy on the way"
                      />
                      <select
                        aria-label="Preferred area for midway stop"
                        className="plan-stop-area"
                        value={planStopArea}
                        onChange={(e) => setPlanStopArea(e.target.value)}
                      >
                        <option value="">Anywhere on route</option>
                        {places.map((p) => (
                          <option key={p.id} value={p.id}>
                            Near {p.en}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="presets-row">
                      {['Food', 'Cake', 'Pharmacy', 'ATM'].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          className={`preset-btn ${planStopNeed.toLowerCase() === chip.toLowerCase() ? 'is-active-chip' : ''}`}
                          onClick={() =>
                            setPlanStopNeed((prev) =>
                              prev.toLowerCase() === chip.toLowerCase() ? '' : chip
                            )
                          }
                        >
                          + {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pd-footer" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                  {/* Live approx travel time preview for selected From -> To */}
                  {(quickEtaLoading || quickEta) && (
                    <div className="quick-eta-strip tabular" role="status" aria-live="polite">
                      {quickEtaLoading && !quickEta ? (
                        <span>Estimating travel time…</span>
                      ) : quickEta ? (
                        <>
                          <span>
                            <strong>Avg time:</strong>{' '}
                            {quickEta.busMin != null ? `Bus ~${quickEta.busMin} min (₹${quickEta.busFare}) · ` : ''}
                            Auto ~{quickEta.autoMin} min (₹{quickEta.autoFare})
                          </span>
                          <span className="label-pill">ESTIMATE</span>
                        </>
                      ) : null}
                    </div>
                  )}

                  <div className="segmented-control" style={{ marginBottom: 4 }} role="group" aria-label="Trip timing">
                    <button
                      type="button"
                      className={`seg-btn ${tripMode === 'now' ? 'active' : ''}`}
                      onClick={() => {
                        setTripMode('now');
                        setForm((prev) => ({ ...prev, now: '', arriveBy: addMinutesHHMM(60) }));
                      }}
                    >
                      Leave now
                    </button>
                    <button
                      type="button"
                      className={`seg-btn ${tripMode === 'schedule' ? 'active' : ''}`}
                      onClick={() => {
                        setTripMode('schedule');
                        if (!form.now) setForm((prev) => ({ ...prev, now: currentHHMM() }));
                      }}
                    >
                      Schedule
                    </button>
                  </div>

                  {/* Quick arrival time offset chips */}
                  <div className="eta-chips-row" role="group" aria-label="Quick arrival time">
                    {[
                      ['+30 min', 30],
                      ['+1 hr', 60],
                      ['+2 hr', 120],
                    ].map(([label, mins]) => (
                      <button
                        key={label}
                        type="button"
                        className="eta-chip-btn"
                        onClick={() => handleFormChange('arriveBy', addMinutesHHMM(mins))}
                      >
                        {label}
                      </button>
                    ))}
                    <span className="eta-now-label tabular">Now: {currentHHMM()}</span>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                    {tripMode === 'schedule' && (
                      <label className="pd-time-chip">
                        <input
                          type="date"
                          min={todayIso}
                          aria-label="Trip date"
                          className="pd-time-input tabular"
                          value={tripDate}
                          onChange={(e) => setTripDate(e.target.value)}
                        />
                      </label>
                    )}
                    <label className="pd-time-chip pd-time-chip-edit">
                      <Clock size={14} />
                      <span>Arrive</span>
                      <input
                        type="time"
                        aria-label="Arrive by time"
                        className="pd-time-input tabular"
                        value={form.arriveBy}
                        onChange={(e) => handleFormChange('arriveBy', e.target.value)}
                      />
                    </label>
                    <button
                      type="button"
                      className="btn-go-plan"
                      onClick={() => {
                        setCustomDestLabel('');
                        setCustomDestCoords(null);
                        runPlan();
                      }}
                      disabled={planning}
                    >
                      {planning ? 'Checking…' : 'Show plan'}
                      <ArrowRight size={15} />
                    </button>
                  </div>
                </div>
              </section>

              {(placesError || planError) && (
                <div className="notice notice-error" role="alert" style={{ marginBottom: 14 }}>
                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div style={{ flex: 1 }}>
                    <div>{planError || placesError}</div>
                    {placesError && (
                      <button type="button" className="icon-btn" style={{ marginTop: 6 }} onClick={loadPlaces}>
                        Retry
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* One Journey, Different People — instant demo persona switcher */}
              <div className="section-mini-head">One journey, different people</div>
              <div className="persona-strip" role="group" aria-label="Traveler profile presets">
                {[
                  ['commuter', 'Commuter', 'Cheapest'],
                  ['wheelchair', 'Wheelchair', 'Step-free pref'],
                  ['elderly', 'Elderly', 'Low walk'],
                  ['visual', 'Visual', 'Voice + large'],
                  ['hearing', 'Hearing', 'Visual alerts'],
                ].map(([key, label, sub]) => (
                  <button
                    key={key}
                    type="button"
                    className="persona-chip"
                    onClick={() => handleApplyPersona(key)}
                  >
                    <strong>{label}</strong>
                    <span>{sub}</span>
                  </button>
                ))}
              </div>

              {/* Explore 4-Tile Strip */}
              <div className="section-mini-head">Explore</div>
              <div className="explore-grid">
                <button type="button" className="explore-tile" onClick={() => handleExplore('bus')}>
                  <span className="explore-icon bg-green-soft">
                    <Bus size={22} color="#0B6E4F" />
                  </span>
                  <span className="explore-label">Bus + Backup</span>
                </button>
                <button type="button" className="explore-tile" onClick={() => handleExplore('auto')}>
                  <span className="explore-icon bg-amber-soft">
                    <CarTaxiFront size={22} color="#0F172A" />
                  </span>
                  <span className="explore-label">Auto Now</span>
                </button>
                <button type="button" className="explore-tile" onClick={() => handleExplore('walk')}>
                  <span className="explore-icon bg-slate-soft">
                    <Footprints size={22} color="#0F172A" />
                  </span>
                  <span className="explore-label">Less Walk</span>
                </button>
                <button type="button" className="explore-tile" onClick={() => handleExplore('card')}>
                  <span className="explore-icon bg-green-soft">
                    <FileText size={22} color="#0B6E4F" />
                  </span>
                  <span className="explore-label">Saathi Card</span>
                </button>
              </div>

              {/* Tourist Heritage & Gateways */}
              <div className="section-mini-head" style={{ marginTop: 18 }}>
                Tourist &amp; Heritage Routes · पर्यटन (₹80 Day Pass)
              </div>
              <div className="tourist-strip" aria-label="Popular tourist routes">
                {[
                  ['station', 'bibi', 'Station → Bibi Ka Maqbara', 'Route 36 · Mini Taj'],
                  ['airport', 'cidco', 'Airport → CIDCO', 'Route 43 · City Entry'],
                  ['cbs', 'bibi', 'CBS → Bibi Ka Maqbara', 'Heritage Circuit'],
                  ['station', 'prozone', 'Station → Prozone Mall', 'Shopping & Food'],
                ].map(([fId, tId, title, sub]) => (
                  <button
                    key={`${fId}-${tId}`}
                    type="button"
                    className="tourist-chip"
                    onClick={() => {
                      const next = { ...form, from: fId, to: tId };
                      setForm(next);
                      runPlan(next);
                    }}
                  >
                    <strong>{title}</strong>
                    <span>{sub}</span>
                  </button>
                ))}
              </div>

              {/* Popular Places quick list */}
              <div className="section-mini-head" style={{ marginTop: 18 }}>
                Popular in Chhatrapati Sambhajinagar
              </div>
              <ul className="quick-list">
                {QUICK_DESTINATIONS.map((dest) => (
                  <li key={dest.id}>
                    <button
                      type="button"
                      className="quick-row"
                      onClick={() => handleQuickDestination(dest.id)}
                    >
                      <span className="quick-row-icon">
                        <MapPin size={17} />
                      </span>
                      <span className="quick-row-text">
                        <span className="quick-row-title">{dest.title}</span>
                        <span className="quick-row-sub">{dest.sub}</span>
                      </span>
                      <ArrowRight size={15} color="#94A3B8" />
                    </button>
                  </li>
                ))}
              </ul>

              {/* Gemini AI Bus Timetable Advisor (unique grounded AI use) */}
              <div style={{ marginTop: 18 }}>
                <AskTimetable
                  onSelectRoute={(rno) => {
                    const match = cityRoutes.find((r) => String(r.routeNo) === String(rno));
                    const ids = match?.placeIds || [];
                    if (ids.length >= 2) {
                      const nextForm = { ...form, from: ids[0], to: ids[ids.length - 1] };
                      setForm(nextForm);
                      runPlan(nextForm);
                    }
                  }}
                />
              </div>

              {/* Direct searchable Smart City Bus routes from the imported timetable */}
              {cityRoutes.length > 0 && (
                <details className="a11y-report-box" style={{ marginTop: 14 }}>
                  <summary className="a11y-report-summary">
                    <strong>City Bus Timetable ({cityRoutes.length} routes)</strong>
                    <span className="label-pill">PDF 2022</span>
                  </summary>
                  <ul className="quick-list" style={{ marginTop: 8 }}>
                    {cityRoutes
                      .filter((rt) => {
                        const q = searchText.trim().toLowerCase();
                        if (!q) return true;
                        const hay = `route ${rt.routeNo} ${rt.from} ${rt.to} ${(rt.stops || []).join(' ')}`.toLowerCase();
                        return hay.includes(q);
                      })
                      .map((rt) => (
                        <li key={rt.routeNo}>
                          <button
                            type="button"
                            className="quick-row"
                            onClick={() => {
                              const ids = rt.placeIds || [];
                              if (ids.length >= 2) {
                                const nextForm = { ...form, from: ids[0], to: ids[ids.length - 1] };
                                setForm(nextForm);
                                runPlan(nextForm);
                              }
                            }}
                          >
                            <span className="quick-row-icon" style={{ background: '#ECFDF5', color: '#0B6E4F' }}>
                              <Bus size={15} />
                            </span>
                            <span className="quick-row-text">
                              <span className="quick-row-title">
                                Route {rt.routeNo}: {rt.from} ↔ {rt.to}
                              </span>
                              <span className="quick-row-sub">
                                First {rt.firstBus} · Last {rt.lastBus} · ~{rt.headwayMin} min
                              </span>
                            </span>
                            <ArrowRight size={14} color="#94A3B8" />
                          </button>
                        </li>
                      ))}
                  </ul>
                </details>
              )}
            </div>
          )}

          {/* TAB 2: ROUTE (Full Pakka Plan + A->B red / B->C green Leaflet map + Uber/Rapido handoffs) */}
          {activeTab === 'route' && (
            <div className="fade-in">
              <div className="tab-inline-head">
                <button type="button" className="icon-btn" onClick={() => setActiveTab('plan')}>
                  ← Edit trip
                </button>
                <button
                  type="button"
                  className={`bole-pill bole-pill-sm ${listening ? 'listening' : ''}`}
                  onClick={handleToggleVoice}
                >
                  {listening ? <MicOff size={14} /> : <Mic size={14} />}
                  <span>{listening ? 'थांबा' : 'बोलें'}</span>
                </button>
              </div>
              <PlanResult
                result={planResult}
                initialErrand={pendingErrand}
                voiceLang={voiceLang}
                onListenPlan={handleReadAloud}
                onMakeCard={() => handleMakeCard()}
                makingCard={makingCard}
                cardError={cardError}
              />
            </div>
          )}

          {/* TAB 3: CARD (Large Marathi Saathi Card + WhatsApp share) */}
          {activeTab === 'card' && (
            <div className="fade-in">
              {cardData ? (
                <CardPreview cardData={cardData} onClose={() => setActiveTab('route')} />
              ) : (
                <div className="empty-state">
                  <div className="empty-state-icon">
                    <FileText size={20} />
                  </div>
                  <h2 className="empty-state-title">No Marathi card created yet</h2>
                  <p className="empty-state-desc">
                    Pick a route or tap below to generate a large-text Marathi Saathi card ready for WhatsApp.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ maxWidth: 260, marginTop: 12 }}
                    onClick={() => handleMakeCard()}
                    disabled={makingCard}
                  >
                    {makingCard ? 'Generating…' : 'Create card now'}
                  </button>
                  {cardError && (
                    <div className="notice notice-error" style={{ marginTop: 12 }}>
                      {cardError}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: MORE (Demo clock, max fare, less walking, voice language & data honesty) */}
          {activeTab === 'more' && (
            <MoreTab
              form={form}
              onFormChange={handleFormChange}
              voiceLang={voiceLang}
              onVoiceLangChange={setVoiceLang}
              onOpenVoice={handleToggleVoice}
              onShowPlan={() => runPlan()}
              canShowPlan={Boolean(form.from && form.to && form.arriveBy)}
              a11yCount={a11yActiveCount}
              onOpenA11y={() => setA11yOpen(true)}
            />
          )}
        </main>
      </div>

      <AccessibilitySheet
        open={a11yOpen}
        prefs={a11yPrefs}
        isSaved={a11ySaved}
        onChange={(next) => {
          setA11yPrefs(next);
          handleFormChange('lessWalking', Boolean(next.lessWalking || next.wheelchairMode));
        }}
        onClose={() => setA11yOpen(false)}
        onApplyTemp={() => {
          setA11yOpen(false);
          notifyHearing('Accessibility preferences applied for this trip.');
        }}
        onSaveDevice={() => {
          const ok = savePrefsToDevice(a11yPrefs);
          setA11ySaved(ok);
          setA11yOpen(false);
          notifyHearing(ok ? 'Preferences saved on this device.' : 'Applied for this session.');
        }}
        onClear={(emptyPrefs) => {
          clearSavedPrefs();
          setA11ySaved(false);
          setA11yPrefs(emptyPrefs);
          setA11yOpen(false);
        }}
      />

      <BottomNav
        activeTab={activeTab}
        onChange={setActiveTab}
        hasRoute={Boolean(planResult)}
        hasCard={Boolean(cardData)}
        listening={listening}
        onMicClick={handleToggleVoice}
      />

      {/* Top compact toast (never covers the map or bottom bar) */}
      {(parsing || (!voiceGuideOpen && voiceStatus)) && (
        <div
          className={`voice-top-toast no-print ${voiceError ? 'is-error' : ''}`}
          role="status"
          aria-live="polite"
        >
          <div className="voice-float-text">
            {parsing
              ? `Finding route (${parseSource === 'gemini' ? 'Gemini AI' : 'parser'})…`
              : voiceStatus}
            {parseSource && !parsing && (
              <span className="voice-source-tag">
                {parseSource === 'gemini' ? 'Gemini AI' : 'Parser'}
              </span>
            )}
          </div>
          {!parsing && (
            <button
              type="button"
              className="voice-float-close"
              aria-label="Dismiss voice message"
              onClick={() => {
                setVoiceStatus('');
                setVoiceError(false);
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>
      )}

      {/* Guided Marathi/Hindi/English Voice Sheet showing exact speaking format */}
      {voiceGuideOpen && (
        <div className="a11y-backdrop" role="dialog" aria-modal="true" aria-label="Voice trip assistant">
          <div className="voice-guide-sheet fade-in">
            <div className="a11y-sheet-head" style={{ marginBottom: 10 }}>
              <div>
                <div className="a11y-eyebrow">बोलून प्रवास ठरवा · Voice Assistant</div>
                <h2 className="a11y-title" style={{ fontSize: 20 }}>
                  {listening ? 'ऐकत आहे… बोला!' : 'या फॉरमॅटमध्ये बोला'}
                </h2>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  recognizerRef.current?.stop();
                  setListening(false);
                  setVoiceGuideOpen(false);
                }}
              >
                <X size={15} /> Close
              </button>
            </div>

            <div className="voice-format-card">
              <strong>कुठून → कुठे → कधी पर्यंत</strong>
              <span>From → To → Arrive by time</span>
            </div>

            {voiceStatus && (
              <p className={`bole-status ${voiceError ? 'is-error' : ''}`} style={{ marginLeft: 0 }}>
                {voiceStatus}
              </p>
            )}

            <div className="voice-example-list">
              {[
                'घरून रेल्वे स्टेशनला ५ वाजेपर्यंत जायचं आहे',
                'सिडको पासून गुलमंडीला ४ वाजेपर्यंत',
                'From MIT to station by 5 pm',
                'घर से रेलवे स्टेशन 5 बजे तक',
              ].map((ex) => (
                <button
                  key={ex}
                  type="button"
                  className="voice-example-btn"
                  onClick={() => {
                    recognizerRef.current?.stop();
                    setListening(false);
                    setVoiceGuideOpen(false);
                    setSearchText(ex);
                    handleSearchParse(ex, { autoPlan: true });
                  }}
                >
                  “{ex}”
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              {interimTranscript.trim() && (
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => {
                    const phrase = interimTranscript.trim();
                    recognizerRef.current?.stop();
                    setListening(false);
                    setVoiceGuideOpen(false);
                    setInterimTranscript('');
                    handleVoiceUtterance(phrase);
                  }}
                >
                  Done · Search now
                </button>
              )}
              <button
                type="button"
                className={`btn ${listening ? 'btn-secondary' : 'btn-primary'}`}
                style={{ flex: 1 }}
                onClick={handleToggleVoice}
              >
                {listening ? 'थांबा · Stop' : 'पुन्हा बोला · Speak'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
