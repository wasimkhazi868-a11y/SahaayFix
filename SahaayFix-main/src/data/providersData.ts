import { ALL_CATEGORIES, VERTICAL_META, type CategoryMeta, type VerticalId } from './categoriesData';
import type { OperatorOption } from '../lib/firestoreService';
import {
  GOKAK_HUB,
  formatDistanceKm,
  haversineKm,
  offsetCoords,
  type Coords,
} from '../lib/geo';

export interface ProviderProfileData {
  id: string;
  ownerUid?: string;
  name: string;
  categorySlug: string;
  category: string;
  vertical: VerticalId;
  baseDistanceKm: number;
  bearingDeg: number;
  lat: number;
  lng: number;
  distanceKm: number;
  distance: string;
  price: number;
  priceUnit: string;
  priceLabel: string;
  operatorOption?: OperatorOption;
  operatorFee?: number;
  rating: number;
  reviews: number;
  available: boolean;
  availabilityLabel: string;
  photo: string;
  about: string;
  phone: string;
  services: Array<[string, string]>;
  keywords: string[];
  experience: string;
}

export function makeAvatarSvg(bg: string, fg: string): string {
  const b = encodeURIComponent(bg);
  const f = encodeURIComponent(fg);
  return `data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20100%20100%22%3E%3Crect%20width%3D%22100%22%20height%3D%22100%22%20fill%3D%22${b}%22/%3E%3Ccircle%20cx%3D%2250%22%20cy%3D%2238%22%20r%3D%2218%22%20fill%3D%22${f}%22/%3E%3Cpath%20d%3D%22M18%2095c3-45%2061-45%2064%200z%22%20fill%3D%22${f}%22/%3E%3C/svg%3E`;
}

export const DEFAULT_AVATAR_SVG = makeAvatarSvg('#eaf2ff', '#2864e8');

const SAMPLE_NAME_POOLS: Record<VerticalId, string[]> = {
  home: [
    'Malikjan Electricals',
    'Abhishek Home Care',
    'Shree Ganesh Services',
    'Basavaraj Technicals',
    'Suresh Patil & Team',
    'Kiran Fix-It Works',
    'Lakshmi Home Solutions',
    'Ravi Kumar Services',
    'Vijay Maintenance',
    'Prakash Local Care',
    'Mahesh Quality Works',
    'Santosh Repairs',
  ],
  agriculture: [
    'Kisan Mitra Rentals',
    'Mallikarjun Agro Fleet',
    'Gokak Farm Hire',
    'Shivaling Agro Services',
    'Annapurna Equipment',
    'Ramesh Farming Co.',
    'Vittal Tractor Works',
    'Nandi Agro Rentals',
    'Sahyadri Farm Support',
    'Hugar Agri Hire',
    'Prabhu Rural Rentals',
    'Sangamesh Agro',
  ],
  construction: [
    'Shree Infra Rentals',
    'Belagavi Earthmovers',
    'Mahantesh Heavy Works',
    'Kaveri Construction Hire',
    'Raju Builders Supply',
    'Bhimappa Site Fleet',
    'Omkar Civil Rentals',
    'Patil Crane & JCB',
    'Ghataprabha Infra',
    'Durga Heavy Machines',
    'Rameshwaram Equipment',
    'Nagaraj Site Support',
  ],
  vehicles: [
    'Shree Tours & Travels',
    'Sagar Fleet Rentals',
    'Manjunath Mobility',
    'Gokak Ride Hub',
    'Deepak Transport',
    'Kallappa Carrier Service',
    'Chetan Car & Driver',
    'Yellappa City Rides',
    'Rakesh Travel Agency',
    'Anand Quick Move',
    'Naveen Local Transit',
    'Uday Auto & Cabs',
  ],
};

const DISTANCE_PROFILES = [0.4, 1.1, 2.8, 6.2, 1.8, 4.4, 8.9, 0.9];
const BEARING_PROFILES = [20, 110, 215, 305, 65, 160, 250, 340];
const RATING_PROFILES = [4.8, 4.5, 4.2, 3.8, 4.9, 4.6, 4.1, 4.4];
const REVIEW_PROFILES = [42, 28, 17, 9, 63, 31, 14, 22];
const EXP_PROFILES = ['8 yrs exp', '5 yrs exp', '3 yrs exp', '2 yrs exp', '10+ yrs exp', '6 yrs exp'];

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

function buildProviderForCategory(
  cat: CategoryMeta,
  idx: number,
  variantIdx: number
): ProviderProfileData {
  const verticalMeta = VERTICAL_META[cat.vertical];
  const pool = SAMPLE_NAME_POOLS[cat.vertical];
  const baseName = pool[(idx * 3 + variantIdx * 2) % pool.length];
  const baseDistanceKm = DISTANCE_PROFILES[(idx + variantIdx * 2) % DISTANCE_PROFILES.length];
  const bearingDeg = (BEARING_PROFILES[(idx + variantIdx * 3) % BEARING_PROFILES.length] + idx * 17) % 360;
  const coords = offsetCoords(GOKAK_HUB, baseDistanceKm, bearingDeg);
  const rating = RATING_PROFILES[(idx + variantIdx * 3) % RATING_PROFILES.length];
  const reviews = REVIEW_PROFILES[(idx + variantIdx * 2) % REVIEW_PROFILES.length];
  const priceMultiplier = variantIdx === 0 ? 1 : variantIdx === 1 ? 1.2 : variantIdx === 2 ? 1.45 : 1.75;
  const price = Math.round((cat.basePrice * priceMultiplier) / 10) * 10;
  const available = variantIdx !== 2;
  const distance = formatDistanceKm(baseDistanceKm);
  const experience = EXP_PROFILES[(idx + variantIdx) % EXP_PROFILES.length];

  const services: Array<[string, string]> = cat.serviceTemplates.map(([svcName, svcBase]) => [
    svcName,
    `${formatInr(Math.round((svcBase * priceMultiplier) / 10) * 10)}.00`,
  ]);

  const id =
    cat.slug === 'electrician' && variantIdx === 0
      ? 'malikjan'
      : cat.slug === 'electrician' && variantIdx === 1
      ? 'abhishek'
      : `${cat.slug}-${variantIdx + 1}`;

  const displayName =
    id === 'malikjan'
      ? 'Sample Electrician'
      : id === 'abhishek'
      ? 'Sample Technician'
      : `${baseName} (${cat.shortTitle})`;

  return {
    id,
    name: displayName,
    categorySlug: cat.slug,
    category: cat.shortTitle,
    vertical: cat.vertical,
    baseDistanceKm,
    bearingDeg,
    lat: coords.lat,
    lng: coords.lng,
    distanceKm: baseDistanceKm,
    distance,
    price,
    priceUnit: cat.priceUnit,
    priceLabel: `${formatInr(price)}${cat.priceUnit}`,
    rating,
    reviews,
    available,
    availabilityLabel: available ? 'Available now' : 'Busy · Book ahead',
    photo:
      id === 'malikjan'
        ? '/assets/sahaayfix/photo_14_762220c54c.jpg'
        : cat.photo || makeAvatarSvg(verticalMeta.avatarBg, verticalMeta.avatarFg),
    about: `Sample ${cat.shortTitle.toLowerCase()} listing (${experience}). Please confirm exact availability, service scope, and final pricing directly with the provider.`,
    phone: '',
    services,
    keywords: [
      cat.title.toLowerCase(),
      cat.shortTitle.toLowerCase(),
      cat.subtitle.toLowerCase(),
      verticalMeta.label.toLowerCase(),
      baseName.toLowerCase(),
      ...cat.keywords,
    ],
    experience,
  };
}

export const BASE_PROVIDERS: ProviderProfileData[] = ALL_CATEGORIES.flatMap((cat, catIdx) => [
  buildProviderForCategory(cat, catIdx, 0),
  buildProviderForCategory(cat, catIdx, 1),
  buildProviderForCategory(cat, catIdx, 2),
  buildProviderForCategory(cat, catIdx, 3),
]);

/**
 * Recompute real Haversine distances for all providers from the user's selected
 * coordinates. If the user picks a city > 50 km away from the Gokak hub, sample
 * provider offsets are re-anchored around the user's chosen location so distance
 * sorting and "Within X km" filters stay realistic everywhere in India.
 */
export function computeProvidersForLocation(userCoords: Coords): ProviderProfileData[] {
  const fromHubKm = haversineKm(userCoords, GOKAK_HUB);
  const reanchor = fromHubKm > 50;
  return BASE_PROVIDERS.map((p) => {
    const providerCoords = reanchor
      ? offsetCoords(userCoords, p.baseDistanceKm, p.bearingDeg)
      : { lat: p.lat, lng: p.lng };
    const km = haversineKm(userCoords, providerCoords);
    return {
      ...p,
      lat: providerCoords.lat,
      lng: providerCoords.lng,
      distanceKm: km,
      distance: formatDistanceKm(km),
    };
  });
}

export const ALL_PROVIDERS: ProviderProfileData[] = BASE_PROVIDERS;

export const providerDirectory: Record<string, ProviderProfileData> = Object.fromEntries(
  BASE_PROVIDERS.map((p) => [p.id, p])
);

export const PROVIDERS_BY_CATEGORY: Record<string, ProviderProfileData[]> = ALL_CATEGORIES.reduce(
  (acc, cat) => {
    acc[cat.slug] = BASE_PROVIDERS.filter((p) => p.categorySlug === cat.slug);
    return acc;
  },
  {} as Record<string, ProviderProfileData[]>
);

export type SortOption = 'distance' | 'recommended' | 'price-asc' | 'rating';

export interface ProviderFilterState {
  query: string;
  maxDistance: string; // 'all' | '2' | '5' | '10'
  maxPrice: string; // 'all' | numeric string
  minRating: string; // 'all' | '3.5' | '4.0' | '4.5'
  availability: 'all' | 'available';
  sort: SortOption;
}

export const DEFAULT_FILTER_STATE: ProviderFilterState = {
  query: '',
  maxDistance: 'all',
  maxPrice: 'all',
  minRating: 'all',
  availability: 'all',
  sort: 'distance',
};

export function hasActiveFilters(f: ProviderFilterState): boolean {
  return (
    f.query.trim() !== '' ||
    f.maxDistance !== 'all' ||
    f.maxPrice !== 'all' ||
    f.minRating !== 'all' ||
    f.availability !== 'all' ||
    f.sort !== 'distance'
  );
}

export function filterAndSortProviders(
  providers: ProviderProfileData[],
  filters: ProviderFilterState
): ProviderProfileData[] {
  const q = filters.query.trim().toLowerCase();
  const maxDist = filters.maxDistance === 'all' ? Infinity : Number(filters.maxDistance);
  const maxPrice = filters.maxPrice === 'all' ? Infinity : Number(filters.maxPrice);
  const minRating = filters.minRating === 'all' ? 0 : Number(filters.minRating);

  const filtered = providers.filter((p) => {
    if (p.distanceKm > maxDist) return false;
    if (p.price > maxPrice) return false;
    if (p.rating < minRating) return false;
    if (filters.availability === 'available' && !p.available) return false;
    if (q) {
      const hay = `${p.name} ${p.category} ${p.about} ${p.keywords.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (filters.sort === 'price-asc') {
    return [...filtered].sort((a, b) => a.price - b.price || a.distanceKm - b.distanceKm);
  }
  if (filters.sort === 'rating') {
    return [...filtered].sort((a, b) => b.rating - a.rating || a.distanceKm - b.distanceKm);
  }
  if (filters.sort === 'recommended') {
    return [...filtered].sort((a, b) => {
      if (a.available !== b.available) return a.available ? -1 : 1;
      const scoreA = a.rating * 2 - a.distanceKm * 0.25;
      const scoreB = b.rating * 2 - b.distanceKm * 0.25;
      return scoreB - scoreA;
    });
  }
  // Default: nearest first (distance ascending)
  return [...filtered].sort((a, b) => a.distanceKm - b.distanceKm || b.rating - a.rating);
}
