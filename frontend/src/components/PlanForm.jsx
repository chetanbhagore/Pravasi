import React from 'react';
import { ArrowRight, ArrowUpDown, AlertCircle, CornerDownLeft } from 'lucide-react';

const MAX_TEXT_LENGTH = 300;

const SAMPLE_PROMPTS = [
  {
    label: 'Home to Station (10:00)',
    text: 'आईला १० पर्यंत घरून स्टेशनला जायचं आहे',
  },
  {
    label: 'Low walking',
    text: 'Need to reach station by 10 from home, cannot walk much',
  },
  {
    label: 'CIDCO to Kranti Chowk',
    text: 'CIDCO to Kranti Chowk by 9',
  },
];

export default function PlanForm({
  places,
  placesLoading,
  placesError,
  onRetryPlaces,
  text,
  onTextChange,
  onFillDetails,
  parsing,
  parseError,
  form,
  onFormChange,
  onSwapPlaces,
  activeFilter,
  onApplyFilter,
  missingFields,
  onShowPlan,
  planning,
  planError,
}) {
  const isMissing = (field) => missingFields.includes(field);

  const handleSubmit = (e) => {
    e.preventDefault();
    onShowPlan();
  };

  return (
    <form className="panel" onSubmit={handleSubmit} noValidate>
      <div className="panel-section">
        <div className="section-heading">
          <span>Natural Language Input</span>
          <span className="tabular" style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>
            {text.length}/{MAX_TEXT_LENGTH}
          </span>
        </div>

        <div className="field-group">
          <label htmlFor="plain-request" className="field-label">
            Describe your trip in Marathi or English
          </label>
          <textarea
            id="plain-request"
            className="textarea"
            maxLength={MAX_TEXT_LENGTH}
            value={text}
            onChange={(e) => onTextChange(e.target.value)}
            placeholder="उदा. आईला १० पर्यंत घरून स्टेशनला जायचं आहे, जास्त चालता येत नाही"
          />
          <div className="presets-row" aria-label="Sample prompts">
            {SAMPLE_PROMPTS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                className="preset-btn"
                onClick={() => onTextChange(chip.text)}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        {parseError && (
          <div className="notice notice-error" role="alert">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{parseError}</span>
          </div>
        )}

        <button
          type="button"
          className="btn btn-secondary"
          onClick={onFillDetails}
          disabled={parsing || !text.trim()}
        >
          <CornerDownLeft size={16} />
          {parsing ? 'Parsing...' : 'Fill details'}
        </button>
      </div>

      <div className="panel-section">
        <div className="section-heading">
          <span>Route Parameters</span>
          <button
            type="button"
            className="icon-btn"
            onClick={onSwapPlaces}
            aria-label="Swap origin and destination"
          >
            <ArrowUpDown size={13} />
            Swap
          </button>
        </div>

        {placesError && (
          <div className="notice notice-error" role="alert">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div style={{ flex: 1 }}>
              <div>{placesError}</div>
              <button
                type="button"
                className="icon-btn"
                style={{ marginTop: '8px' }}
                onClick={onRetryPlaces}
              >
                Try again
              </button>
            </div>
          </div>
        )}

        <div className="segmented-control" role="group" aria-label="Quick preferences">
          <button
            type="button"
            className={`seg-btn ${activeFilter === 'cheapest' ? 'active' : ''}`}
            onClick={() => onApplyFilter('cheapest')}
          >
            Cheapest
          </button>
          <button
            type="button"
            className={`seg-btn ${activeFilter === 'less_walk' ? 'active' : ''}`}
            onClick={() => onApplyFilter('less_walk')}
          >
            Less walk
          </button>
          <button
            type="button"
            className={`seg-btn ${activeFilter === 'budget_150' ? 'active' : ''}`}
            onClick={() => onApplyFilter('budget_150')}
          >
            Max ₹150
          </button>
        </div>

        <div className={`field-group ${isMissing('from') ? 'field-missing' : ''}`}>
          <label htmlFor="from-place" className="field-label">
            <span>Origin</span>
            {isMissing('from') && <span className="missing-text">Required</span>}
          </label>
          <select
            id="from-place"
            className="select"
            value={form.from}
            onChange={(e) => onFormChange('from', e.target.value)}
            disabled={placesLoading}
          >
            <option value="">{placesLoading ? 'Loading places...' : 'Select origin'}</option>
            {places.map((p) => (
              <option key={p.id} value={p.id}>
                {p.en} ({p.mr})
              </option>
            ))}
          </select>
        </div>

        <div className={`field-group ${isMissing('to') ? 'field-missing' : ''}`}>
          <label htmlFor="to-place" className="field-label">
            <span>Destination</span>
            {isMissing('to') && <span className="missing-text">Required</span>}
          </label>
          <select
            id="to-place"
            className="select"
            value={form.to}
            onChange={(e) => onFormChange('to', e.target.value)}
            disabled={placesLoading}
          >
            <option value="">{placesLoading ? 'Loading places...' : 'Select destination'}</option>
            {places.map((p) => (
              <option key={p.id} value={p.id}>
                {p.en} ({p.mr})
              </option>
            ))}
          </select>
        </div>

        <div className="field-row">
          <div className={`field-group ${isMissing('arriveBy') ? 'field-missing' : ''}`}>
            <label htmlFor="arrive-by" className="field-label">
              <span>Arrive by</span>
              {isMissing('arriveBy') && <span className="missing-text">Required</span>}
            </label>
            <input
              id="arrive-by"
              type="time"
              className="input tabular"
              value={form.arriveBy}
              onChange={(e) => onFormChange('arriveBy', e.target.value)}
            />
          </div>

          <div className="field-group">
            <label htmlFor="max-fare" className="field-label">
              <span>Max fare (₹)</span>
            </label>
            <input
              id="max-fare"
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              className="input tabular"
              placeholder="Optional"
              value={form.maxFare}
              onChange={(e) => onFormChange('maxFare', e.target.value)}
            />
          </div>
        </div>

        <div className="field-group">
          <label className="checkbox-label">
            <input
              type="checkbox"
              className="checkbox-input"
              checked={form.lessWalking}
              onChange={(e) => onFormChange('lessWalking', e.target.checked)}
            />
            <span>Prioritize less walking</span>
          </label>
        </div>

        <div className="field-group">
          <label htmlFor="demo-time" className="field-label">
            <span>Demo clock</span>
          </label>
          <input
            id="demo-time"
            type="time"
            className="input tabular"
            value={form.now}
            onChange={(e) => onFormChange('now', e.target.value)}
          />
          <span className="field-hint">Optional test time (e.g. 08:00, 09:05, 09:40).</span>
        </div>

        {planError && (
          <div className="notice notice-error" style={{ marginTop: '14px' }} role="alert">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{planError}</span>
          </div>
        )}

        <div className="btn-row">
          <button type="submit" className="btn btn-primary" disabled={planning}>
            {planning ? 'Calculating route...' : 'Show plan'}
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </form>
  );
}
