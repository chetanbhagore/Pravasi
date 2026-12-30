import React from 'react';
import { buildReachedUrl, buildWhatsAppShareUrl } from '../copy.js';

const DEVANAGARI_INDEX = ['१', '२', '३', '४', '५', '६'];

export default function CardView({
  cardData,
  standalone = false,
  onBack,
  onReadAloud,
  speaking,
  ttsSupported,
  checkedAt,
}) {
  if (!cardData) {
    return (
      <section className="panel" aria-label="Missing travel card">
        <h2 className="hero-title">कार्ड उघडता आले नाही</h2>
        <p className="hero-sub">
          This card link is empty or damaged. Ask the person who planned the trip to send the WhatsApp link again.
        </p>
        <a className="btn btn-primary" href="/">
          नवीन प्रवास ठरवा · Plan a trip
        </a>
      </section>
    );
  }

  const shareUrl = buildWhatsAppShareUrl(cardData);
  const reachedUrl = buildReachedUrl();

  return (
    <section aria-label="Marathi family travel card">
      <div className="saathi-card">
        <div className="saathi-eyebrow">साथी कार्ड · नक्की पोहोचा</div>
        <h2 className="saathi-title">{cardData.title}</h2>

        <ol className="saathi-steps">
          {cardData.lines.map((line, idx) => (
            <li key={`${idx}-${line.slice(0, 12)}`} className="saathi-step">
              <span className="saathi-num" aria-hidden="true">
                {DEVANAGARI_INDEX[idx] || idx + 1}
              </span>
              <span>{line}</span>
            </li>
          ))}
        </ol>

        {cardData.switchLine && (
          <div className="saathi-switch" role="note">
            ⚠️ {cardData.switchLine}
          </div>
        )}

        {cardData.sample && (
          <div className="saathi-sample" role="note">
            {cardData.sampleNote || 'ही नमुना माहिती आहे.'} (Sample data — not field-verified yet)
          </div>
        )}

        {checkedAt && (
          <p className="small-note" style={{ marginTop: 0, marginBottom: 14 }}>
            माहिती तपासल्याची तारीख / Checked: {checkedAt} · Source: {cardData.source}
          </p>
        )}

        <div className="btn-row no-print">
          {standalone ? (
            <a className="btn btn-whatsapp" href={reachedUrl} target="_blank" rel="noreferrer">
              पोहोचल्याचं कळवा (WhatsApp)
            </a>
          ) : (
            <a className="btn btn-whatsapp" href={shareUrl} target="_blank" rel="noreferrer">
              Send on WhatsApp · व्हॉट्सॲपवर पाठवा
            </a>
          )}

          {ttsSupported && (
            <button type="button" className="btn btn-secondary" onClick={onReadAloud}>
              {speaking ? 'बंद करा · Stop audio' : 'वाचून दाखवा · Read card aloud'}
            </button>
          )}

          {standalone && (
            <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
              Save / Print card
            </button>
          )}

          {!standalone && onBack && (
            <button type="button" className="btn btn-secondary" onClick={onBack}>
              Back to plan · मागे जा
            </button>
          )}
        </div>

        <p className="footer-note no-print">
          {standalone
            ? 'बटण दाबल्यावर WhatsApp उघडेल — मेसेज पाठवण्यासाठी Send दाबा.'
            : 'Opens WhatsApp with the full Marathi card and link ready to send.'}
        </p>
      </div>
    </section>
  );
}
