import React from 'react';
import { VOICE_LANGUAGES } from '../voice.js';

export default function VoiceBar({
  supported,
  ttsSupported,
  lang,
  onLangChange,
  listening,
  speaking,
  statusText,
  statusKind,
  onToggleListen,
  onReadAloud,
  canReadAloud,
  readLabel = 'ऐका',
  compact = false,
}) {
  return (
    <section className="voice-bar no-print" aria-label="Voice mode controls">
      <div className="voice-bar-top">
        <span className="voice-title">Voice Mode · बोलून वापरा</span>
        <div className="lang-group" role="group" aria-label="Voice language">
          {VOICE_LANGUAGES.map((opt) => (
            <button
              key={opt.code}
              type="button"
              className={`lang-btn ${lang === opt.code ? 'active' : ''}`}
              aria-pressed={lang === opt.code}
              onClick={() => onLangChange(opt.code)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="voice-actions">
        <button
          type="button"
          className={`btn-voice ${listening ? 'listening' : ''}`}
          onClick={onToggleListen}
          disabled={!supported}
          aria-pressed={listening}
        >
          {listening ? 'थांबा · Stop listening' : 'बोला · Tap & speak'}
        </button>

        {ttsSupported && canReadAloud && (
          <button
            type="button"
            className="btn-listen"
            onClick={onReadAloud}
            aria-pressed={speaking}
          >
            {speaking ? 'बंद · Stop audio' : readLabel}
          </button>
        )}
      </div>

      {!supported ? (
        <p className="voice-status error" role="status">
          Voice input works best in Chrome or Android Chrome. Type your trip or tap a sample chip below.
        </p>
      ) : statusText ? (
        <p
          className={`voice-status ${statusKind === 'error' ? 'error' : listening ? 'active' : ''}`}
          role="status"
          aria-live="polite"
        >
          {statusText}
        </p>
      ) : null}

      {!compact && supported && (
        <details className="voice-help">
          <summary>Voice commands you can say</summary>
          <ul>
            <li>Speak a trip: “आईला १० पर्यंत घरून स्टेशनला जायचं आहे”</li>
            <li>“Show plan” / “प्लॅन दाखवा”</li>
            <li>“Read aloud” / “वाचून दाखवा”</li>
            <li>“Make card” / “कार्ड बनवा”</li>
            <li>“Open maps” / “नकाशा उघडा”</li>
            <li>“WhatsApp” / “पाठवा” · “Stop” / “थांबा” · “Reset” / “नवीन प्रवास”</li>
          </ul>
        </details>
      )}
    </section>
  );
}
