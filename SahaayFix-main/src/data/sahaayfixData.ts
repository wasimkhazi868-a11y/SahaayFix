export {
  ALL_CATEGORIES,
  CATEGORIES_BY_VERTICAL,
  CATEGORY_BY_SLUG,
  GLOBAL_PRICE_OPTIONS,
  VERTICAL_META,
  buildMergedCategories,
  type CategoryMeta,
  type ManagedCategoryInput,
  type PageId,
  type VerticalId,
  type VerticalMeta,
} from './categoriesData';

export {
  ALL_PROVIDERS,
  BASE_PROVIDERS,
  DEFAULT_AVATAR_SVG,
  DEFAULT_FILTER_STATE,
  PROVIDERS_BY_CATEGORY,
  computeProvidersForLocation,
  filterAndSortProviders,
  hasActiveFilters,
  providerDirectory,
  type ProviderFilterState,
  type ProviderProfileData,
  type SortOption,
} from './providersData';

import type { PageId } from './categoriesData';

export interface SavedLocation {
  id: string;
  label: string;
  line: string;
  city: string;
  pin: string;
  landmark: string;
  detail: string;
  lat?: number;
  lng?: number;
}

export interface ActiveLocation {
  label: string;
  detail: string;
  lat: number;
  lng: number;
}

export interface PickedLocation {
  label: string;
  detail: string;
  pin?: string;
}

export interface HomeExploreCategory {
  icon: string;
  photo: string;
  title: string;
  subtitle: string;
  targetPage: PageId;
  categorySlug?: string;
}

export const homeExploreCategories: HomeExploreCategory[] = [
  {
    icon: '⚡',
    photo: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=240&q=82',
    title: 'Electrician',
    subtitle: 'Wiring & repairs',
    targetPage: 'category',
    categorySlug: 'electrician',
  },
  {
    icon: '🔧',
    photo: 'https://images.unsplash.com/photo-1607472586893-edb57bdc0e39?auto=format&fit=crop&w=240&q=82',
    title: 'Plumber',
    subtitle: 'Leaks & fittings',
    targetPage: 'category',
    categorySlug: 'plumber',
  },
  {
    icon: '🪚',
    photo: 'https://images.unsplash.com/photo-1620626011761-996317b8d101?auto=format&fit=crop&w=240&q=82',
    title: 'Carpenter',
    subtitle: 'Furniture & woodwork',
    targetPage: 'category',
    categorySlug: 'carpenter',
  },
  {
    icon: '🎨',
    photo: 'https://images.unsplash.com/photo-1562259949-e8e7689d7828?auto=format&fit=crop&w=240&q=82',
    title: 'Painter',
    subtitle: 'Interior & exterior',
    targetPage: 'category',
    categorySlug: 'painter',
  },
  {
    icon: '❄️',
    photo: '/assets/sahaayfix/photo_10_b8d241105d.jpg',
    title: 'AC Repair',
    subtitle: 'Service & installation',
    targetPage: 'category',
    categorySlug: 'ac-repair',
  },
  {
    icon: '🧹',
    photo: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=240&q=82',
    title: 'Cleaning',
    subtitle: 'Home & office',
    targetPage: 'category',
    categorySlug: 'cleaning',
  },
  {
    icon: '🚜',
    photo: '/assets/sahaayfix/photo_7_3f855bb48b.jpg',
    title: 'Farm equipment',
    subtitle: 'Tractors & implements',
    targetPage: 'agriculture',
  },
  {
    icon: '🏗️',
    photo: 'https://images.unsplash.com/photo-1580901368919-7738efb0f87e?auto=format&fit=crop&w=240&q=82',
    title: 'Construction',
    subtitle: 'JCB & heavy machinery',
    targetPage: 'construction',
  },
];

export const popularNearGokak = [
  {
    avatar: '👨‍🔧',
    photo: '/assets/sahaayfix/photo_14_762220c54c.jpg',
    title: 'Local Electrician',
    category: 'Home services',
    rating: '4.8',
    categorySlug: 'electrician',
    bookingService: 'Electrician',
  },
  {
    avatar: '🧑‍🔧',
    photo: 'https://images.unsplash.com/photo-1607472586893-edb57bdc0e39?auto=format&fit=crop&w=240&q=82',
    title: 'Plumbing Professional',
    category: 'Home services',
    rating: '4.7',
    categorySlug: 'plumber',
    bookingService: 'Plumber',
  },
  {
    avatar: '🚜',
    photo: '/assets/sahaayfix/photo_7_3f855bb48b.jpg',
    title: 'Tractor Rental',
    category: 'Agriculture',
    rating: '4.9',
    categorySlug: 'tractor',
    bookingService: 'Tractor rental',
  },
  {
    avatar: '🏗️',
    photo: 'https://images.unsplash.com/photo-1580901368919-7738efb0f87e?auto=format&fit=crop&w=240&q=82',
    title: 'JCB Rental',
    category: 'Construction',
    rating: '4.6',
    categorySlug: 'jcb',
    bookingService: 'JCB rental',
  },
];
