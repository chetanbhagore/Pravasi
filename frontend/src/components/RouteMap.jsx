import React, { useState } from 'react';
import { LocateFixed, MapPin, Navigation } from 'lucide-react';

export default function RouteMap({ result, previewFrom, previewTo, places = [] }) {
  const [selectedPin, setSelectedPin] = useState('vehicle');
  const [pathFilter, setPathFilter] = useState('both'); // 'both' | 'cheapest' | 'shortest'
  const [geoStatus, setGeoStatus] = useState(null); // { lat, lng } | 'denied' | null

  const findPlaceName = (id, fallback) => {
    const found = places.find((p) => p.id === id);
    return found ? found.en : fallback;
  };

  const fromLabel = result?.from?.en || findPlaceName(previewFrom, 'Home');
  const toLabel = result?.to?.en || findPlaceName(previewTo, 'Railway Station');
  const isBusMain = result ? result.main?.mode === 'BUS' : true;
  const hasFork = result ? Boolean(result.switchAt && result.backup) : true;

  const busFare = result?.main?.mode === 'BUS' ? result.main.fareRs : 20;
  const autoFare = result?.backup?.fareRs || (result?.main?.mode === 'AUTO' ? result.main.fareRs : 150);
  const busTime = result?.main?.mode === 'BUS'
    ? (result.main.steps || []).reduce((s, x) => s + (x.minutes || 0), 0)
    : 47;
  const autoTime = result?.backup
    ? result.backup.findMin + result.backup.rideMin
    : (result?.main?.mode === 'AUTO' ? (result.main.steps?.[0]?.minutes || 25) : 25);

  const handleLocateUser = () => {
    if (!navigator.geolocation) {
      setGeoStatus('unavailable');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoStatus({
          lat: pos.coords.latitude.toFixed(4),
          lng: pos.coords.longitude.toFixed(4),
        });
        setSelectedPin('user');
      },
      () => {
        setGeoStatus('denied');
        setSelectedPin('user');
      },
      { timeout: 5000 }
    );
  };

  const pins = {
    user: {
      title: 'Your Location',
      subtitle:
        geoStatus && typeof geoStatus === 'object'
          ? `Device GPS: ${geoStatus.lat}, ${geoStatus.lng}`
          : `Near ${fromLabel} (Walk ~7 min to stop)`,
      badge: geoStatus && typeof geoStatus === 'object' ? 'BROWSER GPS' : 'ESTIMATE',
      detail:
        geoStatus === 'denied'
          ? 'Location access declined; showing corridor origin.'
          : 'Walk along main road to reach Sample Chowk stop or board an Auto directly.',
    },
    vehicle: {
      title: isBusMain ? 'Bus SAMPLE Position' : 'Nearest Auto Pickup',
      subtitle: isBusMain
        ? `Approaching Sample Chowk (~${result?.busEtaMin || 12} min away)`
        : `Available near ${fromLabel} (~5 min wait)`,
      badge: isBusMain ? 'TIMETABLE' : 'ESTIMATE',
      detail: isBusMain
        ? `Cheapest journey: ₹${busFare} total (~${busTime} min). Switch to Auto at ${result?.switchAt || '09:10'} if delayed.`
        : `Shortest journey: Direct Auto ₹${autoFare} (~${autoTime} min).`,
    },
    stop: {
      title: 'Sample Chowk Stop (Switch Point)',
      subtitle: hasFork ? `Stop waiting at ${result?.switchAt || '09:10'}` : 'Main bus stop',
      badge: 'TIMETABLE',
      detail: `Opposite medical shop. Cheapest route boards Bus SAMPLE here; Shortest route bypasses via Auto.`,
    },
    end: {
      title: toLabel,
      subtitle: result?.arriveBy ? `Target arrival: ${result.arriveBy}` : 'Destination',
      badge: 'DESTINATION',
      detail: `Cheapest: ₹${busFare} (~${busTime} min) · Shortest: ₹${autoFare} (~${autoTime} min).`,
    },
  };

  const activeInfo = pins[selectedPin] || pins.vehicle;

  return (
    <div className="map-container">
      <div className="map-toolbar">
        <div className="map-title-group">
          <Navigation size={15} color="#0D9488" />
          <span>Corridor Map</span>
          <span className="label-pill">{result ? 'Planned' : 'Preview'}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="icon-btn"
            onClick={handleLocateUser}
            title="Check browser location"
          >
            <LocateFixed size={13} />
            Locate me
          </button>

          <div
            className="segmented-control"
            style={{ marginBottom: 0, width: 'auto' }}
            role="group"
            aria-label="Journey path filter"
          >
            <button
              type="button"
              className={`seg-btn ${pathFilter === 'both' ? 'active' : ''}`}
              onClick={() => setPathFilter('both')}
            >
              Both
            </button>
            <button
              type="button"
              className={`seg-btn ${pathFilter === 'cheapest' ? 'active' : ''}`}
              onClick={() => setPathFilter('cheapest')}
            >
              Cheapest
            </button>
            <button
              type="button"
              className={`seg-btn ${pathFilter === 'shortest' ? 'active' : ''}`}
              onClick={() => setPathFilter('shortest')}
            >
              Shortest
            </button>
          </div>
        </div>
      </div>

      {/* Map Legend */}
      <div className="map-legend">
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: '#0D9488' }} />
          Cheapest (Bus ₹{busFare}, ~{busTime}m)
        </span>
        <span className="legend-item">
          <span
            className="legend-swatch"
            style={{
              background: 'repeating-linear-gradient(90deg,#F59E0B 0 5px,transparent 5px 9px)',
            }}
          />
          Shortest (Auto ₹{autoFare}, ~{autoTime}m)
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ background: '#111827' }} />
          You
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ background: '#0D9488' }} />
          {isBusMain ? 'Bus' : 'Auto'}
        </span>
      </div>

      <div className="map-svg-wrap">
        <svg
          viewBox="0 0 420 195"
          className="route-map-svg"
          role="img"
          aria-label={`Map showing user location, ${isBusMain ? 'bus' : 'auto'} location, cheapest path, and shortest path from ${fromLabel} to ${toLabel}`}
        >
          <defs>
            <pattern id="corridorGrid" width="28" height="28" patternUnits="userSpaceOnUse">
              <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#E5E7EB" strokeWidth="0.75" />
            </pattern>
          </defs>
          <rect width="420" height="195" fill="#F8FAFC" />
          <rect width="420" height="195" fill="url(#corridorGrid)" />

          {/* Background city roads */}
          <path
            d="M 16 146 Q 130 128 245 92 T 404 42"
            fill="none"
            stroke="#E5E7EB"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M 110 14 L 175 180"
            fill="none"
            stroke="#E5E7EB"
            strokeWidth="7"
            strokeLinecap="round"
          />

          {/* Walk segment from User Location to Sample Chowk */}
          <path
            d="M 48 142 L 146 112"
            fill="none"
            stroke="#6B7280"
            strokeWidth="2.5"
            strokeDasharray="4 4"
          />

          {/* Cheapest Journey Path (Bus Corridor) */}
          {(pathFilter === 'both' || pathFilter === 'cheapest') && (
            <path
              d="M 146 112 Q 218 88 286 78 L 368 46"
              fill="none"
              stroke="#0D9488"
              strokeWidth="4.5"
              strokeLinecap="round"
              className="map-route-draw"
            />
          )}

          {/* Shortest Journey Path (Direct Auto) */}
          {(pathFilter === 'both' || pathFilter === 'shortest') && (
            <path
              d="M 48 142 Q 210 154 368 46"
              fill="none"
              stroke="#F59E0B"
              strokeWidth="3.5"
              strokeDasharray="7 5"
              strokeLinecap="round"
            />
          )}

          {/* User Location Marker */}
          <g onClick={() => setSelectedPin('user')} style={{ cursor: 'pointer' }}>
            <circle cx="48" cy="142" r="14" fill="#111827" opacity="0.1" />
            <circle cx="48" cy="142" r="6.5" fill="#111827" stroke="#FFFFFF" strokeWidth="2.5" />
            <text x="48" y="166" textAnchor="middle" className="map-pin-label">
              You ({fromLabel.slice(0, 10)})
            </text>
          </g>

          {/* Bus / Auto Location Marker */}
          <g onClick={() => setSelectedPin('vehicle')} style={{ cursor: 'pointer' }}>
            <rect
              x={isBusMain ? '194' : '188'}
              y={isBusMain ? '74' : '116'}
              width="36"
              height="18"
              rx="4"
              fill={isBusMain ? '#0D9488' : '#F59E0B'}
              stroke="#111827"
              strokeWidth="1.5"
            />
            <text
              x={isBusMain ? '212' : '206'}
              y={isBusMain ? '86' : '128'}
              textAnchor="middle"
              style={{
                fontFamily: 'Inter, sans-serif',
                fontSize: '9.5px',
                fontWeight: 700,
                fill: isBusMain ? '#FFFFFF' : '#111827',
              }}
            >
              {isBusMain ? 'BUS' : 'AUTO'}
            </text>
          </g>

          {/* Sample Chowk / Switch Stop Marker */}
          <g onClick={() => setSelectedPin('stop')} style={{ cursor: 'pointer' }}>
            <circle cx="146" cy="112" r="14" fill="transparent" />
            <circle cx="146" cy="112" r="6.5" fill="#F59E0B" stroke="#111827" strokeWidth="2.5" />
            <text x="146" y="96" textAnchor="middle" className="map-pin-label">
              {hasFork ? `Switch ${result?.switchAt || '09:10'}` : 'Stop'}
            </text>
          </g>

          {/* Destination Marker */}
          <g onClick={() => setSelectedPin('end')} style={{ cursor: 'pointer' }}>
            <circle cx="368" cy="46" r="14" fill="transparent" />
            <circle cx="368" cy="46" r="6.5" fill="#0D9488" stroke="#111827" strokeWidth="2.5" />
            <text x="358" y="28" textAnchor="middle" className="map-pin-label">
              {toLabel.slice(0, 15)}
            </text>
          </g>
        </svg>
      </div>

      <div className="map-inspector">
        <div className="map-inspector-head">
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <MapPin size={14} color="#0D9488" />
            {activeInfo.title}
          </strong>
          <span className="label-pill">{activeInfo.badge}</span>
        </div>
        <div style={{ fontWeight: 600, color: 'var(--brand-green)', marginBottom: '2px' }}>
          {activeInfo.subtitle}
        </div>
        <div style={{ color: 'var(--ink-secondary)' }}>{activeInfo.detail}</div>
      </div>
    </div>
  );
}
