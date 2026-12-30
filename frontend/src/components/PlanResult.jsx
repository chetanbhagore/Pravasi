import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bus,
  CarTaxiFront,
  Clock,
  Info,
  Share2,
} from 'lucide-react';
import RouteMap from './RouteMap.jsx';

const WARNING_TEXT = {
  BACKUP_OVER_BUDGET: 'Backup auto fare is above your max fare.',
  SHORT_MARGIN: 'Little spare time left before your arrival time.',
  SHORT_WAIT: 'Short wait margin for the bus.',
  LESS_WALKING_AUTO: 'Switched to auto to keep walking low.',
};

function getStatusMessage(result) {
  switch (result.status) {
    case 'OK':
      return `Leave by ${result.leaveBy}. Take the bus with an auto backup ready.`;
    case 'BACKUP_ONLY':
      return `Take an auto now (leave by ${result.leaveBy}). Too late to wait for the bus.`;
    case 'TIGHT':
      return `Take an auto now (leave by ${result.leaveBy}). Little spare time.`;
    case 'TOO_LATE':
      return `Too late to arrive by ${result.arriveBy}. Earliest arrival by auto is ${result.earliestArrival}.`;
    default:
      return `Leave by ${result.leaveBy}.`;
  }
}

export default function PlanResult({
  result,
  previewFrom,
  previewTo,
  places,
  onMakeCard,
  makingCard,
  cardError,
}) {
  const [viewMode, setViewMode] = useState('both');

  if (!result) {
    return (
      <section className="panel" aria-label="Corridor map preview">
        <div className="panel-section">
          <div className="section-heading">
            <span>Corridor Map &amp; Journey Comparison</span>
            <span className="label-pill">Ready to plan</span>
          </div>
          <RouteMap result={null} previewFrom={previewFrom} previewTo={previewTo} places={places} />
          <p style={{ margin: 0, fontSize: '13px', color: 'var(--ink-muted)' }}>
            Select <strong>Show plan</strong> on the left to calculate the exact stop-waiting cutoff,
            step-by-step timetable, and shareable Marathi card.
          </p>
        </div>
      </section>
    );
  }

  const isTooLate = result.status === 'TOO_LATE';
  const steps = result.main?.steps || [];
  const busStepIndex = steps.findIndex((s) => s.type === 'BUS');
  const totalMainMinutes = steps.reduce((sum, s) => sum + (s.minutes || 0), 0);

  return (
    <section className="panel fade-in" aria-label="Journey plan">
      <div className="panel-section">
        {result.sample && (
          <div className="notice notice-sample" role="note">
            <Info size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>Sample data: verify local stop times and fares before travelling.</span>
          </div>
        )}

        <div className={`result-status-bar ${isTooLate ? 'is-late' : ''}`} role="status">
          <span className="result-status-text">{getStatusMessage(result)}</span>
          <span className="label-pill tabular">Checked {result.checkedAt}</span>
        </div>

        {result.switchAt && result.backup && (
          <div className="cutoff-callout">
            <div>
              <div className="cutoff-kicker">Stop waiting for the bus at</div>
              <div className="cutoff-time tabular">{result.switchAt}</div>
              <p className="cutoff-sub">
                Switch to Auto (₹{result.backup.fareRs}, {result.backup.findMin} +{' '}
                {result.backup.rideMin} min)
              </p>
            </div>
            <Clock size={28} strokeWidth={1.75} color="#111827" />
          </div>
        )}

        {result.main?.mode === 'BUS' && (
          <div className="arrival-bar-box">
            <div className="arrival-bar-head">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}>
                <Bus size={15} color="#0D9488" />
                Next Bus (SAMPLE) in ~{result.busEtaMin || 12} min ({result.nextBusAt || '08:45'})
              </span>
              <span className="label-pill">TIMETABLE</span>
            </div>
            <div className="progress-track" aria-hidden="true">
              <div className="progress-fill" />
            </div>
            <div className="arrival-bar-foot tabular">
              <span>Stop: Sample Chowk</span>
              <span>Cutoff: {result.switchAt || result.arriveBy}</span>
            </div>
          </div>
        )}

        <div className="mode-grid" aria-label="Cheapest vs Shortest comparison">
          <div className="mode-card is-primary">
            <div className="mode-card-top">
              <span className="mode-name">
                {result.main?.mode === 'BUS' ? <Bus size={15} /> : <CarTaxiFront size={15} />}
                {result.main?.mode === 'BUS' ? 'Bus + Auto Backup' : 'Direct Auto'}
              </span>
              <span className="mode-badge">
                {result.main?.mode === 'BUS' ? 'CHEAPEST' : 'SHORTEST'}
              </span>
            </div>
            <div className="mode-metrics tabular">
              <span className="mode-fare">₹{result.main?.fareRs}</span>
              <span className="mode-duration">{totalMainMinutes} min</span>
            </div>
          </div>

          {result.backup && (
            <div className="mode-card">
              <div className="mode-card-top">
                <span className="mode-name">
                  <CarTaxiFront size={15} />
                  Direct Auto
                </span>
                <span className="mode-badge">SHORTEST</span>
              </div>
              <div className="mode-metrics tabular">
                <span className="mode-fare">₹{result.backup.fareRs}</span>
                <span className="mode-duration">
                  {result.backup.findMin + result.backup.rideMin} min
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="segmented-control" role="group" aria-label="View mode">
          <button
            type="button"
            className={`seg-btn ${viewMode === 'both' ? 'active' : ''}`}
            onClick={() => setViewMode('both')}
          >
            Map &amp; Steps
          </button>
          <button
            type="button"
            className={`seg-btn ${viewMode === 'map' ? 'active' : ''}`}
            onClick={() => setViewMode('map')}
          >
            Map only
          </button>
          <button
            type="button"
            className={`seg-btn ${viewMode === 'steps' ? 'active' : ''}`}
            onClick={() => setViewMode('steps')}
          >
            Steps only
          </button>
        </div>

        {(viewMode === 'both' || viewMode === 'map') && (
          <RouteMap result={result} previewFrom={previewFrom} previewTo={previewTo} places={places} />
        )}

        {(viewMode === 'both' || viewMode === 'steps') && (
          <div className="timeline">
            {steps.map((step, idx) => (
              <React.Fragment key={`${step.type}-${idx}`}>
                <div className="timeline-step">
                  <span className="timeline-dot" aria-hidden="true" />
                  <div className="timeline-title">
                    {step.title?.en} ({step.minutes} min)
                  </div>
                  {step.title?.mr && <div className="timeline-sub">{step.title.mr}</div>}
                  {step.note?.en && (
                    <div className="timeline-sub">
                      {step.note.en}
                      {step.note.mr ? ` · ${step.note.mr}` : ''}
                    </div>
                  )}
                  <div className="timeline-meta tabular">
                    <span className="label-pill">{step.label}</span>
                    <span>Checked {result.checkedAt}</span>
                  </div>
                </div>

                {result.switchAt && result.backup && idx === busStepIndex && (
                  <div className="timeline-fork">
                    <span className="timeline-fork-dot" aria-hidden="true" />
                    <div className="timeline-title tabular">
                      Fork at {result.switchAt}: Switch to Auto
                    </div>
                    <div className="timeline-meta tabular">
                      <span className="label-pill">{result.backup.label}</span>
                      <span>
                        ₹{result.backup.fareRs} · Checked {result.checkedAt}
                      </span>
                    </div>
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        )}

        {result.warnings && result.warnings.length > 0 && (
          <div className="notice notice-warning" role="alert">
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              {result.warnings.map((w) => (
                <div key={w}>{WARNING_TEXT[w] || w}</div>
              ))}
            </div>
          </div>
        )}

        {cardError && (
          <div className="notice notice-error" role="alert">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{cardError}</span>
          </div>
        )}

        <button
          type="button"
          className="btn btn-primary"
          onClick={onMakeCard}
          disabled={makingCard}
        >
          <Share2 size={16} />
          {makingCard ? 'Generating Marathi card...' : 'Make card'}
        </button>
      </div>
    </section>
  );
}
