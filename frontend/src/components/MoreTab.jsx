import React from 'react';
import { Accessibility, ChevronRight, Clock, Footprints, Info, Mic, Wallet } from 'lucide-react';
import { VOICE_LANGUAGES } from '../voice.js';

export default function MoreTab({
  form,
  onFormChange,
  voiceLang,
  onVoiceLangChange,
  onOpenVoice,
  onShowPlan,
  canShowPlan,
  a11yCount,
  onOpenA11y,
}) {
  return (
    <section className="more-section fade-in" aria-label="Settings and trip preferences">
      <h2 className="sheet-title">Preferences &amp; Help</h2>

      <div className="settings-card">
        <button type="button" className="settings-row settings-row-btn" onClick={onOpenA11y}>
          <div className="settings-row-left">
            <Accessibility size={19} className="settings-icon" />
            <div>
              <div className="settings-label">Accessibility &amp; Mobility Preferences</div>
              <div className="settings-sub">
                {a11yCount > 0
                  ? `${a11yCount} preference(s) active — Wheelchair, Visual, Hearing`
                  : 'Wheelchair, Visual & Hearing modes (optional)'}
              </div>
            </div>
          </div>
          <ChevronRight size={18} color="#64748B" />
        </button>

        <div className="settings-row">
          <div className="settings-row-left">
            <Clock size={19} className="settings-icon" />
            <div>
              <div className="settings-label">Demo clock</div>
              <div className="settings-sub">Test 08:00 (bus), 09:05 (auto), 09:40 (late)</div>
            </div>
          </div>
          <input
            type="time"
            aria-label="Demo clock"
            className="settings-input tabular"
            value={form.now}
            onChange={(e) => onFormChange('now', e.target.value)}
          />
        </div>

        <div className="settings-row">
          <div className="settings-row-left">
            <Wallet size={19} className="settings-icon" />
            <div>
              <div className="settings-label">Max fare budget (₹)</div>
              <div className="settings-sub">Warn if backup auto exceeds this</div>
            </div>
          </div>
          <input
            type="number"
            min="0"
            inputMode="numeric"
            aria-label="Max fare budget"
            placeholder="Any"
            className="settings-input tabular"
            style={{ width: 92 }}
            value={form.maxFare}
            onChange={(e) => onFormChange('maxFare', e.target.value)}
          />
        </div>

        <label className="settings-row" style={{ cursor: 'pointer' }}>
          <div className="settings-row-left">
            <Footprints size={19} className="settings-icon" />
            <div>
              <div className="settings-label">Less walking</div>
              <div className="settings-sub">Prefer auto if bus walk exceeds 15 min</div>
            </div>
          </div>
          <input
            type="checkbox"
            className="checkbox-input"
            checked={form.lessWalking}
            onChange={(e) => onFormChange('lessWalking', e.target.checked)}
          />
        </label>
      </div>

      <div className="settings-card" style={{ marginTop: 14 }}>
        <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
          <div className="settings-row-left">
            <Mic size={19} className="settings-icon" />
            <div>
              <div className="settings-label">Voice language (बोलें)</div>
              <div className="settings-sub">Browser Web Speech API (zero AI cost)</div>
            </div>
          </div>
          <div className="lang-group" style={{ width: '100%' }}>
            {VOICE_LANGUAGES.map((opt) => (
              <button
                key={opt.code}
                type="button"
                className={`lang-btn ${voiceLang === opt.code ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => onVoiceLangChange(opt.code)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button type="button" className="settings-row settings-row-btn" onClick={onOpenVoice}>
          <div className="settings-row-left">
            <Mic size={19} className="settings-icon" />
            <div>
              <div className="settings-label">Try voice command now</div>
              <div className="settings-sub">Say “आईला १० पर्यंत स्टेशनला जायचं आहे” or “Show plan”</div>
            </div>
          </div>
          <ChevronRight size={18} color="#64748B" />
        </button>

        {canShowPlan && (
          <button type="button" className="settings-row settings-row-btn" onClick={onShowPlan}>
            <div className="settings-row-left">
              <Clock size={19} className="settings-icon" />
              <div>
                <div className="settings-label">Recalculate route with these settings</div>
                <div className="settings-sub">Updates switch time and backup warning</div>
              </div>
            </div>
            <ChevronRight size={18} color="#64748B" />
          </button>
        )}
      </div>

      <div className="settings-card" style={{ marginTop: 14 }}>
        <div className="settings-row">
          <div className="settings-row-left" style={{ alignItems: 'flex-start' }}>
            <Info size={19} className="settings-icon" style={{ marginTop: 2 }} />
            <div>
              <div className="settings-label">Data honesty · Pravasi</div>
              <div className="settings-sub" style={{ lineHeight: 1.45 }}>
                All 22 Chhatrapati Sambhajinagar destinations use real OpenStreetMap coordinates.
                Route times and fares are marked <strong>TIMETABLE</strong> or <strong>ESTIMATE</strong>{' '}
                (sample data). We never fake live bus GPS or scrape Uber/Rapido fares.
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="more-commands">
        <div className="settings-label" style={{ marginBottom: 6 }}>Voice commands</div>
        <ul>
          <li>Speak any trip: “घरून स्टेशनला १० पर्यंत”</li>
          <li>“Show plan” / “प्लॅन दाखवा”</li>
          <li>“Make card” / “कार्ड बनवा”</li>
          <li>“Read aloud” / “वाचून दाखवा”</li>
          <li>“Open maps” / “नकाशा उघडा” · “WhatsApp” / “पाठवा”</li>
          <li>“Stop” / “थांबा” · “Reset” / “नवीन प्रवास”</li>
        </ul>
      </div>
    </section>
  );
}
