import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, ExternalLink, MapPin, Navigation } from 'lucide-react';

const DEFAULT_CENTER = [19.8732, 75.3377];

function makePinIcon(bgColor, borderColor = '#0F172A') {
  return L.divIcon({
    className: 'custom-map-pin',
    html: `<span style="
      display:block;width:16px;height:16px;border-radius:50%;
      background:${bgColor};border:3px solid ${borderColor};
      box-shadow:0 2px 6px rgba(15,23,42,0.32);
    "></span>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
    popupAnchor: [0, -10],
  });
}

function haversineKm(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

async function fetchOsrmPath(fromPt, toPt, signal) {
  const url =
    `https://router.project-osrm.org/route/v1/driving/` +
    `${fromPt[1]},${fromPt[0]};${toPt[1]},${toPt[0]}` +
    '?overview=full&geometries=geojson';
  const resp = await fetch(url, { signal });
  if (!resp.ok) return null;
  const data = await resp.json();
  const coords = data?.routes?.[0]?.geometry?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  return coords.map(([lng, lat]) => [lat, lng]);
}

function offsetPathSlightly(points, latOffset = -0.00035, lngOffset = 0.00035) {
  return points.map(([lat, lng]) => [lat + latOffset, lng + lngOffset]);
}

function cleanStopName(raw, fallback) {
  const text = (raw || fallback || '').replace(/\s*\(sample\)\s*/gi, '').trim();
  return text || fallback;
}

export default function RouteMap({
  result,
  compactHero = false,
  originLabelText = '',
  onGpsLocated,
  stopPin = null,
}) {
  const mapDivRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const routeLayerRef = useRef(null);
  const gpsMarkerRef = useRef(null);

  const [layer, setLayer] = useState('all');
  const [roadStatus, setRoadStatus] = useState('idle');
  const [gps, setGps] = useState({ status: 'idle', lat: null, lng: null, message: '' });

  const isBusMain = result?.main?.mode === 'BUS';
  const hasFork = Boolean(result?.switchAt && result?.backup);
  const fromName = cleanStopName(result?.from?.en || originLabelText, 'Origin');
  const toName = cleanStopName(result?.to?.en, 'Destination');
  const boardStopName = cleanStopName(
    result?.main?.steps?.[0]?.title?.en?.replace(/^Walk to\s+/i, ''),
    'Bus Stop'
  );
  const busStepTitle = result?.main?.steps?.[1]?.title?.en || 'Bus';
  const busShortName = busStepTitle.split(',')[0].trim();
  const mapLinks = result?.map || null;
  const coords = mapLinks?.coords || null;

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
  const roadApproxKm = result ? Math.max(0.5, haversineKm(originPt, destPt) * 1.25).toFixed(1) : null;

  // Initialize Leaflet once and keep tiles properly sized on tab transitions
  useEffect(() => {
    const el = mapDivRef.current;
    if (!el || mapInstanceRef.current) return undefined;

    const map = L.map(el, {
      center: DEFAULT_CENTER,
      zoom: 13,
      zoomControl: !compactHero,
      scrollWheelZoom: false,
      attributionControl: !compactHero,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    routeLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    const resize = () => map.invalidateSize();
    const t1 = setTimeout(resize, 60);
    const t2 = setTimeout(resize, 260);
    const t3 = setTimeout(resize, 600);

    let observer = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(resize);
      observer.observe(el);
    }

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      observer?.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      routeLayerRef.current = null;
      gpsMarkerRef.current = null;
    };
  }, [compactHero]);

  // Draw route lines + real place name labels (no A/B/C placeholders)
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = routeLayerRef.current;
    if (!map || !group) return undefined;

    if (!result) {
      group.clearLayers();
      setRoadStatus('idle');
      map.setView(DEFAULT_CENTER, 13);
      return undefined;
    }

    const controller = new AbortController();
    let cancelled = false;

    const renderRoutes = (walkPoints, busPoints, autoPoints) => {
      if (cancelled || !mapInstanceRef.current || !routeLayerRef.current) return;
      group.clearLayers();

      const boundsPoints = [originPt, destPt];

      if (isBusMain) {
        boundsPoints.push(stopPt);
        if (layer === 'all' || layer === 'bus') {
          L.polyline(walkPoints, { color: '#B3261E', weight: 6, opacity: 0.95 })
            .bindPopup(`<b>Walk to ${boardStopName}</b><br/>Leave by ${result.leaveBy}`)
            .addTo(group);

          L.polyline(busPoints, { color: '#0B6E4F', weight: 6, opacity: 0.95 })
            .bindPopup(`<b>${busShortName} to ${toName}</b><br/>Fare est. ₹${result.main?.fareRs}`)
            .addTo(group);
        }

        if (hasFork && (layer === 'all' || layer === 'auto')) {
          L.polyline(offsetPathSlightly(autoPoints), {
            color: '#FFC400',
            weight: 4.5,
            dashArray: '8 9',
            opacity: 0.95,
          })
            .bindPopup(
              `<b>Auto backup to ${toName}</b><br/>Switch at ${result.switchAt} · Est. ₹${result.backup.fareRs}`
            )
            .addTo(group);
        }

        L.marker(stopPt, { icon: makePinIcon('#FFC400') })
          .bindTooltip(
            hasFork ? `${boardStopName} · Switch ${result.switchAt}` : boardStopName,
            { permanent: true, direction: 'top', offset: [0, -10], className: 'map-label-pill map-label-amber' }
          )
          .bindPopup(
            `<b>${boardStopName}</b><br/>${hasFork ? `Stop waiting at ${result.switchAt}` : 'Boarding stop'}<br/>${busStepTitle}`
          )
          .addTo(group);
      } else {
        L.polyline(busPoints, { color: '#B3261E', weight: 6, opacity: 0.95 })
          .bindPopup(`<b>Direct Auto: ${fromName} → ${toName}</b><br/>Est. ₹${result.main?.fareRs}`)
          .addTo(group);
      }

      L.marker(originPt, { icon: makePinIcon('#B3261E') })
        .bindTooltip(fromName, {
          permanent: true,
          direction: 'bottom',
          offset: [0, 10],
          className: 'map-label-pill',
        })
        .bindPopup(`<b>${fromName}</b><br/>Leave by ${result.leaveBy}`)
        .addTo(group);

      L.marker(destPt, { icon: makePinIcon('#0B6E4F') })
        .bindTooltip(toName, {
          permanent: true,
          direction: 'bottom',
          offset: [0, 10],
          className: 'map-label-pill map-label-green',
        })
        .bindPopup(
          `<b>${toName}</b><br/>${result.earliestArrival ? `Earliest ${result.earliestArrival}` : `Arrive by ${result.arriveBy}`}`
        )
        .addTo(group);

      if (stopPin?.lat != null && stopPin?.lng != null) {
        const poiPt = [stopPin.lat, stopPin.lng];
        boundsPoints.push(poiPt);
        L.marker(poiPt, { icon: makePinIcon('#EA580C', '#FFFFFF') })
          .bindTooltip(`Stop: ${stopPin.name}`, {
            permanent: true,
            direction: 'top',
            offset: [0, -10],
            className: 'map-label-pill map-label-orange',
          })
          .bindPopup(`<b>${stopPin.name}</b><br/>${stopPin.subtitle || 'Requested stop along route'}`)
          .addTo(group);
      }

      map.invalidateSize();
      map.fitBounds(L.latLngBounds([...boundsPoints, ...walkPoints, ...busPoints]), {
        padding: [48, 48],
        maxZoom: 16,
      });
    };

    const straightWalk = [originPt, stopPt];
    const straightBus = isBusMain ? [stopPt, destPt] : [originPt, destPt];
    setRoadStatus('loading');
    renderRoutes(straightWalk, straightBus, straightBus);

    const loadRoads = async () => {
      try {
        if (isBusMain) {
          const [walkRoad, busRoad] = await Promise.all([
            fetchOsrmPath(originPt, stopPt, controller.signal),
            fetchOsrmPath(stopPt, destPt, controller.signal),
          ]);
          if (!cancelled) {
            setRoadStatus(walkRoad && busRoad ? 'osrm' : 'straight');
            renderRoutes(walkRoad || straightWalk, busRoad || straightBus, busRoad || straightBus);
          }
        } else {
          const directRoad = await fetchOsrmPath(originPt, destPt, controller.signal);
          if (!cancelled) {
            setRoadStatus(directRoad ? 'osrm' : 'straight');
            renderRoutes([], directRoad || straightBus, directRoad || straightBus);
          }
        }
      } catch {
        if (!cancelled) setRoadStatus('straight');
      }
    };

    loadRoads();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    boardStopName,
    busShortName,
    busStepTitle,
    fromName,
    hasFork,
    isBusMain,
    layer,
    originPt[0],
    originPt[1],
    stopPt[0],
    stopPt[1],
    destPt[0],
    destPt[1],
    result,
    stopPin?.lat,
    stopPin?.lng,
    stopPin?.name,
    toName,
  ]);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGps({ status: 'error', lat: null, lng: null, message: 'GPS not supported.' });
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
          message: `Your GPS: ${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        });
        onGpsLocated?.({ lat, lng });
        const map = mapInstanceRef.current;
        if (map) {
          if (gpsMarkerRef.current) gpsMarkerRef.current.remove();
          gpsMarkerRef.current = L.circleMarker([lat, lng], {
            radius: 8,
            color: '#1D4ED8',
            fillColor: '#3B82F6',
            fillOpacity: 0.92,
            weight: 3,
          })
            .bindTooltip('You are here', {
              permanent: true,
              direction: 'right',
              offset: [10, 0],
              className: 'map-label-pill',
            })
            .addTo(map);
          map.setView([lat, lng], Math.max(map.getZoom(), 14));
        }
      },
      () => {
        setGps({ status: 'error', lat: null, lng: null, message: 'Location permission denied.' });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  if (compactHero) {
    return (
      <div className="hero-map-wrap">
        <div ref={mapDivRef} className="hero-leaflet-map" />
        <button
          type="button"
          className="hero-origin-pill"
          onClick={handleUseGps}
          title="Tap to center map on your real GPS location"
        >
          <span className="pill-dot-green" aria-hidden="true" />
          <span className="hero-origin-text">
            {gps.status === 'ready'
              ? `You · ${gps.lat.toFixed(3)}, ${gps.lng.toFixed(3)}`
              : originLabelText || 'Chhatrapati Sambhajinagar'}
          </span>
          <Crosshair size={14} color="#0B6E4F" />
        </button>
      </div>
    );
  }

  if (!result) return null;

  return (
    <div className="map-container">
      <div className="map-toolbar">
        <div className="map-title-group">
          <Navigation size={15} />
          <span>
            {fromName} → {toName}
          </span>
          <span className="label-pill">
            {roadStatus === 'osrm'
              ? `Road path · ~${roadApproxKm} km`
              : roadStatus === 'loading'
                ? 'Loading map…'
                : `~${roadApproxKm} km`}
          </span>
        </div>
        <div
          className="segmented-control"
          style={{ marginBottom: 0, width: 'auto' }}
          role="group"
          aria-label="Map layers"
        >
          <button type="button" className={`seg-btn ${layer === 'all' ? 'active' : ''}`} onClick={() => setLayer('all')}>
            All
          </button>
          <button type="button" className={`seg-btn ${layer === 'bus' ? 'active' : ''}`} onClick={() => setLayer('bus')}>
            Bus
          </button>
          {hasFork && (
            <button type="button" className={`seg-btn ${layer === 'auto' ? 'active' : ''}`} onClick={() => setLayer('auto')}>
              Auto
            </button>
          )}
        </div>
      </div>

      <div
        ref={mapDivRef}
        className="leaflet-map-box"
        role="region"
        aria-label={`Map showing route from ${fromName} to ${toName}`}
      />

      <div className="map-legend">
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: '#B3261E' }} />
          {isBusMain ? `Walk to ${boardStopName}` : `Direct auto to ${toName}`}
        </span>
        {isBusMain && (
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: '#0B6E4F' }} />
            {busShortName} to {toName}
          </span>
        )}
        {hasFork && (
          <span className="legend-item">
            <span className="legend-swatch legend-dashed" style={{ borderColor: '#FFC400' }} />
            Auto backup (₹{result.backup.fareRs} est.)
          </span>
        )}
      </div>

      <div className="map-inspector">
        <div className="map-inspector-head">
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <MapPin size={14} />
            {fromName} → {isBusMain ? `${boardStopName} → ` : ''}
            {toName}
          </strong>
          <span className="label-pill">{isBusMain ? `Switch ${result.switchAt}` : `₹${result.main?.fareRs} est.`}</span>
        </div>

        <div className="gps-row" style={{ marginTop: 6, paddingTop: 6 }}>
          <button type="button" className="icon-btn" onClick={handleUseGps} disabled={gps.status === 'loading'}>
            <Crosshair size={13} />
            {gps.status === 'loading' ? 'Locating…' : 'My GPS pin'}
          </button>
          <span className="gps-note">
            {gps.message || 'OpenStreetMap streets with real stop coordinates.'}
          </span>
        </div>

        {(mapLinks?.googleMapsUrl || mapLinks?.walkToStopUrl || mapLinks?.backupMapsUrl) && (
          <div className="map-links-row">
            {mapLinks?.googleMapsUrl && (
              <a href={mapLinks.googleMapsUrl} target="_blank" rel="noopener noreferrer" className="map-ext-link">
                <ExternalLink size={13} />
                {isBusMain ? 'Open bus route (Google Maps)' : 'Open auto route (Google Maps)'}
              </a>
            )}
            {mapLinks?.walkToStopUrl && (
              <a href={mapLinks.walkToStopUrl} target="_blank" rel="noopener noreferrer" className="map-ext-link">
                <ExternalLink size={13} />
                Walk to {boardStopName}
              </a>
            )}
            {mapLinks?.backupMapsUrl && (
              <a href={mapLinks.backupMapsUrl} target="_blank" rel="noopener noreferrer" className="map-ext-link">
                <ExternalLink size={13} />
                Auto to {toName}
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
