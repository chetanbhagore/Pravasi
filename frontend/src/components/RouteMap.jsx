import React, { useState } from 'react';
import { Crosshair, ExternalLink, MapPin, Navigation } from 'lucide-react';

export default function RouteMap({ result }) {
  const [selectedStop, setSelectedStop] = useState('fork');
  const [layer, setLayer] = useState('all');
  const [gps, setGps] = useState({ status: 'idle', lat: null, lng: null, message: '' });

  if (!result) return null;

  const isBusMain = result.main?.mode === 'BUS';
  const hasFork = Boolean(result.switchAt && result.backup);
  const fromLabel = result.from?.en || 'Start';
  const toLabel = result.to?.en || 'Destination';
  const mapLinks = result.map || null;
  const boardStopTitle =
    result.main?.steps?.[0]?.title?.en?.replace(/^Walk to\s+/i, '') || 'Boarding Stop';

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGps({
        status: 'error',
        lat: null,
        lng: null,
        message: 'GPS is not supported in this browser.',
      });
      return;
    }
    setGps({ status: 'loading', lat: null, lng: null, message: 'Getting your location…' });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps({
          status: 'ready',
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          message: `Your GPS: ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)} (±${Math.round(pos.coords.accuracy)} m)`,
        });
      },
      () => {
        setGps({
          status: 'error',
          lat: null,
          lng: null,
          message: 'Location permission denied or unavailable.',
        });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const stops = isBusMain
    ? {
        start: {
          title: `A · ${fromLabel}`,
          subtitle: `Leave by ${result.leaveBy}`,
          badge: 'ORIGIN',
          detail: result.main.steps?.[0]?.title?.en || 'Walk to boarding stop',
        },
        fork: {
          title: `B · ${boardStopTitle}`,
          subtitle: hasFork ? `Stop waiting at ${result.switchAt}` : 'Bus stop',
          badge: result.main.steps?.[1]?.label || 'TIMETABLE',
          detail: hasFork
            ? `Red A→B leg ends here. Bus ${result.main.steps?.[1]?.title?.en || ''} (₹${result.main.fareRs}) continues green B→C. If no bus by ${result.switchAt}, take yellow Auto fork (₹${result.backup.fareRs}).`
            : 'Board bus here for the green B→C leg.',
        },
        end: {
          title: `C · ${toLabel}`,
          subtitle: `Arrive by ${result.arriveBy}`,
          badge: 'DESTINATION',
          detail: result.main.steps?.[2]?.title?.en || 'Final walk to destination',
        },
      }
    : {
        start: {
          title: `A · ${fromLabel}`,
          subtitle: `Leave by ${result.leaveBy}`,
          badge: 'ORIGIN',
          detail: 'Auto pickup near main road',
        },
        fork: {
          title: 'Direct Auto Corridor',
          subtitle: `${result.main?.steps?.[0]?.minutes || ''} min estimated ride`,
          badge: result.main?.steps?.[0]?.label || 'ESTIMATE',
          detail: `Direct Auto (₹${result.main?.fareRs}) — no bus wait.`,
        },
        end: {
          title: `C · ${toLabel}`,
          subtitle: result.earliestArrival
            ? `Earliest ${result.earliestArrival}`
            : `Arrive by ${result.arriveBy}`,
          badge: 'DESTINATION',
          detail: 'Drop-off at destination',
        },
      };

  const activeInfo = stops[selectedStop] || stops.fork;

  return (
    <div className="map-container">
      <div className="map-toolbar">
        <div className="map-title-group">
          <Navigation size={15} />
          <span>Corridor Map (A → B → C)</span>
          <span className="label-pill">{result.sample ? 'Sample' : 'Schematic'}</span>
        </div>
        <div
          className="segmented-control"
          style={{ marginBottom: 0, width: 'auto' }}
          role="group"
          aria-label="Map layers"
        >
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
            A→B→C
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
          viewBox="0 0 400 185"
          className="route-map-svg"
          role="img"
          aria-label={`Route schematic from ${fromLabel} to ${toLabel}`}
        >
          <defs>
            <pattern id="gridPattern" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#E2E8F0" strokeWidth="0.75" />
            </pattern>
          </defs>
          <rect width="400" height="185" fill="#F8FAFC" />
          <rect width="400" height="185" fill="url(#gridPattern)" />

          {/* Subtle arterial road geometry */}
          <path
            d="M 16 136 Q 130 116 240 86 T 384 42"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M 105 16 L 165 168"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="7"
            strokeLinecap="round"
          />

          {/* A -> B leg: RED (walk / wait up to cutoff stop) */}
          {(layer === 'all' || layer === 'bus') && isBusMain && (
            <path
              d="M 52 132 L 152 102"
              fill="none"
              stroke="#B3261E"
              strokeWidth="5"
              strokeLinecap="round"
              className="map-route-draw"
            />
          )}

          {/* B -> C leg: GREEN (bus ride onward to destination) */}
          {(layer === 'all' || layer === 'bus') && isBusMain && (
            <path
              d="M 152 102 Q 215 84 275 74 L 348 44"
              fill="none"
              stroke="#0B6E4F"
              strokeWidth="5"
              strokeLinecap="round"
              className="map-route-draw"
            />
          )}

          {/* Direct Auto main path when bus isn't main */}
          {(layer === 'all' || layer === 'bus') && !isBusMain && (
            <path
              d="M 52 132 Q 190 92 348 44"
              fill="none"
              stroke="#B3261E"
              strokeWidth="5"
              strokeLinecap="round"
              className="map-route-draw"
            />
          )}

          {/* Auto backup fork from B -> C in signal yellow */}
          {hasFork && (layer === 'all' || layer === 'auto') && (
            <path
              d="M 152 102 Q 230 144 348 44"
              fill="none"
              stroke="#FFC400"
              strokeWidth="4"
              strokeDasharray="7 5"
              strokeLinecap="round"
            />
          )}

          {/* Segment captions */}
          {isBusMain && (layer === 'all' || layer === 'bus') && (
            <>
              <text x="96" y="108" textAnchor="middle" className="map-seg-label map-seg-red">
                A→B Walk
              </text>
              <text x="255" y="64" textAnchor="middle" className="map-seg-label map-seg-green">
                B→C Bus
              </text>
            </>
          )}

          {/* Interactive Stop Nodes */}
          <g onClick={() => setSelectedStop('start')} style={{ cursor: 'pointer' }}>
            <circle cx="52" cy="132" r="14" fill="transparent" />
            <circle cx="52" cy="132" r="7" fill="#FFFFFF" stroke="#B3261E" strokeWidth="3.5" />
            <text x="52" y="158" textAnchor="middle" className="map-pin-label">
              A: {fromLabel.slice(0, 12)}
            </text>
          </g>

          <g onClick={() => setSelectedStop('fork')} style={{ cursor: 'pointer' }}>
            <circle cx="152" cy="102" r="14" fill="transparent" />
            <circle
              cx="152"
              cy="102"
              r="7.5"
              fill={hasFork ? '#FFC400' : '#0B6E4F'}
              stroke="#0F172A"
              strokeWidth="2.5"
            />
            <text x="152" y="82" textAnchor="middle" className="map-pin-label">
              {hasFork ? `B: Stop ${result.switchAt}` : 'B: Auto'}
            </text>
          </g>

          <g onClick={() => setSelectedStop('end')} style={{ cursor: 'pointer' }}>
            <circle cx="348" cy="44" r="14" fill="transparent" />
            <circle cx="348" cy="44" r="7.5" fill="#0B6E4F" stroke="#0F172A" strokeWidth="2.5" />
            <text x="336" y="24" textAnchor="middle" className="map-pin-label">
              C: {toLabel.slice(0, 13)}
            </text>
          </g>
        </svg>
      </div>

      {/* Color legend & honest GPS disclaimer */}
      <div className="map-legend">
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: '#B3261E' }} />
          {isBusMain ? 'A→B: Walk / wait till stop' : 'Direct auto route'}
        </span>
        {isBusMain && (
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: '#0B6E4F' }} />
            B→C: Bus leg
          </span>
        )}
        {hasFork && (
          <span className="legend-item">
            <span className="legend-swatch legend-dashed" style={{ borderColor: '#FFC400' }} />
            Auto backup fork
          </span>
        )}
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

        <div className="gps-row">
          <button
            type="button"
            className="icon-btn"
            onClick={handleUseGps}
            disabled={gps.status === 'loading'}
          >
            <Crosshair size={13} />
            {gps.status === 'loading' ? 'Locating…' : 'Show my GPS location'}
          </button>
          <span className="gps-note">
            {gps.message ||
              'No public live bus/auto GPS feed exists in Chhatrapati Sambhajinagar — no vehicle marker is faked.'}
          </span>
        </div>

        {(mapLinks?.googleMapsUrl || mapLinks?.walkToStopUrl || mapLinks?.backupMapsUrl || gps.status === 'ready') && (
          <div className="map-links-row" aria-label="Google Maps navigation links">
            {mapLinks?.googleMapsUrl && (
              <a
                href={mapLinks.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="map-ext-link"
              >
                <ExternalLink size={13} />
                {isBusMain ? 'Bus route (Google Maps)' : 'Auto route (Google Maps)'}
              </a>
            )}
            {mapLinks?.walkToStopUrl && (
              <a
                href={mapLinks.walkToStopUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="map-ext-link"
              >
                <ExternalLink size={13} />
                Walk A→B to stop
              </a>
            )}
            {mapLinks?.backupMapsUrl && (
              <a
                href={mapLinks.backupMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="map-ext-link"
              >
                <ExternalLink size={13} />
                Backup auto B→C
              </a>
            )}
            {gps.status === 'ready' && (
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${gps.lat},${gps.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="map-ext-link"
              >
                <ExternalLink size={13} />
                Open my GPS pin
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
