import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';
import VoiceBar from './VoiceBar.jsx';
import {
  buildSpokenCardSummary,
  classifyVoiceUtterance,
  createRecognizer,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakText,
  stopSpeaking,
} from '../voice.js';

const I_REACHED_URL = `https://wa.me/?text=${encodeURIComponent('मी सुखरूप पोहोचलो आहे.')}`;

function decodeCardFromHash() {
  try {
    const raw = window.location.hash.slice(1);
    if (!raw) return null;
    const parsed = JSON.parse(decodeURIComponent(raw));
    if (!parsed || typeof parsed !== 'object' || !parsed.title || !Array.isArray(parsed.lines)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export default function CardPage() {
  const cardData = useMemo(() => decodeCardFromHash(), []);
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

  const handleToggleListen = useCallback(() => {
    if (listening) {
      recognizerRef.current?.stop();
      setListening(false);
      return;
    }
    stopSpeaking();
    setSpeaking(false);
    setStatusKind('info');
    setStatusText('ऐकत आहे… "कार्ड ऐका" किंवा "पोहोचलो" म्हणा');
    const rec = createRecognizer({
      lang,
      onResult: ({ finalText, interimText }) => {
        if (interimText) setStatusText(`ऐकत आहे: "${interimText}"`);
        if (finalText) {
          const classified = classifyVoiceUtterance(finalText);
          if (classified.type === 'command' && classified.action === 'read_aloud') {
            handleReadAloud();
          } else if (classified.type === 'command' && classified.action === 'i_reached') {
            window.open(I_REACHED_URL, '_blank', 'noreferrer');
            setStatusText('WhatsApp उघडत आहे — पाठवण्यासाठी Send दाबा.');
          } else if (classified.type === 'command' && classified.action === 'stop') {
            stopSpeaking();
            setSpeaking(false);
          } else {
            setStatusText(`ऐकलं: "${finalText}"`);
          }
        }
      },
      onError: (code) => {
        setStatusKind('error');
        setStatusText(`Voice error (${code}).`);
        setListening(false);
      },
      onEnd: () => setListening(false),
    });
    if (!rec) return;
    recognizerRef.current = rec;
    setListening(true);
    rec.start();
  }, [handleReadAloud, lang, listening]);

  useEffect(() => () => {
    recognizerRef.current?.stop();
    stopSpeaking();
  }, []);

  if (!cardData) {
    return (
      <main className="card-shell">
        <div className="marathi-card">
          <div className="notice notice-error" role="alert">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>हे प्रवास कार्ड उघडता आले नाही. कृपया पाठवणाऱ्याकडून नवीन लिंक मागा.</span>
          </div>
          <a href="/" className="btn btn-secondary">
            <ArrowLeft size={16} />
            नवीन प्रवास शोधा
          </a>
        </div>
      </main>
    );
  }

  return (
    <main className="card-shell">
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
        canReadAloud
        readLabel="कार्ड ऐका"
        compact
      />

      <article className="marathi-card fade-in">
        <h1 className="marathi-card-title">{cardData.title}</h1>

        <ol className="marathi-card-lines">
          {cardData.lines.map((line, idx) => (
            <li key={idx}>{line}</li>
          ))}
        </ol>

        {cardData.switchLine && (
          <div className="marathi-switch-line">{cardData.switchLine}</div>
        )}

        {cardData.sample && cardData.sampleNote && (
          <p className="marathi-sample-note">{cardData.sampleNote}</p>
        )}

        <a
          href={I_REACHED_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-primary"
        >
          <CheckCircle2 size={18} />
          पोहोचल्याचं कळवा
        </a>
      </article>
    </main>
  );
}
