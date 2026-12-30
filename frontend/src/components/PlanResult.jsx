import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bus,
  CarTaxiFront,
  Clock,
  Info,
  Route,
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

export default function PlanResult({ result, onMakeCard, makingCard, cardError }) {
  const [viewMode, setViewMode] = useState('both');
  const [selectedMode, setSelectedMode] = useState('main'); // 'main' | 'backup'

  useEffect(() => {
    setSelectedMode('main');
  }, [result?.from?.id, result?.to?.id, result?.status, result?.arriveBy]);

  if (!result) {
    return (
      <div className="panel">
        <div className="empty-state">
          <div className="empty-state-icon">
            <Route size={20} />
          </div>
          <h2 className="empty-state-title">No route planned yet</h2>
          <p className="empty-state-desc">
            Enter your trip details or use a sample request on the left, then select{' '}
            <strong>Show plan</strong> to view the stop-waiting cutoff, route map, and backup options.
          </p>
        </div>
      </div>
    );
  }

  const isTooLate = result.status === 'TOO_LATE';
  const showBackupChosen = selectedMode === 'backup' && Boolean(result.backup);
  const steps = showBackupChosen
    ? [
        {
          type: 'AUTO',
          minutes: (result.backup.findMin || 0) + (result.backup.rideMin || 0),
          label: result.backup.label || 'ESTIMATE',
          title: {
            en: `Direct Auto to ${result.to?.en || 'destination'}`,
            mr: `${result.to?.mr || ''} येथे थेट रिक्षा घ्या`,
          },
          note: {
            en: `~${result.backup.findMin} min to find + ~${result.backup.rideMin} min ride`,
            mr: `रिक्षा मिळण्यास ~${result.backup.findMin} मि. + प्रवास ~${result.backup.rideMin} मि.`,
          },
        },
      ]
    : result.main?.steps || [];
  const busStepIndex = steps.findIndex((s) => s.type === 'BUS');
  const totalMainMinutes = (result.main?.steps || []).reduce((sum, s) => sum + (s.minutes || 0), 0);
  const effectiveMapResult = showBackupChosen
    ? {
        ...result,
        switchAt: null,
        backup: null,
        main: { mode: 'AUTO', fareRs: result.backup.fareRs, steps },
      }
    : result;

  return (
    <section className="panel fade-in" aria-label="Journey plan">
      <div className="panel-section">
        {result.sample && (
          <div className="notice notice-sample" role="note">
            <Info size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>
              Sample data: verify local stop times and fares before travelling.
              {result.scheduledDate ? ` · Scheduled for ${result.scheduledDate}.` : ''}
            </span>
          </div>
        )}

        {result.customDestNote && (
          <div className="notice notice-warning" role="note" style={{ marginBottom: 10 }}>
            <Info size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{result.customDestNote}</span>
          </div>
        )}

        {/* Status Bar */}
        <div className={`result-status-bar ${isTooLate ? 'is-late' : ''}`} role="status">
          <span className="result-status-text">{getStatusMessage(result)}</span>
          <span className="label-pill tabular">Checked {result.checkedAt}</span>
        </div>

        {/* Stop-waiting Cutoff Callout */}
        {!showBackupChosen && result.switchAt && result.backup && (
          <div className="cutoff-callout">
            <div>
              <div className="cutoff-kicker">Stop waiting for the bus at</div>
              <div className="cutoff-time tabular">{result.switchAt}</div>
              <p className="cutoff-sub">
                Switch to Auto (₹{result.backup.fareRs}, {result.backup.findMin} +{' '}
                {result.backup.rideMin} min)
              </p>
            </div>
            <Clock size={28} strokeWidth={1.75} color="#0F172A" />
          </div>
        )}

        {/* Next Bus Arrival Bar (only when backend explicitly provides ETA fields) */}
        {result.main?.mode === 'BUS' && result.busEtaMin != null && result.nextBusAt && (
          <div className="arrival-bar-box">
            <div className="arrival-bar-head">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}>
                <Bus size={15} color="#0B6E4F" />
                Next Bus in ~{result.busEtaMin} min ({result.nextBusAt})
              </span>
              <span className="label-pill">TIMETABLE</span>
            </div>
            <div className="progress-track" aria-hidden="true">
              <div className="progress-fill" />
            </div>
            <div className="arrival-bar-foot tabular">
              <span>Stop: {result.main?.steps?.[0]?.title?.en?.replace(/^Walk to\s+/i, '') || 'Boarding Stop'}</span>
              <span>Cutoff: {result.switchAt || result.arriveBy}</span>
            </div>
          </div>
        )}

        {/* Interactive Mode Comparison */}
        <div className="mode-grid" aria-label="Mode comparison">
          <button
            type="button"
            className={`mode-card ${!showBackupChosen ? 'is-primary' : ''}`}
            style={{ textAlign: 'left', cursor: 'pointer', font: 'inherit' }}
            aria-pressed={!showBackupChosen}
            onClick={() => setSelectedMode('main')}
          >
            <div className="mode-card-top">
              <span className="mode-name">
                {result.main?.mode === 'BUS' ? <Bus size={15} /> : <CarTaxiFront size={15} />}
                {result.main?.mode === 'BUS' ? 'Bus + Auto Backup' : 'Direct Auto'}
              </span>
              <span className="mode-badge">
                {result.main?.mode === 'BUS' ? 'CHEAPEST' : 'RECOMMENDED'}
              </span>
            </div>
            <div className="mode-metrics tabular">
              <span className="mode-fare">₹{result.main?.fareRs}</span>
              <span className="mode-duration">{totalMainMinutes} min</span>
            </div>
          </button>

          {result.backup && (
            <button
              type="button"
              className={`mode-card ${showBackupChosen ? 'is-primary' : ''}`}
              style={{ textAlign: 'left', cursor: 'pointer', font: 'inherit' }}
              aria-pressed={showBackupChosen}
              onClick={() => setSelectedMode('backup')}
            >
              <div className="mode-card-top">
                <span className="mode-name">
                  <CarTaxiFront size={15} />
                  Auto Backup
                </span>
                <span className="mode-badge">FASTEST</span>
              </div>
              <div className="mode-metrics tabular">
                <span className="mode-fare">₹{result.backup.fareRs}</span>
                <span className="mode-duration">
                  {result.backup.findMin + result.backup.rideMin} min
                </span>
              </div>
            </button>
          )}
        </div>

        {/* Honest third-party fare check handoff (no scraping or invented Uber/Rapido quotes) */}
        <div className="provider-handoff" aria-label="Check other apps directly">
          <div className="provider-handoff-title">Check fares directly in ride apps (we never invent or scrape quotes)</div>
          <div className="map-links-row" style={{ marginTop: 6 }}>
            <a
              href={
                result.map?.coords?.destination
                  ? `https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[latitude]=${result.map.coords.destination.lat}&dropoff[longitude]=${result.map.coords.destination.lng}`
                  : 'https://m.uber.com/ul/'
              }
              target="_blank"
              rel="noopener noreferrer"
              className="map-ext-link"
            >
              Check price in Uber
            </a>
            <a
              href="https://m.rapido.bike/"
              target="_blank"
              rel="noopener noreferrer"
              className="map-ext-link"
            >
              Check price in Rapido
            </a>
            <button
              type="button"
              className="map-ext-link"
              style={{ cursor: 'pointer' }}
              onClick={() => {
                const tripText = `${result.from?.en || ''} to ${result.to?.en || ''}, Chhatrapati Sambhajinagar`;
                navigator.clipboard?.writeText(tripText).catch(() => {});
              }}
            >
              Copy trip for Rapido
            </button>
          </div>
          <p className="gps-note" style={{ margin: '6px 0 0' }}>
            Uber API terms prohibit competing price comparisons; Rapido bike-taxi permits are unsettled in Maharashtra (deadline 31 Jan 2027). Open each app above for actual fares.
          </p>
        </div>

        {/* View Mode Switcher */}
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

        {(viewMode === 'both' || viewMode === 'map') && <RouteMap result={effectiveMapResult} />}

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

                {!showBackupChosen && result.switchAt && result.backup && idx === busStepIndex && (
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

        {result.accessibilityNote && (
          <div className="notice notice-warning" role="note" style={{ marginBottom: 14 }}>
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{result.accessibilityNote}</span>
          </div>
        )}

        {result.main?.mode === 'BUS' && (
          <div className="smart-pass-strip" role="note">
            <span>
              <strong>Majhi Smart Bus</strong> · Day pass ₹80 · Official PDF (15/08/2022) — verify at stop
            </span>
            <span className="tabular">WhatsApp: 7507953828</span>
          </div>
        )}

        {result.accessibility && (
          <details className="a11y-report-box" aria-label="Walking and physical barrier details">
            <summary className="a11y-report-summary">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong>Barrier &amp; Walking Check</strong>
                <span className="tabular" style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                  Walk {result.totalWalkMinutes ?? 0} min · Transfers {result.transfers ?? 0}
                </span>
              </span>
              <span className={`barrier-pill ${result.accessibility.overallStatus}`}>
                {result.accessibility.overallStatus}
              </span>
            </summary>
            <div style={{ marginTop: 10 }}>
              <div className="barrier-grid">
                {[
                  ['Step-free', result.accessibility.stepFree],
                  ['Stairs', result.accessibility.stairs],
                  ['Ramp', result.accessibility.ramp],
                  ['Slope', result.accessibility.slope],
                  ['Boarding', result.accessibility.boarding],
                  ['Crossings', result.accessibility.crossing],
                  ['Surface', result.accessibility.surface],
                ].map(([label, val]) => (
                  <div key={label} className="barrier-item">
                    <span>{label}</span>
                    <span className={`barrier-pill ${val}`}>{val}</span>
                  </div>
                ))}
              </div>
              <p className="gps-note" style={{ margin: '8px 0 0' }}>
                {result.accessibility.note}
              </p>
            </div>
          </details>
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
