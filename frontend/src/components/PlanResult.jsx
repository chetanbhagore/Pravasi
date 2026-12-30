import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bus,
  CarTaxiFront,
  Clock,
  ExternalLink,
  Flag,
  Info,
  MapPin,
  Route,
  Search,
  Share2,
  Volume2,
  X,
} from 'lucide-react';
import { FALLBACK_COORDS, searchAlongRoute } from '../nominatim.js';
import { hasVoiceForLang, speakText } from '../voice.js';
import RouteMap from './RouteMap.jsx';
import AskTimetable from './AskTimetable.jsx';

const ERRAND_CHIPS = [
  ['cake', 'Cake / Bakery'],
  ['pharmacy', 'Pharmacy'],
  ['atm', 'ATM'],
  ['cafe', 'Cafe / Tea'],
  ['grocery', 'Grocery'],
];

const BARRIER_REPORT_KEY = 'pravasi_barrier_reports_v1';
const BARRIER_CATEGORIES = [
  ['stairs', 'Stairs (no ramp)'],
  ['ramp', 'Blocked or missing ramp'],
  ['surface', 'Broken footpath / uneven surface'],
  ['crossing', 'Difficult road crossing'],
  ['boarding', 'Bus boarding barrier'],
  ['slope', 'Steep slope'],
];

function loadBarrierReports(routeKey) {
  try {
    const all = JSON.parse(window.localStorage.getItem(BARRIER_REPORT_KEY) || '{}');
    return Array.isArray(all[routeKey]) ? all[routeKey] : [];
  } catch {
    return [];
  }
}

function saveBarrierReport(routeKey, report) {
  try {
    const all = JSON.parse(window.localStorage.getItem(BARRIER_REPORT_KEY) || '{}');
    const next = [report, ...(Array.isArray(all[routeKey]) ? all[routeKey] : [])];
    all[routeKey] = next;
    window.localStorage.setItem(BARRIER_REPORT_KEY, JSON.stringify(all));
    return next;
  } catch {
    return [report];
  }
}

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

const TOURIST_SPOTS = {
  bibi: {
    name: 'Bibi Ka Maqbara (Mini Taj)',
    tip: 'Built in 1660, known as the Mini Taj of the Deccan. Smart City Bus Route 36 runs Railway Station ↔ Bibi Ka Maqbara (~every 38 min, PDF 15/08/2022). Tip: ₹80 Day Pass covers unlimited Smart City Bus rides (verify at stop).',
  },
  bamu: {
    name: 'BAMU & Aurangabad Caves Area',
    tip: 'Gateway near the historic Aurangabad Caves & university campus. Served by Smart City Bus Route 17 & Route 36 (~every 38–55 min).',
  },
  airport: {
    name: 'Chhatrapati Sambhajinagar Airport',
    tip: 'Connected by Smart City Bus Route 43 (CBS/CIDCO ↔ Chikalthana Airport). Keep an Auto backup if carrying luggage or arriving after 20:00.',
  },
  paithan_gate: {
    name: 'Paithan Gate & Old City Market',
    tip: 'Famous for Paithani sarees, Himroo shawls, and old city food streets. Narrow market lanes — Auto or short walk is easiest near the gate.',
  },
  prozone: {
    name: 'Prozone Mall (Chikalthana)',
    tip: 'Major shopping & food hub in CIDCO/Chikalthana. Direct buses along Jalna Road plus easy Auto connectivity.',
  },
};

export default function PlanResult({ result, initialErrand, voiceLang = 'mr-IN', onListenPlan, onMakeCard, makingCard, cardError }) {
  const [viewMode, setViewMode] = useState('both');
  const [selectedMode, setSelectedMode] = useState('main'); // 'main' | 'auto_bus' | 'backup'
  const routeKey = `${result?.from?.id || ''}->${result?.to?.id || ''}`;
  const [reportOpen, setReportOpen] = useState(false);
  const [reportField, setReportField] = useState('ramp');
  const [reportNote, setReportNote] = useState('');
  const [reports, setReports] = useState(() => loadBarrierReports(routeKey));
  const [errandQuery, setErrandQuery] = useState('');
  const [errandLoading, setErrandLoading] = useState(false);
  const [errandResults, setErrandResults] = useState([]);
  const [errandSearched, setErrandSearched] = useState(false);
  const [pinnedStop, setPinnedStop] = useState(null);
  const [showBusPayInfo, setShowBusPayInfo] = useState(false);

  useEffect(() => {
    setSelectedMode('main');
    setReports(loadBarrierReports(routeKey));
    setReportOpen(false);
    setErrandResults([]);
    setErrandSearched(false);
    setPinnedStop(null);
  }, [result?.from?.id, result?.to?.id, result?.status, result?.arriveBy, routeKey]);

  const handleFindErrand = async (qOverride, areaOverride = null) => {
    const q = (qOverride ?? errandQuery).trim();
    if (!q || !result?.map?.coords) return;
    setErrandQuery(q);
    setErrandLoading(true);
    setErrandSearched(true);
    try {
      const originPt = [result.map.coords.origin.lat, result.map.coords.origin.lng];
      const destPt = [result.map.coords.destination.lat, result.map.coords.destination.lng];
      const focusPt = areaOverride && FALLBACK_COORDS[areaOverride] ? FALLBACK_COORDS[areaOverride] : null;
      const hits = await searchAlongRoute(q, originPt, destPt, undefined, focusPt);
      setErrandResults(hits);
      if (areaOverride && hits.length > 0) {
        setPinnedStop(hits[0]);
      }
    } catch {
      setErrandResults([]);
    } finally {
      setErrandLoading(false);
    }
  };

  useEffect(() => {
    if (!initialErrand?.need || !result?.map?.coords) return;
    handleFindErrand(initialErrand.need, initialErrand.area);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialErrand?.ts, result?.from?.id, result?.to?.id]);

  const reportedFields = new Set(reports.map((r) => r.field));
  const effectiveOverallBarrier =
    reports.length > 0 && result?.accessibility?.overallStatus === 'UNKNOWN'
      ? 'REPORTED'
      : result?.accessibility?.overallStatus || 'UNKNOWN';

  const handleSubmitBarrier = (e) => {
    e.preventDefault();
    const label = BARRIER_CATEGORIES.find(([k]) => k === reportField)?.[1] || reportField;
    const entry = {
      id: `${Date.now()}`,
      field: reportField,
      label,
      note: reportNote.trim(),
      at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const next = saveBarrierReport(routeKey, entry);
    setReports(next);
    setReportNote('');
    setReportOpen(false);
  };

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
  const showAutoBusChosen = selectedMode === 'auto_bus' && result.main?.mode === 'BUS';
  const busWalkFirst = result.main?.steps?.[0]?.minutes || 6;
  const autoToStopFare = 30;
  const autoBusFare = (result.main?.fareRs || 0) + autoToStopFare;
  const autoBusMinutes = Math.max(
    1,
    (result.main?.steps || []).reduce((sum, s) => sum + (s.minutes || 0), 0) - Math.max(0, busWalkFirst - 3)
  );
  const directAutoRefFare = result.backup ? result.backup.fareRs : result.main?.fareRs || 0;
  const cabLowEst = Math.round((directAutoRefFare * 1.25) / 10) * 10;
  const cabHighEst = Math.round((directAutoRefFare * 1.55) / 10) * 10;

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
    : showAutoBusChosen
      ? [
          {
            type: 'AUTO',
            minutes: Math.max(3, Math.round(busWalkFirst / 2)),
            label: 'ESTIMATE',
            title: {
              en: `Auto to ${result.main?.steps?.[0]?.title?.en?.replace(/^Walk to\s+/i, '') || 'bus stop'}`,
              mr: `${result.main?.steps?.[0]?.title?.mr || 'थांब्यापर्यंत'} रिक्षा घ्या`,
            },
            note: {
              en: `Estimated ₹${autoToStopFare} short hop (sample)`,
              mr: `अंदाजे ₹${autoToStopFare} (नमुना अंदाज)`,
            },
          },
          ...(result.main?.steps || []).slice(1),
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

        {/* Interactive 3-Plan Multimodal Comparison */}
        <div className="mode-grid mode-grid-3" aria-label="Multimodal journey options">
          <button
            type="button"
            className={`mode-card ${selectedMode === 'main' ? 'is-primary' : ''}`}
            style={{ textAlign: 'left', cursor: 'pointer', font: 'inherit' }}
            aria-pressed={selectedMode === 'main'}
            onClick={() => setSelectedMode('main')}
          >
            <div className="mode-card-top">
              <span className="mode-name">
                {result.main?.mode === 'BUS' ? <Bus size={15} /> : <CarTaxiFront size={15} />}
                {result.main?.mode === 'BUS' ? 'Walk + Bus' : 'Direct Auto'}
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

          {result.main?.mode === 'BUS' && (
            <button
              type="button"
              className={`mode-card ${showAutoBusChosen ? 'is-primary' : ''}`}
              style={{ textAlign: 'left', cursor: 'pointer', font: 'inherit' }}
              aria-pressed={showAutoBusChosen}
              onClick={() => setSelectedMode('auto_bus')}
            >
              <div className="mode-card-top">
                <span className="mode-name">
                  <CarTaxiFront size={15} />
                  Auto + Bus
                </span>
                <span className="mode-badge">LESS WALK</span>
              </div>
              <div className="mode-metrics tabular">
                <span className="mode-fare">₹{autoBusFare}</span>
                <span className="mode-duration">{autoBusMinutes} min</span>
              </div>
            </button>
          )}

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
                  Direct Auto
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

        {onListenPlan && (
          <button
            type="button"
            className="listen-full-btn"
            onClick={onListenPlan}
          >
            <Volume2 size={16} />
            <span>Listen: What to choose, prices &amp; full plan · संपूर्ण माहिती ऐका</span>
          </button>
        )}

        {/* Clean Compare & Hand-off Card (clearly marked SAMPLE / ESTIMATE — real booking/payment happens on official app or on-board) */}
        <div className="compare-book-card" aria-label="Compare options and payment modes">
          <div className="compare-book-head">
            <span>Compare &amp; Payment Modes</span>
            <span className="label-pill">SAMPLE ESTIMATE</span>
          </div>

          <div className="compare-book-row">
            <div>
              <strong>City Bus + Walk</strong>
              <span className="compare-book-sub">
                {result.main?.mode === 'BUS' ? `${totalMainMinutes} min · Cheapest · ` : ''}
                Pay on-board: Cash · UPI · ₹80 Day Pass
              </span>
            </div>
            <div className="compare-book-right">
              <strong className="tabular">₹{result.main?.mode === 'BUS' ? result.main.fareRs : 20}</strong>
              <button
                type="button"
                className="compare-act-btn"
                onClick={() => {
                  setSelectedMode('main');
                  setShowBusPayInfo((prev) => !prev);
                }}
              >
                {showBusPayInfo ? 'Hide info' : 'Bus pay info'}
              </button>
            </div>
          </div>

          {showBusPayInfo && (
            <div className="bus-pay-info-box">
              <strong>Majhi Smart Bus — Payment &amp; Boarding Guide:</strong>
              <span>
                No online ticket checkout here. Pay conductor on boarding via <strong>Cash</strong>,{' '}
                <strong>UPI QR</strong>, or <strong>₹80 Day Pass</strong> (verify availability at stop; Official PDF 15/08/2022).
              </span>
            </div>
          )}

          <div className="compare-book-row">
            <div>
              <strong>Auto (Rapido / Local)</strong>
              <span className="compare-book-sub">
                ~{result.backup ? result.backup.findMin + result.backup.rideMin : totalMainMinutes} min · Pay: Cash · UPI · Rapido App
              </span>
            </div>
            <div className="compare-book-right">
              <strong className="tabular">₹{directAutoRefFare}</strong>
              <a
                href="https://m.rapido.bike/"
                target="_blank"
                rel="noopener noreferrer"
                className="compare-act-btn compare-act-amber"
              >
                Open Rapido
              </a>
            </div>
          </div>

          <div className="compare-book-row">
            <div>
              <strong>Cab (Uber — sample range)</strong>
              <span className="compare-book-sub">Pay in Uber App: UPI · Card · Cash</span>
            </div>
            <div className="compare-book-right">
              <strong className="tabular">₹{cabLowEst}–₹{cabHighEst}</strong>
              <a
                href={
                  result.map?.coords?.destination
                    ? `https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[latitude]=${result.map.coords.destination.lat}&dropoff[longitude]=${result.map.coords.destination.lng}`
                    : 'https://m.uber.com/ul/'
                }
                target="_blank"
                rel="noopener noreferrer"
                className="compare-act-btn compare-act-dark"
              >
                Open Uber
              </a>
            </div>
          </div>

          <div className="compare-book-foot">
            <span>No in-app checkout or live fare scraping — pay on-board or inside official apps.</span>
            <button
              type="button"
              className="compare-copy-link"
              onClick={() => {
                const tripText = `${result.from?.en || ''} to ${result.to?.en || ''}, Chhatrapati Sambhajinagar`;
                navigator.clipboard?.writeText(tripText).catch(() => {});
              }}
            >
              Copy route text
            </button>
          </div>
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

        {(viewMode === 'both' || viewMode === 'map') && (
          <RouteMap result={effectiveMapResult} stopPin={pinnedStop} />
        )}

        {(TOURIST_SPOTS[result.to?.id] || TOURIST_SPOTS[result.from?.id]) && (() => {
          const spot = TOURIST_SPOTS[result.to?.id] || TOURIST_SPOTS[result.from?.id];
          return (
            <div className="tourist-guide-card" role="note">
              <div className="tourist-guide-head">
                <strong>Tourist Tip · {spot.name}</strong>
                <button
                  type="button"
                  className="compare-act-btn"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  onClick={() =>
                    speakText(
                      `${spot.name}. ${spot.tip}`,
                      hasVoiceForLang(voiceLang) ? voiceLang : 'en-IN'
                    )
                  }
                >
                  <Volume2 size={12} />
                  Hear tip
                </button>
              </div>
              <p className="tourist-guide-body">{spot.tip}</p>
            </div>
          );
        })()}

        {/* Add a stop / shop along the route (real OpenStreetMap places) */}
        <div className="stop-along-card" aria-label="Find a shop or stop along your route">
          <div className="stop-along-head">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <MapPin size={14} color="#EA580C" />
              <strong>Stop / Need on the way?</strong>
            </span>
            {pinnedStop && (
              <button type="button" className="compare-copy-link" onClick={() => setPinnedStop(null)}>
                Clear pin
              </button>
            )}
          </div>
          <form
            className="ask-ai-form"
            onSubmit={(e) => {
              e.preventDefault();
              handleFindErrand();
            }}
          >
            <input
              type="text"
              className="ask-ai-input"
              placeholder="Cake shop, pharmacy, ATM, Monginis, tea…"
              value={errandQuery}
              onChange={(e) => setErrandQuery(e.target.value)}
            />
            <button type="submit" className="ask-ai-btn" style={{ background: '#EA580C' }} disabled={errandLoading}>
              <Search size={13} />
              {errandLoading ? '…' : 'Find'}
            </button>
          </form>
          <div className="presets-row" style={{ marginTop: 8 }}>
            {ERRAND_CHIPS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                className="preset-btn"
                onClick={() => handleFindErrand(key)}
              >
                {label}
              </button>
            ))}
          </div>
          {errandResults.length > 0 && (
            <ul className="stop-along-list">
              {errandResults.map((poi) => (
                <li key={poi.id} className="stop-along-row">
                  <div className="stop-along-text">
                    <strong>{poi.name}</strong>
                    <span>{poi.subtitle}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <button
                      type="button"
                      className={`compare-act-btn ${pinnedStop?.id === poi.id ? 'compare-act-amber' : ''}`}
                      onClick={() => setPinnedStop(poi)}
                    >
                      {pinnedStop?.id === poi.id ? 'Pinned' : 'Pin'}
                    </button>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${poi.lat},${poi.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="compare-act-btn"
                      aria-label={`Open ${poi.name} in Google Maps`}
                    >
                      <ExternalLink size={12} />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {errandSearched && !errandLoading && errandResults.length === 0 && (
            <p className="gps-note" style={{ margin: '6px 0 0' }}>
              No OpenStreetMap matches found — try a broader term like “bakery”, “medical”, or “ATM”.
            </p>
          )}
        </div>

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

        {result.accessibility && (
          <details className="a11y-report-box" open={reports.length > 0 || reportOpen} aria-label="Walking and physical barrier details">
            <summary className="a11y-report-summary">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong>Barrier &amp; Walking Check</strong>
                <span className="tabular" style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                  Walk {result.totalWalkMinutes ?? 0} min · Transfers {result.transfers ?? 0}
                  {reports.length > 0 ? ` · ${reports.length} report(s)` : ''}
                </span>
              </span>
              <span className={`barrier-pill ${effectiveOverallBarrier}`}>
                {effectiveOverallBarrier}
              </span>
            </summary>
            <div style={{ marginTop: 10 }}>
              <div className="barrier-grid">
                {[
                  ['stepFree', 'Step-free', result.accessibility.stepFree],
                  ['stairs', 'Stairs', result.accessibility.stairs],
                  ['ramp', 'Ramp', result.accessibility.ramp],
                  ['slope', 'Slope', result.accessibility.slope],
                  ['boarding', 'Boarding', result.accessibility.boarding],
                  ['crossing', 'Crossings', result.accessibility.crossing],
                  ['surface', 'Surface', result.accessibility.surface],
                ].map(([fieldKey, label, val]) => {
                  const status = reportedFields.has(fieldKey) && val === 'UNKNOWN' ? 'REPORTED' : val;
                  return (
                    <div key={fieldKey} className="barrier-item">
                      <span>{label}</span>
                      <span className={`barrier-pill ${status}`}>{status}</span>
                    </div>
                  );
                })}
              </div>

              {reports.length > 0 && (
                <ul className="barrier-report-list">
                  {reports.slice(0, 3).map((rep) => (
                    <li key={rep.id}>
                      <strong>{rep.label}</strong>
                      {rep.note ? ` — ${rep.note}` : ''}{' '}
                      <span className="gps-note">({rep.at} · on this device, unverified)</span>
                    </li>
                  ))}
                </ul>
              )}

              <div style={{ marginTop: 10 }}>
                {!reportOpen ? (
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setReportOpen(true)}
                  >
                    <Flag size={13} />
                    Report a barrier
                  </button>
                ) : (
                  <form className="barrier-form" onSubmit={handleSubmitBarrier}>
                    <select
                      className="select"
                      aria-label="Barrier type"
                      value={reportField}
                      onChange={(e) => setReportField(e.target.value)}
                    >
                      {BARRIER_CATEGORIES.map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      className="input"
                      maxLength={140}
                      placeholder="Short note (optional, e.g. ramp blocked near gate)"
                      value={reportNote}
                      onChange={(e) => setReportNote(e.target.value)}
                    />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                        Submit report
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setReportOpen(false)}
                      >
                        Cancel
                      </button>
                    </div>
                    <p className="gps-note" style={{ margin: 0 }}>
                      Saved locally on this device as <strong>REPORTED</strong> (awaiting independent verification before becoming VERIFIED).
                    </p>
                  </form>
                )}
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

        <AskTimetable planResult={result} voiceLang={voiceLang} />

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
