import React, { useState } from 'react';
import { MapPin, Navigation } from 'lucide-react';

export default function RouteMap({ result }) {
  const [selectedStop, setSelectedStop] = useState('fork');
  const [layer, setLayer] = useState('all');

  if (!result) return null;

  const isBusMain = result.main?.mode === 'BUS';
  const hasFork = Boolean(result.switchAt && result.backup);
  const fromLabel = result.from?.en || 'Start';
  const toLabel = result.to?.en || 'Destination';

  const stops = isBusMain
    ? {
        start: {
          title: fromLabel,
          subtitle: `Leave by ${result.leaveBy}`,
          badge: 'ORIGIN',
          detail: result.main.steps?.[0]?.title?.en || 'Walk to stop',
        },
        fork: {
          title: 'Sample Chowk Stop',
          subtitle: hasFork ? `Stop waiting at ${result.switchAt}` : 'Bus stop',
          badge: result.main.steps?.[1]?.label || 'TIMETABLE',
          detail: hasFork
            ? `Bus SAMPLE (₹${result.main.fareRs}). If not here by ${result.switchAt}, switch to Auto (₹${result.backup.fareRs}).`
            : 'Board Bus SAMPLE here.',
        },
        end: {
          title: toLabel,
          subtitle: `Arrive by ${result.arriveBy}`,
          badge: 'DESTINATION',
          detail: result.main.steps?.[2]?.title?.en || 'Final walk to destination',
        },
      }
    : {
        start: {
          title: fromLabel,
          subtitle: `Leave by ${result.leaveBy}`,
          badge: 'ORIGIN',
          detail: 'Auto pickup near main road',
        },
        fork: {
          title: 'Direct Auto Corridor',
          subtitle: `${result.main?.steps?.[0]?.minutes || 25} min estimated ride`,
          badge: result.main?.steps?.[0]?.label || 'ESTIMATE',
          detail: `Direct Auto (₹${result.main?.fareRs || 150}) — no bus wait.`,
        },
        end: {
          title: toLabel,
          subtitle: result.earliestArrival
            ? `Earliest ${result.earliestArrival}`
            : `Arrive by ${result.arriveBy}`,
          badge: 'DESTINATION',
          detail: 'Drop-off at destination gate',
        },
      };

  const activeInfo = stops[selectedStop] || stops.fork;

  return (
    <div className="map-container">
      <div className="map-toolbar">
        <div className="map-title-group">
          <Navigation size={15} />
          <span>Corridor Overview</span>
          <span className="label-pill">Sample</span>
        </div>
        <div className="segmented-control" style={{ marginBottom: 0, width: 'auto' }} role="group" aria-label="Map layers">
          <button
            type="button"
            className={`seg-btn ${layer === 'all' ? 'active' : ''}`}
            onClick={() => setLayer('all')}
          >
            All
          </button>
          <button
            type="button"
            className={`seg-btn ${layer === 'bus' ? 'active' : ''}`}
            onClick={() => setLayer('bus')}
          >
            Bus
          </button>
          {hasFork && (
            <button
              type="button"
              className={`seg-btn ${layer === 'auto' ? 'active' : ''}`}
              onClick={() => setLayer('auto')}
            >
              Auto fork
            </button>
          )}
        </div>
      </div>

      <div className="map-svg-wrap">
        <svg
          viewBox="0 0 400 180"
          className="route-map-svg"
          role="img"
          aria-label={`Route schematic from ${fromLabel} to ${toLabel}`}
        >
          <defs>
            <pattern id="gridPattern" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#E2E8F0" strokeWidth="0.75" />
            </pattern>
          </defs>
          <rect width="400" height="180" fill="#F8FAFC" />
          <rect width="400" height="180" fill="url(#gridPattern)" />

          {/* Subtle arterial road geometry */}
          <path
            d="M 16 136 Q 130 116 240 86 T 384 42"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M 105 16 L 165 164"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="7"
            strokeLinecap="round"
          />

          {/* Main route path */}
          {(layer === 'all' || layer === 'bus') && (
            <path
              d="M 52 132 L 152 102 Q 215 84 275 74 L 348 44"
              fill="none"
              stroke={isBusMain ? '#0B6E4F' : '#0F172A'}
              strokeWidth="4"
              strokeLinecap="round"
              className="map-route-draw"
            />
          )}

          {/* Auto backup fork */}
          {hasFork && (layer === 'all' || layer === 'auto') && (
            <path
              d="M 152 102 Q 230 142 348 44"
              fill="none"
              stroke="#FFC400"
              strokeWidth="3.5"
              strokeDasharray="7 5"
              strokeLinecap="round"
            />
          )}

          {/* Interactive Stop Nodes */}
          <g onClick={() => setSelectedStop('start')} style={{ cursor: 'pointer' }}>
            <circle cx="52" cy="132" r="14" fill="transparent" />
            <circle cx="52" cy="132" r="6" fill="#FFFFFF" stroke="#0F172A" strokeWidth="3" />
            <text x="52" y="156" textAnchor="middle" className="map-pin-label">
              {fromLabel.slice(0, 14)}
            </text>
          </g>

          <g onClick={() => setSelectedStop('fork')} style={{ cursor: 'pointer' }}>
            <circle cx="152" cy="102" r="14" fill="transparent" />
            <circle
              cx="152"
              cy="102"
              r="7"
              fill={hasFork ? '#FFC400' : '#0B6E4F'}
              stroke="#0F172A"
              strokeWidth="2.5"
            />
            <text x="152" y="84" textAnchor="middle" className="map-pin-label">
              {hasFork ? `Switch ${result.switchAt}` : 'Corridor'}
            </text>
          </g>

          <g onClick={() => setSelectedStop('end')} style={{ cursor: 'pointer' }}>
            <circle cx="348" cy="44" r="14" fill="transparent" />
            <circle cx="348" cy="44" r="6.5" fill="#0B6E4F" stroke="#0F172A" strokeWidth="2.5" />
            <text x="340" y="26" textAnchor="middle" className="map-pin-label">
              {toLabel.slice(0, 15)}
            </text>
          </g>
        </svg>
      </div>

      <div className="map-inspector">
        <div className="map-inspector-head">
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <MapPin size={14} />
            {activeInfo.title}
          </strong>
          <span className="label-pill">{activeInfo.badge}</span>
        </div>
        <div style={{ fontWeight: 500, color: 'var(--brand-green)', marginBottom: '2px' }}>
          {activeInfo.subtitle}
        </div>
        <div style={{ color: 'var(--ink-secondary)' }}>{activeInfo.detail}</div>
      </div>
    </div>
  );
}
