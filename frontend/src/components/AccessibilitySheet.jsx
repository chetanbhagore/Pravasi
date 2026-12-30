import React from 'react';
import { Accessibility, Ear, Eye, X } from 'lucide-react';
import { DEFAULT_A11Y_PREFS } from '../accessibility.js';

const MODE_CARDS = [
  {
    key: 'wheelchairMode',
    title: 'Wheelchair Mode',
    desc: 'Find journeys with fewer physical barriers. Prefers zero-transfer, lower-walking options when step-free audits are unknown.',
    Icon: Accessibility,
    bullets: [
      'Prefer step-free routes & avoid stairs',
      'Minimise walking and transfers',
      'Highlight UNKNOWN ramps, slopes & boarding',
    ],
    presets: { avoidStairs: true, fewerTransfers: true, lessWalking: true },
  },
  {
    key: 'visualAssistance',
    title: 'Visual Assistance',
    desc: 'Navigate confidently using spoken guidance, larger text, and stronger visual contrast.',
    Icon: Eye,
    bullets: [
      'Screen-reader-friendly announcements',
      'Voice search & spoken route summaries',
      'Larger text & optional high contrast',
    ],
    presets: { voiceGuidance: true, largeText: true, highContrast: true },
  },
  {
    key: 'hearingAssistance',
    title: 'Hearing Assistance',
    desc: 'Never miss an important journey update with prominent text alerts and vibration where supported.',
    Icon: Ear,
    bullets: [
      'Clear visual banners on route & switch changes',
      'Device vibration alert (where supported)',
      'Text-based trip instructions & cards',
    ],
    presets: { visualAlerts: true },
  },
];

const TOGGLE_ITEMS = [
  { key: 'lessWalking', label: 'Less walking' },
  { key: 'avoidStairs', label: 'Avoid stairs' },
  { key: 'fewerTransfers', label: 'Fewer transfers' },
  { key: 'voiceGuidance', label: 'Voice assistance' },
  { key: 'visualAlerts', label: 'Visual & vibration alerts' },
  { key: 'highContrast', label: 'High contrast' },
  { key: 'largeText', label: 'Larger text' },
];

export default function AccessibilitySheet({
  open,
  prefs,
  isSaved,
  onChange,
  onClose,
  onApplyTemp,
  onSaveDevice,
  onClear,
}) {
  if (!open) return null;

  const toggleModeCard = (card) => {
    const nextValue = !prefs[card.key];
    const patch = { [card.key]: nextValue };
    if (nextValue) {
      Object.assign(patch, card.presets);
    }
    onChange({ ...prefs, ...patch });
  };

  const toggleSingle = (key) => {
    onChange({ ...prefs, [key]: !prefs[key] });
  };

  return (
    <div className="a11y-backdrop" role="dialog" aria-modal="true" aria-labelledby="a11y-title">
      <div className="a11y-sheet fade-in">
        <div className="a11y-sheet-head">
          <div>
            <div className="a11y-eyebrow">Inclusive Mobility Engine</div>
            <h2 id="a11y-title" className="a11y-title">
              Travel your way. Without barriers.
            </h2>
            <p className="a11y-sub">
              Tell us what makes your journey comfortable. Preferences adjust your route ranking — no personal medical details needed.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close accessibility preferences">
            <X size={16} />
          </button>
        </div>

        <div className="a11y-cards">
          {MODE_CARDS.map((card) => {
            const active = Boolean(prefs[card.key]);
            const Icon = card.Icon;
            return (
              <button
                key={card.key}
                type="button"
                className={`a11y-mode-card ${active ? 'active' : ''}`}
                aria-pressed={active}
                onClick={() => toggleModeCard(card)}
              >
                <div className="a11y-mode-top">
                  <span className="a11y-mode-icon">
                    <Icon size={20} />
                  </span>
                  <span className="a11y-mode-title">{card.title}</span>
                  <span className="a11y-check">{active ? 'ON' : 'OFF'}</span>
                </div>
                <p className="a11y-mode-desc">{card.desc}</p>
                <ul className="a11y-mode-list">
                  {card.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </button>
            );
          })}
        </div>

        <div className="a11y-toggles-box">
          <div className="section-mini-head" style={{ marginBottom: 8 }}>
            Combine individual preferences
          </div>
          <div className="a11y-toggle-grid">
            {TOGGLE_ITEMS.map((item) => (
              <label key={item.key} className="a11y-toggle-chip">
                <input
                  type="checkbox"
                  checked={Boolean(prefs[item.key])}
                  onChange={() => toggleSingle(item.key)}
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        </div>

        <p className="gps-note" style={{ margin: '10px 0 12px' }}>
          Honesty rule: Barrier audits (stairs, ramps, slopes, crossings, bus boarding) are marked{' '}
          <strong>UNKNOWN</strong> until field-verified. Unknown is never treated as verified.
        </p>

        <div className="a11y-actions">
          <button type="button" className="btn btn-primary" onClick={onApplyTemp}>
            Use for this trip
          </button>
          <button type="button" className="btn btn-secondary" onClick={onSaveDevice}>
            {isSaved ? 'Update saved profile' : 'Save on this device'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              onClear({ ...DEFAULT_A11Y_PREFS });
            }}
          >
            Skip / Clear all
          </button>
        </div>
      </div>
    </div>
  );
}
