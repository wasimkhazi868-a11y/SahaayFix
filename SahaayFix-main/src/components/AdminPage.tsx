import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ALL_CATEGORIES,
  VERTICAL_META,
  buildMergedCategories,
  type VerticalId,
} from '../data/categoriesData';
import { formatInr } from '../lib/bookingPricing';
import {
  PRICE_UNITS,
  adminDecidePartnerApplication,
  adminDeleteCategoryConfig,
  adminDeleteDispatchAtomic,
  adminDeleteFleetListing,
  adminDeletePartner,
  adminDeleteReview,
  adminDeleteSupportTicket,
  adminGetPartnerIdProof,
  adminListAllDispatches,
  adminListAllPartnerFleetListings,
  adminListAllProviders,
  adminListSupportTickets,
  adminListUsers,
  adminReplySupportTicket,
  adminSaveCategoryConfig,
  adminSetUserRole,
  adminUpdateDispatchStatusAtomic,
  getDispatchContact,
  listAllReviews,
  listCategoryConfigs,
  type AdminUserSummary,
  type BookingStatus,
  type CategoryConfigRecord,
  type DispatchContactRecord,
  type DispatchRequestRecord,
  type PartnerApprovalStatus,
  type PartnerFleetListingRecord,
  type PriceUnit,
  type ProviderListingRecord,
  type ProviderPrivateIdProofRecord,
  type ReviewRecord,
  type SupportMessageRecord,
  type UserRole,
} from '../lib/firestoreService';
import { compressImageToDataUrl } from '../lib/imageUtil';
import { t, translateStatus } from '../lib/i18n';
import { AdminTranslationsTab } from './admin/AdminTranslationsTab';
import { AdminBrandingTab } from './admin/AdminBrandingTab';
import { AdminBannersTab } from './admin/AdminBannersTab';
import { AdminHomepageTab } from './admin/AdminHomepageTab';
import { AdminLocationsTab } from './admin/AdminLocationsTab';

interface AdminPageProps {
  language: string;
  active: boolean;
  uid: string | null;
  isAdmin: boolean;
  managedCategoryConfigs?: CategoryConfigRecord[];
  allReviews?: ReviewRecord[];
  onSignInPrompt: () => void;
  onSignOut: () => void;
  onCatalogChanged: () => Promise<void>;
  onToast: (message: string) => void;
}

type AdminTab =
  | 'overview'
  | 'partners'
  | 'categories'
  | 'bookings'
  | 'reviews'
  | 'complaints'
  | 'users'
  | 'translations'
  | 'branding'
  | 'banners'
  | 'homepage'
  | 'locations';

type RangeKey = '1W' | '1M' | '6M' | '1Y';
type PartnerFilter = 'all' | PartnerApprovalStatus;
type BookingFilter = 'all' | BookingStatus;
type ReviewFilter = 'all' | '5' | '4' | '3' | 'low';
type ComplaintFilter = 'all' | 'open' | 'replied' | 'closed';
type UserRoleFilter = 'all' | UserRole;

interface PendingDeleteAction {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
}

interface CategoryFormState {
  mode: 'create' | 'edit';
  slug: string;
  vertical: VerticalId;
  title: string;
  shortTitle: string;
  icon: string;
  subtitle: string;
  photo: string;
  priceUnit: PriceUnit;
  basePrice: number;
  active: boolean;
  isCustom: boolean;
}

const BUILTIN_SLUGS = new Set(ALL_CATEGORIES.map((c) => c.slug));
const BUILTIN_BY_SLUG = new Map(ALL_CATEGORIES.map((c) => [c.slug, c]));

const EMPTY_CATEGORY_FORM: CategoryFormState = {
  mode: 'create',
  slug: '',
  vertical: 'home',
  title: '',
  shortTitle: '',
  icon: '🛠️',
  subtitle: '',
  photo: '',
  priceUnit: '/visit',
  basePrice: 250,
  active: true,
  isCustom: true,
};

const VERTICALS: Array<{ id: VerticalId; label: string; color: string }> = [
  { id: 'home', label: 'Home services', color: '#2563eb' },
  { id: 'agriculture', label: 'Agriculture', color: '#15803d' },
  { id: 'construction', label: 'Construction', color: '#ea580c' },
  { id: 'vehicles', label: 'Vehicles', color: '#7c3aed' },
];

const VERTICAL_BY_ID: Record<VerticalId, { id: VerticalId; label: string; color: string }> = {
  home: VERTICALS[0],
  agriculture: VERTICALS[1],
  construction: VERTICALS[2],
  vehicles: VERTICALS[3],
};

const RANGE_DAYS: Record<RangeKey, number> = {
  '1W': 7,
  '1M': 30,
  '6M': 180,
  '1Y': 360,
};

const NAV_GROUPS: Array<{ heading: string; items: Array<{ id: AdminTab; label: string }> }> = [
  {
    heading: '',
    items: [{ id: 'overview', label: 'Overview' }],
  },
  {
    heading: 'Manage',
    items: [
      { id: 'partners', label: 'Partners' },
      { id: 'categories', label: 'Categories' },
      { id: 'bookings', label: 'Bookings' },
      { id: 'reviews', label: 'Reviews' },
      { id: 'complaints', label: 'Complaints' },
      { id: 'users', label: 'Users & roles' },
    ],
  },
  {
    heading: 'Website',
    items: [
      { id: 'translations', label: 'Page text' },
      { id: 'branding', label: 'Branding & theme' },
      { id: 'banners', label: 'Banners & offers' },
      { id: 'homepage', label: 'Home sections' },
      { id: 'locations', label: 'Locations & pricing' },
    ],
  },
];

const TAB_TITLES: Record<AdminTab, string> = {
  overview: 'Admin console',
  partners: 'Partners',
  categories: 'Categories',
  bookings: 'Bookings',
  reviews: 'Reviews',
  complaints: 'Complaints',
  users: 'Users & roles',
  translations: 'Page text',
  branding: 'Branding & theme',
  banners: 'Banners & offers',
  homepage: 'Home sections',
  locations: 'Locations & pricing',
};

const DAY_MS = 864e5;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const ADMIN_SCOPED_CSS = `
body:has(#admin.active){background:#f5f7fa}
body:has(#admin.active) main{max-width:none;margin:0;padding:0}
#admin{--bg:#f5f7fa;--card:#fff;--line:#e3e8ef;--tx:#13213a;--mut:#64748b;--blue:#2563eb;background:var(--bg);color:var(--tx);font:14px/1.45 "Segoe UI",system-ui,-apple-system,sans-serif}
#admin.page.active{display:flex;min-height:100vh}
#admin.page.active.adm-gate{display:flex;align-items:center;justify-content:center;padding:24px}
#admin *{box-sizing:border-box}
#admin .adm-side button,#admin .adm-main .adm-btn{font:inherit;color:inherit;cursor:pointer;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:7px 12px;transition:background .15s,border-color .15s,color .15s}
#admin .adm-side button:hover,#admin .adm-main .adm-btn:hover{background:#f8fafc;border-color:#cbd5e1}
#admin .adm-side button:disabled,#admin .adm-main .adm-btn:disabled{opacity:.55;cursor:not-allowed}
#admin button:focus-visible{outline:3px solid #93c5fd;outline-offset:1px}
#admin .adm-on{background:var(--blue)!important;color:#fff!important;border-color:var(--blue)!important}
#admin .adm-btn-danger{color:#dc2626!important;border-color:#fecaca!important;background:#fff!important}
#admin .adm-btn-danger:hover{background:#fef2f2!important;border-color:#f87171!important}
#admin .adm-btn-green{background:#16a34a!important;color:#fff!important;border-color:#16a34a!important}
#admin .adm-btn-green:hover{background:#15803d!important;border-color:#15803d!important}
#admin .adm-side{width:232px;flex:none;background:var(--card);border-right:1px solid var(--line);padding:18px 12px;position:sticky;top:0;height:100vh;overflow:auto;z-index:20}
#admin .adm-side h2{font:24px Georgia,serif;margin:0;padding:0 8px 10px;color:var(--tx)}
#admin .adm-side h3{font-size:12px;font-weight:600;color:var(--mut);margin:12px 8px 4px;letter-spacing:.01em}
#admin .adm-side button{display:flex;justify-content:space-between;align-items:center;width:100%;border:0;background:transparent;text-align:left;margin:1px 0;padding:7px 10px}
#admin .adm-side button .adm-cnt{font-size:12.5px;opacity:.85;font-variant-numeric:tabular-nums}
#admin .adm-side button.adm-logout{color:#dc2626}
#admin .adm-backdrop{display:none;position:fixed;inset:0;background:rgba(15,23,42,.35);z-index:19}
#admin .adm-main{flex:1;min-width:0;padding:22px}
#admin .adm-main h1{font:400 34px Georgia,serif;margin:0 auto 0 0;color:var(--tx);line-height:1.15}
#admin .adm-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 14px}
#admin .adm-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(145px,100%),1fr));margin-bottom:14px}
#admin .adm-two{grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr))}
#admin .adm-card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:15px;min-width:0}
#admin .adm-card b.n{display:block;font-size:27px;line-height:1.2;margin:2px 0}
#admin small{color:var(--mut);font-size:12.5px}
#admin .adm-svc{border-top:4px solid var(--c);text-align:left;display:block;width:100%;cursor:pointer;font:inherit;color:inherit;background:var(--card);border-right:1px solid var(--line);border-bottom:1px solid var(--line);border-left:1px solid var(--line);border-radius:14px;padding:15px;min-width:0;transition:box-shadow .15s,border-color .15s}
#admin .adm-svc:hover{box-shadow:0 6px 20px rgba(19,33,58,.06)}
#admin .adm-svc-static{cursor:default}
#admin .adm-svc-static:hover{box-shadow:none}
#admin .adm-svc dl{display:grid;grid-template-columns:1fr auto;gap:3px 10px;margin:8px 0 0}
#admin .adm-svc dt{color:var(--mut);font-size:13px}
#admin .adm-svc dd{font-weight:600;text-align:right;margin:0;font-size:13px}
#admin .adm-table-wrap{overflow-x:auto}
#admin .adm-table{width:100%;border-collapse:collapse;min-width:620px;font-size:13.5px}
#admin .adm-table th,#admin .adm-table td{padding:9px 10px;border-bottom:1px solid var(--line);text-align:right;vertical-align:middle}
#admin .adm-table tr:last-child td{border-bottom:0}
#admin .adm-table th:first-child,#admin .adm-table td:first-child{text-align:left}
#admin .adm-table th{font-weight:600;color:var(--mut);font-size:12.5px;white-space:nowrap}
#admin .adm-menu{display:none}
#admin .adm-hal{background:#f3f0e9;border-radius:16px;padding:18px;min-width:0;margin-bottom:14px}
#admin .adm-hal .adm-top{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-start}
#admin .adm-hal .adm-big{font-size:46px;font-weight:700;letter-spacing:-.03em;line-height:1.1;margin:2px 0 6px}
#admin .adm-pill{display:inline-block;background:#e4f7a6;color:#1a2e05;border-radius:20px;padding:4px 12px;font-weight:600;font-size:13px}
#admin .adm-pills{display:flex;gap:4px;justify-content:flex-end;margin-bottom:8px;flex-wrap:wrap}
#admin .adm-pills button{border:0;background:#e8e4dc;color:var(--tx);padding:4px 10px;border-radius:20px;font:inherit;font-size:12.5px;cursor:pointer}
#admin .adm-pills button.adm-on{background:#111!important;color:#fff!important}
#admin .adm-mini{background:#f8f6f1;border-radius:12px;padding:10px 14px;width:190px}
#admin .adm-mini .adm-spark i{background:#d6d3cc}
#admin .adm-mini .adm-spark i:last-child{background:#c8ee55}
#admin .adm-area{width:100%;height:auto;display:block;margin-top:8px}
#admin .adm-area text{font-size:11px;fill:#94a3b8}
#admin .adm-heat{display:grid;grid-auto-flow:column;grid-template-rows:repeat(7,auto);grid-auto-columns:1fr;gap:3px;margin:10px 0}
#admin .adm-heat i{display:block;aspect-ratio:1;border-radius:3px}
#admin .adm-scroll{max-height:340px;overflow:auto;margin-bottom:14px}
#admin .adm-spark{display:flex;gap:2px;height:30px;align-items:flex-end;margin-top:8px}
#admin .adm-spark i{display:block;flex:1;min-height:2px;background:#93b4f8;border-radius:2px 2px 0 0}
#admin .adm-vdot{display:inline-block;margin-right:4px}
#admin .adm-search{width:100%;max-width:440px;padding:8px 12px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--tx);font:inherit;font-size:13.5px}
#admin .adm-search:focus{outline:none;border-color:var(--blue);box-shadow:0 0 0 3px rgba(37,99,235,.12)}
#admin .adm-select{padding:7px 10px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--tx);font:inherit;font-size:13px}
#admin .adm-badge{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:600;border:1px solid transparent;text-transform:capitalize;white-space:nowrap}
#admin .adm-badge-pending,#admin .adm-badge-open{background:#fef3c7;color:#92400e;border-color:#fde68a}
#admin .adm-badge-approved,#admin .adm-badge-completed,#admin .adm-badge-closed{background:#dcfce7;color:#166534;border-color:#bbf7d0}
#admin .adm-badge-accepted,#admin .adm-badge-replied{background:#dbeafe;color:#1e40af;border-color:#bfdbfe}
#admin .adm-badge-rejected,#admin .adm-badge-suspended,#admin .adm-badge-cancelled{background:#fee2e2;color:#991b1b;border-color:#fecaca}
#admin .adm-badge-neutral{background:#f1f5f9;color:#475569;border-color:#e2e8f0}
#admin .adm-badge-admin{background:#ede9fe;color:#5b21b6;border-color:#ddd6fe}
#admin .adm-badge-partner{background:#dcfce7;color:#166534;border-color:#bbf7d0}
#admin .adm-badge-customer{background:#eff6ff;color:#1d4ed8;border-color:#bfdbfe}
#admin .adm-item-card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:15px;display:grid;gap:10px;transition:box-shadow .2s,border-color .2s}
#admin .adm-item-card.is-focused{border-color:var(--blue);box-shadow:0 0 0 3px rgba(37,99,235,.22)}
#admin .adm-item-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}
#admin .adm-item-head h4{margin:4px 0 0;font-size:16px;font-weight:650;color:var(--tx)}
#admin .adm-meta-line{font-size:13px;color:var(--mut);display:grid;gap:3px}
#admin .adm-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
#admin .adm-proof-box{background:#f8fafc;border:1px solid var(--line);border-radius:10px;padding:10px 12px}
#admin .adm-proof-box img{max-width:340px;width:100%;max-height:220px;object-fit:contain;border-radius:8px;border:1px solid var(--line);background:#fff}
#admin .adm-photos{display:flex;gap:8px;flex-wrap:wrap}
#admin .adm-photos img{width:84px;height:64px;object-fit:cover;border-radius:8px;border:1px solid var(--line)}
#admin .adm-fleet{background:#f8fafc;border:1px solid var(--line);border-radius:10px;padding:10px 12px;display:grid;gap:8px}
#admin .adm-fleet-row{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-size:13px;padding-top:6px;border-top:1px solid var(--line)}
#admin .adm-fleet-row:first-of-type{border-top:0;padding-top:0}
#admin .adm-field{display:grid;gap:4px}
#admin .adm-field label{font-size:12px;font-weight:600;color:var(--mut)}
#admin .adm-field input,#admin .adm-field select,#admin .adm-field textarea{width:100%;padding:8px 10px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--tx);font:inherit;font-size:13.5px}
#admin .adm-field input:focus,#admin .adm-field select:focus,#admin .adm-field textarea:focus{outline:none;border-color:var(--blue);box-shadow:0 0 0 3px rgba(37,99,235,.12)}
#admin .adm-cat-thumb{width:54px;height:54px;object-fit:cover;border-radius:10px;border:1px solid var(--line);flex:none}
#admin .adm-cat-hidden{opacity:.7;background:#f8fafc}
#admin .adm-form-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(210px,100%),1fr))}
#admin .adm-banner{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;border-radius:12px;border:1px solid var(--line);background:var(--card);margin-bottom:14px;font-size:13.5px}
#admin .adm-banner.is-err{background:#fef2f2;border-color:#fecaca;color:#991b1b}
#admin .adm-gate-card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:34px 28px;max-width:460px;width:100%;text-align:center;box-shadow:0 8px 30px rgba(19,33,58,.05)}
#admin .adm-gate-card h1{font:400 30px Georgia,serif;margin:8px 0}
#admin .adm-gate-card p{color:var(--mut);margin:0 0 20px;font-size:14px}
#admin .adm-website-wrap .admin-list-wide{max-width:none}
#admin .adm-website-wrap .order-card{border-radius:14px;border:1px solid var(--line);box-shadow:none}
#admin .modal-backdrop{z-index:50}
@media(max-width:760px){
  #admin .adm-side{position:fixed;left:-244px;transition:left .2s ease;box-shadow:0 12px 40px rgba(15,23,42,.18)}
  #admin .adm-side.open{left:0}
  #admin .adm-backdrop.open{display:block}
  #admin .adm-menu{display:inline-flex;align-items:center;justify-content:center}
  #admin .adm-side button,#admin .adm-main .adm-btn,#admin .adm-pills button,#admin .adm-search,#admin .adm-select,#admin .adm-field input,#admin .adm-field select{min-height:44px;font-size:14px}
  #admin .adm-main{padding:12px;max-width:100%;overflow-x:clip}
  #admin .adm-main h1{font-size:26px}
  #admin .adm-hal .adm-big{font-size:36px}
  #admin .adm-mini{width:100%}
  #admin .adm-item-card,#admin .adm-card,#admin .adm-hal{max-width:100%;min-width:0;overflow-wrap:anywhere}
}
`;

function approvalLabel(status: PartnerApprovalStatus): string {
  return status === 'suspended' ? 'Blocked' : status.charAt(0).toUpperCase() + status.slice(1);
}

function formatDateMs(ms?: number): string {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

function formatShortDate(ms: number, includeYear = false): string {
  return new Date(ms).toLocaleDateString(
    'en-IN',
    includeYear ? { month: 'short', year: '2-digit' } : { month: 'short', day: 'numeric' }
  );
}

function toSlugDraft(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function getDispatchTimestampMs(d: DispatchRequestRecord): number | undefined {
  if (typeof d.createdAtMs === 'number' && Number.isFinite(d.createdAtMs) && d.createdAtMs > 0) {
    return d.createdAtMs;
  }
  if (d.bookingDate) {
    const parsed = Date.parse(d.bookingDate);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return undefined;
}

function buildSparkBins(timestamps: number[], bins = 12, windowDays = 180): number[] {
  const counts = Array<number>(bins).fill(0);
  const now = Date.now();
  const start = now - windowDays * DAY_MS;
  const span = windowDays * DAY_MS;
  for (const ts of timestamps) {
    if (ts < start || ts > now + DAY_MS) continue;
    const idx = Math.min(bins - 1, Math.max(0, Math.floor(((ts - start) / span) * bins)));
    counts[idx] += 1;
  }
  return counts;
}

function buildAreaSeries(total: number, timestamps: number[], range: RangeKey) {
  const days = RANGE_DAYS[range];
  const now = Date.now();
  const start = now - days * DAY_MS;
  const bins = Array<number>(12).fill(0);
  let inRange = 0;

  for (const ts of timestamps) {
    if (ts >= start && ts <= now + DAY_MS) {
      inRange += 1;
      const idx = Math.min(11, Math.max(0, Math.floor(((ts - start) / (days * DAY_MS)) * 12)));
      bins[idx] += 1;
    }
  }

  const base = Math.max(0, total - inRange);
  let running = base;
  const points: number[] = [base];
  for (let i = 0; i < 12; i++) {
    running += bins[i];
    points.push(running);
  }

  // Exact counts for the last 7 calendar months
  const nowDate = new Date(now);
  const months = Array<number>(7).fill(0);
  const monthLabels: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(nowDate.getFullYear(), nowDate.getMonth() - i, 1);
    monthLabels.push(d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }));
  }
  for (const ts of timestamps) {
    const dt = new Date(ts);
    const diff =
      (nowDate.getFullYear() - dt.getFullYear()) * 12 + (nowDate.getMonth() - dt.getMonth());
    if (diff >= 0 && diff < 7) {
      months[6 - diff] += 1;
    }
  }

  const labels = [0, 1, 2, 3, 4].map((k) =>
    formatShortDate(now - days * (1 - k / 4) * DAY_MS, range === '1Y')
  );

  return {
    points,
    inRange,
    months,
    monthLabels,
    labels,
  };
}

function buildHeatmapData(timestamps: number[]) {
  const days = 182;
  const counts = Array<number>(days).fill(0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayMs = today.getTime();

  for (const ts of timestamps) {
    const d = new Date(ts);
    d.setHours(0, 0, 0, 0);
    const diffDays = Math.round((todayMs - d.getTime()) / DAY_MS);
    if (diffDays >= 0 && diffDays < days) {
      counts[days - 1 - diffDays] += 1;
    }
  }

  const total = counts.reduce((a, b) => a + b, 0);
  const maxVal = Math.max(1, ...counts);

  let streak = 0;
  while (streak < days && counts[days - 1 - streak] > 0) streak += 1;

  let bestIdx = 0;
  for (let i = 1; i < days; i++) {
    if (counts[i] > counts[bestIdx]) bestIdx = i;
  }

  const weekdayTotals = Array<number>(7).fill(0);
  for (let k = 0; k < days; k++) {
    const dayDate = new Date(todayMs - (days - 1 - k) * DAY_MS);
    weekdayTotals[dayDate.getDay()] += counts[k];
  }
  const busiestDayIdx = weekdayTotals.indexOf(Math.max(...weekdayTotals));

  return {
    counts,
    total,
    maxVal,
    streak,
    bestCount: total > 0 ? counts[bestIdx] : null,
    bestDate:
      total > 0 ? formatShortDate(todayMs - (days - 1 - bestIdx) * DAY_MS) : 'No activity yet',
    busiestWeekday: total > 0 ? WEEKDAYS[busiestDayIdx] : '–',
    dateAt: (k: number) => formatShortDate(todayMs - (days - 1 - k) * DAY_MS),
  };
}

function SparkBars({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  return (
    <div className="adm-spark" aria-hidden="true">
      {values.map((v, idx) => (
        <i key={idx} style={{ height: `${Math.round((v / max) * 100)}%` }} />
      ))}
    </div>
  );
}

function VerticalDot({ vertical }: { vertical: VerticalId }) {
  const color = VERTICAL_BY_ID[vertical]?.color || '#64748b';
  return (
    <span className="adm-vdot" style={{ color }} aria-hidden="true">
      ●
    </span>
  );
}

function HalAreaChart({
  title,
  total,
  timestamps,
  range,
  onRangeChange,
  note,
  gradientId,
}: {
  title: string;
  total: number;
  timestamps: number[];
  range: RangeKey;
  onRangeChange: (next: RangeKey) => void;
  note?: string;
  gradientId: string;
}) {
  const series = useMemo(
    () => buildAreaSeries(total, timestamps, range),
    [total, timestamps, range]
  );
  const max = Math.max(1, total, ...series.points);
  const coords = series.points.map((v, k) => [k * 50, 150 - (v / max) * 105] as const);
  const linePath = coords
    .map((c, k) =>
      k === 0
        ? `M${c[0]},${c[1].toFixed(1)}`
        : `C${c[0] - 25},${coords[k - 1][1].toFixed(1)} ${c[0] - 25},${c[1].toFixed(1)} ${c[0]},${c[1].toFixed(1)}`
    )
    .join('');
  const areaPath = `${linePath}L600,160L0,160Z`;
  const endY = coords[12][1];
  const monthMax = Math.max(1, ...series.months);

  return (
    <div className="adm-hal">
      <div className="adm-top">
        <div>
          <b>{title}</b>
          <div className="adm-big">{total}</div>
          <span className="adm-pill">
            {series.inRange > 0 ? `↑ +${series.inRange} in ${range}` : `0 added in ${range}`}
          </span>
          {note && (
            <div>
              <small>{note}</small>
            </div>
          )}
        </div>
        <div>
          <div className="adm-pills" role="group" aria-label={`${title} range`}>
            {(['1W', '1M', '6M', '1Y'] as RangeKey[]).map((r) => (
              <button
                key={r}
                type="button"
                className={range === r ? 'adm-on' : undefined}
                onClick={() => onRangeChange(r)}
              >
                {r}
              </button>
            ))}
          </div>
          <div className="adm-mini">
            <small>Added per month</small>
            <div className="adm-spark">
              {series.months.map((v, idx) => (
                <i
                  key={idx}
                  title={`${series.monthLabels[idx]}: ${v}`}
                  style={{ height: `${Math.round((v / monthMax) * 100)}%` }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <svg className="adm-area" viewBox="0 0 640 185" role="img" aria-label={`${title} trend`}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c8ee55" stopOpacity="0.85" />
            <stop offset="1" stopColor="#c8ee55" stopOpacity="0.08" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#${gradientId})`} />
        <path d={linePath} fill="none" stroke="#33372a" strokeWidth="2" />
        <circle cx="600" cy={endY} r="7" fill="#111" stroke="#fff" strokeWidth="3" />
        <rect x="530" y={endY - 34} width="60" height="22" rx="6" fill="#111" />
        <text x="560" y={endY - 19} textAnchor="middle" style={{ fill: '#fff' }}>
          Today
        </text>
        {series.labels.map((lbl, k) => (
          <text
            key={k}
            x={k * 150}
            y="178"
            textAnchor={k === 0 ? 'start' : k === 4 ? 'end' : 'middle'}
          >
            {lbl}
          </text>
        ))}
      </svg>
    </div>
  );
}

function ActivityHeatmap({ title, timestamps }: { title: string; timestamps: number[] }) {
  const heat = useMemo(() => buildHeatmapData(timestamps), [timestamps]);
  return (
    <div className="adm-card" style={{ marginBottom: 14 }}>
      <b>{title} activity</b>
      <div>
        <small>Last 26 weeks, darker means more</small>
      </div>
      <div className="adm-heat">
        {heat.counts.map((v, k) => (
          <i
            key={k}
            title={`${heat.dateAt(k)}: ${v}`}
            style={{
              background:
                v > 0 ? `rgba(109,93,252,${(0.3 + (0.7 * v) / heat.maxVal).toFixed(2)})` : '#f1f3f6',
            }}
          />
        ))}
      </div>
      <p style={{ margin: '0 0 12px' }}>
        <b>{heat.total}</b> <small>in 6 months</small>
      </p>
      <div className="adm-grid" style={{ marginBottom: 0 }}>
        <div className="adm-card">
          <small>Current streak</small>
          <b className="n">{heat.streak}d</b>
          <small>days with activity</small>
        </div>
        <div className="adm-card">
          <small>Best day</small>
          <b className="n">{heat.bestCount !== null ? heat.bestCount : '–'}</b>
          <small>{heat.bestDate}</small>
        </div>
        <div className="adm-card">
          <small>Busiest weekday</small>
          <b className="n">{heat.busiestWeekday}</b>
          <small>by total</small>
        </div>
      </div>
    </div>
  );
}

export function AdminPage({
  language,
  active,
  uid,
  isAdmin,
  managedCategoryConfigs,
  allReviews,
  onSignInPrompt,
  onSignOut,
  onCatalogChanged,
  onToast,
}: AdminPageProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [range, setRange] = useState<RangeKey>('6M');
  const [serviceFilter, setServiceFilter] = useState<'all' | VerticalId>('all');
  const [selectedCatSlug, setSelectedCatSlug] = useState<string | null>(null);
  const [focusedPartnerId, setFocusedPartnerId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Core data sets
  const [providers, setProviders] = useState<ProviderListingRecord[]>([]);
  const [fleetListings, setFleetListings] = useState<PartnerFleetListingRecord[]>([]);
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [dispatches, setDispatches] = useState<DispatchRequestRecord[]>([]);
  const [tickets, setTickets] = useState<SupportMessageRecord[]>([]);
  const [localCatConfigs, setLocalCatConfigs] = useState<CategoryConfigRecord[]>(
    managedCategoryConfigs ?? []
  );
  const [localReviews, setLocalReviews] = useState<ReviewRecord[]>(allReviews ?? []);

  // Status sub-filters & search
  const [partnerFilter, setPartnerFilter] = useState<PartnerFilter>('all');
  const [partnerSearch, setPartnerSearch] = useState('');
  const [catSearch, setCatSearch] = useState('');
  const [bookingFilter, setBookingFilter] = useState<BookingFilter>('all');
  const [bookingSearch, setBookingSearch] = useState('');
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');
  const [reviewSearch, setReviewSearch] = useState('');
  const [complaintFilter, setComplaintFilter] = useState<ComplaintFilter>('all');
  const [complaintSearch, setComplaintSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<UserRoleFilter>('all');
  const [userSearch, setUserSearch] = useState('');

  // Inspections & edits
  const [proofsByUid, setProofsByUid] = useState<Record<string, ProviderPrivateIdProofRecord | null>>({});
  const [visibleProofUids, setVisibleProofUids] = useState<Record<string, boolean>>({});
  const [loadingProofUid, setLoadingProofUid] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  const [contactsByDispatchId, setContactsByDispatchId] = useState<
    Record<string, DispatchContactRecord | null>
  >({});
  const [loadingContactId, setLoadingContactId] = useState<string | null>(null);

  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});

  // Category editor
  const [catFormOpen, setCatFormOpen] = useState(false);
  const [catForm, setCatForm] = useState<CategoryFormState>(EMPTY_CATEGORY_FORM);
  const [catSaving, setCatSaving] = useState(false);

  // Confirmation dialog before any delete
  const [pendingDelete, setPendingDelete] = useState<PendingDeleteAction | null>(null);
  const [deletingConfirmed, setDeletingConfirmed] = useState(false);

  useEffect(() => {
    if (managedCategoryConfigs) {
      setLocalCatConfigs(managedCategoryConfigs);
    }
  }, [managedCategoryConfigs]);

  useEffect(() => {
    if (allReviews) {
      setLocalReviews(allReviews);
    }
  }, [allReviews]);

  useEffect(() => {
    if (!pendingDelete) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deletingConfirmed) {
        setPendingDelete(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingDelete, deletingConfirmed]);

  useEffect(() => {
    if (tab !== 'partners' || !focusedPartnerId) return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(`partner-card-${focusedPartnerId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [tab, focusedPartnerId, providers]);

  const openPartnerOnPartnersPage = useCallback((prov: ProviderListingRecord) => {
    setServiceFilter('all');
    setPartnerFilter('all');
    setPartnerSearch('');
    setSelectedCatSlug(null);
    setFocusedPartnerId(prov.id);
    setTab('partners');
    setMenuOpen(false);
  }, []);

  const loadAll = useCallback(async () => {
    if (!uid || !isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const [provs, fleets, usrList, dispList, supList, catList, revList] = await Promise.all([
        adminListAllProviders(),
        adminListAllPartnerFleetListings(),
        adminListUsers(),
        adminListAllDispatches(),
        adminListSupportTickets(),
        listCategoryConfigs(),
        listAllReviews(),
      ]);
      setProviders(provs);
      setFleetListings(fleets);
      setUsers(usrList);
      setDispatches(dispList);
      setTickets(supList);
      setLocalCatConfigs(catList);
      setLocalReviews(revList);
    } catch (err) {
      console.error('Admin load failed:', err);
      setError('Could not load admin data. Verify your account has admin access in Firestore.');
    } finally {
      setLoading(false);
    }
  }, [uid, isAdmin]);

  useEffect(() => {
    if (active && uid && isAdmin) {
      void loadAll();
    }
  }, [active, uid, isAdmin, loadAll]);

  const categoryConfigBySlug = useMemo(
    () => new Map(localCatConfigs.map((c) => [c.slug, c])),
    [localCatConfigs]
  );

  const mergedAllCategories = useMemo(
    () => buildMergedCategories(localCatConfigs, true),
    [localCatConfigs]
  );

  const mergedCategoryBySlug = useMemo(
    () => Object.fromEntries(mergedAllCategories.map((c) => [c.slug, c])),
    [mergedAllCategories]
  );

  const getVertical = useCallback(
    (categorySlug?: string, fallback?: VerticalId): VerticalId => {
      if (fallback && VERTICAL_BY_ID[fallback]) return fallback;
      if (categorySlug && mergedCategoryBySlug[categorySlug]?.vertical) {
        return mergedCategoryBySlug[categorySlug].vertical;
      }
      return 'home';
    },
    [mergedCategoryBySlug]
  );

  const pickedVerticals = useMemo(
    () =>
      serviceFilter === 'all'
        ? VERTICALS
        : VERTICALS.filter((v) => v.id === serviceFilter),
    [serviceFilter]
  );

  const fleetByOwner = useMemo(() => {
    const map: Record<string, PartnerFleetListingRecord[]> = {};
    for (const item of fleetListings) {
      if (!map[item.ownerId]) map[item.ownerId] = [];
      map[item.ownerId].push(item);
    }
    return map;
  }, [fleetListings]);

  const providersByCatSlug = useMemo(() => {
    const map: Record<string, ProviderListingRecord[]> = {};
    for (const p of providers) {
      if (!map[p.categorySlug]) map[p.categorySlug] = [];
      map[p.categorySlug].push(p);
    }
    return map;
  }, [providers]);

  const verticalStats = useMemo(() => {
    const out: Record<
      VerticalId,
      {
        categories: number;
        pending: number;
        approved: number;
        rejected: number;
        blocked: number;
        partners: number;
        partnerTs: number[];
        approvedTs: number[];
        bookings: number;
        inService: number;
        completed: number;
        bookingTs: number[];
        reviews: number;
        ratingSum: number;
        reviewTs: number[];
      }
    > = {
      home: { categories: 0, pending: 0, approved: 0, rejected: 0, blocked: 0, partners: 0, partnerTs: [], approvedTs: [], bookings: 0, inService: 0, completed: 0, bookingTs: [], reviews: 0, ratingSum: 0, reviewTs: [] },
      agriculture: { categories: 0, pending: 0, approved: 0, rejected: 0, blocked: 0, partners: 0, partnerTs: [], approvedTs: [], bookings: 0, inService: 0, completed: 0, bookingTs: [], reviews: 0, ratingSum: 0, reviewTs: [] },
      construction: { categories: 0, pending: 0, approved: 0, rejected: 0, blocked: 0, partners: 0, partnerTs: [], approvedTs: [], bookings: 0, inService: 0, completed: 0, bookingTs: [], reviews: 0, ratingSum: 0, reviewTs: [] },
      vehicles: { categories: 0, pending: 0, approved: 0, rejected: 0, blocked: 0, partners: 0, partnerTs: [], approvedTs: [], bookings: 0, inService: 0, completed: 0, bookingTs: [], reviews: 0, ratingSum: 0, reviewTs: [] },
    };

    for (const c of mergedAllCategories) {
      out[c.vertical].categories += 1;
    }
    for (const p of providers) {
      const v = getVertical(p.categorySlug, p.vertical);
      const st = out[v];
      st.partners += 1;
      if (p.createdAtMs) st.partnerTs.push(p.createdAtMs);
      if (p.approvalStatus === 'pending') st.pending += 1;
      else if (p.approvalStatus === 'approved') {
        st.approved += 1;
        if (p.createdAtMs) st.approvedTs.push(p.createdAtMs);
      } else if (p.approvalStatus === 'rejected') st.rejected += 1;
      else if (p.approvalStatus === 'suspended') st.blocked += 1;
    }
    for (const d of dispatches) {
      const v = getVertical(d.categorySlug);
      const st = out[v];
      st.bookings += 1;
      if (d.status === 'pending' || d.status === 'accepted') st.inService += 1;
      if (d.status === 'completed') st.completed += 1;
      const ts = getDispatchTimestampMs(d);
      if (ts) st.bookingTs.push(ts);
    }
    for (const r of localReviews) {
      const v = getVertical(r.categorySlug);
      const st = out[v];
      st.reviews += 1;
      st.ratingSum += r.rating;
      if (r.createdAtMs) st.reviewTs.push(r.createdAtMs);
    }
    return out;
  }, [mergedAllCategories, providers, dispatches, localReviews, getVertical]);

  const counts = useMemo(() => {
    const partnerUsers = users.filter((u) => u.role === 'partner').length;
    const adminUsers = users.filter((u) => u.role === 'admin').length;
    const openTickets = tickets.filter((tk) => tk.status === 'open').length;

    let totalPartners = 0;
    let pendingPartners = 0;
    let approvedPartners = 0;
    let blockedPartners = 0;
    let totalBookings = 0;
    let inServiceBookings = 0;
    let completedBookings = 0;
    let totalReviews = 0;
    let ratingSum = 0;
    const bookingTs: number[] = [];
    const partnerTs: number[] = [];
    const reviewTs: number[] = [];

    for (const v of pickedVerticals) {
      const st = verticalStats[v.id];
      totalPartners += st.partners;
      pendingPartners += st.pending;
      approvedPartners += st.approved;
      blockedPartners += st.blocked;
      totalBookings += st.bookings;
      inServiceBookings += st.inService;
      completedBookings += st.completed;
      totalReviews += st.reviews;
      ratingSum += st.ratingSum;
      bookingTs.push(...st.bookingTs);
      partnerTs.push(...st.partnerTs);
      reviewTs.push(...st.reviewTs);
    }

    const openTicketTs = tickets
      .filter((tk) => tk.status === 'open' && tk.createdAtMs)
      .map((tk) => tk.createdAtMs as number);

    return {
      totalUsers: users.length,
      partnerUsers,
      adminUsers,
      totalPartners,
      pendingPartners,
      approvedPartners,
      blockedPartners,
      totalBookings,
      inServiceBookings,
      completedBookings,
      totalReviews,
      avgRating: totalReviews > 0 ? (ratingSum / totalReviews).toFixed(1) : '–',
      openTickets,
      totalTickets: tickets.length,
      bookingTs,
      partnerTs,
      reviewTs,
      openTicketTs,
    };
  }, [users, tickets, pickedVerticals, verticalStats]);

  const serviceScopedProviders = useMemo(
    () =>
      providers.filter(
        (p) => serviceFilter === 'all' || getVertical(p.categorySlug, p.vertical) === serviceFilter
      ),
    [providers, serviceFilter, getVertical]
  );

  const visibleProviders = useMemo(() => {
    const q = partnerSearch.trim().toLowerCase();
    return serviceScopedProviders.filter((p) => {
      if (partnerFilter !== 'all' && p.approvalStatus !== partnerFilter) return false;
      if (!q) return true;
      return (
        p.businessName.toLowerCase().includes(q) ||
        p.serviceArea.toLowerCase().includes(q) ||
        p.phone.includes(q) ||
        p.servicePin.includes(q) ||
        p.categorySlug.toLowerCase().includes(q)
      );
    });
  }, [serviceScopedProviders, partnerFilter, partnerSearch]);

  const visibleCategories = useMemo(() => {
    const q = catSearch.trim().toLowerCase();
    return mergedAllCategories.filter((c) => {
      if (serviceFilter !== 'all' && c.vertical !== serviceFilter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.verticalLabel.toLowerCase().includes(q)
      );
    });
  }, [mergedAllCategories, serviceFilter, catSearch]);

  const serviceScopedDispatches = useMemo(
    () =>
      dispatches.filter(
        (d) => serviceFilter === 'all' || getVertical(d.categorySlug) === serviceFilter
      ),
    [dispatches, serviceFilter, getVertical]
  );

  const visibleDispatches = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return serviceScopedDispatches.filter((d) => {
      if (bookingFilter !== 'all' && d.status !== bookingFilter) return false;
      if (!q) return true;
      return (
        d.serviceName.toLowerCase().includes(q) ||
        d.areaLabel.toLowerCase().includes(q) ||
        (d.claimedByName || '').toLowerCase().includes(q) ||
        d.bookingDate.toLowerCase().includes(q) ||
        d.id.toLowerCase().includes(q) ||
        d.customerUid.toLowerCase().includes(q)
      );
    });
  }, [serviceScopedDispatches, bookingFilter, bookingSearch]);

  const serviceScopedReviews = useMemo(
    () =>
      localReviews.filter(
        (r) => serviceFilter === 'all' || getVertical(r.categorySlug) === serviceFilter
      ),
    [localReviews, serviceFilter, getVertical]
  );

  const visibleReviews = useMemo(() => {
    const q = reviewSearch.trim().toLowerCase();
    return serviceScopedReviews.filter((r) => {
      if (reviewFilter === '5' && r.rating !== 5) return false;
      if (reviewFilter === '4' && r.rating !== 4) return false;
      if (reviewFilter === '3' && r.rating !== 3) return false;
      if (reviewFilter === 'low' && r.rating > 2) return false;
      if (!q) return true;
      return (
        r.authorName.toLowerCase().includes(q) ||
        r.providerName.toLowerCase().includes(q) ||
        r.categorySlug.toLowerCase().includes(q) ||
        r.comment.toLowerCase().includes(q)
      );
    });
  }, [serviceScopedReviews, reviewFilter, reviewSearch]);

  const visibleTickets = useMemo(() => {
    const q = complaintSearch.trim().toLowerCase();
    return tickets.filter((tk) => {
      if (complaintFilter !== 'all' && tk.status !== complaintFilter) return false;
      if (!q) return true;
      return (
        tk.topic.toLowerCase().includes(q) ||
        tk.message.toLowerCase().includes(q) ||
        (tk.bookingRef || '').toLowerCase().includes(q) ||
        (tk.adminReply || '').toLowerCase().includes(q) ||
        tk.ownerId.toLowerCase().includes(q)
      );
    });
  }, [tickets, complaintFilter, complaintSearch]);

  const visibleUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.mobileNumber.includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [users, userRoleFilter, userSearch]);

  const selectTab = (next: AdminTab) => {
    setTab(next);
    setSelectedCatSlug(null);
    setMenuOpen(false);
  };

  const selectService = (next: 'all' | VerticalId) => {
    setServiceFilter(next);
    setSelectedCatSlug(null);
  };

  const getNavCount = (id: AdminTab): number | null => {
    if (id === 'partners') return providers.length;
    if (id === 'categories') return mergedAllCategories.length;
    if (id === 'bookings') return dispatches.length;
    if (id === 'reviews') return localReviews.length;
    if (id === 'complaints') return tickets.length;
    if (id === 'users') return users.length;
    return null;
  };

  // Confirmed deletion runner
  const executeConfirmedDelete = async () => {
    if (!pendingDelete) return;
    setDeletingConfirmed(true);
    try {
      await pendingDelete.onConfirm();
      setPendingDelete(null);
    } catch (err) {
      console.error('Delete failed:', err);
      onToast(err instanceof Error ? err.message : 'Delete operation failed.');
    } finally {
      setDeletingConfirmed(false);
    }
  };

  // Partner handlers
  const handleToggleProof = async (partnerUid: string) => {
    if (visibleProofUids[partnerUid]) {
      setVisibleProofUids((prev) => ({ ...prev, [partnerUid]: false }));
      return;
    }
    if (proofsByUid[partnerUid] !== undefined) {
      setVisibleProofUids((prev) => ({ ...prev, [partnerUid]: true }));
      return;
    }
    setLoadingProofUid(partnerUid);
    try {
      const proof = await adminGetPartnerIdProof(partnerUid);
      setProofsByUid((prev) => ({ ...prev, [partnerUid]: proof }));
      setVisibleProofUids((prev) => ({ ...prev, [partnerUid]: true }));
      if (!proof) onToast('No private ID proof uploaded by this partner yet.');
    } catch {
      onToast('Could not read private ID proof.');
    } finally {
      setLoadingProofUid(null);
    }
  };

  const handlePartnerDecision = async (
    prov: ProviderListingRecord,
    decision: PartnerApprovalStatus
  ) => {
    setBusyKey(`prov-${prov.id}`);
    try {
      const note = (reviewNotes[prov.id] ?? prov.reviewNote ?? '').trim();
      await adminDecidePartnerApplication(prov.id, decision, note);
      onToast(
        decision === 'suspended'
          ? `Partner "${prov.businessName}" has been blocked.`
          : `Partner "${prov.businessName}" marked ${decision}.`
      );
      await Promise.all([loadAll(), onCatalogChanged()]);
    } catch (err) {
      console.error('Decision error:', err);
      onToast(err instanceof Error ? err.message : 'Could not update partner status.');
    } finally {
      setBusyKey(null);
    }
  };

  const askDeletePartner = (prov: ProviderListingRecord) => {
    const extraCount = (fleetByOwner[prov.id] || []).length;
    setPendingDelete({
      title: 'Delete Partner & Profile?',
      message: `Are you sure you want to permanently delete "${prov.businessName}"${
        extraCount > 0 ? ` and ${extraCount} fleet listing(s)` : ''
      } along with their private ID proof? This action cannot be undone.`,
      confirmLabel: 'Delete Partner',
      onConfirm: async () => {
        await adminDeletePartner(prov.id);
        onToast(`Partner "${prov.businessName}" deleted.`);
        await Promise.all([loadAll(), onCatalogChanged()]);
      },
    });
  };

  const askDeleteFleetListing = (prov: ProviderListingRecord, item: PartnerFleetListingRecord) => {
    setPendingDelete({
      title: 'Delete Machine / Vehicle Listing?',
      message: `Remove "${item.title}" from ${prov.businessName}'s fleet? Customers will no longer see this listing.`,
      confirmLabel: 'Delete Listing',
      onConfirm: async () => {
        await adminDeleteFleetListing(item.id);
        onToast(`Listing "${item.title}" deleted.`);
        await Promise.all([loadAll(), onCatalogChanged()]);
      },
    });
  };

  // Category handlers
  const openCreateCategory = () => {
    setCatForm({
      ...EMPTY_CATEGORY_FORM,
      vertical: serviceFilter === 'all' ? 'home' : serviceFilter,
    });
    setCatFormOpen(true);
  };

  const openEditCategory = (slug: string) => {
    const cfg = categoryConfigBySlug.get(slug);
    const meta = mergedCategoryBySlug[slug] || BUILTIN_BY_SLUG.get(slug);
    if (!meta && !cfg) return;
    setCatForm({
      mode: 'edit',
      slug,
      vertical: cfg?.vertical || meta?.vertical || 'home',
      title: cfg?.title || meta?.title || slug,
      shortTitle: cfg?.shortTitle || meta?.shortTitle || meta?.title || slug,
      icon: cfg?.icon || meta?.icon || '🛠️',
      subtitle: cfg?.subtitle ?? meta?.subtitle ?? '',
      photo: cfg?.photo ?? meta?.photo ?? '',
      priceUnit: (cfg?.priceUnit || meta?.priceUnit || '/visit') as PriceUnit,
      basePrice: cfg?.basePrice || meta?.basePrice || 250,
      active: cfg ? cfg.active : true,
      isCustom: cfg ? cfg.isCustom : !BUILTIN_SLUGS.has(slug),
    });
    setCatFormOpen(true);
  };

  const handleCategoryPhotoUpload = async (file?: File | null) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setCatForm((prev) => ({ ...prev, photo: dataUrl }));
      onToast('Category image compressed and ready to save.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not process image.');
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatSaving(true);
    try {
      const slugToSave =
        catForm.mode === 'create'
          ? toSlugDraft(catForm.slug || catForm.title)
          : catForm.slug;
      await adminSaveCategoryConfig({
        slug: slugToSave,
        vertical: catForm.vertical,
        title: catForm.title,
        shortTitle: catForm.shortTitle || catForm.title,
        icon: catForm.icon || '🛠️',
        subtitle: catForm.subtitle,
        photo: catForm.photo,
        priceUnit: catForm.priceUnit,
        basePrice: catForm.basePrice,
        active: catForm.active,
        isCustom: catForm.mode === 'create' ? !BUILTIN_SLUGS.has(slugToSave) : catForm.isCustom,
      });
      setCatFormOpen(false);
      onToast(`Category "${catForm.title.trim()}" saved.`);
      await Promise.all([loadAll(), onCatalogChanged()]);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save category.');
    } finally {
      setCatSaving(false);
    }
  };

  const handleToggleCategoryActive = async (slug: string, nextActive: boolean) => {
    const cfg = categoryConfigBySlug.get(slug);
    const meta = mergedCategoryBySlug[slug];
    if (!meta && !cfg) return;
    setBusyKey(`cat-${slug}`);
    try {
      await adminSaveCategoryConfig({
        slug,
        vertical: cfg?.vertical || meta?.vertical || 'home',
        title: cfg?.title || meta?.title || slug,
        shortTitle: cfg?.shortTitle || meta?.shortTitle || cfg?.title || meta?.title || slug,
        icon: cfg?.icon || meta?.icon || '🛠️',
        subtitle: cfg?.subtitle ?? meta?.subtitle ?? '',
        photo: cfg?.photo ?? meta?.photo ?? '',
        priceUnit: (cfg?.priceUnit || meta?.priceUnit || '/visit') as PriceUnit,
        basePrice: cfg?.basePrice || meta?.basePrice || 250,
        active: nextActive,
        isCustom: cfg ? cfg.isCustom : !BUILTIN_SLUGS.has(slug),
      });
      onToast(nextActive ? 'Category restored to marketplace.' : 'Category disabled.');
      await Promise.all([loadAll(), onCatalogChanged()]);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update category.');
    } finally {
      setBusyKey(null);
    }
  };

  const askDeleteCategory = (slug: string) => {
    const cfg = categoryConfigBySlug.get(slug);
    const meta = mergedCategoryBySlug[slug];
    const isBuiltIn = BUILTIN_SLUGS.has(slug);
    const title = cfg?.title || meta?.title || slug;
    const targetRecord: CategoryConfigRecord = cfg || {
      slug,
      vertical: meta?.vertical || 'home',
      title,
      shortTitle: meta?.shortTitle || title,
      icon: meta?.icon || '🛠️',
      subtitle: meta?.subtitle || '',
      photo: meta?.photo || '',
      priceUnit: (meta?.priceUnit || '/visit') as PriceUnit,
      basePrice: meta?.basePrice || 250,
      active: true,
      isCustom: !isBuiltIn,
    };

    setPendingDelete({
      title: isBuiltIn ? 'Remove Built-in Category from Catalog?' : 'Delete Custom Category?',
      message: isBuiltIn
        ? `Hide built-in category "${title}" from customers and partner registration? You can restore it anytime from this tab.`
        : `Permanently delete custom category "${title}"? This action cannot be undone.`,
      confirmLabel: isBuiltIn ? 'Confirm Remove' : 'Delete Category',
      onConfirm: async () => {
        await adminDeleteCategoryConfig(targetRecord, isBuiltIn);
        if (selectedCatSlug === slug) setSelectedCatSlug(null);
        onToast(isBuiltIn ? `"${title}" hidden from marketplace.` : `"${title}" deleted.`);
        await Promise.all([loadAll(), onCatalogChanged()]);
      },
    });
  };

  // Booking handlers
  const handleToggleDispatchContact = async (dispatchId: string) => {
    if (contactsByDispatchId[dispatchId] !== undefined) {
      setContactsByDispatchId((prev) => {
        const copy = { ...prev };
        delete copy[dispatchId];
        return copy;
      });
      return;
    }
    setLoadingContactId(dispatchId);
    try {
      const contact = await getDispatchContact(dispatchId);
      setContactsByDispatchId((prev) => ({ ...prev, [dispatchId]: contact }));
      if (!contact) onToast('No contact record found for this booking.');
    } catch {
      onToast('Could not load customer contact details.');
    } finally {
      setLoadingContactId(null);
    }
  };

  const handleDispatchStatusChange = async (
    d: DispatchRequestRecord,
    nextStatus: BookingStatus
  ) => {
    if (d.status === nextStatus) return;
    setBusyKey(`disp-${d.id}`);
    try {
      await adminUpdateDispatchStatusAtomic(d, nextStatus);
      onToast(`Booking status updated to ${nextStatus}.`);
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update booking status.');
    } finally {
      setBusyKey(null);
    }
  };

  const askDeleteDispatch = (d: DispatchRequestRecord) => {
    setPendingDelete({
      title: 'Delete Booking Record?',
      message: `Permanently delete booking "${d.serviceName}" (${d.bookingDate} · ${formatInr(
        d.totalPrice
      )}) from dispatches, customer orders, contacts, and slot locks?`,
      confirmLabel: 'Delete Booking',
      onConfirm: async () => {
        await adminDeleteDispatchAtomic(d);
        onToast('Booking deleted.');
        await loadAll();
      },
    });
  };

  // Review handlers
  const askDeleteReview = (rev: ReviewRecord) => {
    setPendingDelete({
      title: 'Delete Customer Review?',
      message: `Permanently remove ${rev.authorName}'s ${rev.rating}-star review for "${rev.providerName}"?`,
      confirmLabel: 'Delete Review',
      onConfirm: async () => {
        await adminDeleteReview(rev.id);
        onToast('Review deleted.');
        await Promise.all([loadAll(), onCatalogChanged()]);
      },
    });
  };

  // Complaint / Support handlers
  const handleReplyTicket = async (
    tk: SupportMessageRecord,
    nextStatus: 'open' | 'replied' | 'closed'
  ) => {
    const replyText = (ticketReplies[tk.id] ?? tk.adminReply ?? '').trim();
    if (nextStatus === 'replied' && replyText.length < 2) {
      onToast('Write a short reply before sending.');
      return;
    }
    setBusyKey(`sup-${tk.id}`);
    try {
      await adminReplySupportTicket(tk.ownerId, tk.id, nextStatus, replyText);
      setTickets((prev) =>
        prev.map((item) =>
          item.id === tk.id ? { ...item, status: nextStatus, adminReply: replyText } : item
        )
      );
      onToast(
        nextStatus === 'closed'
          ? 'Complaint marked closed.'
          : nextStatus === 'open'
          ? 'Complaint reopened.'
          : 'Reply sent to customer.'
      );
    } catch {
      onToast('Could not update complaint.');
    } finally {
      setBusyKey(null);
    }
  };

  const askDeleteTicket = (tk: SupportMessageRecord) => {
    setPendingDelete({
      title: 'Delete Complaint / Support Ticket?',
      message: `Permanently delete this "${tk.topic}" complaint submitted by user ${tk.ownerId.slice(
        0,
        8
      )}…? This action cannot be undone.`,
      confirmLabel: 'Delete Complaint',
      onConfirm: async () => {
        await adminDeleteSupportTicket(tk.ownerId, tk.id);
        setTickets((prev) => prev.filter((item) => item.id !== tk.id));
        onToast('Complaint deleted.');
      },
    });
  };

  // User role handler
  const handleRoleChange = async (target: AdminUserSummary, nextRole: UserRole) => {
    if (!uid || target.role === nextRole) return;
    setBusyKey(`role-${target.uid}`);
    try {
      await adminSetUserRole(uid, target, nextRole);
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, role: nextRole } : u))
      );
      onToast(`${target.displayName} role updated to ${nextRole}.`);
    } catch (err) {
      console.error('Role update error:', err);
      onToast(err instanceof Error ? err.message : 'Could not update user role.');
    } finally {
      setBusyKey(null);
    }
  };

  if (!uid) {
    return (
      <section id="admin" className={`page adm-gate${active ? ' active' : ''}`}>
        <style>{ADMIN_SCOPED_CSS}</style>
        <div className="adm-gate-card">
          <small>{t(language, 'adminEyebrow')}</small>
          <h1>{t(language, 'adminSignInTitle')}</h1>
          <p>{t(language, 'adminSignInSub')}</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onSignInPrompt}
          >
            {t(language, 'signInGoogle')}
          </button>
        </div>
      </section>
    );
  }

  if (!isAdmin) {
    return (
      <section id="admin" className={`page adm-gate${active ? ' active' : ''}`}>
        <style>{ADMIN_SCOPED_CSS}</style>
        <div className="adm-gate-card">
          <small>{t(language, 'adminEyebrow')}</small>
          <h1>{t(language, 'adminRestrictedTitle')}</h1>
          <p>{t(language, 'adminRestrictedNote')}</p>
          <button
            type="button"
            className="btn btn-primary"
            style={{ background: '#dc2626', borderColor: '#dc2626' }}
            onClick={onSignOut}
          >
            Log out
          </button>
        </div>
      </section>
    );
  }

  const showVerticalFilters =
    tab === 'overview' ||
    tab === 'partners' ||
    tab === 'categories' ||
    tab === 'bookings' ||
    tab === 'reviews';

  const selectedCategory = selectedCatSlug ? mergedCategoryBySlug[selectedCatSlug] : null;
  const selectedCategoryProviders = selectedCatSlug
    ? providersByCatSlug[selectedCatSlug] || []
    : [];

  return (
    <section id="admin" className={`page${active ? ' active' : ''}`}>
      <style>{ADMIN_SCOPED_CSS}</style>

      <div
        className={`adm-backdrop${menuOpen ? ' open' : ''}`}
        onClick={() => setMenuOpen(false)}
      />

      <aside className={`adm-side${menuOpen ? ' open' : ''}`} aria-label="Admin navigation">
        <h2>SahaayFix</h2>
        {NAV_GROUPS.map((group) => (
          <React.Fragment key={group.heading || 'top'}>
            {group.heading && <h3>{group.heading}</h3>}
            {group.items.map((item) => {
              const cnt = getNavCount(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  className={tab === item.id ? 'adm-on' : undefined}
                  onClick={() => selectTab(item.id)}
                >
                  <span>{item.label}</span>
                  {cnt !== null && <span className="adm-cnt">{cnt}</span>}
                </button>
              );
            })}
          </React.Fragment>
        ))}

        <h3>Account</h3>
        <button type="button" disabled={loading} onClick={() => void loadAll()}>
          <span>{loading ? t(language, 'syncing') : 'Refresh'}</span>
        </button>
        <button type="button" className="adm-logout" onClick={onSignOut}>
          <span>Log out</span>
        </button>
      </aside>

      <div className="adm-main">
        <div className="adm-row">
          <button
            type="button"
            className="adm-btn adm-menu"
            aria-label="Open menu"
            onClick={() => setMenuOpen((o) => !o)}
          >
            ☰
          </button>
          <h1>{TAB_TITLES[tab]}</h1>
        </div>

        {showVerticalFilters && (
          <div className="adm-row" role="group" aria-label="Service filters">
            <button
              type="button"
              className={`adm-btn${serviceFilter === 'all' ? ' adm-on' : ''}`}
              onClick={() => selectService('all')}
            >
              All services
            </button>
            {VERTICALS.map((v) => (
              <button
                key={v.id}
                type="button"
                className={`adm-btn${serviceFilter === v.id ? ' adm-on' : ''}`}
                onClick={() => selectService(v.id)}
              >
                <span className="adm-vdot" style={{ color: serviceFilter === v.id ? '#fff' : v.color }}>
                  ●
                </span>
                {v.label}
              </button>
            ))}
          </div>
        )}

        {tab === 'partners' && (
          <div className="adm-row" role="group" aria-label="Partner status filter">
            {(
              [
                ['all', 'All'],
                ['pending', 'Pending'],
                ['approved', 'Approved'],
                ['rejected', 'Rejected'],
                ['suspended', 'Blocked'],
              ] as Array<[PartnerFilter, string]>
            ).map(([key, label]) => {
              const count =
                key === 'all'
                  ? serviceScopedProviders.length
                  : serviceScopedProviders.filter((p) => p.approvalStatus === key).length;
              return (
                <button
                  key={key}
                  type="button"
                  className={`adm-btn${partnerFilter === key ? ' adm-on' : ''}`}
                  onClick={() => {
                    setPartnerFilter(key);
                    setFocusedPartnerId(null);
                  }}
                >
                  {label} ({count})
                </button>
              );
            })}
          </div>
        )}

        {tab === 'bookings' && (
          <div className="adm-row" role="group" aria-label="Booking status filter">
            {(
              [
                ['all', 'All'],
                ['pending', 'Pending'],
                ['accepted', 'Accepted'],
                ['completed', 'Completed'],
                ['cancelled', 'Cancelled'],
              ] as Array<[BookingFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`adm-btn${bookingFilter === key ? ' adm-on' : ''}`}
                onClick={() => setBookingFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {tab === 'reviews' && (
          <div className="adm-row" role="group" aria-label="Rating filter">
            {(
              [
                ['all', 'All'],
                ['5', '5 ★'],
                ['4', '4 ★'],
                ['3', '3 ★'],
                ['low', '1–2 ★'],
              ] as Array<[ReviewFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`adm-btn${reviewFilter === key ? ' adm-on' : ''}`}
                onClick={() => setReviewFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {tab === 'complaints' && (
          <div className="adm-row" role="group" aria-label="Complaint status filter">
            {(
              [
                ['all', 'All'],
                ['open', 'Open'],
                ['replied', 'Replied'],
                ['closed', 'Closed'],
              ] as Array<[ComplaintFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`adm-btn${complaintFilter === key ? ' adm-on' : ''}`}
                onClick={() => setComplaintFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {loading && (
          <div className="adm-banner" role="status">
            <span>{t(language, 'loading')}</span>
          </div>
        )}

        {error && (
          <div className="adm-banner is-err" role="alert">
            <span>{error}</span>
            <button type="button" className="adm-btn" onClick={() => void loadAll()}>
              {t(language, 'retry')}
            </button>
          </div>
        )}

        {/* OVERVIEW */}
        {tab === 'overview' && (
          <>
            <div className="adm-grid">
              <div className="adm-card">
                <small>Total users</small>
                <b className="n">{counts.totalUsers}</b>
                <small>
                  {counts.partnerUsers} partners, {counts.adminUsers} admin
                </small>
              </div>
              <div className="adm-card">
                <small>Total partners</small>
                <b className="n">{counts.totalPartners}</b>
                <small>{counts.pendingPartners} pending</small>
                <SparkBars values={buildSparkBins(counts.partnerTs)} />
              </div>
              <div className="adm-card">
                <small>Total bookings</small>
                <b className="n">{counts.totalBookings}</b>
                <small>{counts.completedBookings} completed</small>
                <SparkBars values={buildSparkBins(counts.bookingTs)} />
              </div>
              <div className="adm-card">
                <small>In service now</small>
                <b className="n">{counts.inServiceBookings}</b>
                <small>Active bookings</small>
              </div>
              <div className="adm-card">
                <small>Customer reviews</small>
                <b className="n">{counts.totalReviews}</b>
                <small>Average ★ {counts.avgRating}</small>
                <SparkBars values={buildSparkBins(counts.reviewTs)} />
              </div>
              <div className="adm-card">
                <small>Open complaints</small>
                <b className="n">{counts.openTickets}</b>
                <small>{counts.totalTickets} total tickets</small>
                <SparkBars values={buildSparkBins(counts.openTicketTs)} />
              </div>
            </div>

            <div className="adm-grid">
              {VERTICALS.map((v) => {
                const st = verticalStats[v.id];
                const avg = st.reviews > 0 ? `★ ${(st.ratingSum / st.reviews).toFixed(1)}` : '–';
                return (
                  <button
                    key={v.id}
                    type="button"
                    className="adm-svc"
                    style={{ '--c': v.color } as React.CSSProperties}
                    onClick={() => selectService(serviceFilter === v.id ? 'all' : v.id)}
                  >
                    <b>{v.label}</b>
                    <dl>
                      <dt>Services</dt>
                      <dd>{st.categories}</dd>
                      <dt>Partners</dt>
                      <dd>{st.partners}</dd>
                      <dt>Pending approval</dt>
                      <dd>{st.pending}</dd>
                      <dt>Bookings</dt>
                      <dd>{st.bookings}</dd>
                      <dt>In service</dt>
                      <dd>{st.inService}</dd>
                      <dt>Reviews</dt>
                      <dd>{st.reviews}</dd>
                      <dt>Rating</dt>
                      <dd>{avg}</dd>
                    </dl>
                  </button>
                );
              })}
            </div>

            <HalAreaChart
              title="Total bookings"
              total={counts.totalBookings}
              timestamps={counts.bookingTs}
              range={range}
              onRangeChange={setRange}
              gradientId="lime-ov-bookings"
            />

            <div className="adm-grid adm-two">
              {pickedVerticals.map((v) => {
                const st = verticalStats[v.id];
                return (
                  <HalAreaChart
                    key={v.id}
                    title={`${v.label}: active partners`}
                    total={st.approved}
                    timestamps={st.approvedTs}
                    range={range}
                    onRangeChange={setRange}
                    note={`Pending: ${st.pending}   Blocked: ${st.blocked}`}
                    gradientId={`lime-ov-p-${v.id}`}
                  />
                );
              })}
            </div>

            <HalAreaChart
              title="Open complaints"
              total={counts.openTickets}
              timestamps={counts.openTicketTs}
              range={range}
              onRangeChange={setRange}
              gradientId="lime-ov-complaints"
            />

            <div className="adm-card adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Service</th>
                    <th>Partners</th>
                    <th>Bookings</th>
                    <th>In service</th>
                    <th>Completed</th>
                    <th>Reviews</th>
                    <th>Rating</th>
                  </tr>
                </thead>
                <tbody>
                  {pickedVerticals.map((v) => {
                    const st = verticalStats[v.id];
                    const avg = st.reviews > 0 ? `★ ${(st.ratingSum / st.reviews).toFixed(1)}` : '–';
                    return (
                      <tr key={v.id}>
                        <td>
                          <VerticalDot vertical={v.id} />
                          {v.label}
                        </td>
                        <td>{st.partners}</td>
                        <td>{st.bookings}</td>
                        <td>{st.inService}</td>
                        <td>{st.completed}</td>
                        <td>{st.reviews}</td>
                        <td>{avg}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* PARTNERS */}
        {tab === 'partners' && (
          <>
            <div className="adm-row">
              <input
                type="search"
                className="adm-search"
                placeholder="Search partner name, area, PIN, phone or category..."
                value={partnerSearch}
                onChange={(e) => setPartnerSearch(e.target.value)}
              />
            </div>

            {pickedVerticals.map((v) => {
              const rows = visibleProviders.filter(
                (p) => getVertical(p.categorySlug, p.vertical) === v.id
              );
              return (
                <React.Fragment key={v.id}>
                  <p className="adm-row" style={{ marginTop: 6 }}>
                    <b style={{ fontSize: 17 }}>
                      <VerticalDot vertical={v.id} />
                      {v.label}
                    </b>
                    <small>{rows.length} partners</small>
                  </p>
                  {rows.length === 0 ? (
                    <div className="adm-card" style={{ marginBottom: 14 }}>
                      <small>No partners match this filter yet.</small>
                    </div>
                  ) : (
                    <>
                      <div style={{ display: 'grid', gap: 12, marginBottom: 16 }}>
                        {rows.map((prov) => {
                          const cat = mergedCategoryBySlug[prov.categorySlug];
                          const proof = proofsByUid[prov.id];
                          const showProof = Boolean(visibleProofUids[prov.id]);
                          const partnerFleet = fleetByOwner[prov.id] || [];
                          const busy = busyKey === `prov-${prov.id}`;
                          const isFocused = focusedPartnerId === prov.id;
                          return (
                            <article
                              id={`partner-card-${prov.id}`}
                              className={`adm-item-card${isFocused ? ' is-focused' : ''}`}
                              key={prov.id}
                            >
                              <div className="adm-item-head">
                                <div>
                                  <div className="adm-actions" style={{ gap: 6 }}>
                                    <span className="adm-badge adm-badge-neutral">
                                      {cat?.title || prov.categorySlug}
                                    </span>
                                    <span className={`adm-badge adm-badge-${prov.approvalStatus}`}>
                                      {approvalLabel(prov.approvalStatus)}
                                    </span>
                                    {prov.idProofVerified && (
                                      <span className="adm-badge adm-badge-approved">
                                        ID Verified
                                      </span>
                                    )}
                                    <span className="adm-badge adm-badge-neutral">
                                      {prov.available ? '● Online' : '○ Offline'}
                                    </span>
                                  </div>
                                  <h4>{prov.businessName}</h4>
                                </div>
                                <strong style={{ fontSize: 16 }}>
                                  {formatInr(prov.price)}
                                  {prov.priceUnit}
                                </strong>
                              </div>

                              <div className="adm-meta-line">
                                <div>
                                  {prov.serviceArea} ({prov.servicePin}) · {prov.serviceRadiusKm} km
                                  radius · +91 {prov.phone}
                                </div>
                                <div>
                                  {prov.experience} · {prov.availabilityText} · Operator/Driver:{' '}
                                  {prov.operatorOption === 'included'
                                    ? 'Included'
                                    : prov.operatorOption === 'not_included'
                                    ? 'Not included'
                                    : `Optional (+${formatInr(prov.operatorFee || 0)})`}
                                </div>
                                {prov.about && <div style={{ color: 'var(--tx)' }}>{prov.about}</div>}
                              </div>

                              {prov.photos.length > 0 && (
                                <div className="adm-photos">
                                  {prov.photos.map((src, idx) => (
                                    <img
                                      key={`${prov.id}-p-${idx}`}
                                      src={src}
                                      alt={prov.businessName}
                                    />
                                  ))}
                                </div>
                              )}

                              <div className="adm-proof-box">
                                <div
                                  className="adm-actions"
                                  style={{ justifyContent: 'space-between' }}
                                >
                                  <strong style={{ fontSize: 13 }}>Private ID Proof</strong>
                                  <button
                                    type="button"
                                    className="adm-btn"
                                    disabled={loadingProofUid === prov.id}
                                    onClick={() => void handleToggleProof(prov.id)}
                                  >
                                    {loadingProofUid === prov.id
                                      ? 'Loading ID proof…'
                                      : showProof
                                      ? 'Hide ID Proof'
                                      : 'View ID Proof'}
                                  </button>
                                </div>
                                {showProof && proof && (
                                  <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
                                    <img src={proof.idProofDataUrl} alt="Partner ID proof" />
                                    <small>
                                      <b>{proof.idType}</b> · Last 4: ••••{proof.idLast4} · Status:{' '}
                                      {proof.status}
                                    </small>
                                  </div>
                                )}
                                {showProof && proof === null && (
                                  <div style={{ marginTop: 8 }}>
                                    <small>No private ID proof uploaded by this partner yet.</small>
                                  </div>
                                )}
                              </div>

                              {partnerFleet.length > 0 && (
                                <div className="adm-fleet">
                                  <small style={{ fontWeight: 700, textTransform: 'uppercase' }}>
                                    Extra Fleet Listings ({partnerFleet.length})
                                  </small>
                                  {partnerFleet.map((item) => (
                                    <div className="adm-fleet-row" key={item.id}>
                                      <span>
                                        <b>{item.title}</b> ·{' '}
                                        {mergedCategoryBySlug[item.categorySlug]?.title ||
                                          item.categorySlug}{' '}
                                        · <b>{formatInr(item.price)}</b>
                                        {item.priceUnit} · {item.available ? 'Online' : 'Offline'}
                                      </span>
                                      <button
                                        type="button"
                                        className="adm-btn adm-btn-danger"
                                        onClick={() => askDeleteFleetListing(prov, item)}
                                      >
                                        Delete Item
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}

                              <div className="adm-field">
                                <label htmlFor={`note-${prov.id}`}>
                                  Admin review note (reason for reject/block, optional)
                                </label>
                                <input
                                  id={`note-${prov.id}`}
                                  maxLength={300}
                                  placeholder="e.g. ID verified cleanly, or reason for rejection/block"
                                  value={reviewNotes[prov.id] ?? prov.reviewNote ?? ''}
                                  onChange={(e) =>
                                    setReviewNotes((prev) => ({
                                      ...prev,
                                      [prov.id]: e.target.value,
                                    }))
                                  }
                                />
                              </div>

                              <div className="adm-actions">
                                {prov.approvalStatus !== 'approved' && (
                                  <button
                                    type="button"
                                    className="adm-btn adm-btn-green"
                                    disabled={busy}
                                    onClick={() => void handlePartnerDecision(prov, 'approved')}
                                  >
                                    {busy
                                      ? t(language, 'saving')
                                      : prov.approvalStatus === 'suspended'
                                      ? 'Unblock'
                                      : 'Approve'}
                                  </button>
                                )}
                                {prov.approvalStatus !== 'rejected' && (
                                  <button
                                    type="button"
                                    className="adm-btn"
                                    disabled={busy}
                                    onClick={() => void handlePartnerDecision(prov, 'rejected')}
                                  >
                                    Reject
                                  </button>
                                )}
                                {prov.approvalStatus !== 'suspended' && (
                                  <button
                                    type="button"
                                    className="adm-btn"
                                    disabled={busy}
                                    onClick={() => void handlePartnerDecision(prov, 'suspended')}
                                  >
                                    Block
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="adm-btn adm-btn-danger"
                                  disabled={busy}
                                  onClick={() => askDeletePartner(prov)}
                                >
                                  Delete Partner
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>

                      <div className="adm-scroll">
                        <div className="adm-card adm-table-wrap">
                          <table className="adm-table">
                            <thead>
                              <tr>
                                <th>Partner ID</th>
                                <th>Partner name</th>
                                <th>Area / PIN</th>
                                <th>Mobile number</th>
                                <th>Service</th>
                                <th>Status</th>
                                <th>Action</th>
                              </tr>
                            </thead>
                            <tbody>
                              {rows.map((prov) => (
                                <tr key={prov.id}>
                                  <td>
                                    <code style={{ fontSize: 12 }}>{prov.id.slice(0, 10)}</code>
                                  </td>
                                  <td>{prov.businessName}</td>
                                  <td>
                                    {prov.serviceArea} ({prov.servicePin})
                                  </td>
                                  <td>+91 {prov.phone}</td>
                                  <td>
                                    {mergedCategoryBySlug[prov.categorySlug]?.title ||
                                      prov.categorySlug}
                                  </td>
                                  <td>
                                    <span className={`adm-badge adm-badge-${prov.approvalStatus}`}>
                                      {approvalLabel(prov.approvalStatus)}
                                    </span>
                                  </td>
                                  <td>
                                    <button
                                      type="button"
                                      className="adm-btn"
                                      style={{ padding: '4px 9px', fontSize: 12.5 }}
                                      onClick={() => openPartnerOnPartnersPage(prov)}
                                    >
                                      Manage
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </>
                  )}
                </React.Fragment>
              );
            })}

            <div className="adm-grid adm-two" style={{ marginTop: 18 }}>
              {pickedVerticals.map((v) => {
                const st = verticalStats[v.id];
                return (
                  <HalAreaChart
                    key={v.id}
                    title={`${v.label}: active partners`}
                    total={st.approved}
                    timestamps={st.approvedTs}
                    range={range}
                    onRangeChange={setRange}
                    note={`Pending: ${st.pending}   Blocked: ${st.blocked}`}
                    gradientId={`lime-p-${v.id}`}
                  />
                );
              })}
            </div>

            <HalAreaChart
              title="Total partners"
              total={visibleProviders.length}
              timestamps={visibleProviders
                .map((p) => p.createdAtMs)
                .filter((ms): ms is number => Boolean(ms))}
              range={range}
              onRangeChange={setRange}
              gradientId="lime-partners-total"
            />

            <ActivityHeatmap
              title="Partners"
              timestamps={visibleProviders
                .map((p) => p.createdAtMs)
                .filter((ms): ms is number => Boolean(ms))}
            />
          </>
        )}

        {/* CATEGORIES */}
        {tab === 'categories' && (
          <>
            <div className="adm-row" style={{ justifyContent: 'space-between' }}>
              <input
                type="search"
                className="adm-search"
                placeholder="Search category name, slug or description..."
                value={catSearch}
                onChange={(e) => setCatSearch(e.target.value)}
              />
              <button
                type="button"
                className="adm-btn adm-on"
                onClick={openCreateCategory}
              >
                + Add Category
              </button>
            </div>

            {catFormOpen && (
              <form
                className="adm-card"
                style={{ marginBottom: 14, display: 'grid', gap: 12 }}
                onSubmit={(e) => void handleSaveCategory(e)}
              >
                <div className="adm-item-head">
                  <b style={{ fontSize: 16 }}>
                    {catForm.mode === 'create'
                      ? 'Add New Category'
                      : `Edit Category: ${catForm.title}`}
                  </b>
                  <button
                    type="button"
                    className="adm-btn"
                    onClick={() => setCatFormOpen(false)}
                  >
                    Cancel
                  </button>
                </div>

                <div className="adm-form-grid">
                  <div className="adm-field">
                    <label htmlFor="cat-title">Category Title</label>
                    <input
                      id="cat-title"
                      required
                      maxLength={80}
                      placeholder="e.g. Solar Pump Repair"
                      value={catForm.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCatForm((prev) => ({
                          ...prev,
                          title: val,
                          slug:
                            prev.mode === 'create' &&
                            (prev.slug === '' || prev.slug === toSlugDraft(prev.title))
                              ? toSlugDraft(val)
                              : prev.slug,
                        }));
                      }}
                    />
                  </div>
                  <div className="adm-field">
                    <label htmlFor="cat-slug">Slug ID (URL key)</label>
                    <input
                      id="cat-slug"
                      required
                      maxLength={60}
                      disabled={catForm.mode === 'edit'}
                      placeholder="e.g. solar-pump-repair"
                      value={catForm.slug}
                      onChange={(e) =>
                        setCatForm((prev) => ({ ...prev, slug: toSlugDraft(e.target.value) }))
                      }
                    />
                  </div>
                  <div className="adm-field">
                    <label htmlFor="cat-short">Short Title</label>
                    <input
                      id="cat-short"
                      maxLength={40}
                      placeholder="Short badge label"
                      value={catForm.shortTitle}
                      onChange={(e) =>
                        setCatForm((prev) => ({ ...prev, shortTitle: e.target.value }))
                      }
                    />
                  </div>
                  <div className="adm-field">
                    <label htmlFor="cat-vertical">Marketplace Vertical</label>
                    <select
                      id="cat-vertical"
                      value={catForm.vertical}
                      onChange={(e) =>
                        setCatForm((prev) => ({
                          ...prev,
                          vertical: e.target.value as VerticalId,
                        }))
                      }
                    >
                      <option value="home">Home Services</option>
                      <option value="agriculture">Agriculture</option>
                      <option value="construction">Construction</option>
                      <option value="vehicles">Vehicles &amp; Drivers</option>
                    </select>
                  </div>
                  <div className="adm-field">
                    <label htmlFor="cat-price">Starting Price (₹)</label>
                    <input
                      id="cat-price"
                      type="number"
                      min={1}
                      max={500000}
                      required
                      value={catForm.basePrice}
                      onChange={(e) =>
                        setCatForm((prev) => ({
                          ...prev,
                          basePrice: Math.max(1, Number(e.target.value) || 1),
                        }))
                      }
                    />
                  </div>
                  <div className="adm-field">
                    <label htmlFor="cat-unit">Price Unit</label>
                    <select
                      id="cat-unit"
                      value={catForm.priceUnit}
                      onChange={(e) =>
                        setCatForm((prev) => ({
                          ...prev,
                          priceUnit: e.target.value as PriceUnit,
                        }))
                      }
                    >
                      {PRICE_UNITS.map((unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="adm-field">
                    <label htmlFor="cat-icon">Icon / Emoji</label>
                    <input
                      id="cat-icon"
                      maxLength={16}
                      placeholder="🛠️"
                      value={catForm.icon}
                      onChange={(e) => setCatForm((prev) => ({ ...prev, icon: e.target.value }))}
                    />
                  </div>
                  <div className="adm-field">
                    <label htmlFor="cat-subtitle">Subtitle</label>
                    <input
                      id="cat-subtitle"
                      maxLength={120}
                      placeholder="Short service summary"
                      value={catForm.subtitle}
                      onChange={(e) =>
                        setCatForm((prev) => ({ ...prev, subtitle: e.target.value }))
                      }
                    />
                  </div>
                </div>

                <div className="adm-field">
                  <label htmlFor="cat-photo">
                    Photo URL (https:// or /assets/... or Upload below)
                  </label>
                  <input
                    id="cat-photo"
                    placeholder="https://... or upload an image file"
                    value={catForm.photo}
                    onChange={(e) => setCatForm((prev) => ({ ...prev, photo: e.target.value }))}
                  />
                </div>

                <div className="adm-actions">
                  {catForm.photo && (
                    <img
                      src={catForm.photo}
                      alt={catForm.title || 'Category preview'}
                      className="adm-cat-thumb"
                    />
                  )}
                  <label className="adm-btn" style={{ display: 'inline-block' }}>
                    Upload Category Image
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={(e) => void handleCategoryPhotoUpload(e.target.files?.[0])}
                    />
                  </label>
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 13.5,
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={catForm.active}
                      onChange={(e) =>
                        setCatForm((prev) => ({ ...prev, active: e.target.checked }))
                      }
                    />
                    Active &amp; visible to customers
                  </label>
                </div>

                <div className="adm-actions">
                  <button type="submit" className="adm-btn adm-on" disabled={catSaving}>
                    {catSaving ? t(language, 'saving') : 'Save Category'}
                  </button>
                </div>
              </form>
            )}

            {selectedCategory ? (
              <>
                <div className="adm-row" style={{ justifyContent: 'space-between' }}>
                  <div className="adm-actions">
                    <button
                      type="button"
                      className="adm-btn"
                      onClick={() => setSelectedCatSlug(null)}
                    >
                      Back to categories
                    </button>
                    <b style={{ fontSize: 18 }}>
                      {selectedCategory.icon} {selectedCategory.title}
                    </b>
                    <small>{selectedCategoryProviders.length} providers</small>
                  </div>
                  <div className="adm-actions">
                    <button
                      type="button"
                      className="adm-btn"
                      onClick={() => openEditCategory(selectedCategory.slug)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="adm-btn"
                      disabled={busyKey === `cat-${selectedCategory.slug}`}
                      onClick={() => {
                        const cfg = categoryConfigBySlug.get(selectedCategory.slug);
                        const isActive = cfg ? cfg.active : true;
                        void handleToggleCategoryActive(selectedCategory.slug, !isActive);
                      }}
                    >
                      {categoryConfigBySlug.get(selectedCategory.slug)?.active === false
                        ? 'Restore'
                        : 'Disable'}
                    </button>
                    <button
                      type="button"
                      className="adm-btn adm-btn-danger"
                      disabled={busyKey === `cat-${selectedCategory.slug}`}
                      onClick={() => askDeleteCategory(selectedCategory.slug)}
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {selectedCategoryProviders.length > 0 ? (
                  <div className="adm-card adm-table-wrap">
                    <table className="adm-table">
                      <thead>
                        <tr>
                          <th>Provider ID</th>
                          <th>Name</th>
                          <th>Mobile number</th>
                          <th>Services &amp; area</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedCategoryProviders.map((prov) => (
                          <tr key={prov.id}>
                            <td>
                              <code style={{ fontSize: 12 }}>{prov.id.slice(0, 10)}</code>
                            </td>
                            <td>{prov.businessName}</td>
                            <td>+91 {prov.phone}</td>
                            <td>
                              {selectedCategory.title} · {prov.serviceArea} (
                              {formatInr(prov.price)}
                              {prov.priceUnit})
                            </td>
                            <td>
                              <span className={`adm-badge adm-badge-${prov.approvalStatus}`}>
                                {approvalLabel(prov.approvalStatus)}
                              </span>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="adm-btn adm-on"
                                style={{ padding: '4px 10px', fontSize: 12.5 }}
                                onClick={() => openPartnerOnPartnersPage(prov)}
                              >
                                Review on Partners
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="adm-card">
                    No providers to show. Registered providers will appear here with their ID,
                    name, mobile number, services and status.
                  </div>
                )}
              </>
            ) : (
              pickedVerticals.map((v) => {
                const cats = visibleCategories.filter((c) => c.vertical === v.id);
                const provCount = cats.reduce(
                  (sum, c) => sum + (providersByCatSlug[c.slug]?.length || 0),
                  0
                );
                return (
                  <React.Fragment key={v.id}>
                    <p className="adm-row" style={{ marginTop: 6 }}>
                      <b style={{ fontSize: 18 }}>
                        <VerticalDot vertical={v.id} />
                        {v.label}
                      </b>
                      <small>
                        {cats.length} services, {provCount} providers listed
                      </small>
                    </p>
                    {cats.length === 0 ? (
                      <div className="adm-card" style={{ marginBottom: 14 }}>
                        <small>No matching categories in {v.label}.</small>
                      </div>
                    ) : (
                      <div
                        className="adm-grid"
                        style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(min(230px,100%),1fr))' }}
                      >
                        {cats.map((cat) => {
                          const cfg = categoryConfigBySlug.get(cat.slug);
                          const isBuiltIn = BUILTIN_SLUGS.has(cat.slug);
                          const isActive = cfg ? cfg.active : true;
                          const busy = busyKey === `cat-${cat.slug}`;
                          const count = providersByCatSlug[cat.slug]?.length || 0;
                          return (
                            <div
                              key={cat.slug}
                              className={`adm-svc adm-svc-static${isActive ? '' : ' adm-cat-hidden'}`}
                              style={{
                                '--c': v.color,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 10,
                              } as React.CSSProperties}
                            >
                              <button
                                type="button"
                                style={{
                                  background: 'none',
                                  border: 0,
                                  padding: 0,
                                  textAlign: 'left',
                                  cursor: 'pointer',
                                  font: 'inherit',
                                  color: 'inherit',
                                  display: 'grid',
                                  gap: 4,
                                }}
                                onClick={() => setSelectedCatSlug(cat.slug)}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    gap: 10,
                                    alignItems: 'center',
                                  }}
                                >
                                  {cat.photo && (
                                    <img
                                      src={cat.photo}
                                      alt={cat.title}
                                      className="adm-cat-thumb"
                                    />
                                  )}
                                  <div style={{ minWidth: 0 }}>
                                    <b>{cat.title}</b>
                                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 2 }}>
                                      <span className="adm-badge adm-badge-neutral">
                                        {isBuiltIn ? (cfg ? 'Edited' : 'Built-in') : 'Custom'}
                                      </span>
                                      {!isActive && (
                                        <span className="adm-badge adm-badge-suspended">
                                          Hidden
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                {cat.subtitle && <small>{cat.subtitle}</small>}
                                <small>
                                  Starts at {formatInr(cat.basePrice)}
                                  {cat.priceUnit} · {count} providers, view list
                                </small>
                              </button>

                              <div className="adm-actions" style={{ marginTop: 'auto', gap: 6 }}>
                                <button
                                  type="button"
                                  className="adm-btn"
                                  style={{ padding: '4px 9px', fontSize: 12.5 }}
                                  disabled={busy}
                                  onClick={() => openEditCategory(cat.slug)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="adm-btn"
                                  style={{ padding: '4px 9px', fontSize: 12.5 }}
                                  disabled={busy}
                                  onClick={() => void handleToggleCategoryActive(cat.slug, !isActive)}
                                >
                                  {isActive ? 'Disable' : 'Restore'}
                                </button>
                                <button
                                  type="button"
                                  className="adm-btn adm-btn-danger"
                                  style={{ padding: '4px 9px', fontSize: 12.5 }}
                                  disabled={busy}
                                  onClick={() => askDeleteCategory(cat.slug)}
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </>
        )}

        {/* BOOKINGS */}
        {tab === 'bookings' && (
          <>
            <HalAreaChart
              title="Total bookings"
              total={visibleDispatches.length}
              timestamps={visibleDispatches
                .map((d) => getDispatchTimestampMs(d))
                .filter((ms): ms is number => Boolean(ms))}
              range={range}
              onRangeChange={setRange}
              gradientId="lime-bookings-total"
            />

            <ActivityHeatmap
              title="Bookings"
              timestamps={visibleDispatches
                .map((d) => getDispatchTimestampMs(d))
                .filter((ms): ms is number => Boolean(ms))}
            />

            <div className="adm-row">
              <input
                type="search"
                className="adm-search"
                placeholder="Search service, area, partner, date or booking ID..."
                value={bookingSearch}
                onChange={(e) => setBookingSearch(e.target.value)}
              />
            </div>

            {pickedVerticals.map((v) => {
              const rows = visibleDispatches.filter(
                (d) => getVertical(d.categorySlug) === v.id
              );
              return (
                <React.Fragment key={v.id}>
                  <p className="adm-row" style={{ marginTop: 6 }}>
                    <b style={{ fontSize: 17 }}>
                      <VerticalDot vertical={v.id} />
                      {v.label}
                    </b>
                    <small>{rows.length} bookings</small>
                  </p>
                  {rows.length === 0 ? (
                    <div className="adm-card" style={{ marginBottom: 14 }}>
                      <small>No bookings to show yet.</small>
                    </div>
                  ) : (
                    <>
                      <div className="adm-scroll">
                        <div className="adm-card adm-table-wrap">
                          <table className="adm-table">
                            <thead>
                              <tr>
                                <th>Booking ID</th>
                                <th>Service</th>
                                <th>Date</th>
                                <th>Partner</th>
                                <th>Amount</th>
                                <th>Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {rows.map((d) => (
                                <tr key={d.id}>
                                  <td>
                                    <code style={{ fontSize: 12 }}>{d.id.slice(0, 10)}</code>
                                  </td>
                                  <td>{d.serviceName}</td>
                                  <td>
                                    {d.bookingDate} {d.timeSlot}
                                  </td>
                                  <td>
                                    {d.claimedByName ||
                                      (d.targetProviderId === 'open'
                                        ? 'Open Pool'
                                        : d.targetProviderId.slice(0, 10))}
                                  </td>
                                  <td>{formatInr(d.totalPrice)}</td>
                                  <td>
                                    <span className={`adm-badge adm-badge-${d.status}`}>
                                      {translateStatus(language, d.status)}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      <div style={{ display: 'grid', gap: 12, marginBottom: 18 }}>
                        {rows.map((d) => {
                          const busy = busyKey === `disp-${d.id}`;
                          const contact = contactsByDispatchId[d.id];
                          const contactLoaded = contactsByDispatchId[d.id] !== undefined;
                          return (
                            <article className="adm-item-card" key={d.id}>
                              <div className="adm-item-head">
                                <div>
                                  <div className="adm-actions" style={{ gap: 6 }}>
                                    <span className="adm-badge adm-badge-neutral">
                                      {d.bookingType}
                                    </span>
                                    {d.isInstant && (
                                      <span className="adm-badge adm-badge-pending">Instant</span>
                                    )}
                                    <small>ID: {d.id}</small>
                                  </div>
                                  <h4>{d.serviceName}</h4>
                                </div>
                                <span className={`adm-badge adm-badge-${d.status}`}>
                                  {translateStatus(language, d.status)}
                                </span>
                              </div>

                              <div className="adm-meta-line">
                                <div>
                                  {d.bookingDate} at {d.timeSlot} · {d.areaLabel}
                                </div>
                                <div>
                                  Partner:{' '}
                                  <b>
                                    {d.claimedByName ||
                                      (d.targetProviderId === 'open'
                                        ? 'Open Instant Pool'
                                        : d.targetProviderId)}
                                  </b>{' '}
                                  · Total: <b>{formatInr(d.totalPrice)}</b>
                                </div>
                                {d.problemDescription && (
                                  <div style={{ color: 'var(--tx)' }}>{d.problemDescription}</div>
                                )}
                              </div>

                              {contactLoaded && (
                                <div className="adm-proof-box">
                                  {contact ? (
                                    <div style={{ fontSize: 13 }}>
                                      <b>Customer:</b> {contact.customerName} · <b>Mobile:</b> +91{' '}
                                      {contact.mobileNumber} · <b>Address:</b> {contact.address}
                                    </div>
                                  ) : (
                                    <small>Contact record unavailable.</small>
                                  )}
                                </div>
                              )}

                              <div className="adm-actions">
                                <button
                                  type="button"
                                  className="adm-btn"
                                  disabled={loadingContactId === d.id}
                                  onClick={() => void handleToggleDispatchContact(d.id)}
                                >
                                  {loadingContactId === d.id
                                    ? 'Loading contact…'
                                    : contactLoaded
                                    ? 'Hide Customer Contact'
                                    : 'View Customer Contact'}
                                </button>
                                <select
                                  aria-label={`Change booking status for ${d.serviceName}`}
                                  className="adm-select"
                                  disabled={busy}
                                  value={d.status}
                                  onChange={(e) =>
                                    void handleDispatchStatusChange(
                                      d,
                                      e.target.value as BookingStatus
                                    )
                                  }
                                >
                                  <option value="pending">Status: pending</option>
                                  <option value="accepted">Status: accepted</option>
                                  <option value="completed">Status: completed</option>
                                  <option value="cancelled">Status: cancelled</option>
                                </select>
                                <button
                                  type="button"
                                  className="adm-btn adm-btn-danger"
                                  disabled={busy}
                                  onClick={() => askDeleteDispatch(d)}
                                >
                                  Delete Booking
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </>
                  )}
                </React.Fragment>
              );
            })}
          </>
        )}

        {/* REVIEWS */}
        {tab === 'reviews' && (
          <>
            <HalAreaChart
              title="Total reviews"
              total={visibleReviews.length}
              timestamps={visibleReviews
                .map((r) => r.createdAtMs)
                .filter((ms): ms is number => Boolean(ms))}
              range={range}
              onRangeChange={setRange}
              gradientId="lime-reviews-total"
            />

            <ActivityHeatmap
              title="Reviews"
              timestamps={visibleReviews
                .map((r) => r.createdAtMs)
                .filter((ms): ms is number => Boolean(ms))}
            />

            <div className="adm-row">
              <input
                type="search"
                className="adm-search"
                placeholder="Search customer, partner, category or review comment..."
                value={reviewSearch}
                onChange={(e) => setReviewSearch(e.target.value)}
              />
            </div>

            {pickedVerticals.map((v) => {
              const rows = visibleReviews.filter(
                (r) => getVertical(r.categorySlug) === v.id
              );
              return (
                <React.Fragment key={v.id}>
                  <p className="adm-row" style={{ marginTop: 6 }}>
                    <b style={{ fontSize: 17 }}>
                      <VerticalDot vertical={v.id} />
                      {v.label}
                    </b>
                    <small>{rows.length} reviews</small>
                  </p>
                  {rows.length === 0 ? (
                    <div className="adm-card" style={{ marginBottom: 14 }}>
                      <small>No reviews to show yet.</small>
                    </div>
                  ) : (
                    <div className="adm-card adm-table-wrap" style={{ marginBottom: 16 }}>
                      <table className="adm-table">
                        <thead>
                          <tr>
                            <th>Review ID</th>
                            <th>Customer → Partner</th>
                            <th>Service</th>
                            <th>Comment</th>
                            <th>Date</th>
                            <th>Rating</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((rev) => (
                            <tr key={rev.id}>
                              <td>
                                <code style={{ fontSize: 12 }}>{rev.id.slice(0, 10)}</code>
                              </td>
                              <td>
                                <b>{rev.authorName}</b> → {rev.providerName}
                              </td>
                              <td>
                                {mergedCategoryBySlug[rev.categorySlug]?.title || rev.categorySlug}
                              </td>
                              <td style={{ textAlign: 'left', maxWidth: 260 }}>
                                {rev.comment || '(No written comment)'}
                              </td>
                              <td>{rev.createdAtMs ? formatDateMs(rev.createdAtMs) : '–'}</td>
                              <td>
                                <span className="adm-badge adm-badge-pending">
                                  ★ {rev.rating} / 5
                                </span>
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="adm-btn adm-btn-danger"
                                  style={{ padding: '4px 9px', fontSize: 12.5 }}
                                  onClick={() => askDeleteReview(rev)}
                                >
                                  Delete
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </>
        )}

        {/* COMPLAINTS */}
        {tab === 'complaints' && (
          <>
            <HalAreaChart
              title="Open complaints"
              total={counts.openTickets}
              timestamps={counts.openTicketTs}
              range={range}
              onRangeChange={setRange}
              gradientId="lime-complaints-tab"
            />

            <div className="adm-row">
              <input
                type="search"
                className="adm-search"
                placeholder="Search complaint topic, message, booking ref or user ID..."
                value={complaintSearch}
                onChange={(e) => setComplaintSearch(e.target.value)}
              />
            </div>

            {visibleTickets.length === 0 ? (
              <div className="adm-card">
                No complaints yet. Each new one will show the customer’s details, topic, and
                reference ID here.
              </div>
            ) : (
              <>
                <div className="adm-scroll">
                  <div className="adm-card adm-table-wrap">
                    <table className="adm-table">
                      <thead>
                        <tr>
                          <th>Reference ID</th>
                          <th>Topic</th>
                          <th>User ID</th>
                          <th>Created</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleTickets.map((tk) => (
                          <tr key={tk.id}>
                            <td>
                              <code style={{ fontSize: 12 }}>
                                {tk.bookingRef || tk.id.slice(0, 10)}
                              </code>
                            </td>
                            <td>{tk.topic}</td>
                            <td>{tk.ownerId.slice(0, 10)}…</td>
                            <td>{tk.createdAtMs ? formatDateMs(tk.createdAtMs) : '–'}</td>
                            <td>
                              <span className={`adm-badge adm-badge-${tk.status}`}>
                                {translateStatus(language, tk.status)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div style={{ display: 'grid', gap: 12 }}>
                  {visibleTickets.map((tk) => {
                    const busy = busyKey === `sup-${tk.id}`;
                    return (
                      <article className="adm-item-card" key={tk.id}>
                        <div className="adm-item-head">
                          <div className="adm-actions" style={{ gap: 8 }}>
                            <span className="adm-badge adm-badge-neutral">{tk.topic}</span>
                            {tk.bookingRef && <small>Ref: {tk.bookingRef}</small>}
                            <small>User: {tk.ownerId.slice(0, 10)}…</small>
                          </div>
                          <span className={`adm-badge adm-badge-${tk.status}`}>
                            {translateStatus(language, tk.status)}
                          </span>
                        </div>
                        <p style={{ margin: 0, fontSize: 14 }}>{tk.message}</p>
                        <div className="adm-field">
                          <label htmlFor={`reply-${tk.id}`}>Admin reply to customer</label>
                          <textarea
                            id={`reply-${tk.id}`}
                            rows={2}
                            maxLength={800}
                            placeholder="Write response visible to the customer..."
                            value={ticketReplies[tk.id] ?? tk.adminReply ?? ''}
                            onChange={(e) =>
                              setTicketReplies((prev) => ({
                                ...prev,
                                [tk.id]: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="adm-actions">
                          <button
                            type="button"
                            className="adm-btn adm-on"
                            disabled={busy}
                            onClick={() => void handleReplyTicket(tk, 'replied')}
                          >
                            {busy ? t(language, 'saving') : 'Send Reply'}
                          </button>
                          {tk.status !== 'closed' ? (
                            <button
                              type="button"
                              className="adm-btn"
                              disabled={busy}
                              onClick={() => void handleReplyTicket(tk, 'closed')}
                            >
                              Resolve &amp; Close
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="adm-btn"
                              disabled={busy}
                              onClick={() => void handleReplyTicket(tk, 'open')}
                            >
                              Reopen
                            </button>
                          )}
                          <button
                            type="button"
                            className="adm-btn adm-btn-danger"
                            disabled={busy}
                            onClick={() => askDeleteTicket(tk)}
                          >
                            Delete Complaint
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}

        {/* USERS & ROLES */}
        {tab === 'users' && (
          <>
            <div className="adm-row" role="group" aria-label="Role filter">
              {(['all', 'customer', 'partner', 'admin'] as UserRoleFilter[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`adm-btn${userRoleFilter === r ? ' adm-on' : ''}`}
                  onClick={() => setUserRoleFilter(r)}
                >
                  {r === 'all' ? 'All roles' : r.charAt(0).toUpperCase() + r.slice(1)}{' '}
                  ({r === 'all' ? users.length : users.filter((u) => u.role === r).length})
                </button>
              ))}
            </div>

            <div className="adm-row">
              <input
                type="search"
                className="adm-search"
                placeholder="Search user name, email, mobile or UID..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
              />
            </div>

            {visibleUsers.length === 0 ? (
              <div className="adm-card">No matching users found.</div>
            ) : (
              <div className="adm-card adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Email</th>
                      <th>Mobile number</th>
                      <th>Role</th>
                      <th>Change role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleUsers.map((u) => {
                      const busy = busyKey === `role-${u.uid}`;
                      return (
                        <tr key={u.uid}>
                          <td>
                            <b>{u.displayName}</b>
                            {u.isBootstrapAdmin && (
                              <span
                                className="adm-badge adm-badge-admin"
                                style={{ marginLeft: 6 }}
                              >
                                Primary admin
                              </span>
                            )}
                          </td>
                          <td>{u.email || 'No email'}</td>
                          <td>{u.mobileNumber ? `+91 ${u.mobileNumber}` : 'No mobile added'}</td>
                          <td>
                            <span className={`adm-badge adm-badge-${u.role}`}>
                              {u.role.toUpperCase()}
                            </span>
                          </td>
                          <td>
                            <select
                              aria-label={`Role for ${u.displayName}`}
                              className="adm-select"
                              disabled={busy || u.isBootstrapAdmin}
                              value={u.role}
                              onChange={(e) =>
                                void handleRoleChange(u, e.target.value as UserRole)
                              }
                            >
                              <option value="customer">customer</option>
                              <option value="partner">partner</option>
                              <option value="admin">admin</option>
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* WEBSITE TABS */}
        {(tab === 'translations' ||
          tab === 'branding' ||
          tab === 'banners' ||
          tab === 'homepage' ||
          tab === 'locations') && (
          <div className="adm-website-wrap">
            {tab === 'translations' && (
              <AdminTranslationsTab
                onToast={onToast}
                onCatalogChanged={onCatalogChanged}
                askDelete={setPendingDelete}
              />
            )}
            {tab === 'branding' && (
              <AdminBrandingTab
                onToast={onToast}
                onCatalogChanged={onCatalogChanged}
                askDelete={setPendingDelete}
              />
            )}
            {tab === 'banners' && (
              <AdminBannersTab
                onToast={onToast}
                onCatalogChanged={onCatalogChanged}
                askDelete={setPendingDelete}
              />
            )}
            {tab === 'homepage' && (
              <AdminHomepageTab
                onToast={onToast}
                onCatalogChanged={onCatalogChanged}
                askDelete={setPendingDelete}
              />
            )}
            {tab === 'locations' && (
              <AdminLocationsTab
                onToast={onToast}
                onCatalogChanged={onCatalogChanged}
                askDelete={setPendingDelete}
              />
            )}
          </div>
        )}
      </div>

      {/* Explicit Confirmation Modal Before Deleting Anything */}
      <div
        className={`modal-backdrop${pendingDelete ? ' show' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-confirm-title"
        onClick={(e) => {
          if (e.target === e.currentTarget && !deletingConfirmed) {
            setPendingDelete(null);
          }
        }}
      >
        {pendingDelete && (
          <div className="modal admin-confirm-modal">
            <div className="admin-confirm-icon" aria-hidden="true">
              ⚠️
            </div>
            <h3 id="admin-confirm-title">{pendingDelete.title}</h3>
            <p>{pendingDelete.message}</p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-outline"
                disabled={deletingConfirmed}
                onClick={() => setPendingDelete(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={deletingConfirmed}
                onClick={() => void executeConfirmedDelete()}
              >
                {deletingConfirmed ? 'Deleting…' : pendingDelete.confirmLabel}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
