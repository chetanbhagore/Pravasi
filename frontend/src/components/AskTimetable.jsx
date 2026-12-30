import React, { useState } from 'react';
import { Bus, Mic, Send, Sparkles, Volume2 } from 'lucide-react';
import { ask } from '../api.js';
import {
  createRecognizer,
  hasVoiceForLang,
  isSpeechRecognitionSupported,
  speakText,
} from '../voice.js';

const SUGGESTIONS_PLAN = [
  'Which bus goes to Waluj after 6 PM?',
  'मला विमानतळाला जाण्यासाठी कोणती बस आहे?',
  'Is ₹80 day pass worth it for 3 trips?',
  'Last bus from CIDCO to BAMU?',
];

const SUGGESTIONS_ROUTE = [
  'Explain this route in simple Marathi for Aaji',
  'Should I wait for the bus or take auto?',
  'What is the last bus time on this route?',
];

export default function AskTimetable({ planResult = null, voiceLang = 'mr-IN', onSelectRoute = null }) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [listeningAsk, setListeningAsk] = useState(false);
  const [error, setError] = useState('');
  const [reply, setReply] = useState(null);

  const suggestions = planResult ? SUGGESTIONS_ROUTE : SUGGESTIONS_PLAN;

  const buildPlanContext = () => {
    if (!planResult) return null;
    return {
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
    };
  };

  const handleAsk = async (qOverride) => {
    const q = (qOverride ?? question).trim();
    if (!q) return;
    setQuestion(q);
    setLoading(true);
    setError('');
    try {
      const res = await ask(q, buildPlanContext());
      setReply(res);
    } catch (err) {
      setError(err.message || 'Could not answer right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="ask-ai-card" aria-label="Ask Gemini Bus Advisor">
      <div className="ask-ai-head">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Sparkles size={15} color="#0B6E4F" />
          <strong>Ask Pravasi AI (City Bus Timetable)</strong>
        </span>
        <span className="label-pill">GEMINI</span>
      </div>

      <form
        className="ask-ai-form"
        onSubmit={(e) => {
          e.preventDefault();
          handleAsk();
        }}
      >
        <input
          type="text"
          className="ask-ai-input"
          maxLength={300}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask in Marathi, Hindi, or English…"
          aria-label="Ask about Chhatrapati Sambhajinagar city bus routes"
        />
        {isSpeechRecognitionSupported() && (
          <button
            type="button"
            className="compare-act-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0 10px',
              background: listeningAsk ? '#FFC400' : undefined,
              color: listeningAsk ? '#0F172A' : undefined,
            }}
            aria-label="Ask by voice"
            onClick={() => {
              if (listeningAsk) return;
              const rec = createRecognizer({
                lang: voiceLang,
                onResult: ({ finalText, interimText }) => {
                  if (interimText) setQuestion(interimText);
                  if (finalText) {
                    setListeningAsk(false);
                    handleAsk(finalText);
                  }
                },
                onError: () => setListeningAsk(false),
                onEnd: () => setListeningAsk(false),
              });
              if (rec) {
                setListeningAsk(true);
                rec.start();
              }
            }}
          >
            <Mic size={14} />
          </button>
        )}
        <button type="submit" className="ask-ai-btn" disabled={loading || !question.trim()}>
          <Send size={14} />
          {loading ? '…' : 'Ask'}
        </button>
      </form>

      <div className="presets-row" style={{ marginTop: 8 }}>
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            className="preset-btn"
            onClick={() => handleAsk(s)}
            disabled={loading}
          >
            {s}
          </button>
        ))}
      </div>

      {error && (
        <div className="notice notice-error" style={{ marginTop: 8 }} role="alert">
          <span>{error}</span>
        </div>
      )}

      {reply && (
        <div className="ask-ai-reply" role="status" aria-live="polite">
          <div className="ask-ai-reply-top">
            <span className={`barrier-pill ${reply.source === 'gemini' ? 'VERIFIED' : ''}`}>
              {reply.source === 'gemini' ? 'GEMINI AI' : 'TIMETABLE SEARCH'}
            </span>
            <span className="gps-note">19-route timetable ({reply.timetableDate})</span>
            <button
              type="button"
              className="compare-act-btn"
              style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 4 }}
              onClick={() => speakText(reply.answer, hasVoiceForLang(voiceLang) ? voiceLang : 'en-IN')}
            >
              <Volume2 size={12} />
              Listen
            </button>
          </div>
          <ul className="ask-ai-bullets">
            {reply.answer
              .replace(/\s+(?=Route\s+\d+)/g, '\n')
              .split(/\n+|(?<=[.।])\s+/)
              .map((line) => line.trim())
              .filter(Boolean)
              .map((line, i) => (
                <li key={i}>{line}</li>
              ))}
          </ul>
          {reply.matchedRoutes?.length > 0 && (
            <div className="ask-route-chips">
              {reply.matchedRoutes.map((rno) => (
                <button
                  key={rno}
                  type="button"
                  className="ask-route-chip"
                  onClick={() => onSelectRoute?.(rno)}
                >
                  <Bus size={12} />
                  Route {rno}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
