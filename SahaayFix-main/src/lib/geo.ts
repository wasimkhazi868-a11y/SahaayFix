export interface Coords {
  lat: number;
  lng: number;
}

export const GOKAK_HUB: Coords = {
  lat: 16.1691,
  lng: 74.8239,
};

const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineKm(a: Coords, b: Coords): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistanceKm(km: number): string {
  if (km < 1) {
    const meters = Math.max(50, Math.round((km * 1000) / 10) * 10);
    return `${meters} m away`;
  }
  return `${km.toFixed(1)} km away`;
}

/**
 * Given a distance (km) and compass bearing (degrees), derive coordinates offset
 * from a reference hub. Used for sample provider coordinates.
 */
export function offsetCoords(origin: Coords, distanceKm: number, bearingDeg: number): Coords {
  const bearing = toRad(bearingDeg);
  const latOffset = (distanceKm * Math.cos(bearing)) / 111.32;
  const lngOffset =
    (distanceKm * Math.sin(bearing)) / (111.32 * Math.cos(toRad(origin.lat)));
  return {
    lat: Number((origin.lat + latOffset).toFixed(5)),
    lng: Number((origin.lng + lngOffset).toFixed(5)),
  };
}

export async function reverseGeocodeCoords(
  lat: number,
  lng: number
): Promise<{ label: string; detail: string }> {
  const response = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`,
    { headers: { Accept: 'application/json' } }
  );
  if (!response.ok) throw new Error('Reverse lookup failed');
  const data = await response.json();
  const a = data.address || {};
  const label = a.suburb || a.village || a.town || a.city || a.county || 'Current location';
  const detail =
    [a.suburb || a.village, a.city || a.town || a.county, a.state, a.postcode]
      .filter(Boolean)
      .filter((v, i, arr) => arr.indexOf(v) === i)
      .join(', ') ||
    data.display_name ||
    'Current location';
  return { label, detail };
}

export async function geocodeAddressQuery(queryText: string): Promise<Coords | null> {
  const q = queryText.trim();
  if (!q) return null;
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=in&q=${encodeURIComponent(q)}`,
      { headers: { Accept: 'application/json' } }
    );
    if (!response.ok) return null;
    const data = await response.json();
    const first = Array.isArray(data) ? data[0] : null;
    if (!first) return null;
    const lat = Number(first.lat);
    const lng = Number(first.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng };
  } catch {
    return null;
  }
}
