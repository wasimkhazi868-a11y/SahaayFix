import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  extractReadableFirestoreError,
  subscribeDispatchRequest,
  type DispatchRequestRecord,
} from '../lib/firestoreService';
import {
  formatLastUpdatedTime,
  isLocationPaused,
  isValidCoords,
} from '../lib/trackingUtils';

const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';

function createJobPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'sf-leaflet-pin-wrap',
    html: '<div class="sf-job-pin" aria-label="Job location"></div>',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });
}

function createPartnerDotIcon(paused: boolean): L.DivIcon {
  return L.divIcon({
    className: 'sf-leaflet-dot-wrap',
    html: `<div class="sf-partner-dot${paused ? ' is-paused' : ''}" aria-label="Partner location"><span class="sf-partner-dot-core"></span></div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

interface JobPinPickerMapProps {
  visible: boolean;
  lat: number;
  lng: number;
  onChange: (lat: number, lng: number) => void;
  onUseGps?: () => void;
  locating?: boolean;
}

export function JobPinPickerMap({
  visible,
  lat,
  lng,
  onChange,
  onUseGps,
  locating = false,
}: JobPinPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const safeLat = Number.isFinite(lat) ? lat : 16.1691;
    const safeLng = Number.isFinite(lng) ? lng : 74.8239;

    const map = L.map(el, {
      center: [safeLat, safeLng],
      zoom: 15,
      zoomControl: true,
      scrollWheelZoom: false,
    });
    L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([safeLat, safeLng], {
      draggable: true,
      icon: createJobPinIcon(),
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onChangeRef.current(
        Number(pos.lat.toFixed(6)),
        Number(pos.lng.toFixed(6))
      );
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      const nextLat = Number(e.latlng.lat.toFixed(6));
      const nextLng = Number(e.latlng.lng.toFixed(6));
      marker.setLatLng([nextLat, nextLng]);
      onChangeRef.current(nextLat, nextLng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const current = marker.getLatLng();
    if (
      Math.abs(current.lat - lat) > 0.00001 ||
      Math.abs(current.lng - lng) > 0.00001
    ) {
      marker.setLatLng([lat, lng]);
      map.setView([lat, lng], Math.max(map.getZoom(), 15), { animate: false });
    }
  }, [lat, lng]);

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [visible]);

  return (
    <div className="sf-pin-picker">
      <div className="sf-pin-picker-bar">
        <span className="sf-pin-coords">
          📍 {lat.toFixed(5)}, {lng.toFixed(5)}
        </span>
        {onUseGps && (
          <button
            type="button"
            className="sf-pin-gps-btn"
            disabled={locating}
            onClick={onUseGps}
          >
            {locating ? 'Locating…' : 'Use my GPS'}
          </button>
        )}
      </div>
      <div
        ref={containerRef}
        className="sf-leaflet-box is-picker"
        role="application"
        aria-label="Job location pin map. Tap or drag the pin to confirm your job location."
      />
      <small className="sf-pin-hint">
        Tap the map or drag the pin to confirm the exact job location for directions.
      </small>
    </div>
  );
}

interface LivePartnerMapProps {
  jobLat?: number;
  jobLng?: number;
  partnerLat?: number;
  partnerLng?: number;
  paused?: boolean;
  variant?: 'live' | 'compact';
}

// Displays only the job location pin and the live moving partner dot on OpenStreetMap.
export function LivePartnerMap({
  jobLat,
  jobLng,
  partnerLat,
  partnerLng,
  paused = false,
  variant = 'live',
}: LivePartnerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const jobMarkerRef = useRef<L.Marker | null>(null);
  const partnerMarkerRef = useRef<L.Marker | null>(null);
  const hasFittedRef = useRef(false);

  const validJobLat: number | null =
    typeof jobLat === 'number' && isValidCoords(jobLat, jobLng) ? jobLat : null;
  const validJobLng: number | null =
    typeof jobLng === 'number' && isValidCoords(jobLat, jobLng) ? jobLng : null;
  const validPartnerLat: number | null =
    typeof partnerLat === 'number' && isValidCoords(partnerLat, partnerLng) ? partnerLat : null;
  const validPartnerLng: number | null =
    typeof partnerLng === 'number' && isValidCoords(partnerLat, partnerLng) ? partnerLng : null;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initLat = validPartnerLat ?? validJobLat ?? 16.1691;
    const initLng = validPartnerLng ?? validJobLng ?? 74.8239;

    const map = L.map(el, {
      center: [initLat, initLng],
      zoom: 15,
      zoomControl: true,
      scrollWheelZoom: false,
    });
    L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;
    const timer = window.setTimeout(() => map.invalidateSize(), 120);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      jobMarkerRef.current = null;
      partnerMarkerRef.current = null;
      hasFittedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (validJobLat !== null && validJobLng !== null) {
      if (!jobMarkerRef.current) {
        jobMarkerRef.current = L.marker([validJobLat, validJobLng], {
          icon: createJobPinIcon(),
        })
          .bindTooltip('Job location', { direction: 'top', offset: [0, -10] })
          .addTo(map);
      } else {
        jobMarkerRef.current.setLatLng([validJobLat, validJobLng]);
      }
    } else if (jobMarkerRef.current) {
      jobMarkerRef.current.remove();
      jobMarkerRef.current = null;
    }

    if (validPartnerLat !== null && validPartnerLng !== null) {
      if (!partnerMarkerRef.current) {
        partnerMarkerRef.current = L.marker([validPartnerLat, validPartnerLng], {
          icon: createPartnerDotIcon(paused),
        })
          .bindTooltip('Partner live location', { direction: 'top', offset: [0, -12] })
          .addTo(map);
      } else {
        partnerMarkerRef.current.setLatLng([validPartnerLat, validPartnerLng]);
        partnerMarkerRef.current.setIcon(createPartnerDotIcon(paused));
      }
    } else if (partnerMarkerRef.current) {
      partnerMarkerRef.current.remove();
      partnerMarkerRef.current = null;
    }

    if (!hasFittedRef.current) {
      if (
        validJobLat !== null &&
        validJobLng !== null &&
        validPartnerLat !== null &&
        validPartnerLng !== null
      ) {
        const bounds = L.latLngBounds([
          [validJobLat, validJobLng],
          [validPartnerLat, validPartnerLng],
        ]);
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
        hasFittedRef.current = true;
      } else if (validPartnerLat !== null && validPartnerLng !== null) {
        map.setView([validPartnerLat, validPartnerLng], 15);
        hasFittedRef.current = true;
      } else if (validJobLat !== null && validJobLng !== null) {
        map.setView([validJobLat, validJobLng], 15);
      }
    }
  }, [validJobLat, validJobLng, validPartnerLat, validPartnerLng, paused]);

  return (
    <div
      ref={containerRef}
      className={`sf-leaflet-box is-${variant}`}
      role="application"
      aria-label="Live partner location map"
    />
  );
}

interface CustomerLiveTrackingCardProps {
  dispatchId: string;
  jobLat?: number;
  jobLng?: number;
  onDispatchUpdate?: (dispatch: DispatchRequestRecord) => void;
}

export function CustomerLiveTrackingCard({
  dispatchId,
  jobLat,
  jobLng,
  onDispatchUpdate,
}: CustomerLiveTrackingCardProps) {
  const [dispatchDoc, setDispatchDoc] = useState<DispatchRequestRecord | null>(null);
  const [subError, setSubError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const onDispatchUpdateRef = useRef(onDispatchUpdate);
  onDispatchUpdateRef.current = onDispatchUpdate;

  useEffect(() => {
    setSubError(null);
    const unsub = subscribeDispatchRequest(
      dispatchId,
      (rec) => {
        setDispatchDoc(rec);
        setSubError(null);
        setNowMs(Date.now());
        if (rec) {
          onDispatchUpdateRef.current?.(rec);
        }
      },
      (err) => {
        setSubError(
          extractReadableFirestoreError(err, 'Could not load live trip status')
        );
      }
    );
    return unsub;
  }, [dispatchId]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, []);

  const partnerLat = dispatchDoc?.partnerLat;
  const partnerLng = dispatchDoc?.partnerLng;
  const hasPartnerCoords = Boolean(
    dispatchDoc && isValidCoords(partnerLat, partnerLng)
  );
  const updatedAtMs =
    dispatchDoc?.partnerLocationUpdatedAtMs ?? dispatchDoc?.onTheWayAtMs;
  const isPaused = Boolean(
    dispatchDoc &&
      dispatchDoc.onTheWay &&
      !dispatchDoc.partnerArrived &&
      hasPartnerCoords &&
      isLocationPaused(dispatchDoc.partnerLocationUpdatedAtMs, nowMs)
  );

  let statusLabel = 'Waiting for partner to tap "I\'m on the way"';
  let statusTone: 'idle' | 'live' | 'paused' | 'arrived' | 'stopped' = 'idle';

  if (subError) {
    statusLabel = 'Live tracking unavailable right now';
    statusTone = 'paused';
  } else if (dispatchDoc?.partnerArrived) {
    statusLabel = updatedAtMs
      ? `Partner has arrived · ${formatLastUpdatedTime(updatedAtMs)}`
      : 'Partner has arrived';
    statusTone = 'arrived';
  } else if (dispatchDoc?.onTheWay) {
    if (isPaused) {
      statusLabel = `Partner is on the way · Location paused · Last updated ${formatLastUpdatedTime(dispatchDoc.partnerLocationUpdatedAtMs)}`;
      statusTone = 'paused';
    } else if (hasPartnerCoords) {
      statusLabel = `Partner is on the way · Live location · Updated ${formatLastUpdatedTime(dispatchDoc.partnerLocationUpdatedAtMs)}`;
      statusTone = 'live';
    } else {
      statusLabel = dispatchDoc.onTheWayAtMs
        ? `Partner is on the way · ${formatLastUpdatedTime(dispatchDoc.onTheWayAtMs)}`
        : 'Partner is on the way';
      statusTone = 'live';
    }
  } else if (dispatchDoc && !dispatchDoc.onTheWay && hasPartnerCoords) {
    statusLabel = `Location sharing stopped · Last updated ${formatLastUpdatedTime(updatedAtMs)}`;
    statusTone = 'stopped';
  }

  const effectiveJobLat =
    dispatchDoc && isValidCoords(dispatchDoc.lat, dispatchDoc.lng)
      ? dispatchDoc.lat
      : jobLat;
  const effectiveJobLng =
    dispatchDoc && isValidCoords(dispatchDoc.lat, dispatchDoc.lng)
      ? dispatchDoc.lng
      : jobLng;

  const showMap = Boolean(
    hasPartnerCoords || isValidCoords(effectiveJobLat, effectiveJobLng)
  );

  return (
    <div className="sf-tracking-card">
      <div className="sf-tracking-head">
        <span className={`sf-tracking-badge is-${statusTone}`}>
          <i className="sf-tracking-dot" />
          {statusLabel}
        </span>
      </div>
      {subError && (
        <small className="sf-share-err" role="alert">
          {subError}
        </small>
      )}
      {showMap && (
        <LivePartnerMap
          jobLat={effectiveJobLat}
          jobLng={effectiveJobLng}
          partnerLat={partnerLat}
          partnerLng={partnerLng}
          paused={
            isPaused ||
            Boolean(dispatchDoc && !dispatchDoc.onTheWay && !dispatchDoc.partnerArrived)
          }
          variant="live"
        />
      )}
      <div className="sf-tracking-legend">
        <span><i className="sf-leg-dot is-job" /> Job pin</span>
        {hasPartnerCoords && (
          <span>
            <i className={`sf-leg-dot is-partner${isPaused ? ' is-paused' : ''}`} /> Partner location
          </span>
        )}
      </div>
    </div>
  );
}
