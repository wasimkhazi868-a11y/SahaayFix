import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_CATEGORIES,
  type ActiveLocation,
  type CategoryMeta,
} from '../data/sahaayfixData';
import { formatInr } from '../lib/bookingPricing';
import {
  AlreadyClaimedError,
  ID_TYPES,
  PRICE_UNITS,
  deletePartnerFleetListing,
  extractReadableFirestoreError,
  getDispatchContact,
  listMyPartnerFleetListings,
  listProviderDashboardDispatches,
  listReviewsForProviderIds,
  markDispatchOnTheWay,
  providerAcceptBookingAtomic,
  providerCompleteBookingAtomic,
  providerRejectBookingAtomic,
  savePartnerFleetListing,
  saveProviderRegistrationAtomic,
  stopDispatchOnTheWay,
  subscribeProviderDashboardDispatches,
  togglePartnerFleetListingAvailability,
  toggleProviderAvailability,
  updateDispatchPartnerPosition,
  type DispatchContactRecord,
  type DispatchRequestRecord,
  type OperatorOption,
  type PartnerFleetListingRecord,
  type PriceUnit,
  type ProviderIdType,
  type ProviderListingRecord,
  type ProviderPrivateIdProofRecord,
  type ReviewRecord,
  type UserRole,
} from '../lib/firestoreService';
import {
  formatDistanceKm,
  geocodeAddressQuery,
  haversineKm,
  reverseGeocodeCoords,
} from '../lib/geo';
import { compressImageToDataUrl } from '../lib/imageUtil';
import { t, translateStatus } from '../lib/i18n';
import {
  LOCATION_UPDATE_INTERVAL_MS,
  buildGoogleMapsDirectionsUrl,
  buildOnTheWayWhatsAppUrl,
  buildWhatsAppUrl,
  formatLastUpdatedTime,
  isLocationPaused,
} from '../lib/trackingUtils';
import { LivePartnerMap } from './LiveTrackingMap';

interface ProviderHubProps {
  language: string;
  active: boolean;
  uid: string | null;
  emailVerified?: boolean;
  emailAddress?: string;
  authBusy?: boolean;
  userRole: UserRole;
  categories?: CategoryMeta[];
  defaultName: string;
  defaultPhone: string;
  activeLocation: ActiveLocation;
  provider: ProviderListingRecord | null;
  idProof: ProviderPrivateIdProofRecord | null;
  allReviews?: ReviewRecord[];
  onProviderSaved: (
    provider: ProviderListingRecord,
    proof: ProviderPrivateIdProofRecord | null
  ) => void;
  onCatalogChanged?: () => Promise<void> | void;
  onRefreshStatus?: () => Promise<void> | void;
  refreshingStatus?: boolean;
  onSignInPrompt: () => void;
  onResendVerification?: () => Promise<void> | void;
  onCheckEmailVerified?: () => Promise<void> | void;
  onLogCall?: (contactName: string, phoneNumber: string, context: string) => void;
  onToast: (message: string) => void;
  onSignOut: () => void;
}

type DashTab =
  | 'overview'
  | 'instant'
  | 'direct'
  | 'fleet'
  | 'earnings'
  | 'reviews'
  | 'history'
  | 'profile';

type RangeDays = 7 | 30 | 90 | 360;

const DAY_MS = 86_400_000;
const RANGE_OPTIONS: Array<[RangeDays, string]> = [
  [7, '7D'],
  [30, '30D'],
  [90, '90D'],
  [360, '12M'],
];

const STATUS_META = [
  { key: 'pending' as const, label: 'Pending', color: '#f59e0b' },
  { key: 'accepted' as const, label: 'Accepted', color: '#2563eb' },
  { key: 'completed' as const, label: 'Completed', color: '#16a34a' },
  { key: 'cancelled' as const, label: 'Cancelled', color: '#94a3b8' },
];

const STATUS_COLOR: Record<string, string> = {
  pending: '#f59e0b',
  accepted: '#2563eb',
  completed: '#16a34a',
  cancelled: '#94a3b8',
};

const UNIT_LABELS: Record<PriceUnit, string> = {
  '/hr': 'Per Hour (/hr)',
  '/day': 'Per Day (/day)',
  '/acre': 'Per Acre (/acre)',
  '/trip': 'Per Trip (/trip)',
  '/visit': 'Per Visit (/visit)',
  '/service': 'Per Service (/service)',
  '/session': 'Per Session (/session)',
};

const OPERATOR_OPTION_LABELS: Record<OperatorOption, string> = {
  included: 'With Operator / Driver (included in base rate)',
  optional: 'Operator / Driver Optional (+extra fee)',
  not_included: 'Machine / Vehicle Only (no operator/driver)',
};

const PARTNER_SCOPED_CSS = `
body:has(#provider.active.ph-dashboard-mode){background:#f5f7fa}
body:has(#provider.active.ph-dashboard-mode) main{max-width:none;margin:0;padding:0}
#provider.ph-shell{--ph-line:#e3e8ef;--ph-mut:#64748b;--ph-blue:#2563eb;--ph-tx:#13213a;background:#f5f7fa;color:var(--ph-tx);font:14px/1.45 "Segoe UI",system-ui,-apple-system,sans-serif}
#provider.ph-shell.active{display:flex;min-height:100vh}
#provider.ph-shell *{box-sizing:border-box}
#provider.ph-shell .ph-btn,#provider.ph-shell .ph-side button{font:inherit;color:inherit;cursor:pointer;background:#fff;border:1px solid var(--ph-line);border-radius:10px;padding:8px 13px;transition:background .15s,border-color .15s,color .15s;display:inline-flex;align-items:center;justify-content:center;gap:6px}
#provider.ph-shell .ph-btn:hover,#provider.ph-shell .ph-side button:hover{background:#f8fafc;border-color:#cbd5e1}
#provider.ph-shell .ph-btn:disabled,#provider.ph-shell .ph-side button:disabled{opacity:.55;cursor:not-allowed}
#provider.ph-shell button:focus-visible{outline:3px solid #93c5fd;outline-offset:1px}
#provider.ph-shell .ph-on{background:var(--ph-blue)!important;color:#fff!important;border-color:var(--ph-blue)!important}
#provider.ph-shell .ph-on:hover{background:#1d4ed8!important;border-color:#1d4ed8!important}
#provider.ph-shell .ph-btn-green{background:#16a34a!important;color:#fff!important;border-color:#16a34a!important}
#provider.ph-shell .ph-btn-green:hover{background:#15803d!important;border-color:#15803d!important}
#provider.ph-shell .ph-btn-danger{color:#dc2626!important;border-color:#fecaca!important;background:#fff!important}
#provider.ph-shell .ph-btn-danger:hover{background:#fef2f2!important;border-color:#f87171!important}
#provider.ph-shell .ph-side{width:225px;flex:none;background:#fff;border-right:1px solid var(--ph-line);padding:18px 12px;position:sticky;top:0;height:100vh;overflow:auto;z-index:40;display:flex;flex-direction:column}
#provider.ph-shell .ph-side h2{font:24px Georgia,serif;padding:0 8px 14px;margin:0;color:var(--ph-tx)}
#provider.ph-shell .ph-side nav{display:flex;flex-direction:column;gap:2px;flex:1}
#provider.ph-shell .ph-side button{display:flex;justify-content:space-between;align-items:center;width:100%;border:0;background:transparent;text-align:left;padding:9px 12px}
#provider.ph-shell .ph-side button.ph-logout{color:#dc2626;margin-top:8px}
#provider.ph-shell .ph-cnt{font-size:12.5px;opacity:.85;font-variant-numeric:tabular-nums}
#provider.ph-shell .ph-main{flex:1;min-width:0;padding:22px}
#provider.ph-shell .ph-header{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:16px}
#provider.ph-shell .ph-header-title{margin-right:auto;min-width:0;flex:1 1 180px}
#provider.ph-shell .ph-header h1{font:400 32px/1.15 Georgia,serif;margin:0 0 3px;color:var(--ph-tx)}
#provider.ph-shell .ph-small{color:var(--ph-mut);font-size:12.5px}
#provider.ph-shell .ph-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px}
#provider.ph-shell .ph-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));margin-bottom:14px}
#provider.ph-shell .ph-card{background:#fff;border:1px solid var(--ph-line);border-radius:14px;padding:15px;min-width:0;margin-bottom:14px}
#provider.ph-shell .ph-grid .ph-card{margin:0}
#provider.ph-shell .ph-kpi-num{display:block;font-size:27px;font-weight:700;line-height:1.2;margin-top:2px;color:var(--ph-tx);font-variant-numeric:tabular-nums}
#provider.ph-shell .ph-hal{background:#f3f0e9;border-radius:16px;padding:18px;margin-bottom:14px}
#provider.ph-shell .ph-hal-big{font-size:42px;font-weight:700;line-height:1.1;color:var(--ph-tx);font-variant-numeric:tabular-nums}
#provider.ph-shell .ph-hal svg,#provider.ph-shell .ph-spark svg{width:100%;height:auto;display:block}
#provider.ph-shell .ph-spark{height:28px;margin-top:8px;overflow:hidden}
#provider.ph-shell .ph-heat{display:grid;grid-auto-flow:column;grid-template-rows:repeat(7,auto);grid-auto-columns:1fr;gap:3px;margin-top:10px}
#provider.ph-shell .ph-heat i{aspect-ratio:1;border-radius:3px;display:block}
#provider.ph-shell .ph-bar{height:9px;background:#edf1f6;border-radius:6px;margin:3px 0 10px;overflow:hidden}
#provider.ph-shell .ph-bar i{display:block;height:100%;border-radius:6px;transition:width .25s ease}
#provider.ph-shell .ph-status-label{font-weight:600;font-size:13.5px;white-space:nowrap}
#provider.ph-shell .ph-booking-card{display:flex;gap:14px;justify-content:space-between;align-items:flex-start;flex-wrap:wrap}
#provider.ph-shell .ph-booking-body{flex:1;min-width:0;overflow-wrap:anywhere}
#provider.ph-shell .ph-booking-side{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
#provider.ph-shell .ph-contact-grid{margin-top:8px;padding:10px 12px;border-radius:10px;background:#f8fafc;border:1px solid var(--ph-line);display:grid;gap:4px;font-size:13px;word-break:break-word}
#provider.ph-shell .ph-contact-grid.is-hidden{background:#fffbeb;border-color:#fde68a;color:#92400e}
#provider.ph-shell .ph-contact-grid a{color:#2563eb;text-decoration:none;font-weight:600}
#provider.ph-shell .ph-contact-grid a:hover{text-decoration:underline}
#provider.ph-shell .ph-pill{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:600;background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe}
#provider.ph-shell .ph-pill.is-instant{background:#fff7ed;color:#c2410c;border-color:#fed7aa}
#provider.ph-shell .ph-banner{background:#fff;border:1px solid var(--ph-line);border-radius:12px;padding:11px 14px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
#provider.ph-shell .ph-banner.is-error{background:#fef2f2;border-color:#fecaca;color:#991b1b}
#provider.ph-shell .ph-section-title{font:400 22px Georgia,serif;margin:18px 0 12px;color:var(--ph-tx)}
#provider.ph-shell .ph-menu-btn{display:none}
#provider.ph-shell .ph-backdrop{display:none}
#provider.ph-shell .ph-profile-form{max-width:none;margin:0;box-shadow:none;border:1px solid var(--ph-line);border-radius:14px}
@media(max-width:760px){
  #provider.ph-shell .ph-side{position:fixed;left:-245px;top:0;bottom:0;height:100vh;width:232px;z-index:60;transition:left .2s ease;box-shadow:0 12px 32px rgba(15,23,42,.18)}
  #provider.ph-shell .ph-side.open{left:0}
  #provider.ph-shell .ph-backdrop.open{display:block;position:fixed;inset:0;background:rgba(15,23,42,.38);z-index:55}
  #provider.ph-shell .ph-menu-btn{display:inline-flex}
  #provider.ph-shell .ph-btn,#provider.ph-shell .ph-side button{min-height:44px}
  #provider.ph-shell .ph-main{padding:12px;max-width:100%;overflow-x:clip}
  #provider.ph-shell .ph-header h1{font-size:24px}
  #provider.ph-shell .ph-hal-big{font-size:32px}
  #provider.ph-shell .ph-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  #provider.ph-shell .ph-booking-body{width:100%}
  #provider.ph-shell .ph-booking-side{width:100%}
  #provider.ph-shell .ph-booking-side>button,#provider.ph-shell .ph-booking-side>a{flex:1 1 130px;min-height:44px}
  #provider.ph-shell .ph-card,#provider.ph-shell .ph-hal{overflow-wrap:anywhere}
}
`;

function getDismissedKey(uid: string) {
  return `sahaayfix_dismissed_instant_${uid}`;
}

function loadDismissedIds(uid: string | null): Set<string> {
  if (!uid) return new Set();
  try {
    const raw = localStorage.getItem(getDismissedKey(uid));
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function getJobDaysAgo(job: DispatchRequestRecord): number {
  const nowStart = new Date();
  nowStart.setHours(0, 0, 0, 0);
  let targetMs: number | null = null;
  if (typeof job.createdAtMs === 'number' && Number.isFinite(job.createdAtMs)) {
    targetMs = job.createdAtMs;
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(job.bookingDate)) {
    const [y, m, d] = job.bookingDate.split('-').map(Number);
    targetMs = new Date(y, m - 1, d).getTime();
  }
  if (targetMs === null) return 0;
  const targetStart = new Date(targetMs);
  targetStart.setHours(0, 0, 0, 0);
  const diff = Math.round((nowStart.getTime() - targetStart.getTime()) / DAY_MS);
  return Math.max(0, diff);
}

function buildRunningSeries(
  jobs: DispatchRequestRecord[],
  days: number,
  selector: (job: DispatchRequestRecord) => number
): number[] {
  return Array.from({ length: 13 }, (_, k) => {
    const upper = days - (days * k) / 12;
    return jobs.reduce((sum, job) => {
      const ago = getJobDaysAgo(job);
      if (ago <= days && ago >= upper) {
        return sum + selector(job);
      }
      return sum;
    }, 0);
  });
}

function AreaLineSvg({
  values,
  height,
  fill,
  stroke,
}: {
  values: number[];
  height: number;
  fill: string;
  stroke: string;
}) {
  const maxVal = Math.max(1, ...values);
  const count = Math.max(2, values.length);
  const stepX = 600 / (count - 1);
  const points = values.map((v, i) => [
    i * stepX,
    height - 6 - (v / maxVal) * (height - 16),
  ]);
  const linePath = points
    .map((pt, i) => {
      if (i === 0) return `M${pt[0].toFixed(1)},${pt[1].toFixed(1)}`;
      const prev = points[i - 1];
      const cx = (pt[0] - stepX / 2).toFixed(1);
      return `C${cx},${prev[1].toFixed(1)} ${cx},${pt[1].toFixed(1)} ${pt[0].toFixed(1)},${pt[1].toFixed(1)}`;
    })
    .join('');
  const areaPath = `${linePath}L600,${height}L0,${height}Z`;
  return (
    <svg viewBox={`0 0 600 ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <path d={areaPath} fill={fill} />
      <path
        d={linePath}
        fill="none"
        stroke={stroke}
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function formatAcceptError(err: unknown): string {
  if (err instanceof AlreadyClaimedError) return err.message;
  const raw = err instanceof Error ? err.message : String(err || '');
  try {
    const parsed = JSON.parse(raw) as { error?: string; path?: string };
    const inner = String(parsed.error || '');
    if (/permission|insufficient/i.test(inner)) {
      return 'Accept blocked by Firestore permissions. Confirm your partner account is approved, email is verified, and this booking is assigned to you.';
    }
    if (inner) return `Could not accept booking: ${inner}`;
  } catch {
    if (/permission|insufficient/i.test(raw)) {
      return 'Accept blocked by Firestore permissions. Confirm your partner account is approved and email is verified.';
    }
  }
  return raw && raw.length < 140
    ? `Could not accept booking: ${raw}`
    : 'Could not accept this booking. Please try again.';
}

export function ProviderHub({
  language,
  active,
  uid,
  emailVerified = true,
  emailAddress = '',
  authBusy = false,
  userRole,
  categories,
  defaultName,
  defaultPhone,
  activeLocation,
  provider,
  idProof,
  allReviews = [],
  onProviderSaved,
  onCatalogChanged,
  onRefreshStatus,
  refreshingStatus = false,
  onSignInPrompt,
  onResendVerification,
  onCheckEmailVerified,
  onLogCall,
  onToast,
  onSignOut,
}: ProviderHubProps) {
  const effectiveCategories = useMemo(
    () => (categories && categories.length > 0 ? categories : ALL_CATEGORIES),
    [categories]
  );
  const categoryBySlug = useMemo(
    () => Object.fromEntries(effectiveCategories.map((c) => [c.slug, c])),
    [effectiveCategories]
  );
  const isApprovedPartner = Boolean(
    provider &&
      provider.approvalStatus === 'approved' &&
      (userRole === 'partner' || userRole === 'admin')
  );

  const [dashTab, setDashTab] = useState<DashTab>('overview');
  const [rangeDays, setRangeDays] = useState<RangeDays>(30);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [editingRejected, setEditingRejected] = useState(false);

  // Primary partner registration form state
  const [businessName, setBusinessName] = useState(provider?.businessName || defaultName || '');
  const [categorySlug, setCategorySlug] = useState(provider?.categorySlug || 'tractor');
  const [price, setPrice] = useState(String(provider?.price || 800));
  const [priceUnit, setPriceUnit] = useState<PriceUnit>(provider?.priceUnit || '/hr');
  const [operatorOption, setOperatorOption] = useState<OperatorOption>(
    provider?.operatorOption || 'optional'
  );
  const [operatorFee, setOperatorFee] = useState(String(provider?.operatorFee || 150));
  const [serviceArea, setServiceArea] = useState(
    provider?.serviceArea || activeLocation.label || ''
  );
  const [servicePin, setServicePin] = useState(provider?.servicePin || '');
  const [serviceRadiusKm, setServiceRadiusKm] = useState(provider?.serviceRadiusKm || 15);
  const [lat, setLat] = useState(provider?.lat || activeLocation.lat);
  const [lng, setLng] = useState(provider?.lng || activeLocation.lng);
  const [available, setAvailable] = useState(provider ? provider.available : true);
  const [availabilityText, setAvailabilityText] = useState(
    provider?.availabilityText || 'Online · 8 AM–7 PM'
  );
  const [about, setAbout] = useState(provider?.about || '');
  const [experience, setExperience] = useState(provider?.experience || '3 yrs exp');
  const [phone, setPhone] = useState(provider?.phone || defaultPhone || '');
  const [photos, setPhotos] = useState<string[]>(provider?.photos || []);
  const [compressing, setCompressing] = useState(false);

  // Private ID proof state
  const [idType, setIdType] = useState<ProviderIdType>(idProof?.idType || 'Aadhaar Card');
  const [idLast4, setIdLast4] = useState(idProof?.idLast4 || '');
  const [idProofDataUrl, setIdProofDataUrl] = useState(idProof?.idProofDataUrl || '');
  const [idProofChanged, setIdProofChanged] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [locatingArea, setLocatingArea] = useState(false);

  // Dashboard & Dispatch state
  const [directDispatches, setDirectDispatches] = useState<DispatchRequestRecord[]>([]);
  const [claimedDispatches, setClaimedDispatches] = useState<DispatchRequestRecord[]>([]);
  const [openInstantDispatches, setOpenInstantDispatches] = useState<DispatchRequestRecord[]>([]);
  const [contactsById, setContactsById] = useState<Record<string, DispatchContactRecord>>({});
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => loadDismissedIds(uid));
  const [loadingDash, setLoadingDash] = useState(false);
  const [dashError, setDashError] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [togglingAvail, setTogglingAvail] = useState(false);

  // Live location sharing state (latest position only, watchPosition throttled to <= 15s, Screen Wake Lock)
  const [sharingDispatchId, setSharingDispatchId] = useState<string | null>(null);
  const [onTheWayBusyId, setOnTheWayBusyId] = useState<string | null>(null);
  const [blockedWaById, setBlockedWaById] = useState<Record<string, string>>({});
  const [arrivedIds, setArrivedIds] = useState<Set<string>>(() => new Set());
  const [lastSharedCoords, setLastSharedCoords] = useState<{
    lat: number;
    lng: number;
    accuracy: number;
  } | null>(null);
  const [lastSharedAtMs, setLastSharedAtMs] = useState<number | null>(null);
  const [shareErrorById, setShareErrorById] = useState<Record<string, string>>({});
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [shareTickMs, setShareTickMs] = useState(() => Date.now());
  const watchIdRef = useRef<number | null>(null);
  const lastLocationWriteMsRef = useRef<number>(0);
  const activeShareDispatchIdRef = useRef<string | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  // Multi-Machine / Vehicle Fleet state
  const [fleetListings, setFleetListings] = useState<PartnerFleetListingRecord[]>([]);
  const [serverReviews, setServerReviews] = useState<ReviewRecord[] | null>(null);
  const [fleetBusy, setFleetBusy] = useState(false);
  const [showFleetForm, setShowFleetForm] = useState(false);
  const [editingFleetId, setEditingFleetId] = useState<string | null>(null);
  const [fleetTitle, setFleetTitle] = useState('');
  const [fleetCategory, setFleetCategory] = useState('tractor');
  const [fleetPrice, setFleetPrice] = useState('800');
  const [fleetUnit, setFleetUnit] = useState<PriceUnit>('/hr');
  const [fleetOpOption, setFleetOpOption] = useState<OperatorOption>('included');
  const [fleetOpFee, setFleetOpFee] = useState('150');
  const [fleetAbout, setFleetAbout] = useState('');
  const [fleetAvail, setFleetAvail] = useState(true);
  const [fleetPhotos, setFleetPhotos] = useState<string[]>([]);

  useEffect(() => {
    setDismissedIds(loadDismissedIds(uid));
    setServerReviews(null);
  }, [uid]);

  useEffect(() => {
    if (provider) {
      setBusinessName(provider.businessName);
      setCategorySlug(provider.categorySlug);
      setPrice(String(provider.price));
      setPriceUnit(provider.priceUnit);
      setOperatorOption(provider.operatorOption || 'optional');
      setOperatorFee(String(provider.operatorFee ?? 0));
      setServiceArea(provider.serviceArea);
      setServicePin(provider.servicePin);
      setServiceRadiusKm(provider.serviceRadiusKm);
      setLat(provider.lat);
      setLng(provider.lng);
      setAvailable(provider.available);
      setAvailabilityText(provider.availabilityText);
      setAbout(provider.about);
      setExperience(provider.experience);
      setPhone(provider.phone);
      setPhotos(provider.photos);
      if (provider.approvalStatus !== 'rejected') {
        setEditingRejected(false);
      }
    } else {
      setBusinessName(defaultName && defaultName !== 'SahaayFix User' ? defaultName : '');
      setPhone(defaultPhone || '');
      setServiceArea(activeLocation.label || '');
      setLat(activeLocation.lat);
      setLng(activeLocation.lng);
    }
  }, [
    provider,
    defaultName,
    defaultPhone,
    activeLocation.label,
    activeLocation.lat,
    activeLocation.lng,
  ]);

  useEffect(() => {
    if (idProof) {
      setIdType(idProof.idType);
      setIdLast4(idProof.idLast4);
      setIdProofDataUrl(idProof.idProofDataUrl);
      setIdProofChanged(false);
    }
  }, [idProof]);

  const loadDashboard = useCallback(async () => {
    if (!uid || !provider || !isApprovedPartner) return;
    setLoadingDash(true);
    setDashError(null);
    try {
      const [{ direct, claimed, openInstant }, myFleet] = await Promise.all([
        listProviderDashboardDispatches(uid),
        listMyPartnerFleetListings(uid),
      ]);
      setDirectDispatches(direct);
      setClaimedDispatches(claimed);
      setOpenInstantDispatches(openInstant);
      setFleetListings(myFleet);

      const reviewTargetIds = Array.from(
        new Set([uid, ...(provider.id ? [provider.id] : []), ...myFleet.map((f) => f.id)].filter(Boolean))
      );
      try {
        const freshReviews = await listReviewsForProviderIds(reviewTargetIds);
        setServerReviews(freshReviews);
      } catch (revError) {
        console.warn('Could not refresh partner reviews:', revError);
      }

      // Fetch protected customer contact details (name, email, mobile, address)
      // strictly for bookings already accepted/completed by this partner.
      const acceptedOrDone = [...direct, ...claimed].filter(
        (d) =>
          (d.status === 'accepted' || d.status === 'completed') &&
          d.claimedByUid === uid
      );
      const uniqueIds = Array.from(new Set(acceptedOrDone.map((d) => d.id)));
      const contactEntries = await Promise.all(
        uniqueIds.map(async (id) => [id, await getDispatchContact(id)] as const)
      );
      const map: Record<string, DispatchContactRecord> = {};
      for (const [id, rec] of contactEntries) {
        if (rec) map[id] = rec;
      }
      setContactsById(map);
    } catch (error) {
      console.error('Failed to load provider dashboard:', error);
      setDashError(t(language, 'errorLoadDashboard'));
      onToast(t(language, 'errorLoadDashboard'));
    } finally {
      setLoadingDash(false);
    }
  }, [uid, provider, isApprovedPartner, language, onToast]);

  useEffect(() => {
    if (!active || !uid || !provider || !isApprovedPartner) return;
    void loadDashboard();
    const unsub = subscribeProviderDashboardDispatches(uid, {
      onDirect: (items) => setDirectDispatches(items),
      onClaimed: (items) => setClaimedDispatches(items),
      onOpenInstant: (items) => setOpenInstantDispatches(items),
      onError: (err) => {
        const msg = extractReadableFirestoreError(err, t(language, 'errorLoadDashboard'));
        setDashError(msg);
      },
    });
    return unsub;
  }, [active, uid, provider, isApprovedPartner, loadDashboard, language]);

  useEffect(() => {
    if (!active || !uid || !isApprovedPartner) return;
    const unlocked = [...directDispatches, ...claimedDispatches].filter(
      (d) =>
        (d.status === 'accepted' || d.status === 'completed') &&
        d.claimedByUid === uid &&
        !contactsById[d.id]
    );
    if (unlocked.length === 0) return;
    let cancelled = false;
    void Promise.all(
      unlocked.map(async (d) => [d.id, await getDispatchContact(d.id)] as const)
    ).then((entries) => {
      if (cancelled) return;
      setContactsById((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const [id, rec] of entries) {
          if (rec && !next[id]) {
            next[id] = rec;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [active, uid, isApprovedPartner, directDispatches, claimedDispatches, contactsById]);

  useEffect(() => {
    if (!active || dashTab !== 'reviews' || !uid || !provider || !isApprovedPartner) return;
    const reviewTargetIds = Array.from(
      new Set([uid, ...(provider.id ? [provider.id] : []), ...fleetListings.map((f) => f.id)].filter(Boolean))
    );
    let cancelled = false;
    void listReviewsForProviderIds(reviewTargetIds).then((fresh) => {
      if (!cancelled) setServerReviews(fresh);
    });
    return () => {
      cancelled = true;
    };
  }, [active, dashTab, uid, provider, isApprovedPartner, fleetListings]);

  const releaseWakeLock = useCallback(async () => {
    const sentinel = wakeLockRef.current;
    wakeLockRef.current = null;
    setWakeLockActive(false);
    if (sentinel && !sentinel.released) {
      try {
        await sentinel.release();
      } catch {
        // ignore wake lock release errors
      }
    }
  }, []);

  const acquireWakeLock = useCallback(async () => {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    try {
      if (wakeLockRef.current && !wakeLockRef.current.released) return;
      const sentinel = await navigator.wakeLock.request('screen');
      wakeLockRef.current = sentinel;
      setWakeLockActive(true);
      sentinel.addEventListener('release', () => {
        setWakeLockActive(false);
      });
    } catch {
      setWakeLockActive(false);
    }
  }, []);

  const setDispatchShareError = useCallback((dispatchId: string, message: string | null) => {
    setShareErrorById((prev) => {
      if (!message) {
        if (!prev[dispatchId]) return prev;
        const next = { ...prev };
        delete next[dispatchId];
        return next;
      }
      if (prev[dispatchId] === message) return prev;
      return { ...prev, [dispatchId]: message };
    });
  }, []);

  const updateLocalDispatchTrip = useCallback(
    (dispatchId: string, patch: Partial<DispatchRequestRecord>) => {
      const apply = (list: DispatchRequestRecord[]) =>
        list.map((item) => (item.id === dispatchId ? { ...item, ...patch } : item));
      setDirectDispatches(apply);
      setClaimedDispatches(apply);
    },
    []
  );

  const clearSharingWatch = useCallback(() => {
    if (
      watchIdRef.current !== null &&
      typeof navigator !== 'undefined' &&
      navigator.geolocation
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    watchIdRef.current = null;
    activeShareDispatchIdRef.current = null;
  }, []);

  const stopLiveSharing = useCallback(
    async (dispatchId: string, arrived = false, silent = false) => {
      clearSharingWatch();
      await releaseWakeLock();
      setSharingDispatchId((prev) => (prev === dispatchId ? null : prev));
      setDispatchShareError(dispatchId, null);
      if (arrived) {
        setArrivedIds((prev) => {
          const next = new Set(prev);
          next.add(dispatchId);
          return next;
        });
      }
      try {
        await stopDispatchOnTheWay(dispatchId, arrived);
        updateLocalDispatchTrip(dispatchId, {
          onTheWay: false,
          partnerArrived: arrived,
        });
        if (!silent) {
          onToast(
            arrived
              ? 'Marked arrived. Live location sharing stopped.'
              : 'Live location sharing stopped.'
          );
        }
      } catch (err) {
        console.error('Could not update stop-sharing state:', err);
        const msg = extractReadableFirestoreError(
          err,
          'Could not save stop-sharing status'
        );
        setDispatchShareError(dispatchId, msg);
        if (!silent) {
          onToast(msg);
        }
      }
    },
    [clearSharingWatch, releaseWakeLock, setDispatchShareError, updateLocalDispatchTrip, onToast]
  );

  const requestDriverPosition = useCallback(
    (
      timeoutMs = 8000
    ): Promise<{
      coords: { lat: number; lng: number; accuracy: number } | null;
      errorCode: number | null;
      errorMsg: string | null;
    }> => {
      return new Promise((resolve) => {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
          resolve({
            coords: null,
            errorCode: null,
            errorMsg: 'Location is not supported by this browser.',
          });
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            resolve({
              coords: {
                lat: Number(pos.coords.latitude.toFixed(6)),
                lng: Number(pos.coords.longitude.toFixed(6)),
                accuracy: Math.round(pos.coords.accuracy || 0),
              },
              errorCode: null,
              errorMsg: null,
            });
          },
          (err) => {
            const msg =
              err.code === 1
                ? 'Location permission denied. "I\'m on the way" status was saved without live GPS.'
                : 'GPS unavailable right now. "I\'m on the way" status is still active.';
            resolve({ coords: null, errorCode: err.code, errorMsg: msg });
          },
          { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 5000 }
        );
      });
    },
    []
  );

  const startLiveSharing = useCallback(
    async (dispatch: DispatchRequestRecord) => {
      if (!uid) return;

      // 1. Open blank tab synchronously on click BEFORE asking for location so popup blockers don't block it
      let waTab: Window | null = null;
      if (typeof window !== 'undefined') {
        try {
          waTab = window.open('', '_blank');
        } catch {
          waTab = null;
        }
      }

      setBlockedWaById((prev) => {
        if (!prev[dispatch.id]) return prev;
        const next = { ...prev };
        delete next[dispatch.id];
        return next;
      });
      setOnTheWayBusyId(dispatch.id);
      setDispatchShareError(dispatch.id, null);

      if (sharingDispatchId && sharingDispatchId !== dispatch.id) {
        void stopLiveSharing(sharingDispatchId, false, true);
      }
      clearSharingWatch();

      // 2. Start 8-second driver location request and contact lookup for WhatsApp link,
      //    AND immediately save onTheWay=true + server time to Firestore (even if GPS is denied).
      const posPromise = requestDriverPosition(8000);
      const existingContact = contactsById[dispatch.id];
      const contactPromise = existingContact
        ? Promise.resolve(existingContact)
        : getDispatchContact(dispatch.id).catch(() => null);

      const onTheWaySavePromise = markDispatchOnTheWay(dispatch.id)
        .then((savedMs) => {
          updateLocalDispatchTrip(dispatch.id, {
            onTheWay: true,
            onTheWayAtMs: savedMs,
            partnerArrived: false,
          });
          setSharingDispatchId(dispatch.id);
          activeShareDispatchIdRef.current = dispatch.id;
          lastLocationWriteMsRef.current = 0;
          setArrivedIds((prev) => {
            if (!prev.has(dispatch.id)) return prev;
            const next = new Set(prev);
            next.delete(dispatch.id);
            return next;
          });
          return { ok: true as const, savedMs };
        })
        .catch((err) => {
          console.error('Failed to save onTheWay status:', err);
          const msg = extractReadableFirestoreError(
            err,
            'Could not save "I\'m on the way" status'
          );
          setDispatchShareError(dispatch.id, msg);
          onToast(msg);
          return { ok: false as const, errorMsg: msg };
        });

      try {
        const [onTheWayRes, posResult, resolvedContact] = await Promise.all([
          onTheWaySavePromise,
          posPromise,
          contactPromise,
        ]);

        if (resolvedContact && !existingContact) {
          setContactsById((prev) => ({ ...prev, [dispatch.id]: resolvedContact }));
        }

        const coords = posResult.coords;
        const waUrl = buildOnTheWayWhatsAppUrl(resolvedContact?.mobileNumber, {
          bookingId: dispatch.bookingId || dispatch.id,
          driverLat: coords?.lat ?? null,
          driverLng: coords?.lng ?? null,
        });

        // 3-6. Send opened tab to wa.me (with Maps link if GPS succeeded, without link if it failed),
        //      or show a clickable WhatsApp link on the card if the popup was blocked.
        if (waUrl) {
          let tabRedirected = false;
          if (waTab && !waTab.closed) {
            try {
              waTab.location.href = waUrl;
              tabRedirected = true;
              try {
                waTab.opener = null;
              } catch {
                // ignore if opener cannot be cleared
              }
            } catch {
              tabRedirected = false;
            }
          }
          if (!tabRedirected) {
            setBlockedWaById((prev) => ({ ...prev, [dispatch.id]: waUrl }));
            onToast('Pop-up blocked. Tap the WhatsApp link on the booking card.');
          } else if (!coords) {
            onToast('Location unavailable; opened WhatsApp without location link.');
          }
        } else {
          try {
            if (waTab && !waTab.closed) waTab.close();
          } catch {
            // ignore
          }
          onToast('Customer mobile number is unavailable for WhatsApp.');
        }

        if (!onTheWayRes.ok) {
          clearSharingWatch();
          await releaseWakeLock();
          setSharingDispatchId((prev) => (prev === dispatch.id ? null : prev));
          return;
        }

        if (coords) {
          setLastSharedCoords(coords);
          try {
            lastLocationWriteMsRef.current = Date.now();
            const savedMs = await updateDispatchPartnerPosition(
              dispatch.id,
              coords.lat,
              coords.lng
            );
            updateLocalDispatchTrip(dispatch.id, {
              partnerLat: coords.lat,
              partnerLng: coords.lng,
              partnerLocationUpdatedAtMs: savedMs,
            });
            setLastSharedAtMs(savedMs);
            setShareTickMs(savedMs);
            setDispatchShareError(dispatch.id, null);
          } catch (err) {
            console.error('Failed to push initial live coordinates:', err);
            const msg = extractReadableFirestoreError(
              err,
              'Could not save live coordinates'
            );
            setDispatchShareError(dispatch.id, msg);
            onToast(msg);
          }
        } else if (posResult.errorMsg) {
          setDispatchShareError(dispatch.id, posResult.errorMsg);
        }

        await acquireWakeLock();
        if (waUrl && coords) {
          onToast('Opened WhatsApp & started live location sharing.');
        } else if (!waUrl) {
          onToast('Updated status to "I\'m on the way".');
        }

        // Keep updating position via navigator.geolocation.watchPosition, throttled to <= 1x per 15s,
        // unless location permission was explicitly denied.
        if (
          posResult.errorCode !== 1 &&
          typeof navigator !== 'undefined' &&
          navigator.geolocation
        ) {
          activeShareDispatchIdRef.current = dispatch.id;
          watchIdRef.current = navigator.geolocation.watchPosition(
            (pos) => {
              if (activeShareDispatchIdRef.current !== dispatch.id) return;
              const nextCoords = {
                lat: Number(pos.coords.latitude.toFixed(6)),
                lng: Number(pos.coords.longitude.toFixed(6)),
                accuracy: Math.round(pos.coords.accuracy || 0),
              };
              setLastSharedCoords(nextCoords);
              const now = Date.now();
              if (now - lastLocationWriteMsRef.current < LOCATION_UPDATE_INTERVAL_MS) {
                return;
              }
              lastLocationWriteMsRef.current = now;
              void updateDispatchPartnerPosition(
                dispatch.id,
                nextCoords.lat,
                nextCoords.lng
              )
                .then((savedMs) => {
                  updateLocalDispatchTrip(dispatch.id, {
                    partnerLat: nextCoords.lat,
                    partnerLng: nextCoords.lng,
                    partnerLocationUpdatedAtMs: savedMs,
                  });
                  setLastSharedAtMs(savedMs);
                  setShareTickMs(savedMs);
                  setDispatchShareError(dispatch.id, null);
                })
                .catch((err) => {
                  console.error('Failed to push watched position:', err);
                  const msg = extractReadableFirestoreError(
                    err,
                    'Could not save live coordinates'
                  );
                  setDispatchShareError(dispatch.id, msg);
                });
            },
            (geoErr) => {
              if (activeShareDispatchIdRef.current !== dispatch.id) return;
              const msg =
                geoErr.code === 1
                  ? 'Location permission denied. "I\'m on the way" status was saved without live GPS.'
                  : 'GPS unavailable right now. "I\'m on the way" status is still active.';
              setDispatchShareError(dispatch.id, msg);
              if (geoErr.code === 1) {
                clearSharingWatch();
              }
            },
            { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
          );
        }
      } finally {
        setOnTheWayBusyId((prev) => (prev === dispatch.id ? null : prev));
      }
    },
    [
      uid,
      sharingDispatchId,
      contactsById,
      stopLiveSharing,
      clearSharingWatch,
      requestDriverPosition,
      updateLocalDispatchTrip,
      setDispatchShareError,
      releaseWakeLock,
      acquireWakeLock,
      onToast,
    ]
  );

  // Tick every 5s while sharing so "Location paused" triggers after 60s
  useEffect(() => {
    if (!sharingDispatchId) return;
    const id = window.setInterval(() => setShareTickMs(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, [sharingDispatchId]);

  // Re-acquire screen wake lock when partner returns to foreground tab
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && sharingDispatchId) {
        void acquireWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [sharingDispatchId, acquireWakeLock]);

  // Clean up watchPosition and wake lock on unmount
  useEffect(() => {
    return () => {
      clearSharingWatch();
      void releaseWakeLock();
    };
  }, [clearSharingWatch, releaseWakeLock]);

  // Stop location updates if the active booking is no longer accepted (completed/rejected/cancelled)
  useEffect(() => {
    if (!sharingDispatchId) return;
    const found = [...directDispatches, ...claimedDispatches].find(
      (d) => d.id === sharingDispatchId
    );
    if (found && found.status !== 'accepted') {
      clearSharingWatch();
      void releaseWakeLock();
      setSharingDispatchId((prev) => (prev === sharingDispatchId ? null : prev));
    }
  }, [sharingDispatchId, directDispatches, claimedDispatches, clearSharingWatch, releaseWakeLock]);

  // All category slugs covered by partner profile + approved & online fleet listings
  const partnerCategories = useMemo(() => {
    const set = new Set<string>();
    if (provider?.categorySlug) set.add(provider.categorySlug);
    for (const item of fleetListings) {
      if (item.available && item.approvalStatus === 'approved') {
        set.add(item.categorySlug);
      }
    }
    return set;
  }, [provider?.categorySlug, fleetListings]);

  // Nearby open instant requests matching partner's categories AND within service radius
  const matchingInstantRequests = useMemo(() => {
    if (!provider || !provider.available) return [];
    return openInstantDispatches
      .filter((req) => {
        if (!partnerCategories.has(req.categorySlug)) return false;
        if (req.customerUid === provider.ownerId) return false;
        if (dismissedIds.has(req.id)) return false;
        const dist = haversineKm(
          { lat: provider.lat, lng: provider.lng },
          { lat: req.lat, lng: req.lng }
        );
        return dist <= provider.serviceRadiusKm + 2;
      })
      .map((req) => ({
        dispatch: req,
        distanceKm: haversineKm(
          { lat: provider.lat, lng: provider.lng },
          { lat: req.lat, lng: req.lng }
        ),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [provider, partnerCategories, openInstantDispatches, dismissedIds]);

  const allPartnerBookings = useMemo(() => {
    const merged = new Map<string, DispatchRequestRecord>();
    for (const d of [...directDispatches, ...claimedDispatches]) {
      merged.set(d.id, d);
    }
    return Array.from(merged.values()).sort(
      (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
    );
  }, [directDispatches, claimedDispatches]);

  const activeDirectBookings = useMemo(
    () => allPartnerBookings.filter((d) => d.status === 'pending' || d.status === 'accepted'),
    [allPartnerBookings]
  );

  const historyBookings = useMemo(
    () => allPartnerBookings.filter((d) => d.status === 'completed' || d.status === 'cancelled'),
    [allPartnerBookings]
  );

  const statusCounts = useMemo(() => {
    const counts = { pending: 0, accepted: 0, completed: 0, cancelled: 0 };
    for (const b of allPartnerBookings) {
      counts[b.status] += 1;
    }
    return counts;
  }, [allPartnerBookings]);

  const completedJobs = useMemo(
    () => historyBookings.filter((b) => b.status === 'completed'),
    [historyBookings]
  );

  const earningsSummary = useMemo(() => {
    const totalEarned = completedJobs.reduce((acc, j) => acc + (j.totalPrice || 0), 0);
    const activeValue = activeDirectBookings
      .filter((b) => b.status === 'accepted')
      .reduce((acc, j) => acc + (j.totalPrice || 0), 0);
    const avgJob = completedJobs.length > 0 ? Math.round(totalEarned / completedJobs.length) : 0;
    return {
      totalEarned,
      activeValue,
      avgJob,
      completedCount: completedJobs.length,
    };
  }, [completedJobs, activeDirectBookings]);

  const earningsSeries = useMemo(
    () => buildRunningSeries(completedJobs, rangeDays, (j) => j.totalPrice || 0),
    [completedJobs, rangeDays]
  );
  const bookingsSeries = useMemo(
    () => buildRunningSeries(completedJobs, rangeDays, () => 1),
    [completedJobs, rangeDays]
  );
  const earningsSpark = useMemo(
    () => buildRunningSeries(completedJobs, 360, (j) => j.totalPrice || 0),
    [completedJobs]
  );
  const bookingsSpark = useMemo(
    () => buildRunningSeries(completedJobs, 360, () => 1),
    [completedJobs]
  );

  const heatmapCells = useMemo(() => {
    const buckets = new Array<number>(182).fill(0);
    for (const job of completedJobs) {
      const ago = getJobDaysAgo(job);
      if (ago >= 0 && ago < 182) {
        buckets[181 - ago] += 1;
      }
    }
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return buckets.map((count, idx) => {
      const ago = 181 - idx;
      const d = new Date(now.getTime() - ago * DAY_MS);
      return {
        key: idx,
        count,
        label: `${d.toISOString().slice(0, 10)}: ${count} completed job${count === 1 ? '' : 's'}`,
      };
    });
  }, [completedJobs]);

  const partnerReviews = useMemo(() => {
    if (!uid) return [];
    const targetIds = new Set<string>([
      uid,
      ...(provider?.id ? [provider.id] : []),
      ...fleetListings.map((f) => f.id),
    ]);
    const byKey = new Map<string, ReviewRecord>();
    for (const r of allReviews) {
      if (targetIds.has(r.providerId)) {
        byKey.set(r.bookingId || r.id, r);
      }
    }
    if (serverReviews) {
      for (const r of serverReviews) {
        if (targetIds.has(r.providerId)) {
          byKey.set(r.bookingId || r.id, r);
        }
      }
    }
    return Array.from(byKey.values()).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  }, [uid, provider?.id, fleetListings, allReviews, serverReviews]);

  const avgPartnerRating = useMemo(() => {
    if (partnerReviews.length === 0) return 0;
    const sum = partnerReviews.reduce((acc, r) => acc + r.rating, 0);
    return Math.round((sum / partnerReviews.length) * 10) / 10;
  }, [partnerReviews]);

  const handleCategoryChange = (slug: string) => {
    setCategorySlug(slug);
    const meta = categoryBySlug[slug];
    if (meta && !provider) {
      setPrice(String(meta.basePrice));
      setPriceUnit((meta.priceUnit as PriceUnit) || '/hr');
    }
  };

  const handleAddPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (photos.length >= 3) {
      onToast('You can upload up to 3 photos.');
      e.target.value = '';
      return;
    }
    setCompressing(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setPhotos((prev) => [...prev, dataUrl].slice(0, 3));
      onToast('Photo added.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not add photo.');
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  };

  const handleAddFleetPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (fleetPhotos.length >= 3) {
      onToast('You can upload up to 3 photos per machine/vehicle.');
      e.target.value = '';
      return;
    }
    setCompressing(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setFleetPhotos((prev) => [...prev, dataUrl].slice(0, 3));
      onToast('Machine / vehicle photo added.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not add photo.');
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  };

  const handleIdProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressing(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setIdProofDataUrl(dataUrl);
      setIdProofChanged(true);
      onToast('Private ID proof attached.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not attach ID proof.');
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  };

  const handleUseCurrentArea = () => {
    if (!navigator.geolocation) {
      onToast('Location is not supported by this browser.');
      return;
    }
    setLocatingArea(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          setLat(latitude);
          setLng(longitude);
          const geo = await reverseGeocodeCoords(latitude, longitude);
          setServiceArea(geo.label || geo.detail);
          const pinMatch = geo.detail.match(/\b[1-9][0-9]{5}\b/);
          if (pinMatch) setServicePin(pinMatch[0]);
          onToast('Service area updated from current location.');
        } catch {
          onToast('Captured coordinates. Please confirm your area and PIN code.');
        } finally {
          setLocatingArea(false);
        }
      },
      () => {
        setLocatingArea(false);
        onToast('Could not fetch GPS location. Enter your area and PIN code manually.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSaveProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid) {
      onSignInPrompt();
      return;
    }
    if (!emailVerified) {
      onToast('Please verify your email address before registering as a partner.');
      return;
    }
    const cleanName = businessName.trim();
    const cleanPhone = phone.replace(/\D/g, '').slice(0, 10);
    const cleanPin = servicePin.replace(/\D/g, '').slice(0, 6);
    const cleanArea = serviceArea.trim();
    const cleanLast4 = idLast4.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase();
    const numericPrice = Math.round(Number(price) || 0);
    const numericOpFee =
      operatorOption === 'optional' ? Math.max(0, Math.round(Number(operatorFee) || 0)) : 0;

    if (cleanName.length < 2) {
      onToast('Enter your business or partner name.');
      return;
    }
    if (!/^[6-9][0-9]{9}$/.test(cleanPhone)) {
      onToast('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (numericPrice < 1 || numericPrice > 500000) {
      onToast('Enter a valid service or rental price.');
      return;
    }
    if (!cleanArea || !/^[1-9][0-9]{5}$/.test(cleanPin)) {
      onToast('Enter your service area and a valid 6-digit PIN code.');
      return;
    }
    if (photos.length === 0) {
      onToast('Add at least one profile or machine/vehicle photo.');
      return;
    }
    const needIdProof = !idProof || idProofChanged;
    if (needIdProof && (!idProofDataUrl || cleanLast4.length !== 4)) {
      onToast('Upload your private ID proof image and enter the last 4 characters of your ID.');
      return;
    }

    const catMeta = categoryBySlug[categorySlug] || effectiveCategories[0];
    setSavingProfile(true);
    try {
      let resolvedLat = lat;
      let resolvedLng = lng;
      if (!provider || cleanPin !== provider.servicePin) {
        const geocoded =
          (await geocodeAddressQuery(`${cleanArea}, ${cleanPin}, India`)) ||
          (await geocodeAddressQuery(`${cleanPin}, India`));
        if (geocoded) {
          resolvedLat = geocoded.lat;
          resolvedLng = geocoded.lng;
          setLat(resolvedLat);
          setLng(resolvedLng);
        }
      }

      const result = await saveProviderRegistrationAtomic(
        uid,
        {
          businessName: cleanName,
          categorySlug: catMeta.slug,
          vertical: catMeta.vertical,
          price: numericPrice,
          priceUnit,
          serviceArea: cleanArea,
          servicePin: cleanPin,
          serviceRadiusKm,
          lat: resolvedLat,
          lng: resolvedLng,
          available,
          availabilityText:
            availabilityText.trim() || (available ? 'Online · Available' : 'Offline'),
          about: about.trim(),
          experience: experience.trim() || 'Local partner',
          phone: cleanPhone,
          photos,
          operatorOption,
          operatorFee: numericOpFee,
        },
        needIdProof
          ? {
              idType,
              idLast4: cleanLast4,
              idProofDataUrl,
            }
          : null
      );

      onProviderSaved(result.provider, result.idProof || idProof);
      setIdProofChanged(false);
      setEditingRejected(false);
      setDashTab('overview');
      onToast(
        provider
          ? result.provider.approvalStatus === 'approved'
            ? 'Partner profile updated.'
            : 'Partner application updated. Status: Pending admin approval.'
          : 'Partner application submitted. Status starts as Pending until admin approval.'
      );
    } catch (error) {
      console.error('Partner registration failed:', error);
      onToast(error instanceof Error ? error.message : 'Could not save partner profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleAvailability = async () => {
    if (!uid || !provider) return;
    setTogglingAvail(true);
    const nextAvail = !provider.available;
    const nextText = nextAvail ? 'Online · Accepting jobs' : 'Offline · Paused';
    try {
      await toggleProviderAvailability(uid, nextAvail, nextText);
      onProviderSaved({ ...provider, available: nextAvail, availabilityText: nextText }, idProof);
      await onCatalogChanged?.();
      onToast(nextAvail ? 'You are now Online and accepting jobs.' : 'You are now Offline.');
    } catch {
      onToast('Could not update online/offline status.');
    } finally {
      setTogglingAvail(false);
    }
  };

  const resetFleetForm = () => {
    setShowFleetForm(false);
    setEditingFleetId(null);
    setFleetTitle('');
    setFleetCategory(provider?.categorySlug || 'tractor');
    setFleetPrice(String(provider?.price || 800));
    setFleetUnit(provider?.priceUnit || '/hr');
    setFleetOpOption(provider?.operatorOption || 'included');
    setFleetOpFee(String(provider?.operatorFee || 150));
    setFleetAbout('');
    setFleetAvail(true);
    setFleetPhotos([]);
  };

  const openEditFleet = (item: PartnerFleetListingRecord) => {
    setEditingFleetId(item.id);
    setFleetTitle(item.title);
    setFleetCategory(item.categorySlug);
    setFleetPrice(String(item.price));
    setFleetUnit(item.priceUnit);
    setFleetOpOption(item.operatorOption);
    setFleetOpFee(String(item.operatorFee));
    setFleetAbout(item.about);
    setFleetAvail(item.available);
    setFleetPhotos(item.photos);
    setShowFleetForm(true);
  };

  const handleSaveFleetListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid || !provider || !isApprovedPartner) return;
    const cleanTitle = fleetTitle.trim();
    const numPrice = Math.round(Number(fleetPrice) || 0);
    const numOpFee =
      fleetOpOption === 'optional' ? Math.max(0, Math.round(Number(fleetOpFee) || 0)) : 0;

    if (cleanTitle.length < 2) {
      onToast('Enter the machine, vehicle, or equipment name.');
      return;
    }
    if (numPrice < 1 || numPrice > 500000) {
      onToast('Enter a valid rental/service rate.');
      return;
    }
    if (fleetPhotos.length === 0) {
      onToast('Upload at least one photo of this machine or vehicle.');
      return;
    }

    const catMeta = categoryBySlug[fleetCategory] || effectiveCategories[0];
    setFleetBusy(true);
    try {
      await savePartnerFleetListing(uid, provider, {
        id: editingFleetId || undefined,
        title: cleanTitle,
        categorySlug: catMeta.slug,
        vertical: catMeta.vertical,
        price: numPrice,
        priceUnit: fleetUnit,
        operatorOption: fleetOpOption,
        operatorFee: numOpFee,
        about: fleetAbout.trim(),
        available: fleetAvail,
        availabilityText: fleetAvail ? 'Online · Available' : 'Offline · Unavailable',
        photos: fleetPhotos,
      });
      onToast(editingFleetId ? 'Machine / vehicle updated.' : 'Machine / vehicle added to catalog!');
      resetFleetForm();
      await loadDashboard();
      await onCatalogChanged?.();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save listing.');
    } finally {
      setFleetBusy(false);
    }
  };

  const handleToggleFleetItem = async (item: PartnerFleetListingRecord) => {
    const nextAvail = !item.available;
    setFleetBusy(true);
    try {
      await togglePartnerFleetListingAvailability(
        item.id,
        nextAvail,
        nextAvail ? 'Online · Available' : 'Offline · Unavailable'
      );
      setFleetListings((prev) =>
        prev.map((f) => (f.id === item.id ? { ...f, available: nextAvail } : f))
      );
      await onCatalogChanged?.();
      onToast(nextAvail ? `${item.title} is now Online.` : `${item.title} is now Offline.`);
    } catch {
      onToast('Could not update status.');
    } finally {
      setFleetBusy(false);
    }
  };

  const handleDeleteFleetItem = async (item: PartnerFleetListingRecord) => {
    setFleetBusy(true);
    try {
      await deletePartnerFleetListing(item.id);
      setFleetListings((prev) => prev.filter((f) => f.id !== item.id));
      await onCatalogChanged?.();
      onToast(`${item.title} removed from your fleet.`);
    } catch {
      onToast('Could not remove listing.');
    } finally {
      setFleetBusy(false);
    }
  };

  const handleAccept = async (dispatch: DispatchRequestRecord) => {
    if (!provider) return;
    setActionBusyId(dispatch.id);
    setDispatchShareError(dispatch.id, null);
    try {
      const contact = await providerAcceptBookingAtomic(provider, dispatch);
      if (contact) {
        setContactsById((prev) => ({ ...prev, [dispatch.id]: contact }));
      }
      onToast(
        dispatch.isInstant
          ? 'Instant booking claimed first! Customer email, phone & address unlocked.'
          : 'Booking accepted! Customer email, phone & address unlocked.'
      );
      await loadDashboard();
      setDashTab('direct');
    } catch (err) {
      if (err instanceof AlreadyClaimedError) {
        setDispatchShareError(dispatch.id, err.message);
        onToast(err.message);
        await loadDashboard();
      } else {
        console.error('Accept failed:', err);
        const msg = formatAcceptError(err);
        setDispatchShareError(dispatch.id, msg);
        onToast(msg);
      }
    } finally {
      setActionBusyId(null);
    }
  };

  const handleReject = async (dispatch: DispatchRequestRecord) => {
    if (!uid) return;
    setActionBusyId(dispatch.id);
    setDispatchShareError(dispatch.id, null);
    try {
      if (sharingDispatchId === dispatch.id || activeShareDispatchIdRef.current === dispatch.id) {
        clearSharingWatch();
        await releaseWakeLock();
        setSharingDispatchId((prev) => (prev === dispatch.id ? null : prev));
      }
      await providerRejectBookingAtomic(uid, dispatch);
      onToast('Booking rejected and time slot released.');
      await loadDashboard();
    } catch (err) {
      console.error('Reject failed:', err);
      const msg = extractReadableFirestoreError(err, 'Could not reject this booking');
      setDispatchShareError(dispatch.id, msg);
      onToast(msg);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDismissInstant = (dispatchId: string) => {
    if (!uid) return;
    const next = new Set(dismissedIds);
    next.add(dispatchId);
    setDismissedIds(next);
    try {
      localStorage.setItem(getDismissedKey(uid), JSON.stringify(Array.from(next)));
    } catch {
      // ignore storage errors
    }
    onToast('Request dismissed from your feed.');
  };

  const handleComplete = async (dispatch: DispatchRequestRecord) => {
    if (!uid) return;
    setActionBusyId(dispatch.id);
    setDispatchShareError(dispatch.id, null);
    try {
      if (sharingDispatchId === dispatch.id || activeShareDispatchIdRef.current === dispatch.id) {
        clearSharingWatch();
        await releaseWakeLock();
        setSharingDispatchId((prev) => (prev === dispatch.id ? null : prev));
      }
      await providerCompleteBookingAtomic(uid, dispatch);
      onToast('Job marked completed and added to your earnings!');
      await loadDashboard();
    } catch (err) {
      console.error('Complete failed:', err);
      const msg = extractReadableFirestoreError(err, 'Could not mark booking completed');
      setDispatchShareError(dispatch.id, msg);
      onToast(msg);
    } finally {
      setActionBusyId(null);
    }
  };

  const renderRangeChart = (title: string, valueText: string, seriesValues: number[]) => (
    <div className="ph-hal">
      <div className="ph-row">
        <div style={{ marginRight: 'auto' }}>
          <b>{title}</b>
          <div className="ph-hal-big">{valueText}</div>
        </div>
        {RANGE_OPTIONS.map(([days, label]) => (
          <button
            key={`${title}-${days}`}
            type="button"
            className={`ph-btn${rangeDays === days ? ' ph-on' : ''}`}
            onClick={() => setRangeDays(days)}
          >
            {label}
          </button>
        ))}
      </div>
      <AreaLineSvg values={seriesValues} height={170} fill="#dcf48f" stroke="#33372a" />
      <div className="ph-row" style={{ margin: '6px 0 0', justifyContent: 'space-between' }}>
        <small className="ph-small">{rangeDays} days ago</small>
        <small className="ph-small">Today</small>
      </div>
    </div>
  );

  const renderStatusCard = () => {
    const total = allPartnerBookings.length;
    return (
      <div className="ph-card">
        <b style={{ display: 'block', marginBottom: 10 }}>Booking status</b>
        {STATUS_META.map((item) => {
          const count = statusCounts[item.key];
          const pct = total > 0 ? (count / total) * 100 : 0;
          return (
            <div key={item.key}>
              <span>
                {item.label}: <b>{count}</b>
              </span>
              <div className="ph-bar">
                <i style={{ width: `${pct}%`, background: item.color }} />
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderHeatmap = () => (
    <div className="ph-card">
      <b>Completed jobs, last 26 weeks</b>
      <div className="ph-heat">
        {heatmapCells.map((cell) => (
          <i
            key={cell.key}
            title={cell.label}
            style={{
              background:
                cell.count >= 2 ? '#4f46e5' : cell.count === 1 ? '#6d5dfc' : '#edf0f4',
            }}
          />
        ))}
      </div>
    </div>
  );

  const renderBookingCard = (
    d: DispatchRequestRecord,
    opts: { isOpenInstant?: boolean; distanceKm?: number } = {}
  ) => {
    const isUnlockedStatus = d.status === 'accepted' || d.status === 'completed';
    const isClaimedByMe = Boolean(uid && d.claimedByUid === uid);
    const contact = isUnlockedStatus && isClaimedByMe ? contactsById[d.id] : undefined;
    const catMeta = categoryBySlug[d.categorySlug];
    const busy = actionBusyId === d.id;
    const isSelfBooking = Boolean(uid && d.customerUid === uid);
    const statusColor = STATUS_COLOR[d.status] || '#64748b';

    return (
      <article className="ph-card ph-booking-card" key={d.id}>
        <div className="ph-booking-body">
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
            <span className="ph-pill">
              {catMeta?.icon || '🛠️'}{' '}
              {d.bookingType === 'rental' ? t(language, 'typeRental') : t(language, 'typeService')}
            </span>
            {d.isInstant && <span className="ph-pill is-instant">{t(language, 'instantBadge')}</span>}
            {typeof opts.distanceKm === 'number' && (
              <span className="ph-pill">📍 {formatDistanceKm(opts.distanceKm)}</span>
            )}
          </div>

          <div style={{ fontSize: 15.5 }}>
            <b>
              {d.serviceName}
              {d.totalPrice > 0 ? ` · ${formatInr(d.totalPrice)}` : ''}
            </b>
          </div>
          <small className="ph-small" style={{ display: 'block', marginTop: 2 }}>
            {d.bookingDate} at {d.timeSlot} · {d.areaLabel}
          </small>

          <div className={`ph-contact-grid${contact ? '' : ' is-hidden'}`}>
            <div>
              Booking ID: <b>{d.bookingId || d.id}</b>
            </div>
            {contact ? (
              <>
                <div>
                  Customer: <b>{contact.customerName}</b>
                </div>
                <div>
                  Email:{' '}
                  {contact.customerEmail ? (
                    <a href={`mailto:${contact.customerEmail}`}>{contact.customerEmail}</a>
                  ) : (
                    <span>Not provided on this booking</span>
                  )}
                </div>
                <div>
                  Mobile:{' '}
                  <a
                    href={`tel:${contact.mobileNumber}`}
                    onClick={() =>
                      onLogCall?.(contact.customerName, contact.mobileNumber, 'Partner dashboard')
                    }
                  >
                    +91 {contact.mobileNumber}
                  </a>
                </div>
                <div>Address: {contact.address}</div>
              </>
            ) : d.status === 'pending' ? (
              <>
                <div>Customer: Hidden</div>
                <div>Email: Hidden</div>
                <div>Mobile: Hidden</div>
                <small className="ph-small" style={{ color: '#92400e' }}>
                  Email and mobile are shown after you accept.
                </small>
              </>
            ) : (
              <>
                <div>Customer: Hidden</div>
                <div>Email: Hidden</div>
                <div>Mobile: Hidden</div>
                <small className="ph-small" style={{ color: '#92400e' }}>
                  {d.status === 'cancelled'
                    ? 'Contact details are hidden for cancelled bookings.'
                    : 'Contact details are available only to the partner who accepted this booking.'}
                </small>
              </>
            )}
          </div>

          {d.bookingType === 'rental' && d.rentalUnit !== 'none' && (
            <small className="ph-small" style={{ display: 'block', marginTop: 6 }}>
              Rate: {formatInr(d.unitRate)}/{d.rentalUnit} × {d.duration} {d.rentalUnit}
              {d.duration > 1 ? 's' : ''} ·{' '}
              {d.withOperator
                ? `With operator/driver (+${formatInr(d.operatorFee)}/${d.rentalUnit})`
                : 'Without operator/driver'}
            </small>
          )}

          {d.problemDescription && (
            <div style={{ marginTop: 6, fontSize: 13.5, color: '#334155', fontStyle: 'italic' }}>
              “{d.problemDescription}”
            </div>
          )}

          {d.photoDataUrl && (
            <div style={{ marginTop: 8 }}>
              <img
                src={d.photoDataUrl}
                alt="Job photo"
                style={{ width: 92, height: 92, objectFit: 'cover', borderRadius: 10, border: '1px solid #e3e8ef' }}
              />
            </div>
          )}

          {d.status === 'pending' && isSelfBooking && !opts.isOpenInstant && (
            <small className="ph-small" style={{ display: 'block', marginTop: 6, color: '#b45309' }}>
              Self-booked order: sign in with a separate customer account to test partner acceptance.
            </small>
          )}

          {d.status === 'accepted' && isClaimedByMe && (
            (() => {
              const waUrl = buildWhatsAppUrl(contact?.mobileNumber, {
                bookingId: d.bookingId || d.id,
                bookingDate: d.bookingDate,
                timeSlot: d.timeSlot,
                serviceName: d.serviceName,
                senderRole: 'partner',
              });
              const directionsUrl = buildGoogleMapsDirectionsUrl(
                d.lat,
                d.lng,
                contact?.address || d.areaLabel
              );
              const isSharingThis =
                sharingDispatchId === d.id || Boolean(d.onTheWay && !d.partnerArrived);
              const isOnTheWayBusy = onTheWayBusyId === d.id;
              const blockedWaUrl = blockedWaById[d.id];
              const isArrived = arrivedIds.has(d.id) || Boolean(d.partnerArrived);
              const effectiveUpdatedAtMs =
                sharingDispatchId === d.id
                  ? lastSharedAtMs ?? d.partnerLocationUpdatedAtMs ?? d.onTheWayAtMs
                  : d.partnerLocationUpdatedAtMs ?? d.onTheWayAtMs;
              const effectivePartnerLat =
                sharingDispatchId === d.id && lastSharedCoords
                  ? lastSharedCoords.lat
                  : d.partnerLat;
              const effectivePartnerLng =
                sharingDispatchId === d.id && lastSharedCoords
                  ? lastSharedCoords.lng
                  : d.partnerLng;
              const hasPartnerCoords =
                typeof effectivePartnerLat === 'number' &&
                typeof effectivePartnerLng === 'number';
              const isPaused =
                isSharingThis &&
                hasPartnerCoords &&
                isLocationPaused(effectiveUpdatedAtMs, shareTickMs);

              return (
                <div className="sf-partner-track-wrap">
                  <div className="sf-partner-action-row">
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ph-btn sf-whatsapp-btn"
                      >
                        Message on WhatsApp
                      </a>
                    )}
                    {directionsUrl && (
                      <a
                        href={directionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ph-btn sf-directions-btn"
                      >
                        Get directions
                      </a>
                    )}
                    {!isSharingThis && !isArrived && (
                      <button
                        type="button"
                        className="ph-btn ph-on"
                        disabled={busy || isOnTheWayBusy}
                        onClick={() => void startLiveSharing(d)}
                      >
                        {isOnTheWayBusy ? 'Getting location…' : "I'm on the way"}
                      </button>
                    )}
                    {isSharingThis && (
                      <>
                        <button
                          type="button"
                          className="ph-btn ph-btn-danger"
                          onClick={() => void stopLiveSharing(d.id, false)}
                        >
                          Stop sharing
                        </button>
                        <button
                          type="button"
                          className="ph-btn ph-btn-green"
                          onClick={() => void stopLiveSharing(d.id, true)}
                        >
                          Arrived
                        </button>
                      </>
                    )}
                    {isArrived && !isSharingThis && (
                      <span className="sf-tracking-badge is-arrived">
                        <i className="sf-tracking-dot" />
                        Arrived
                      </span>
                    )}
                  </div>

                  {blockedWaUrl && (
                    <div className="sf-wa-fallback" role="status">
                      <span>Pop-up blocked — send &ldquo;I&apos;m on the way&rdquo; on WhatsApp:</span>
                      <a
                        href={blockedWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ph-btn sf-whatsapp-btn"
                      >
                        Send WhatsApp message
                      </a>
                    </div>
                  )}

                  {isSharingThis && (
                    <div className="sf-tracking-card">
                      <div className="sf-tracking-head">
                        <span
                          className={`sf-tracking-badge is-${isPaused ? 'paused' : 'live'}`}
                        >
                          <i className="sf-tracking-dot" />
                          {isPaused
                            ? `Partner is on the way · Location paused · Last updated ${formatLastUpdatedTime(effectiveUpdatedAtMs)}`
                            : hasPartnerCoords
                              ? `Sharing live location · Updated ${formatLastUpdatedTime(effectiveUpdatedAtMs)}`
                              : 'Partner is on the way (live status saved)'}
                        </span>
                        {wakeLockActive && (
                          <span className="sf-wakelock-tag">Screen awake</span>
                        )}
                      </div>
                      <LivePartnerMap
                        jobLat={d.lat}
                        jobLng={d.lng}
                        partnerLat={effectivePartnerLat}
                        partnerLng={effectivePartnerLng}
                        paused={isPaused}
                        variant="compact"
                      />
                    </div>
                  )}
                </div>
              );
            })()
          )}
          {shareErrorById[d.id] && (
            <small
              className="sf-share-err"
              role="alert"
              style={{ display: 'block', marginTop: 8 }}
            >
              {shareErrorById[d.id]}
            </small>
          )}
        </div>

        <div className="ph-booking-side">
          <span className="ph-status-label" style={{ color: statusColor }}>
            {translateStatus(language, d.status)}
          </span>
          {opts.isOpenInstant ? (
            <>
              <button
                type="button"
                className="ph-btn"
                disabled={busy}
                onClick={() => handleDismissInstant(d.id)}
              >
                {t(language, 'skip')}
              </button>
              <button
                type="button"
                className="ph-btn ph-on"
                disabled={busy}
                onClick={() => void handleAccept(d)}
              >
                {busy ? t(language, 'saving') : t(language, 'acceptFirst')}
              </button>
            </>
          ) : d.status === 'pending' ? (
            <>
              <button
                type="button"
                className="ph-btn"
                disabled={busy}
                onClick={() => void handleReject(d)}
              >
                {t(language, 'reject')}
              </button>
              <button
                type="button"
                className="ph-btn ph-on"
                disabled={busy || isSelfBooking}
                onClick={() => void handleAccept(d)}
              >
                {busy ? t(language, 'saving') : t(language, 'acceptBooking')}
              </button>
            </>
          ) : d.status === 'accepted' ? (
            <>
              <button
                type="button"
                className="ph-btn"
                disabled={busy}
                onClick={() => void handleReject(d)}
              >
                {t(language, 'reject')}
              </button>
              <button
                type="button"
                className="ph-btn ph-btn-green"
                disabled={busy}
                onClick={() => void handleComplete(d)}
              >
                {busy ? t(language, 'saving') : t(language, 'markCompleted')}
              </button>
            </>
          ) : null}
        </div>
      </article>
    );
  };

  const renderProfileForm = (inDashboardShell: boolean) => (
    <form
      className={inDashboardShell ? 'provider-reg-card ph-profile-form' : 'provider-reg-card'}
      onSubmit={(e) => void handleSaveProvider(e)}
    >
      {!provider && (
        <div className="partner-status-banner is-pending" style={{ marginTop: 0 }}>
          <strong>⏳ New partner registrations start as Pending</strong>
          Submit your business details and private ID proof below. An admin will verify your profile before your listing goes live.
        </div>
      )}
      <div className="provider-reg-section">
        <h2>1. Partner, Service &amp; Pricing Details</h2>
        <div className="booking-two-col">
          <div className="field">
            <label htmlFor="provBusinessName">Partner / Business Name</label>
            <input
              id="provBusinessName"
              placeholder="Business or partner name"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="provCategory">Primary Category</label>
            <select
              id="provCategory"
              value={categorySlug}
              onChange={(e) => handleCategoryChange(e.target.value)}
            >
              {effectiveCategories.map((cat) => (
                <option key={cat.slug} value={cat.slug}>
                  {cat.icon} {cat.title} ({cat.verticalLabel})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="booking-two-col">
          <div className="field">
            <label htmlFor="provPhone">Mobile Number (+91)</label>
            <input
              id="provPhone"
              inputMode="numeric"
              maxLength={10}
              placeholder="10-digit mobile number"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
            />
          </div>
          <div className="field">
            <label htmlFor="provExp">Experience</label>
            <input
              id="provExp"
              maxLength={40}
              placeholder="e.g. 5 yrs exp"
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
            />
          </div>
        </div>

        <div className="booking-two-col">
          <div className="field">
            <label htmlFor="provPrice">Price (₹)</label>
            <input
              id="provPrice"
              type="number"
              min={1}
              max={500000}
              inputMode="numeric"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="provUnit">Pricing Basis (Hour, Day, Acre, etc.)</label>
            <select
              id="provUnit"
              value={priceUnit}
              onChange={(e) => setPriceUnit(e.target.value as PriceUnit)}
            >
              {PRICE_UNITS.map((u) => (
                <option key={u} value={u}>
                  {UNIT_LABELS[u]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="booking-two-col">
          <div className="field">
            <label htmlFor="provOperatorOption">Operator / Driver Option</label>
            <select
              id="provOperatorOption"
              value={operatorOption}
              onChange={(e) => setOperatorOption(e.target.value as OperatorOption)}
            >
              {(Object.keys(OPERATOR_OPTION_LABELS) as OperatorOption[]).map((k) => (
                <option key={k} value={k}>
                  {OPERATOR_OPTION_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
          {operatorOption === 'optional' && (
            <div className="field">
              <label htmlFor="provOperatorFee">Operator / Driver Fee per Unit (₹)</label>
              <input
                id="provOperatorFee"
                type="number"
                min={0}
                max={50000}
                inputMode="numeric"
                value={operatorFee}
                onChange={(e) => setOperatorFee(e.target.value)}
              />
            </div>
          )}
        </div>

        <div className="field">
          <label htmlFor="provAbout">About your service, machine or vehicle</label>
          <textarea
            id="provAbout"
            rows={3}
            maxLength={500}
            placeholder="Briefly describe your machine model, HP/capacity, tools, or service highlights..."
            value={about}
            onChange={(e) => setAbout(e.target.value)}
          />
        </div>
      </div>

      <div className="provider-reg-section">
        <h2>2. Photos (up to 3)</h2>
        <p className="location-hint">
          Add a profile photo or clear pictures of your equipment/vehicle. Compressed automatically.
        </p>
        <div className="prov-photo-grid">
          {photos.map((src, idx) => (
            <div className="prov-photo-tile" key={`photo-${idx}`}>
              <img src={src} alt={`Partner photo ${idx + 1}`} />
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
              >
                ×
              </button>
            </div>
          ))}
          {photos.length < 3 && (
            <label className="prov-photo-add">
              <span>{compressing ? 'Adding…' : '+ Add photo'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/*"
                className="hidden"
                disabled={compressing}
                onChange={(e) => void handleAddPhoto(e)}
              />
            </label>
          )}
        </div>
      </div>

      <div className="provider-reg-section">
        <h2>3. Service Area &amp; Online Status</h2>
        <div className="booking-two-col">
          <div className="field">
            <label htmlFor="provArea">Service Area (City / Village / Taluk)</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                id="provArea"
                style={{ minWidth: 0, flex: 1 }}
                placeholder="City / Village / Taluk"
                value={serviceArea}
                onChange={(e) => setServiceArea(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-outline"
                style={{ whiteSpace: 'nowrap', padding: '0 14px', minHeight: 44, minWidth: 56 }}
                disabled={locatingArea}
                onClick={handleUseCurrentArea}
              >
                {locatingArea ? '…' : 'GPS'}
              </button>
            </div>
          </div>
          <div className="field">
            <label htmlFor="provPin">6-digit PIN code</label>
            <input
              id="provPin"
              inputMode="numeric"
              maxLength={6}
              placeholder="6-digit PIN code"
              value={servicePin}
              onChange={(e) => setServicePin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </div>
        </div>

        <div className="booking-two-col">
          <div className="field">
            <label htmlFor="provRadius">Service radius: {serviceRadiusKm} km</label>
            <input
              id="provRadius"
              type="range"
              min={2}
              max={100}
              value={serviceRadiusKm}
              onChange={(e) => setServiceRadiusKm(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label htmlFor="provAvailText">Working hours</label>
            <input
              id="provAvailText"
              maxLength={80}
              placeholder="e.g. Online · 8 AM–7 PM"
              value={availabilityText}
              onChange={(e) => setAvailabilityText(e.target.value)}
            />
          </div>
        </div>

        <label className="wl-consent" style={{ color: 'var(--ink)', fontSize: 14, marginTop: 4 }}>
          <input
            type="checkbox"
            checked={available}
            onChange={(e) => setAvailable(e.target.checked)}
          />
          <span>Set status to Online once approved</span>
        </label>
      </div>

      <div className="provider-reg-section" style={{ borderBottom: 0 }}>
        <h2>4. Private ID Proof</h2>
        <p className="location-hint" style={{ marginBottom: 12 }}>
          🔒 Stored privately for admin verification only. Never displayed on public listings or shared with customers.
        </p>
        <div className="booking-two-col">
          <div className="field">
            <label htmlFor="provIdType">ID document type</label>
            <select
              id="provIdType"
              value={idType}
              onChange={(e) => {
                setIdType(e.target.value as ProviderIdType);
                setIdProofChanged(true);
              }}
            >
              {ID_TYPES.map((idOpt) => (
                <option key={idOpt} value={idOpt}>
                  {idOpt}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="provIdLast4">Last 4 characters of ID number</label>
            <input
              id="provIdLast4"
              maxLength={4}
              placeholder="Last 4 characters"
              value={idLast4}
              onChange={(e) => {
                setIdLast4(
                  e.target.value
                    .replace(/[^a-zA-Z0-9]/g, '')
                    .slice(0, 4)
                    .toUpperCase()
                );
                setIdProofChanged(true);
              }}
            />
          </div>
        </div>

        {idProofDataUrl ? (
          <div className="photo-preview-wrap">
            <img
              src={idProofDataUrl}
              alt="Private ID proof preview"
              className="photo-preview-img"
            />
            <div className="photo-preview-meta">
              <span>
                {idProof && !idProofChanged
                  ? `🔒 ${idType} (••••${idLast4}) on file`
                  : `Attached ${idType} (private)`}
              </span>
              <label className="btn btn-outline photo-remove-btn">
                Replace
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*"
                  className="hidden"
                  disabled={compressing}
                  onChange={(e) => void handleIdProofUpload(e)}
                />
              </label>
            </div>
          </div>
        ) : (
          <label className="photo-upload-box" htmlFor="provIdUpload">
            <span>
              {compressing
                ? 'Compressing ID proof…'
                : '🔒 Tap to upload private ID proof (JPG, PNG, WebP)'}
            </span>
            <input
              id="provIdUpload"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/*"
              className="hidden"
              disabled={compressing}
              onChange={(e) => void handleIdProofUpload(e)}
            />
          </label>
        )}
      </div>

      <div className="modal-actions" style={{ marginTop: 12, flexWrap: 'wrap', gap: 10 }}>
        {inDashboardShell && (
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setDashTab('overview')}
          >
            Back to Overview
          </button>
        )}
        {!inDashboardShell && editingRejected && (
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setEditingRejected(false)}
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          className="btn btn-primary"
          style={{ flex: 1, minWidth: 'min(200px, 100%)' }}
          disabled={savingProfile || compressing}
        >
          {savingProfile
            ? 'Submitting partner registration…'
            : provider
            ? 'Save partner profile'
            : 'Submit registration (Pending Approval)'}
        </button>
        {!inDashboardShell && (
          <button
            type="button"
            className="btn btn-outline"
            style={{ borderColor: '#ef4444', color: '#dc2626' }}
            onClick={onSignOut}
          >
            🚪 Log Out
          </button>
        )}
      </div>
    </form>
  );

  // ---------------------------------------------------------------------------
  // Gates: Signed out / Unverified email / Unregistered / Pending approval
  // ---------------------------------------------------------------------------
  if (!uid) {
    return (
      <section id="provider" className={`page${active ? ' active' : ''}`}>
        <div className="page-title">
          <div className="eyebrow">{t(language, 'providerHubEyebrow')}</div>
          <h1>{t(language, 'joinAsProvider')}</h1>
          <p>{t(language, 'providerIntro')}</p>
        </div>
        <div className="empty-filter-card" style={{ maxWidth: 600 }}>
          <div style={{ fontSize: 48 }}>🧰</div>
          <h3>{t(language, 'providerSignInTitle')}</h3>
          <p>{t(language, 'providerSignInSub')}</p>
          <button type="button" className="btn btn-primary" onClick={onSignInPrompt}>
            {t(language, 'signInGoogle')}
          </button>
        </div>
      </section>
    );
  }

  if (!emailVerified) {
    return (
      <section id="provider" className={`page${active ? ' active' : ''}`}>
        <div className="page-title">
          <div className="eyebrow">{t(language, 'providerHubEyebrow')}</div>
          <h1>{t(language, 'verifyEmailTitle')}</h1>
          <p>
            {emailAddress
              ? `Please verify ${emailAddress} before submitting your partner registration.`
              : 'Please verify your email address before submitting your partner registration.'}
          </p>
        </div>
        <div className="empty-filter-card" style={{ maxWidth: 600 }}>
          <div style={{ fontSize: 48 }}>📧</div>
          <h3>Email Verification Required</h3>
          <p>
            We sent a verification link to your inbox. Open the link, then click below to continue
            registering your business, machine, or vehicle.
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            {onCheckEmailVerified && (
              <button
                type="button"
                className="btn btn-primary"
                disabled={authBusy}
                onClick={() => void onCheckEmailVerified()}
              >
                {authBusy ? t(language, 'loading') : "I've Verified My Email"}
              </button>
            )}
            {onResendVerification && (
              <button
                type="button"
                className="btn btn-outline"
                disabled={authBusy}
                onClick={() => void onResendVerification()}
              >
                Resend Verification Link
              </button>
            )}
            <button type="button" className="btn btn-outline" onClick={onSignOut}>
              Log Out
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (!provider || editingRejected) {
    return (
      <section id="provider" className={`page${active ? ' active' : ''}`}>
        <div className="page-title provider-hub-banner">
          <div>
            <div className="eyebrow">{t(language, 'providerHubEyebrow')}</div>
            <h1>{provider ? provider.businessName : 'Partner Registration'}</h1>
            <p>
              {provider
                ? `${categoryBySlug[provider.categorySlug]?.title || provider.categorySlug} · ${provider.serviceArea} (${provider.serviceRadiusKm} km) · ${formatInr(provider.price)}${provider.priceUnit}`
                : 'Register your business, machine or vehicle to start receiving jobs.'}
            </p>
          </div>
          <div className="provider-hub-controls">
            <button
              type="button"
              className="btn btn-outline"
              style={{ borderColor: '#ef4444', color: '#dc2626' }}
              onClick={onSignOut}
            >
              🚪 Log Out
            </button>
          </div>
        </div>
        {renderProfileForm(false)}
      </section>
    );
  }

  if (!isApprovedPartner) {
    return (
      <section id="provider" className={`page${active ? ' active' : ''}`}>
        <div className="page-title provider-hub-banner">
          <div>
            <div className="eyebrow">{t(language, 'providerHubEyebrow')}</div>
            <h1>{provider.businessName}</h1>
            <p>
              {categoryBySlug[provider.categorySlug]?.title || provider.categorySlug} ·{' '}
              {provider.serviceArea} ({provider.serviceRadiusKm} km) ·{' '}
              {formatInr(provider.price)}
              {provider.priceUnit}
            </p>
          </div>
          <div className="provider-hub-controls">
            <span className={`approval-badge is-${provider.approvalStatus}`}>
              {provider.approvalStatus === 'rejected'
                ? 'Rejected'
                : provider.approvalStatus === 'suspended'
                ? 'Suspended'
                : 'Pending Approval'}
            </span>
          </div>
        </div>
        <div className="empty-filter-card" style={{ maxWidth: 680 }}>
          <div style={{ fontSize: 44 }}>
            {provider.approvalStatus === 'rejected' || provider.approvalStatus === 'suspended'
              ? '⚠️'
              : '⏳'}
          </div>
          <h3>
            {provider.approvalStatus === 'rejected'
              ? 'Partner application needs updates'
              : provider.approvalStatus === 'suspended'
              ? 'Partner listing is currently suspended'
              : 'Waiting for admin approval'}
          </h3>
          <p>
            {provider.approvalStatus === 'rejected'
              ? 'An administrator reviewed your application and requested changes before you can go live.'
              : provider.approvalStatus === 'suspended'
              ? 'Your listing is temporarily paused by an administrator and cannot claim bookings.'
              : 'Your partner registration has been submitted and is waiting for administrator approval. Once approved, you can list your fleet, go online/offline, and accept bookings.'}
          </p>
          {provider.reviewNote && (
            <div className="order-problem-text" style={{ margin: '10px auto', maxWidth: 520 }}>
              Admin note: “{provider.reviewNote}”
            </div>
          )}
          <div className="modal-actions" style={{ justifyContent: 'center', marginTop: 14, gap: 10, flexWrap: 'wrap' }}>
            {onRefreshStatus && (
              <button
                type="button"
                className="btn btn-outline"
                disabled={refreshingStatus}
                onClick={() => void onRefreshStatus()}
              >
                {refreshingStatus ? 'Checking status…' : '🔄 Check Approval Status'}
              </button>
            )}
            {provider.approvalStatus === 'rejected' && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setEditingRejected(true)}
              >
                Update &amp; Resubmit Application
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              style={{ background: '#ef4444', borderColor: '#ef4444' }}
              onClick={onSignOut}
            >
              🚪 Log Out
            </button>
          </div>
        </div>
      </section>
    );
  }

  // ---------------------------------------------------------------------------
  // Approved Partner Hub — Redesigned Sidebar Dashboard
  // ---------------------------------------------------------------------------
  const navItems: Array<{ id: DashTab; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'instant', label: 'Instant Nearby', count: matchingInstantRequests.length },
    { id: 'direct', label: 'Bookings', count: activeDirectBookings.length },
    { id: 'fleet', label: 'Machines & Vehicles', count: fleetListings.length },
    { id: 'earnings', label: 'Earnings', count: earningsSummary.completedCount },
    { id: 'reviews', label: 'Reviews', count: partnerReviews.length },
    { id: 'history', label: 'History', count: historyBookings.length },
    { id: 'profile', label: 'Profile' },
  ];

  const primaryCatTitle = categoryBySlug[provider.categorySlug]?.title || provider.categorySlug;

  return (
    <section
      id="provider"
      className={`page ph-shell ph-dashboard-mode${active ? ' active' : ''}`}
    >
      <style>{PARTNER_SCOPED_CSS}</style>

      <div
        className={`ph-backdrop${sidebarOpen ? ' open' : ''}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside className={`ph-side${sidebarOpen ? ' open' : ''}`} aria-label="Partner Hub navigation">
        <h2>SahaayFix</h2>
        <nav>
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={dashTab === item.id ? 'ph-on' : ''}
              onClick={() => {
                setDashTab(item.id);
                setSidebarOpen(false);
              }}
            >
              <span>{item.label}</span>
              {typeof item.count === 'number' && <span className="ph-cnt">{item.count}</span>}
            </button>
          ))}
        </nav>
        <button type="button" className="ph-logout" onClick={onSignOut}>
          Log out
        </button>
      </aside>

      <div className="ph-main">
        <header className="ph-header">
          <button
            type="button"
            className="ph-btn ph-menu-btn"
            aria-label="Open menu"
            onClick={() => setSidebarOpen((v) => !v)}
          >
            ☰
          </button>
          <div className="ph-header-title">
            <h1>{provider.businessName}</h1>
            <small className="ph-small">
              {primaryCatTitle} · {provider.serviceArea} ({provider.serviceRadiusKm} km) ·{' '}
              {formatInr(provider.price)}
              {provider.priceUnit}
            </small>
          </div>
          <span style={{ color: '#15803d', fontWeight: 600 }}>Approved partner</span>
          <button
            type="button"
            className={`ph-btn${provider.available ? ' ph-on' : ''}`}
            disabled={togglingAvail}
            onClick={() => void handleToggleAvailability()}
          >
            {provider.available ? '● Online' : '○ Offline'}
          </button>
          <button
            type="button"
            className="ph-btn"
            disabled={loadingDash}
            onClick={() => void loadDashboard()}
          >
            {loadingDash ? t(language, 'syncing') : t(language, 'refresh')}
          </button>
        </header>

        {loadingDash && (
          <div className="ph-banner" role="status">
            <span>{t(language, 'loadingJobs')}</span>
          </div>
        )}
        {dashError && (
          <div className="ph-banner is-error" role="alert">
            <span>{dashError}</span>
            <button type="button" className="ph-btn" onClick={() => void loadDashboard()}>
              {t(language, 'retry')}
            </button>
          </div>
        )}

        {dashTab === 'overview' && (
          <>
            <div className="ph-grid">
              <div className="ph-card">
                <small className="ph-small">Pending requests</small>
                <b className="ph-kpi-num">{statusCounts.pending}</b>
              </div>
              <div className="ph-card">
                <small className="ph-small">Active jobs</small>
                <b className="ph-kpi-num">{statusCounts.accepted}</b>
              </div>
              <div className="ph-card">
                <small className="ph-small">Completed jobs</small>
                <b className="ph-kpi-num">{statusCounts.completed}</b>
                <div className="ph-spark">
                  <AreaLineSvg
                    values={bookingsSpark}
                    height={40}
                    fill="#dbeafe"
                    stroke="#2563eb"
                  />
                </div>
              </div>
              <div className="ph-card">
                <small className="ph-small">Total earnings</small>
                <b className="ph-kpi-num">{formatInr(earningsSummary.totalEarned)}</b>
                <div className="ph-spark">
                  <AreaLineSvg
                    values={earningsSpark}
                    height={40}
                    fill="#dbeafe"
                    stroke="#2563eb"
                  />
                </div>
              </div>
              <div className="ph-card">
                <small className="ph-small">Average rating</small>
                <b className="ph-kpi-num">
                  {partnerReviews.length > 0 ? `★ ${avgPartnerRating.toFixed(1)}` : '–'}
                </b>
                {partnerReviews.length > 0 && (
                  <small className="ph-small">
                    {partnerReviews.length} review{partnerReviews.length === 1 ? '' : 's'}
                  </small>
                )}
              </div>
            </div>

            {renderRangeChart(
              'Earnings',
              formatInr(earningsSeries[earningsSeries.length - 1] || 0),
              earningsSeries
            )}
            {renderRangeChart(
              'Completed bookings',
              String(bookingsSeries[bookingsSeries.length - 1] || 0),
              bookingsSeries
            )}
            {renderStatusCard()}
            {renderHeatmap()}

            <h3 className="ph-section-title">Latest requests</h3>
            {activeDirectBookings.length > 0 ? (
              activeDirectBookings.slice(0, 8).map((d) => renderBookingCard(d))
            ) : (
              <div className="ph-card">Nothing here yet.</div>
            )}
          </>
        )}

        {dashTab === 'instant' &&
          (!provider.available ? (
            <div className="ph-card">
              <h3 style={{ margin: '0 0 6px' }}>You are currently Offline</h3>
              <p className="ph-small" style={{ margin: '0 0 12px', fontSize: 13.5 }}>
                Switch your status to Online to receive and claim nearby Instant Bookings.
              </p>
              <button
                type="button"
                className="ph-btn ph-btn-green"
                disabled={togglingAvail}
                onClick={() => void handleToggleAvailability()}
              >
                Go Online now
              </button>
            </div>
          ) : matchingInstantRequests.length > 0 ? (
            <>
              <div className="ph-banner">
                <span>
                  <b>First-to-Accept Instant Broadcasts:</b> Only the first partner to tap Accept
                  first wins the job. Customer email, phone and address unlock strictly after
                  acceptance.
                </span>
              </div>
              {matchingInstantRequests.map(({ dispatch, distanceKm }) =>
                renderBookingCard(dispatch, { isOpenInstant: true, distanceKm })
              )}
            </>
          ) : !loadingDash ? (
            <div className="ph-card">
              <h3 style={{ margin: '0 0 6px' }}>{t(language, 'noInstantTitle')}</h3>
              <p className="ph-small" style={{ margin: 0, fontSize: 13.5 }}>
                Listening within {provider.serviceRadiusKm} km across {partnerCategories.size}{' '}
                active categor{partnerCategories.size === 1 ? 'y' : 'ies'}.
              </p>
            </div>
          ) : null)}

        {dashTab === 'direct' && (
          <>
            {renderStatusCard()}
            {activeDirectBookings.length > 0 ? (
              activeDirectBookings.map((d) => renderBookingCard(d))
            ) : !loadingDash ? (
              <div className="ph-card">
                <h3 style={{ margin: '0 0 6px' }}>{t(language, 'noActiveTitle')}</h3>
                <p className="ph-small" style={{ margin: 0, fontSize: 13.5 }}>
                  {t(language, 'noActiveSub')}
                </p>
              </div>
            ) : null}
          </>
        )}

        {dashTab === 'fleet' && (
          <div>
            <div className="ph-row" style={{ justifyContent: 'space-between' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 20 }}>Your Machines, Equipment &amp; Vehicles</h2>
                <small className="ph-small">
                  Add several machines or vehicles with individual prices, photos, operator options, and online/offline status.
                </small>
              </div>
              <button
                type="button"
                className="ph-btn ph-on"
                onClick={() => {
                  if (showFleetForm) {
                    resetFleetForm();
                  } else {
                    resetFleetForm();
                    setShowFleetForm(true);
                  }
                }}
              >
                {showFleetForm ? 'Close Form' : '+ Add Machine / Vehicle'}
              </button>
            </div>

            {showFleetForm && (
              <form
                className="provider-reg-card ph-profile-form"
                style={{ marginBottom: 16 }}
                onSubmit={(e) => void handleSaveFleetListing(e)}
              >
                <h3 style={{ marginTop: 0 }}>
                  {editingFleetId ? 'Edit Machine / Vehicle' : 'Add Machine or Vehicle to Your Fleet'}
                </h3>
                <div className="booking-two-col">
                  <div className="field">
                    <label htmlFor="fleetTitle">Machine / Vehicle Name &amp; Model</label>
                    <input
                      id="fleetTitle"
                      placeholder="Machine or vehicle model"
                      value={fleetTitle}
                      onChange={(e) => setFleetTitle(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="fleetCategory">Category</label>
                    <select
                      id="fleetCategory"
                      value={fleetCategory}
                      onChange={(e) => {
                        const next = e.target.value;
                        setFleetCategory(next);
                        const meta = categoryBySlug[next];
                        if (meta && !editingFleetId) {
                          setFleetPrice(String(meta.basePrice));
                          setFleetUnit((meta.priceUnit as PriceUnit) || '/hr');
                        }
                      }}
                    >
                      {effectiveCategories.map((cat) => (
                        <option key={cat.slug} value={cat.slug}>
                          {cat.icon} {cat.title} ({cat.verticalLabel})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="booking-two-col">
                  <div className="field">
                    <label htmlFor="fleetPrice">Base Price (₹)</label>
                    <input
                      id="fleetPrice"
                      type="number"
                      min={1}
                      max={500000}
                      value={fleetPrice}
                      onChange={(e) => setFleetPrice(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="fleetUnit">Price Unit (Hour, Day, Acre)</label>
                    <select
                      id="fleetUnit"
                      value={fleetUnit}
                      onChange={(e) => setFleetUnit(e.target.value as PriceUnit)}
                    >
                      {PRICE_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {UNIT_LABELS[u]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="booking-two-col">
                  <div className="field">
                    <label htmlFor="fleetOpOption">Operator / Driver Option</label>
                    <select
                      id="fleetOpOption"
                      value={fleetOpOption}
                      onChange={(e) => setFleetOpOption(e.target.value as OperatorOption)}
                    >
                      {(Object.keys(OPERATOR_OPTION_LABELS) as OperatorOption[]).map((k) => (
                        <option key={k} value={k}>
                          {OPERATOR_OPTION_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                  {fleetOpOption === 'optional' && (
                    <div className="field">
                      <label htmlFor="fleetOpFee">Operator / Driver Fee per Unit (₹)</label>
                      <input
                        id="fleetOpFee"
                        type="number"
                        min={0}
                        max={50000}
                        value={fleetOpFee}
                        onChange={(e) => setFleetOpFee(e.target.value)}
                      />
                    </div>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="fleetAbout">Specs / Description</label>
                  <textarea
                    id="fleetAbout"
                    rows={2}
                    maxLength={500}
                    placeholder="HP capacity, attachments included, fuel policy..."
                    value={fleetAbout}
                    onChange={(e) => setFleetAbout(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label>Photos (1–3 photos)</label>
                  <div className="prov-photo-grid">
                    {fleetPhotos.map((src, idx) => (
                      <div className="prov-photo-tile" key={`fp-${idx}`}>
                        <img src={src} alt={`Fleet photo ${idx + 1}`} />
                        <button
                          type="button"
                          aria-label="Remove fleet photo"
                          onClick={() =>
                            setFleetPhotos((prev) => prev.filter((_, i) => i !== idx))
                          }
                        >
                          ×
                        </button>
                      </div>
                    ))}
                    {fleetPhotos.length < 3 && (
                      <label className="prov-photo-add">
                        <span>{compressing ? 'Adding…' : '+ Add photo'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/*"
                          className="hidden"
                          disabled={compressing}
                          onChange={(e) => void handleAddFleetPhoto(e)}
                        />
                      </label>
                    )}
                  </div>
                </div>

                <label className="wl-consent" style={{ color: 'var(--ink)', fontSize: 14 }}>
                  <input
                    type="checkbox"
                    checked={fleetAvail}
                    onChange={(e) => setFleetAvail(e.target.checked)}
                  />
                  <span>Online and open for bookings</span>
                </label>

                <div className="modal-actions" style={{ marginTop: 14 }}>
                  <button type="button" className="ph-btn" onClick={resetFleetForm}>
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="ph-btn ph-on"
                    disabled={fleetBusy || compressing}
                  >
                    {fleetBusy
                      ? 'Saving…'
                      : editingFleetId
                      ? 'Update Listing'
                      : 'Publish Machine / Vehicle'}
                  </button>
                </div>
              </form>
            )}

            {fleetListings.length === 0 ? (
              <div className="ph-card">
                <h3 style={{ margin: '0 0 6px' }}>No extra machines or vehicles added yet</h3>
                <p className="ph-small" style={{ margin: 0, fontSize: 13.5 }}>
                  Your primary profile ({primaryCatTitle}) is live. Add any additional machines or
                  vehicles here so customers can book them individually.
                </p>
              </div>
            ) : (
              fleetListings.map((item) => {
                const cat = categoryBySlug[item.categorySlug];
                return (
                  <article className="ph-card" key={item.id}>
                    <div className="ph-booking-card">
                      <div className="ph-booking-body">
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                          <span className="ph-pill">
                            {cat?.icon || '🚜'} {cat?.title || item.categorySlug}
                          </span>
                          <span
                            className="ph-status-label"
                            style={{ color: item.available ? '#15803d' : '#64748b' }}
                          >
                            {item.available ? '● Online' : '○ Offline'}
                          </span>
                        </div>
                        <b style={{ fontSize: 16 }}>{item.title}</b>
                        <small className="ph-small" style={{ display: 'block', marginTop: 4 }}>
                          {item.operatorOption === 'included'
                            ? 'Operator / driver included'
                            : item.operatorOption === 'optional'
                            ? `Operator / driver optional (+${formatInr(item.operatorFee)}${item.priceUnit})`
                            : 'Equipment / vehicle only'}
                        </small>
                        {item.about && (
                          <div style={{ marginTop: 6, fontSize: 13.5, color: '#334155' }}>
                            {item.about}
                          </div>
                        )}
                        {item.photos.length > 0 && (
                          <div className="admin-photo-strip" style={{ marginTop: 8 }}>
                            {item.photos.map((src, i) => (
                              <img key={`fl-img-${item.id}-${i}`} src={src} alt={item.title} />
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="ph-booking-side" style={{ flexDirection: 'column', alignItems: 'flex-end' }}>
                        <strong style={{ fontSize: 18 }}>
                          {formatInr(item.price)}
                          {item.priceUnit}
                        </strong>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className={`ph-btn${item.available ? '' : ' ph-btn-green'}`}
                            disabled={fleetBusy}
                            onClick={() => void handleToggleFleetItem(item)}
                          >
                            {item.available ? 'Go Offline' : 'Go Online'}
                          </button>
                          <button
                            type="button"
                            className="ph-btn"
                            disabled={fleetBusy}
                            onClick={() => openEditFleet(item)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="ph-btn ph-btn-danger"
                            disabled={fleetBusy}
                            onClick={() => void handleDeleteFleetItem(item)}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        )}

        {dashTab === 'earnings' && (
          <>
            <div className="ph-grid">
              <div className="ph-card">
                <small className="ph-small">Total Earned</small>
                <b className="ph-kpi-num">{formatInr(earningsSummary.totalEarned)}</b>
              </div>
              <div className="ph-card">
                <small className="ph-small">In-Progress Value</small>
                <b className="ph-kpi-num">{formatInr(earningsSummary.activeValue)}</b>
              </div>
              <div className="ph-card">
                <small className="ph-small">Completed Jobs</small>
                <b className="ph-kpi-num">{earningsSummary.completedCount}</b>
              </div>
              <div className="ph-card">
                <small className="ph-small">Avg Per Job</small>
                <b className="ph-kpi-num">{formatInr(earningsSummary.avgJob)}</b>
              </div>
            </div>
            {renderRangeChart(
              'Earnings',
              formatInr(earningsSeries[earningsSeries.length - 1] || 0),
              earningsSeries
            )}
            {renderHeatmap()}
            <h3 className="ph-section-title">Completed bookings</h3>
            {completedJobs.length === 0 ? (
              <div className="ph-card">Nothing here yet.</div>
            ) : (
              completedJobs.map((job) => renderBookingCard(job))
            )}
          </>
        )}

        {dashTab === 'reviews' && (
          <>
            <div className="ph-grid">
              <div className="ph-card">
                <small className="ph-small">Average Rating</small>
                <b className="ph-kpi-num">
                  {partnerReviews.length > 0 ? `★ ${avgPartnerRating.toFixed(1)}` : '–'}
                </b>
              </div>
              <div className="ph-card">
                <small className="ph-small">Total Reviews</small>
                <b className="ph-kpi-num">{partnerReviews.length}</b>
              </div>
            </div>
            {partnerReviews.length === 0 ? (
              <div className="ph-card">
                <h3 style={{ margin: '0 0 6px' }}>No customer reviews yet</h3>
                <p className="ph-small" style={{ margin: 0, fontSize: 13.5 }}>
                  Customers can rate and review your service or equipment once a booking is marked completed.
                </p>
              </div>
            ) : (
              partnerReviews.map((rev) => {
                const stars = Math.max(0, Math.min(5, Math.round(rev.rating)));
                return (
                  <article className="ph-card" key={rev.id}>
                    <div className="ph-row" style={{ marginBottom: 4, justifyContent: 'space-between' }}>
                      <div>
                        <b>{rev.authorName}</b>
                        <small className="ph-small" style={{ display: 'block' }}>
                          {rev.providerName} ·{' '}
                          {categoryBySlug[rev.categorySlug]?.title || rev.categorySlug}
                        </small>
                      </div>
                      <span className="star" style={{ fontSize: 16 }}>
                        {'★'.repeat(stars)}
                        {'☆'.repeat(5 - stars)}
                      </span>
                    </div>
                    {rev.comment && (
                      <p style={{ margin: '6px 0 0', fontSize: 14, color: '#334155', lineHeight: 1.55 }}>
                        “{rev.comment}”
                      </p>
                    )}
                  </article>
                );
              })
            )}
          </>
        )}

        {dashTab === 'history' &&
          (historyBookings.length > 0 ? (
            historyBookings.map((d) => renderBookingCard(d))
          ) : !loadingDash ? (
            <div className="ph-card">
              <h3 style={{ margin: '0 0 6px' }}>{t(language, 'noHistoryTitle')}</h3>
              <p className="ph-small" style={{ margin: 0, fontSize: 13.5 }}>
                {t(language, 'noHistorySub')}
              </p>
            </div>
          ) : null)}

        {dashTab === 'profile' && renderProfileForm(true)}
      </div>
    </section>
  );
}
