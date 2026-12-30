import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, ExternalLink, MapPin, Navigation } from 'lucide-react';

const DEFAULT_CENTER = [19.8762, 75.3433];

function makeBadgeIcon(letter, bgColor, borderColor = '#0F172A') {
  return L.divIcon({
    className: 'custom-map-pin',
    html: `<span style="
      display:inline-flex;align-items:center;justify-content:center;
      width:28px;height:28px;border-radius:50%;
      background:${bgColor};color:${bgColor === '#FFC400' ? '#0F172A' : '#FFFFFF'};
      border:2.5px solid ${borderColor};font-weight:800;font-size:13px;
      box-shadow:0 2px 6px rgba(15,23,42,0.28);
    ">${letter}</span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

async function fetchOsrmPath(profile, fromPt, toPt, signal) {
  const url =
    `https://router.project-osrm.org/route/v1/${profile}/` +
    `${fromPt[1]},${fromPt[0]};${toPt[1]},${toPt[0]}` +
    '?overview=full&geometries=geojson';
  const resp = await fetch(url, { signal });
  if (!resp.ok) return null;
  const data = await resp.json();
  const coords = data?.routes?.[0]?.geometry?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  // GeoJSON uses [lng, lat]; Leaflet expects [lat, lng]
  return coords.map(([lng, lat]) => [lat, lng]);
}

function offsetPathSlightly(points, latOffset = -0.00035, lngOffset = 0.00035) {
  return points.map(([lat, lng]) => [lat + latOffset, lng + lngOffset]);
}

export default function RouteMap({ result }) {
  const mapDivRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const routeLayerRef = useRef(null);
  const gpsMarkerRef = useRef(null);

  const [layer, setLayer] = useState('all');
  const [roadStatus, setRoadStatus] = useState('loading'); // loading | osrm | straight
  const [gps, setGps] = useState({ status: 'idle', lat: null, lng: null, message: '' });

  const isBusMain = result?.main?.mode === 'BUS';
  const hasFork = Boolean(result?.switchAt && result?.backup);
  const fromLabel = result?.from?.en || 'Start';
  const toLabel = result?.to?.en || 'Destination';
  const mapLinks = result?.map || null;
  const coords = mapLinks?.coords || null;
  const boardStopTitle =
    result?.main?.steps?.[0]?.title?.en?.replace(/^Walk to\s+/i, '') || 'Boarding Stop';

  // Initialize real OpenStreetMap via Leaflet once
  useEffect(() => {
    if (!mapDivRef.current || mapInstanceRef.current) return;
    const map = L.map(mapDivRef.current, {
      center: DEFAULT_CENTER,
      zoom: 13,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    routeLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      routeLayerRef.current = null;
      gpsMarkerRef.current = null;
    };
  }, []);

  // Draw real OSRM street paths: A->B red, B->C green, yellow dashed auto fork
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = routeLayerRef.current;
    if (!map || !group || !result) return;

    const controller = new AbortController();
    let cancelled = false;

    const originPt = coords?.origin ? [coords.origin.lat, coords.origin.lng] : DEFAULT_CENTER;
    const destPt = coords?.destination
      ? [coords.destination.lat, coords.destination.lng]
      : [19.8598, 75.3114];
    const stopPt = coords?.stop
      ? [coords.stop.lat, coords.stop.lng]
      : [
          originPt[0] + (destPt[0] - originPt[0]) * 0.25,
          originPt[1] + (destPt[1] - originPt[1]) * 0.25,
        ];

    const renderRoutes = (abPoints, bcPoints, autoPoints, fitNow) => {
      if (cancelled || !mapInstanceRef.current || !routeLayerRef.current) return;
      group.clearLayers();

      const boundsPoints = [originPt, destPt];

      if (isBusMain) {
        boundsPoints.push(stopPt);
        if (layer === 'all' || layer === 'bus') {
          // A -> B: RED (walk / wait leg until stop/switch point)
          L.polyline(abPoints, {
            color: '#B3261E',
            weight: 6,
            opacity: 0.95,
          })
            .bindPopup(`<b>A → B (Walk / wait)</b><br/>Leave by ${result.leaveBy}`)
            .addTo(group);

          // B -> C: GREEN (bus ride onward to destination)
          L.polyline(bcPoints, {
            color: '#0B6E4F',
            weight: 6,
            opacity: 0.95,
          })
            .bindPopup(
              `<b>B → C (Bus leg)</b><br/>${result.main?.steps?.[1]?.title?.en || 'Bus'} · ₹${result.main?.fareRs}`
            )
            .addTo(group);
        }

        if (hasFork && (layer === 'all' || layer === 'auto')) {
          // Auto backup fork B -> C: dashed signal yellow slightly offset for visibility
          L.polyline(offsetPathSlightly(autoPoints), {
            color: '#FFC400',
            weight: 4.5,
            dashArray: '8 9',
            opacity: 0.95,
          })
            .bindPopup(
              `<b>Backup Auto Fork (B → C)</b><br/>If no bus by ${result.switchAt}, switch to auto (est. ₹${result.backup.fareRs})`
            )
            .addTo(group);
        }

        L.marker(stopPt, { icon: makeBadgeIcon('B', '#FFC400') })
          .bindPopup(
            `<b>B · ${boardStopTitle}</b><br/>${hasFork ? `Stop waiting at ${result.switchAt}` : 'Boarding stop'}<br/>${result.main?.steps?.[1]?.label || 'ESTIMATE'}`
          )
          .addTo(group);
      } else {
        // Direct auto: single red road path A -> C
        L.polyline(bcPoints, {
          color: '#B3261E',
          weight: 6,
          opacity: 0.95,
        })
          .bindPopup(`<b>Direct Auto (A → C)</b><br/>Est. ₹${result.main?.fareRs}`)
          .addTo(group);
      }

      L.marker(originPt, { icon: makeBadgeIcon('A', '#B3261E') })
        .bindPopup(`<b>A · ${fromLabel}</b><br/>Leave by ${result.leaveBy}`)
        .addTo(group);

      L.marker(destPt, { icon: makeBadgeIcon('C', '#0B6E4F') })
        .bindPopup(
          `<b>C · ${toLabel}</b><br/>${result.earliestArrival ? `Earliest ${result.earliestArrival}` : `Arrive by ${result.arriveBy}`}`
        )
        .addTo(group);

      if (fitNow) {
        const allPts = [...boundsPoints, ...abPoints, ...bcPoints];
        map.fitBounds(L.latLngBounds(allPts), { padding: [34, 34], maxZoom: 16 });
      }
    };

    // Draw instant fallback straight line first, then upgrade to real OSRM road geometry
    const straightAB = [originPt, stopPt];
    const straightBC = isBusMain ? [stopPt, destPt] : [originPt, destPt];
    setRoadStatus('loading');
    renderRoutes(straightAB, straightBC, straightBC, true);

    const loadRoads = async () => {
      try {
        if (isBusMain) {
          const [abRoad, bcRoad] = await Promise.all([
            fetchOsrmPath('driving', originPt, stopPt, controller.signal),
            fetchOsrmPath('driving', stopPt, destPt, controller.signal),
          ]);
          const finalAB = abRoad || straightAB;
          const finalBC = bcRoad || straightBC;
          if (!cancelled) {
            setRoadStatus(abRoad && bcRoad ? 'osrm' : 'straight');
            renderRoutes(finalAB, finalBC, finalBC, true);
          }
        } else {
          const directRoad = await fetchOsrmPath('driving', originPt, destPt, controller.signal);
          if (!cancelled) {
            setRoadStatus(directRoad ? 'osrm' : 'straight');
            renderRoutes([], directRoad || straightBC, directRoad || straightBC, true);
          }
        }
      } catch {
        if (!cancelled) {
          setRoadStatus('straight');
        }
      }
    };

    loadRoads();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [boardStopTitle, coords, fromLabel, hasFork, isBusMain, layer, result, toLabel]);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGps({ status: 'error', lat: null, lng: null, message: 'GPS not supported in this browser.' });
      return;
    }
    setGps({ status: 'loading', lat: null, lng: null, message: 'Getting your GPS location…' });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setGps({
          status: 'ready',
          lat,
          lng,
          message: `Your GPS: ${lat.toFixed(4)}, ${lng.toFixed(4)} (±${Math.round(pos.coords.accuracy)} m)`,
        });
        const map = mapInstanceRef.current;
        if (map) {
          if (gpsMarkerRef.current) {
            gpsMarkerRef.current.remove();
          }
          gpsMarkerRef.current = L.circleMarker([lat, lng], {
            radius: 8,
            color: '#1D4ED8',
            fillColor: '#3B82F6',
            fillOpacity: 0.9,
            weight: 3,
          })
            .bindPopup('<b>You are here</b> (real browser GPS)')
            .addTo(map);
          map.setView([lat, lng], Math.max(map.getZoom(), 14));
        }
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

  if (!result) return null;

  return (
    <div className="map-container">
      <div className="map-toolbar">
        <div className="map-title-group">
          <Navigation size={15} />
          <span>Real Street Map (OSRM · A → B → C)</span>
          <span className="label-pill">
            {roadStatus === 'osrm'
              ? 'Road path'
              : roadStatus === 'loading'
                ? 'Loading roads…'
                : 'Estimate line'}
          </span>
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

      <div
        ref={mapDivRef}
        className="leaflet-map-box"
        role="region"
        aria-label={`OpenStreetMap road route from ${fromLabel} to ${toLabel}`}
      />

      {/* Color legend & honest GPS disclaimer */}
      <div className="map-legend">
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: '#B3261E' }} />
          {isBusMain ? 'A→B: Walk / wait till stop' : 'A→C: Direct auto'}
        </span>
        {isBusMain && (
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: '#0B6E4F' }} />
            B→C: Bus road
          </span>
        )}
        {hasFork && (
          <span className="legend-item">
            <span className="legend-swatch legend-dashed" style={{ borderColor: '#FFC400' }} />
            Backup auto fork
          </span>
        )}
        {gps.status === 'ready' && (
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: '#3B82F6', borderRadius: '50%', width: 10, height: 10 }} />
            Your GPS
          </span>
        )}
      </div>

      <div className="map-inspector">
        <div className="map-inspector-head">
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <MapPin size={14} />
            {fromLabel} → {toLabel}
          </strong>
          <span className="label-pill">{isBusMain ? `Switch ${result.switchAt}` : 'AUTO'}</span>
        </div>

        <div className="gps-row" style={{ marginTop: 6, paddingTop: 6 }}>
          <button
            type="button"
            className="icon-btn"
            onClick={handleUseGps}
            disabled={gps.status === 'loading'}
          >
            <Crosshair size={13} />
            {gps.status === 'loading' ? 'Locating…' : 'Show my GPS pin'}
          </button>
          <span className="gps-note">
            {gps.message ||
              'Paths trace real OpenStreetMap roads via OSRM. No public live bus/auto GPS feed exists here — no vehicle marker is faked.'}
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
