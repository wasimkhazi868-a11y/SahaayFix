// Helpers for WhatsApp links, Google Maps external directions links,
// and live partner location freshness / timing constants.

export const LOCATION_UPDATE_INTERVAL_MS = 15_000; // Throttle watchPosition writes to at most once every 15s
export const LOCATION_STALE_MS = 60_000; // 1 minute -> show "Location paused"

export function isValidCoords(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function cleanIndianMobile(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  const local =
    digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  return /^[6-9][0-9]{9}$/.test(local) ? local : null;
}

export function formatWhatsAppDigits(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  if (/^[6-9][0-9]{9}$/.test(digits)) {
    return `91${digits}`;
  }
  return digits.length >= 10 ? digits : null;
}

export function buildDriverLocationMapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function buildOnTheWayWhatsAppUrl(
  rawPhone: string | null | undefined,
  params: {
    bookingId: string;
    driverLat?: number | null;
    driverLng?: number | null;
  }
): string | null {
  const mobileDigits = formatWhatsAppDigits(rawPhone);
  if (!mobileDigits) return null;

  const ref = (params.bookingId || 'N/A').trim();
  const lines = ["I'm on the way!", `Booking ID: ${ref}`];
  if (isValidCoords(params.driverLat, params.driverLng)) {
    lines.push(
      `My location: ${buildDriverLocationMapsUrl(
        params.driverLat as number,
        params.driverLng as number
      )}`
    );
  }
  return `https://wa.me/${mobileDigits}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildWhatsAppUrl(
  rawPhone: string | null | undefined,
  params: {
    bookingId: string;
    bookingDate: string;
    timeSlot: string;
    serviceName?: string;
    senderRole: 'customer' | 'partner';
  }
): string | null {
  const mobile = cleanIndianMobile(rawPhone);
  if (!mobile) return null;

  const ref = params.bookingId || 'N/A';
  const date = params.bookingDate || 'Flexible';
  const time = params.timeSlot || 'TBD';
  const servicePart = params.serviceName ? ` (${params.serviceName})` : '';
  const intro =
    params.senderRole === 'partner'
      ? `Hello, this is your SahaayFix partner regarding booking ${ref}${servicePart}.`
      : `Hello, I'm messaging about my SahaayFix booking ${ref}${servicePart}.`;
  const text = `${intro}\nDate: ${date}\nTime: ${time}`;

  return `https://wa.me/91${mobile}?text=${encodeURIComponent(text)}`;
}

export function buildGoogleMapsDirectionsUrl(
  lat?: number | null,
  lng?: number | null,
  addressFallback?: string | null
): string | null {
  if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
      `${lat.toFixed(6)},${lng.toFixed(6)}`
    )}`;
  }
  const cleanAddr = (addressFallback || '').trim();
  if (!cleanAddr) return null;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(cleanAddr)}`;
}

export function formatLastUpdatedTime(ms?: number | null): string {
  if (!ms || !Number.isFinite(ms)) return 'Not updated yet';
  try {
    return new Date(ms).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return new Date(ms).toLocaleTimeString();
  }
}

export function isLocationPaused(
  updatedAtMs: number | undefined | null,
  nowMs: number
): boolean {
  if (!updatedAtMs || !Number.isFinite(updatedAtMs)) return false;
  return nowMs - updatedAtMs >= LOCATION_STALE_MS;
}
