import React, { useMemo } from 'react';
import { ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';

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
