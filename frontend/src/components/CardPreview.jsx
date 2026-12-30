import React from 'react';
import { ExternalLink, MessageCircle, X } from 'lucide-react';

export default function CardPreview({ cardData, onClose }) {
  if (!cardData) return null;

  const cardUrl = `${window.location.origin}/card#${encodeURIComponent(JSON.stringify(cardData))}`;
  const shareMessage = `${cardData.shareText}\n\n${cardUrl}`;
  const waUrl = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;

  return (
    <section className="panel fade-in" style={{ marginTop: '20px' }} aria-label="Marathi card preview">
      <div className="panel-section">
        <div className="section-heading">
          <span>Marathi Traveller Card</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="label-pill">Source: {cardData.source}</span>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close preview">
              <X size={14} />
              Close
            </button>
          </div>
        </div>

        <article className="marathi-card">
          <h2 className="marathi-card-title">{cardData.title}</h2>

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
        </article>

        <div className="btn-row">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary"
          >
            <MessageCircle size={16} />
            Send on WhatsApp
          </a>
          <a
            href={cardUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary"
          >
            <ExternalLink size={16} />
            Open card
          </a>
        </div>
      </div>
    </section>
  );
}
