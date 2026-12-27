import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { LoginPage } from './components/AuthPages';
import { AdminPage } from './components/AdminPage';
import { ChatWidget } from './components/ChatWidget';
import { FilterBar } from './components/FilterBar';
import { CategoryListingPage, ProviderCard, SearchResultsPage } from './components/ListingView';
import { CustomerLiveTrackingCard } from './components/LiveTrackingMap';
import {
  BookingModal,
  LocationPickerSheet,
  MobileEditModal,
  NoticePanel,
  ProfilePhotoModal,
  ProviderProfileSheet,
  ReviewModal,
  Toast,
} from './components/Overlays';
import { ProviderHub } from './components/ProviderHub';
import {
  CallLogsPage,
  CustomerCarePage,
  LegalPage,
  MyReviewsPage,
  renderStars,
} from './components/SupportAndLegalPages';
import {
  ALL_CATEGORIES,
  DEFAULT_AVATAR_SVG,
  DEFAULT_FILTER_STATE,
  VERTICAL_META,
  buildMergedCategories,
  computeProvidersForLocation,
  filterAndSortProviders,
  hasActiveFilters,
  homeExploreCategories,
  popularNearGokak,
  type ActiveLocation,
  type PageId,
  type ProviderFilterState,
  type ProviderProfileData,
  type SavedLocation,
  type VerticalId,
} from './data/sahaayfixData';
import { formatInr } from './lib/bookingPricing';
import { auth, googleProvider } from './lib/firebase';
import { buildWhatsAppUrl } from './lib/trackingUtils';
import {
  DoubleBookingError,
  cancelUserBookingAtomic,
  checkUserIsAdmin,
  createCallLog,
  createReview,
  createSavedAddress,
  createSupportMessage,
  createUserBookingAtomic,
  createUserNotification,
  deleteCallLog,
  ensureUserProfile,
  extractReadableFirestoreError,
  getProviderListing,
  getProviderPrivateIdProof,
  listAllApprovedPartnerListings,
  listAllRegisteredProviders,
  listAllReviews,
  listCategoryConfigs,
  listCustomerDispatches,
  listSavedAddresses,
  listUserBookings,
  listUserCallLogs,
  listUserNotifications,
  listUserSupportMessages,
  markNotificationRead,
  removeSavedAddress,
  subscribeCustomerDispatches,
  updateUserActiveLocation,
  updateUserProfileFields,
  type BookingRecord,
  type BookingStatus,
  type CallLogRecord,
  type CategoryConfigRecord,
  type CreateBookingPayload,
  type DispatchRequestRecord,
  type NotificationKind,
  type NotificationRecord,
  type PartnerFleetListingRecord,
  type ProviderListingRecord,
  type ProviderPrivateIdProofRecord,
  type ReviewRecord,
  type SupportMessageRecord,
  type SupportTopic,
  type UserRole,
} from './lib/firestoreService';
import { GOKAK_HUB, formatDistanceKm, haversineKm } from './lib/geo';
import {
  LANGUAGE_HTML_CODE,
  normalizeLanguage,
  t,
  translateCategoryTitle,
  translateStatus,
  translateVerticalLabel,
} from './lib/i18n';

interface HistoryEntry {
  page: PageId;
  categorySlug?: string;
}

function getPageFromPathname(pathname: string): PageId {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/partner' || clean === '/provider') return 'partner';
  if (clean === '/admin') return 'admin';
  return 'home';
}

function getPathnameForPage(page: PageId): string {
  if (page === 'partner' || page === 'provider') return '/partner';
  if (page === 'admin') return '/admin';
  return '/';
}

const VERTICAL_PAGES: Array<{
  vertical: VerticalId;
  pageId: 'home-services' | 'agriculture' | 'construction' | 'vehicles';
  listId: string;
}> = [
  { vertical: 'home', pageId: 'home-services', listId: 'home-list' },
  { vertical: 'agriculture', pageId: 'agriculture', listId: 'agri-list' },
  { vertical: 'construction', pageId: 'construction', listId: 'build-list' },
  { vertical: 'vehicles', pageId: 'vehicles', listId: 'vehicles-list' },
];

const HERO_SLIDES = [
  {
    slidePhoto: '/assets/sahaayfix/photo_6_cb5ea369bf.jpg',
    thumbPhoto: '/assets/sahaayfix/photo_10_b8d241105d.jpg',
    thumbAlt: 'Electrician at work',
    railKey: 'heroRailHome' as const,
    title1Key: 'heroSlide0Title1' as const,
    title2Key: 'heroSlide0Title2' as const,
    descKey: 'heroSlide0Desc' as const,
  },
  {
    slidePhoto: '/assets/sahaayfix/photo_7_3f855bb48b.jpg',
    thumbPhoto: '/assets/sahaayfix/photo_11_ae265e2879.jpg',
    thumbAlt: 'Green agricultural fields',
    railKey: 'heroRailAgri' as const,
    title1Key: 'heroSlide1Title1' as const,
    title2Key: 'heroSlide1Title2' as const,
    descKey: 'heroSlide1Desc' as const,
  },
  {
    slidePhoto: '/assets/sahaayfix/photo_8_5444ef6625.jpg',
    thumbPhoto: '/assets/sahaayfix/photo_12_2b4d7c5f2f.jpg',
    thumbAlt: 'Construction machinery',
    railKey: 'heroRailBuild' as const,
    title1Key: 'heroSlide2Title1' as const,
    title2Key: 'heroSlide2Title2' as const,
    descKey: 'heroSlide2Desc' as const,
  },
  {
    slidePhoto: '/assets/sahaayfix/photo_9_52b7ccb581.jpg',
    thumbPhoto: '/assets/sahaayfix/photo_13_595aa2bf1c.jpg',
    thumbAlt: 'Modern car',
    railKey: 'heroRailVehicle' as const,
    title1Key: 'heroSlide3Title1' as const,
    title2Key: 'heroSlide3Title2' as const,
    descKey: 'heroSlide3Desc' as const,
  },
];

const HERO_SLIDE_DURATION_MS = 6500;

export default function App() {
  const [history, setHistory] = useState<HistoryEntry[]>(() => [
    { page: getPageFromPathname(window.location.pathname) },
  ]);
  const currentEntry = history[history.length - 1];
  const currentPage = currentEntry.page;
  const activeCategorySlug = currentEntry.categorySlug || 'electrician';

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [loginConsent, setLoginConsent] = useState(false);
  const [userRole, setUserRole] = useState<UserRole>('customer');
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [roleIntent, setRoleIntent] = useState<'customer' | 'partner' | 'admin'>('customer');
  const [roleMismatch, setRoleMismatch] = useState<{
    selected: 'customer' | 'partner' | 'admin';
    actual: UserRole;
    message: string;
  } | null>(null);

  const [myProvider, setMyProvider] = useState<ProviderListingRecord | null>(null);

  const effectiveRole: UserRole = useMemo(() => {
    if (isAdminUser || userRole === 'admin') return 'admin';
    if (userRole === 'partner' || myProvider?.approvalStatus === 'approved') return 'partner';
    return 'customer';
  }, [isAdminUser, userRole, myProvider]);

  const [accountName, setAccountName] = useState('SahaayFix User');
  const [accountEmail, setAccountEmail] = useState('');
  const [accountMobile, setAccountMobile] = useState('');
  const [accountPhoto, setAccountPhoto] = useState('');
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [language, setLanguage] = useState<string>(() => {
    try {
      return normalizeLanguage(localStorage.getItem('sahaayfix_lang'));
    } catch {
      return 'English';
    }
  });
  const [mobileModalOpen, setMobileModalOpen] = useState(false);

  const [noticeOpen, setNoticeOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const [currentLocation, setCurrentLocation] = useState<ActiveLocation>({
    label: 'Gokak',
    detail: 'Belagavi, Karnataka',
    lat: GOKAK_HUB.lat,
    lng: GOKAK_HUB.lng,
  });
  const [savedLocations, setSavedLocations] = useState<SavedLocation[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [registeredProviders, setRegisteredProviders] = useState<ProviderListingRecord[]>([]);
  const [fleetCatalogListings, setFleetCatalogListings] = useState<PartnerFleetListingRecord[]>([]);
  const [managedCategories, setManagedCategories] = useState<CategoryConfigRecord[]>([]);
  const [allReviews, setAllReviews] = useState<ReviewRecord[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [accountLoading, setAccountLoading] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [orderActionErrorById, setOrderActionErrorById] = useState<Record<string, string>>({});
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [callLogs, setCallLogs] = useState<CallLogRecord[]>([]);
  const [supportMessages, setSupportMessages] = useState<SupportMessageRecord[]>([]);
  const [reviewTargetBooking, setReviewTargetBooking] = useState<BookingRecord | null>(null);
  const [myIdProof, setMyIdProof] = useState<ProviderPrivateIdProofRecord | null>(null);
  const [refreshingOrders, setRefreshingOrders] = useState(false);
  const [refreshingPartnerStatus, setRefreshingPartnerStatus] = useState(false);
  const bookingsRef = useRef<BookingRecord[]>([]);

  useEffect(() => {
    bookingsRef.current = bookings;
  }, [bookings]);

  useEffect(() => {
    const norm = normalizeLanguage(language);
    document.documentElement.lang = LANGUAGE_HTML_CODE[norm];
    try {
      localStorage.setItem('sahaayfix_lang', norm);
    } catch {
      // Ignore storage errors (private mode, quota)
    }
  }, [language]);

  const [globalSearch, setGlobalSearch] = useState('');

  const [verticalFilters, setVerticalFilters] = useState<Record<VerticalId, ProviderFilterState>>({
    home: { ...DEFAULT_FILTER_STATE },
    agriculture: { ...DEFAULT_FILTER_STATE },
    construction: { ...DEFAULT_FILTER_STATE },
    vehicles: { ...DEFAULT_FILTER_STATE },
  });
  const [categoryFilters, setCategoryFilters] = useState<ProviderFilterState>({
    ...DEFAULT_FILTER_STATE,
  });
  const [searchFilters, setSearchFilters] = useState<ProviderFilterState>({
    ...DEFAULT_FILTER_STATE,
  });

  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingTarget, setBookingTarget] = useState<{
    service: string;
    provider: ProviderProfileData | null;
    isInstant: boolean;
  }>({ service: '', provider: null, isInstant: false });
  const [orderTab, setOrderTab] = useState<'all' | BookingStatus>('all');
  const [activeProviderId, setActiveProviderId] = useState<string | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [headerScrolled, setHeaderScrolled] = useState(false);
  const [heroSlide, setHeroSlide] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [heroProgress, setHeroProgress] = useState(0);
  const [heroSwitching, setHeroSwitching] = useState(false);
  const heroStartAtRef = useRef<number>(Date.now());

  useEffect(() => {
    const onScroll = () => setHeaderScrolled(window.scrollY > 30);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const selectHeroSlide = useCallback((nextIdx: number) => {
    const normalized = ((nextIdx % HERO_SLIDES.length) + HERO_SLIDES.length) % HERO_SLIDES.length;
    heroStartAtRef.current = Date.now();
    setHeroProgress(0);
    setHeroSwitching(true);
    window.setTimeout(() => {
      setHeroSlide(normalized);
      setHeroSwitching(false);
    }, 160);
  }, []);

  useEffect(() => {
    if (currentPage !== 'home' || heroPaused) return;
    heroStartAtRef.current = Date.now();
    setHeroProgress(0);
    const slideTimer = window.setInterval(() => {
      setHeroSlide((prev) => {
        const next = (prev + 1) % HERO_SLIDES.length;
        heroStartAtRef.current = Date.now();
        return next;
      });
      setHeroProgress(0);
    }, HERO_SLIDE_DURATION_MS);
    const tickTimer = window.setInterval(() => {
      const pct = Math.min(
        100,
        ((Date.now() - heroStartAtRef.current) / HERO_SLIDE_DURATION_MS) * 100
      );
      setHeroProgress(pct);
    }, 80);
    return () => {
      window.clearInterval(slideTimer);
      window.clearInterval(tickTimer);
    };
  }, [currentPage, heroPaused]);

  const toast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  const mergedCategories = useMemo(
    () => buildMergedCategories(managedCategories),
    [managedCategories]
  );

  const mergedCategoryBySlug = useMemo(
    () => Object.fromEntries(mergedCategories.map((c) => [c.slug, c])),
    [mergedCategories]
  );

  const mergedCategoriesByVertical = useMemo(
    () => ({
      home: mergedCategories.filter((c) => c.vertical === 'home'),
      agriculture: mergedCategories.filter((c) => c.vertical === 'agriculture'),
      construction: mergedCategories.filter((c) => c.vertical === 'construction'),
      vehicles: mergedCategories.filter((c) => c.vertical === 'vehicles'),
    }),
    [mergedCategories]
  );

  // Merge live registered providers (from Firestore) with sample listings, sorted by distance
  const dynamicProviders = useMemo(() => {
    const sample = computeProvidersForLocation({
      lat: currentLocation.lat,
      lng: currentLocation.lng,
    });
    const approvedPartners = registeredProviders.filter(
      (rp) => rp.approvalStatus === 'approved'
    );
    const partnerByOwner = new Map(approvedPartners.map((rp) => [rp.ownerId, rp]));

    const primaryMapped: ProviderProfileData[] = approvedPartners.map((rp) => {
      const cat = mergedCategoryBySlug[rp.categorySlug];
      const distKm = haversineKm(
        { lat: currentLocation.lat, lng: currentLocation.lng },
        { lat: rp.lat, lng: rp.lng }
      );
      const formattedPrice = `₹${rp.price.toLocaleString('en-IN')}${rp.priceUnit}`;
      return {
        id: rp.id,
        ownerUid: rp.ownerId,
        name: rp.businessName,
        categorySlug: rp.categorySlug,
        category: cat?.title || rp.categorySlug,
        vertical: rp.vertical,
        baseDistanceKm: distKm,
        bearingDeg: 0,
        lat: rp.lat,
        lng: rp.lng,
        distanceKm: distKm,
        distance: formatDistanceKm(distKm),
        price: rp.price,
        priceUnit: rp.priceUnit,
        priceLabel: formattedPrice,
        operatorOption: rp.operatorOption,
        operatorFee: rp.operatorFee,
        rating: 5.0,
        reviews: 0,
        available: rp.available,
        availabilityLabel: rp.availabilityText || (rp.available ? 'Available today' : 'Currently busy'),
        photo: rp.photos[0] || DEFAULT_AVATAR_SVG,
        about:
          rp.about ||
          `Registered local provider serving ${rp.serviceArea} (${rp.serviceRadiusKm} km radius).`,
        phone: rp.phone,
        services: [[`${cat?.title || rp.categorySlug} (base rate)`, formattedPrice]],
        keywords: [
          rp.businessName.toLowerCase(),
          rp.categorySlug,
          rp.serviceArea.toLowerCase(),
          ...(cat?.keywords || []),
        ],
        experience: rp.experience || 'Registered local',
      };
    });

    const fleetMapped: ProviderProfileData[] = fleetCatalogListings
      .filter((item) => item.approvalStatus === 'approved' && partnerByOwner.has(item.ownerId))
      .map((item) => {
        const parent = partnerByOwner.get(item.ownerId)!;
        const cat = mergedCategoryBySlug[item.categorySlug];
        const distKm = haversineKm(
          { lat: currentLocation.lat, lng: currentLocation.lng },
          { lat: item.lat, lng: item.lng }
        );
        const formattedPrice = `₹${item.price.toLocaleString('en-IN')}${item.priceUnit}`;
        const combinedAvailable = parent.available && item.available;
        return {
          id: item.id,
          ownerUid: item.ownerId,
          name: `${item.title} · ${item.partnerName}`,
          categorySlug: item.categorySlug,
          category: cat?.title || item.categorySlug,
          vertical: item.vertical,
          baseDistanceKm: distKm,
          bearingDeg: 0,
          lat: item.lat,
          lng: item.lng,
          distanceKm: distKm,
          distance: formatDistanceKm(distKm),
          price: item.price,
          priceUnit: item.priceUnit,
          priceLabel: formattedPrice,
          operatorOption: item.operatorOption,
          operatorFee: item.operatorFee,
          rating: 5.0,
          reviews: 0,
          available: combinedAvailable,
          availabilityLabel: !parent.available
            ? 'Partner offline'
            : item.availabilityText || (item.available ? 'Available today' : 'Currently busy'),
          photo: item.photos[0] || parent.photos[0] || DEFAULT_AVATAR_SVG,
          about:
            item.about ||
            `${item.title} operated by ${item.partnerName} in ${item.serviceArea} (${item.serviceRadiusKm} km radius).`,
          phone: item.phone || parent.phone,
          services: [[item.title, formattedPrice]],
          keywords: [
            item.title.toLowerCase(),
            item.partnerName.toLowerCase(),
            item.categorySlug,
            item.serviceArea.toLowerCase(),
            ...(cat?.keywords || []),
          ],
          experience: parent.experience || 'Approved partner fleet',
        };
      });

    const combined = [...primaryMapped, ...fleetMapped, ...sample];
    if (allReviews.length === 0) return combined;
    const stats = new Map<string, { sum: number; count: number }>();
    for (const r of allReviews) {
      const prev = stats.get(r.providerId) || { sum: 0, count: 0 };
      prev.sum += r.rating;
      prev.count += 1;
      stats.set(r.providerId, prev);
    }
    return combined.map((p) => {
      const st = stats.get(p.id);
      if (!st || st.count === 0) return p;
      return {
        ...p,
        rating: Math.round((st.sum / st.count) * 10) / 10,
        reviews: st.count,
      };
    });
  }, [currentLocation.lat, currentLocation.lng, registeredProviders, fleetCatalogListings, allReviews, mergedCategoryBySlug]);

  const dynamicProviderById = useMemo(
    () => Object.fromEntries(dynamicProviders.map((p) => [p.id, p])),
    [dynamicProviders]
  );

  const dynamicProvidersByCategory = useMemo(() => {
    const map: Record<string, ProviderProfileData[]> = {};
    for (const cat of mergedCategories) {
      map[cat.slug] = dynamicProviders
        .filter((p) => p.categorySlug === cat.slug)
        .sort((a, b) => a.distanceKm - b.distanceKm || b.rating - a.rating);
    }
    return map;
  }, [dynamicProviders, mergedCategories]);

  const activeProvider = activeProviderId ? dynamicProviderById[activeProviderId] || null : null;

  const navigate = useCallback((entry: HistoryEntry, replace = false) => {
    const normalizedEntry: HistoryEntry =
      entry.page === 'provider' ? { ...entry, page: 'partner' } : entry;
    setNoticeOpen(false);
    setHistory((prev) => {
      const top = prev[prev.length - 1];
      if (
        !replace &&
        top.page === normalizedEntry.page &&
        top.categorySlug === normalizedEntry.categorySlug
      ) {
        return prev;
      }
      return replace ? [normalizedEntry] : [...prev, normalizedEntry];
    });
    const nextPath = getPathnameForPage(normalizedEntry.page);
    if (window.location.pathname !== nextPath) {
      if (replace) {
        window.history.replaceState(null, '', nextPath);
      } else {
        window.history.pushState(null, '', nextPath);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const routeByIntent = useCallback(
    async (intent: 'customer' | 'partner' | 'admin') => {
      const user = auth.currentUser;
      const adminOk = user ? await checkUserIsAdmin(user) : isAdminUser;
      let provListing = myProvider;
      if (user && !provListing) {
        try {
          provListing = await getProviderListing(user.uid);
        } catch {
          // ignore
        }
      }
      const isApprovedPartner = Boolean(
        userRole === 'partner' ||
          (provListing && provListing.approvalStatus === 'approved')
      );
      const actualRole: UserRole = adminOk ? 'admin' : isApprovedPartner ? 'partner' : 'customer';

      if (intent === 'admin') {
        if (actualRole === 'admin') {
          setIsAdminUser(true);
          setUserRole('admin');
          setRoleMismatch(null);
          navigate({ page: 'admin' }, true);
        } else {
          setRoleMismatch({
            selected: 'admin',
            actual: actualRole,
            message: 'You selected the Admin card, but your account does not have administrator privileges.',
          });
        }
      } else if (intent === 'partner') {
        if (actualRole === 'admin') {
          setRoleMismatch({
            selected: 'partner',
            actual: 'admin',
            message: 'You selected the Partner card, but your account is registered as an Administrator.',
          });
        } else if (actualRole === 'partner') {
          setRoleMismatch(null);
          navigate({ page: 'partner' }, true);
        } else {
          // New partner registration or waiting for approval
          setRoleMismatch(null);
          navigate({ page: 'partner' }, true);
        }
      } else if (intent === 'customer') {
        if (actualRole === 'partner') {
          setRoleMismatch({
            selected: 'customer',
            actual: 'partner',
            message: 'You selected the Customer card, but your account is registered as an approved Partner. Each role has its own dedicated panel.',
          });
        } else if (actualRole === 'admin') {
          setRoleMismatch({
            selected: 'customer',
            actual: 'admin',
            message: 'You selected the Customer card, but your account is registered as an Administrator. Each role has its own dedicated panel.',
          });
        } else {
          setRoleMismatch(null);
          navigate({ page: 'home' }, true);
        }
      }
    },
    [navigate, userRole, isAdminUser, myProvider]
  );

  // Opening another role's address must redirect to the user's own panel
  useEffect(() => {
    if (!authReady || accountLoading) return;
    if (roleMismatch) return;

    if (firebaseUser) {
      if (effectiveRole === 'admin') {
        if (currentPage !== 'admin') {
          navigate({ page: 'admin' }, true);
        }
      } else if (
        effectiveRole === 'partner' ||
        (roleIntent === 'partner' && (!myProvider || myProvider.approvalStatus === 'pending'))
      ) {
        if (currentPage !== 'partner' && currentPage !== 'provider') {
          navigate({ page: 'partner' }, true);
        }
      } else if (effectiveRole === 'customer') {
        if (currentPage === 'partner' || currentPage === 'provider' || currentPage === 'admin') {
          navigate({ page: 'home' }, true);
        }
      }
    } else {
      if (currentPage === 'partner' || currentPage === 'provider') {
        setRoleIntent('partner');
        navigate({ page: 'login' }, true);
      } else if (currentPage === 'admin') {
        setRoleIntent('admin');
        navigate({ page: 'login' }, true);
      }
    }
  }, [
    firebaseUser,
    authReady,
    accountLoading,
    effectiveRole,
    currentPage,
    roleIntent,
    myProvider,
    roleMismatch,
    navigate,
  ]);

  useEffect(() => {
    const onPopState = () => {
      const nextPage = getPageFromPathname(window.location.pathname);
      setNoticeOpen(false);
      setHistory([{ page: nextPage }]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const showPage = useCallback((id: PageId) => navigate({ page: id }), [navigate]);

  const openCategory = useCallback(
    (slug: string, preserveFilters = false) => {
      if (!mergedCategoryBySlug[slug]) return;
      if (!preserveFilters) {
        setCategoryFilters({ ...DEFAULT_FILTER_STATE });
      }
      navigate({ page: 'category', categorySlug: slug });
    },
    [mergedCategoryBySlug, navigate]
  );

  // Public catalog of registered providers and verified reviews (loaded on startup with Retry)
  const loadPublicCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const [provs, fleetList, catConfigs, revs] = await Promise.all([
        listAllRegisteredProviders(),
        listAllApprovedPartnerListings(),
        listCategoryConfigs(),
        listAllReviews(),
      ]);
      setRegisteredProviders(provs);
      setFleetCatalogListings(fleetList);
      setManagedCategories(catConfigs);
      setAllReviews(revs);
    } catch (error) {
      console.error('Failed to load public catalog:', error);
      setCatalogError('errorLoadProviders');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPublicCatalog();
  }, [loadPublicCatalog]);

  const pushNotification = useCallback(
    async (
      title: string,
      message: string,
      kind: NotificationKind,
      targetPage = 'orders'
    ) => {
      if (!firebaseUser) return;
      const created = await createUserNotification(firebaseUser.uid, {
        title,
        message,
        kind,
        targetPage,
      });
      setNotifications((prev) => [created, ...prev]);
    },
    [firebaseUser]
  );

  const mergeBookingsWithDispatches = useCallback(
    (rows: BookingRecord[], dispatches: DispatchRequestRecord[]): BookingRecord[] => {
      const byId = new Map(dispatches.map((d) => [d.id, d]));
      const seenIds = new Set<string>();
      const updated = rows.map((b) => {
        seenIds.add(b.id);
        const d = byId.get(b.id);
        if (!d) return b;
        return {
          ...b,
          status: d.status,
          providerName: d.claimedByName || b.providerName,
          providerPhone: d.claimedByPhone || b.providerPhone,
          assignedProviderId: d.claimedByUid || b.providerId,
          lat: d.lat,
          lng: d.lng,
        };
      });
      const extraFromDispatches: BookingRecord[] = dispatches
        .filter((d) => !seenIds.has(d.id))
        .map((d) => ({
          id: d.bookingId || d.id,
          ownerId: d.customerUid,
          bookingType: d.bookingType,
          isInstant: d.isInstant,
          providerId: d.targetProviderId,
          assignedProviderId: d.claimedByUid || d.targetProviderId,
          providerName:
            d.claimedByName ||
            (d.isInstant ? 'Waiting for nearby provider' : 'SahaayFix Partner'),
          providerPhone: d.claimedByPhone || undefined,
          categorySlug: d.categorySlug,
          serviceName: d.serviceName,
          customerName: '',
          mobileNumber: '',
          address: d.areaLabel,
          bookingDate: d.bookingDate,
          timeSlot: d.timeSlot,
          slotId: d.slotId,
          problemDescription: d.problemDescription,
          photoDataUrl: d.photoDataUrl,
          rentalUnit: d.rentalUnit,
          duration: d.duration,
          withOperator: d.withOperator,
          unitRate: d.unitRate,
          operatorFee: d.operatorFee,
          totalPrice: d.totalPrice,
          status: d.status,
          lat: d.lat,
          lng: d.lng,
          createdAtMs: d.createdAtMs,
        }));
      if (extraFromDispatches.length === 0) return updated;
      return [...extraFromDispatches, ...updated].sort(
        (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
      );
    },
    []
  );

  const refreshCustomerOrders = useCallback(async () => {
    if (!firebaseUser) return;
    setRefreshingOrders(true);
    setOrdersError(null);
    try {
      const [userBookings, dispatches] = await Promise.all([
        listUserBookings(firebaseUser.uid),
        listCustomerDispatches(firebaseUser.uid),
      ]);
      const merged = mergeBookingsWithDispatches(userBookings, dispatches);
      const prevById = new Map(bookingsRef.current.map((b) => [b.id, b.status]));
      for (const item of merged) {
        const prevStatus = prevById.get(item.id);
        if (prevStatus && prevStatus !== item.status) {
          void pushNotification(
            `Booking ${item.status}`,
            `${item.serviceName} is now ${item.status}${
              item.providerName ? ` (${item.providerName})` : ''
            }.`,
            'booking',
            'orders'
          );
        }
      }
      setBookings(merged);
    } catch {
      setOrdersError('errorLoadOrders');
      toast(t(language, 'errorLoadOrders'));
    } finally {
      setRefreshingOrders(false);
    }
  }, [firebaseUser, language, mergeBookingsWithDispatches, pushNotification, toast]);

  const hydrateUserData = useCallback(
    async (user: User) => {
      setAccountLoading(true);
      setAccountError(null);
      try {
        const savedPref = (() => {
          try {
            return normalizeLanguage(localStorage.getItem('sahaayfix_lang'));
          } catch {
            return 'English';
          }
        })();
        const profile = await ensureUserProfile(user, savedPref);
        const adminOk = await checkUserIsAdmin(user);
        setIsAdminUser(adminOk);
        setUserRole(adminOk ? 'admin' : profile.role || 'customer');
        setAccountName(profile.displayName || user.displayName || 'SahaayFix User');
        setAccountEmail(profile.email || user.email || '');
        setAccountMobile(profile.mobileNumber || '');
        setAccountPhoto(profile.photoDataUrl || '');
        if (profile.language) setLanguage(normalizeLanguage(profile.language));
        if (
          profile.activeLocationLabel &&
          typeof profile.activeLat === 'number' &&
          typeof profile.activeLng === 'number'
        ) {
          setCurrentLocation({
            label: profile.activeLocationLabel,
            detail: profile.activeLocationDetail || profile.activeLocationLabel,
            lat: profile.activeLat,
            lng: profile.activeLng,
          });
        }
        const [
          addrsRes,
          bookingsRes,
          dispatchesRes,
          provListingRes,
          provProofRes,
          userNotifsRes,
          userCallsRes,
          userSupportRes,
        ] = await Promise.allSettled([
          listSavedAddresses(user.uid),
          listUserBookings(user.uid),
          listCustomerDispatches(user.uid),
          getProviderListing(user.uid),
          getProviderPrivateIdProof(user.uid),
          listUserNotifications(user.uid),
          listUserCallLogs(user.uid),
          listUserSupportMessages(user.uid),
        ]);
        const addrs = addrsRes.status === 'fulfilled' && addrsRes.value ? addrsRes.value : [];
        const userBookings = bookingsRes.status === 'fulfilled' && bookingsRes.value ? bookingsRes.value : [];
        const dispatches = dispatchesRes.status === 'fulfilled' && dispatchesRes.value ? dispatchesRes.value : [];
        const provListing = provListingRes.status === 'fulfilled' && provListingRes.value ? provListingRes.value : null;
        const provProof = provProofRes.status === 'fulfilled' && provProofRes.value ? provProofRes.value : null;
        const userNotifs = userNotifsRes.status === 'fulfilled' && userNotifsRes.value ? userNotifsRes.value : [];
        const userCalls = userCallsRes.status === 'fulfilled' && userCallsRes.value ? userCallsRes.value : [];
        const userSupport = userSupportRes.status === 'fulfilled' && userSupportRes.value ? userSupportRes.value : [];

        setSavedLocations(addrs);
        setBookings(mergeBookingsWithDispatches(userBookings, dispatches));
        setMyProvider(provListing);
        setMyIdProof(provProof);
        setNotifications(userNotifs);
        setCallLogs(userCalls);
        setSupportMessages(userSupport);
      } catch (error) {
        console.error('Failed to hydrate user data:', error);
        setAccountError('errorLoadAccount');
      } finally {
        setAccountLoading(false);
        setAuthReady(true);
      }
    },
    [mergeBookingsWithDispatches]
  );

  // Firebase Auth Readiness Gate + Profile, Saved Addresses, Bookings, Notifications, Call Logs & Provider Hub Loader
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserRole('customer');
        setIsAdminUser(false);
        setAccountName('SahaayFix User');
        setAccountEmail('');
        setAccountMobile('');
        setAccountPhoto('');
        setSavedLocations([]);
        setBookings([]);
        setNotifications([]);
        setCallLogs([]);
        setSupportMessages([]);
        setMyProvider(null);
        setMyIdProof(null);
        setAccountError(null);
        setOrdersError(null);
        setAccountLoading(false);
        setAuthReady(true);
        return;
      }
      if (!user.emailVerified) {
        setUserRole('customer');
        setIsAdminUser(false);
        setAccountName(user.displayName || 'SahaayFix User');
        setAccountEmail(user.email || '');
        setAccountMobile('');
        setAccountPhoto('');
        setSavedLocations([]);
        setBookings([]);
        setNotifications([]);
        setCallLogs([]);
        setSupportMessages([]);
        setMyProvider(null);
        setMyIdProof(null);
        setAccountError(null);
        setOrdersError(null);
        setAccountLoading(false);
        setAuthReady(true);
        return;
      }
      await hydrateUserData(user);
    });
    return unsubscribe;
  }, [hydrateUserData]);

  const refreshPartnerIdentity = useCallback(async () => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    setRefreshingPartnerStatus(true);
    try {
      const [profile, adminOk, provListing, provProof] = await Promise.all([
        ensureUserProfile(firebaseUser, language),
        checkUserIsAdmin(firebaseUser),
        getProviderListing(firebaseUser.uid),
        getProviderPrivateIdProof(firebaseUser.uid),
      ]);
      setIsAdminUser(adminOk);
      setUserRole(adminOk ? 'admin' : profile.role || 'customer');
      setMyProvider(provListing);
      setMyIdProof(provProof);
      void loadPublicCatalog();
    } catch (error) {
      console.error('Could not refresh partner status:', error);
    } finally {
      setRefreshingPartnerStatus(false);
    }
  }, [firebaseUser, loadPublicCatalog]);

  const handleLiveDispatchUpdate = useCallback((d: DispatchRequestRecord) => {
    setBookings((prev) =>
      prev.map((b) =>
        b.id === d.id
          ? {
              ...b,
              status: d.status,
              providerName: d.claimedByName || b.providerName,
              providerPhone: d.claimedByPhone || b.providerPhone,
              assignedProviderId: d.claimedByUid || b.providerId,
              lat: d.lat,
              lng: d.lng,
            }
          : b
      )
    );
  }, []);

  useEffect(() => {
    if (currentPage !== 'orders' || !firebaseUser || !firebaseUser.emailVerified) return;
    void refreshCustomerOrders();
    const unsub = subscribeCustomerDispatches(
      firebaseUser.uid,
      (dispatches) => {
        setBookings((prev) => mergeBookingsWithDispatches(prev, dispatches));
      },
      (err) => {
        console.warn('Live orders status listener warning:', err);
        setOrdersError('errorLoadOrders');
      }
    );
    return unsub;
  }, [currentPage, firebaseUser, refreshCustomerOrders, mergeBookingsWithDispatches]);

  useEffect(() => {
    if ((currentPage === 'partner' || currentPage === 'provider') && firebaseUser) {
      void refreshPartnerIdentity();
    }
  }, [currentPage, firebaseUser, refreshPartnerIdentity]);

  const closeBooking = useCallback(() => setBookingOpen(false), []);
  const closeProvider = useCallback(() => setActiveProviderId(null), []);
  const closeLocationPicker = useCallback(() => setLocationPickerOpen(false), []);

  const goBackPage = useCallback(() => {
    if (activeProviderId) {
      closeProvider();
      return;
    }
    if (bookingOpen) {
      closeBooking();
      return;
    }
    if (locationPickerOpen) {
      closeLocationPicker();
      return;
    }
    if (history.length > 1) {
      setNoticeOpen(false);
      const nextTop = history[history.length - 2];
      setHistory((prev) => prev.slice(0, -1));
      const nextPath = getPathnameForPage(nextTop.page);
      if (window.location.pathname !== nextPath) {
        window.history.replaceState(null, '', nextPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (currentPage !== 'home') {
      navigate({ page: 'home' }, true);
    } else {
      toast('You are already on the home page.');
    }
  }, [
    activeProviderId,
    bookingOpen,
    locationPickerOpen,
    history.length,
    currentPage,
    closeProvider,
    closeBooking,
    closeLocationPicker,
    navigate,
    toast,
  ]);

  useEffect(() => {
    const anySheetOpen = Boolean(activeProviderId || locationPickerOpen);
    document.body.style.overflow = anySheetOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [activeProviderId, locationPickerOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setBookingOpen(false);
        setActiveProviderId(null);
        setLocationPickerOpen(false);
        setNoticeOpen(false);
        setMobileModalOpen(false);
        setPhotoModalOpen(false);
        setReviewTargetBooking(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!noticeOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('#noticePanel') || target.closest('.notification-btn')) return;
      setNoticeOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [noticeOpen]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      const profile = await ensureUserProfile(user, language);
      setAccountName(profile.displayName || user.displayName || 'SahaayFix User');
      setAccountEmail(profile.email || user.email || '');
      setAccountMobile(profile.mobileNumber || '');
      if (profile.language) setLanguage(profile.language);
      toast(`Welcome, ${profile.displayName || user.displayName || 'SahaayFix User'}!`);
      // If mobile number already saved, jump straight home; otherwise stay on login to let user save mobile number
      if (profile.mobileNumber) {
        await routeByIntent(roleIntent);
      }
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        toast('Google sign-in was cancelled.');
      } else if (code === 'auth/popup-blocked') {
        toast('Pop-up blocked. Allow pop-ups for this site and try again.');
      } else if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        toast(`Google sign-in isn't authorized for ${host}. Add it in Firebase Console → Authentication → Settings → Authorized domains.`);
      } else {
        console.error('Google Sign-In error:', error);
        toast('Could not sign in with Google. Please try again.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const mapAuthError = (error: unknown): string => {
    const code = (error as { code?: string })?.code || '';
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found'
    ) {
      return t(language, 'authErrorWrongCreds');
    }
    if (code === 'auth/email-already-in-use') {
      return t(language, 'authErrorEmailInUse');
    }
    if (code === 'auth/weak-password') {
      return t(language, 'authErrorWeakPassword');
    }
    if (code === 'auth/invalid-email') {
      return t(language, 'authErrorInvalidEmail');
    }
    if (code === 'auth/operation-not-allowed') {
      return t(language, 'authErrorDisabled');
    }
    if (code === 'auth/too-many-requests') {
      return t(language, 'authErrorTooMany');
    }
    if (code === 'auth/unauthorized-domain') {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return `Sign-in isn't authorized for ${host}. Add it in Firebase Console → Authentication → Settings → Authorized domains.`;
    }
    return t(language, 'authErrorGeneric');
  };

  const handleEmailSignIn = async (emailVal: string, passwordVal: string): Promise<string | null> => {
    setAuthBusy(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, emailVal, passwordVal);
      const user = cred.user;
      if (!user.emailVerified) {
        setAccountEmail(user.email || emailVal);
        setAccountName(user.displayName || 'SahaayFix User');
        toast(t(language, 'verifyEmailTitle'));
        return null;
      }
      const profile = await ensureUserProfile(user, language);
      setAccountName(profile.displayName || user.displayName || 'SahaayFix User');
      setAccountEmail(profile.email || user.email || '');
      setAccountMobile(profile.mobileNumber || '');
      setAccountPhoto(profile.photoDataUrl || '');
      if (profile.language) setLanguage(normalizeLanguage(profile.language));
      toast(`Welcome, ${profile.displayName || user.displayName || 'SahaayFix User'}!`);
      if (profile.mobileNumber) {
        await routeByIntent(roleIntent);
      }
      return null;
    } catch (error) {
      console.error('Email sign-in error:', error);
      return mapAuthError(error);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailSignUp = async (
    fullName: string,
    emailVal: string,
    passwordVal: string
  ): Promise<string | null> => {
    setAuthBusy(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, emailVal, passwordVal);
      const user = cred.user;
      await updateProfile(user, { displayName: fullName });
      await sendEmailVerification(user);
      setAccountName(fullName);
      setAccountEmail(user.email || emailVal);
      toast(t(language, 'verifyResentToast'));
      return null;
    } catch (error) {
      console.error('Email sign-up error:', error);
      return mapAuthError(error);
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasswordReset = async (emailVal: string): Promise<string | null> => {
    try {
      await sendPasswordResetEmail(auth, emailVal);
      toast(t(language, 'resetSentToast'));
      return null;
    } catch (error) {
      console.error('Password reset error:', error);
      return mapAuthError(error);
    }
  };

  const handleCheckEmailVerified = async () => {
    const user = auth.currentUser;
    if (!user) return;
    setAuthBusy(true);
    try {
      await user.reload();
      await user.getIdToken(true);
      if (!user.emailVerified) {
        toast(t(language, 'verifyNotYetToast'));
        return;
      }
      setFirebaseUser(user);
      await hydrateUserData(user);
      toast(`Welcome, ${user.displayName || user.email || 'SahaayFix User'}!`);
      await routeByIntent(roleIntent);
    } catch (error) {
      console.error('Verify check error:', error);
      toast(t(language, 'authErrorGeneric'));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResendVerification = async () => {
    const user = auth.currentUser;
    if (!user) return;
    setAuthBusy(true);
    try {
      await sendEmailVerification(user);
      toast(t(language, 'verifyResentToast'));
    } catch (error) {
      console.error('Resend verification error:', error);
      toast(mapAuthError(error));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setRoleMismatch(null);
      setUserRole('customer');
      setIsAdminUser(false);
      setRoleIntent('customer');
      toast('Signed out of SahaayFix.');
      navigate({ page: 'home' }, true);
    } catch {
      toast('Could not sign out. Please try again.');
    }
  };

  const handleSaveMobileNumber = async (mobile: string): Promise<boolean> => {
    if (!firebaseUser) {
      toast('Please sign in with Google first.');
      return false;
    }
    try {
      await updateUserProfileFields(firebaseUser.uid, { mobileNumber: mobile });
      setAccountMobile(mobile);
      toast('Mobile number saved to your profile.');
      if (currentPage === 'login') {
        await routeByIntent(roleIntent);
      }
      return true;
    } catch (error) {
      console.error('Save mobile error:', error);
      toast('Could not save mobile number. Please try again.');
      return false;
    }
  };

  const handleSaveProfilePhoto = async (photoDataUrl: string): Promise<boolean> => {
    if (!firebaseUser) {
      toast(t(language, 'signInPhotoPrompt'));
      return false;
    }
    try {
      await updateUserProfileFields(firebaseUser.uid, { photoDataUrl });
      setAccountPhoto(photoDataUrl);
      toast(photoDataUrl ? t(language, 'photoSaved') : t(language, 'photoRemoved'));
      return true;
    } catch (error) {
      console.error('Save profile photo error:', error);
      toast(error instanceof Error ? error.message : 'Could not save profile photo.');
      return false;
    }
  };

  const handleLanguageChange = async (nextLang: string) => {
    const norm = normalizeLanguage(nextLang);
    setLanguage(norm);
    if (firebaseUser) {
      try {
        await updateUserProfileFields(firebaseUser.uid, { language: norm });
      } catch (error) {
        console.error('Language update failed:', error);
      }
    }
  };

  const openBooking = (
    service: string,
    provider: ProviderProfileData | null = null,
    isInstant = false
  ) => {
    setBookingTarget({ service, provider, isInstant });
    setBookingOpen(true);
  };

  const openBookingFromCard = (provider: ProviderProfileData) => {
    openBooking(`${provider.category} — ${provider.name}`, provider, false);
  };

  const handleSubmitBooking = async (payload: CreateBookingPayload): Promise<boolean> => {
    if (!firebaseUser) {
      toast('Sign in with Google to save your booking request in My Orders.');
      closeBooking();
      navigate({ page: 'login' });
      return false;
    }
    try {
      const created = await createUserBookingAtomic(firebaseUser.uid, payload);
      setBookings((prev) => [created, ...prev]);
      void pushNotification(
        payload.isInstant ? 'Instant booking sent' : 'Booking placed',
        `${payload.serviceName} scheduled for ${payload.bookingDate} at ${payload.timeSlot}.`,
        'booking',
        'orders'
      );
      toast(
        payload.isInstant
          ? 'Instant booking sent to nearby providers!'
          : 'Booking saved to My Orders!'
      );
      return true;
    } catch (error) {
      if (error instanceof DoubleBookingError) {
        throw error;
      }
      console.error('Booking creation failed:', error);
      const msg = extractReadableFirestoreError(error, 'Could not save booking request');
      toast(msg);
      throw new Error(msg);
    }
  };

  const handleCancelBooking = async (order: BookingRecord) => {
    if (!firebaseUser) return;
    setOrderActionErrorById((prev) => {
      if (!prev[order.id]) return prev;
      const next = { ...prev };
      delete next[order.id];
      return next;
    });
    try {
      await cancelUserBookingAtomic(firebaseUser.uid, order.id, order.slotId);
      setBookings((prev) =>
        prev.map((b) => (b.id === order.id ? { ...b, status: 'cancelled' } : b))
      );
      void pushNotification(
        'Booking cancelled',
        `${order.serviceName} was cancelled and the time slot was released.`,
        'booking',
        'orders'
      );
      toast('Booking cancelled and time slot released.');
    } catch (error) {
      console.error('Booking cancellation failed:', error);
      const msg = extractReadableFirestoreError(error, 'Could not cancel this booking');
      setOrderActionErrorById((prev) => ({ ...prev, [order.id]: msg }));
      toast(msg);
    }
  };

  const handleMarkNotifRead = useCallback(
    (notifId: string) => {
      setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, read: true } : n)));
      if (firebaseUser) void markNotificationRead(firebaseUser.uid, notifId);
    },
    [firebaseUser]
  );

  const handleMarkAllNotifsRead = useCallback(() => {
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (firebaseUser) {
      for (const n of unread) {
        void markNotificationRead(firebaseUser.uid, n.id);
      }
    }
  }, [firebaseUser, notifications]);

  const handleLogCall = useCallback(
    (contactName: string, phoneNumber: string, context: string) => {
      if (!firebaseUser) return;
      void createCallLog(firebaseUser.uid, { contactName, phoneNumber, context }).then(
        (saved) => {
          if (saved) setCallLogs((prev) => [saved, ...prev]);
        }
      );
    },
    [firebaseUser]
  );

  const handleDeleteCallLog = useCallback(
    async (logId: string) => {
      if (!firebaseUser) return;
      try {
        await deleteCallLog(firebaseUser.uid, logId);
        setCallLogs((prev) => prev.filter((l) => l.id !== logId));
        toast('Call log entry removed.');
      } catch {
        toast('Could not remove call log entry.');
      }
    },
    [firebaseUser, toast]
  );

  const handleSubmitReview = useCallback(
    async (booking: BookingRecord, rating: number, comment: string): Promise<boolean> => {
      if (!firebaseUser) {
        toast('Please sign in to submit a review.');
        return false;
      }
      try {
        const created = await createReview(firebaseUser.uid, {
          authorName: accountName || 'Customer',
          bookingId: booking.id,
          providerId: booking.assignedProviderId || booking.providerId,
          providerName: booking.providerName || booking.serviceName,
          categorySlug: booking.categorySlug,
          rating,
          comment,
        });
        setAllReviews((prev) => [created, ...prev.filter((r) => r.bookingId !== created.bookingId)]);
        void pushNotification(
          'Review posted',
          `You rated ${created.providerName} ${rating}/5 stars.`,
          'review',
          'reviews'
        );
        toast('Thanks! Your review has been posted.');
        return true;
      } catch (error) {
        console.error('Review submission failed:', error);
        toast('Could not submit review. Only completed bookings can be reviewed once.');
        return false;
      }
    },
    [accountName, firebaseUser, pushNotification, toast]
  );

  const handleSubmitSupportMessage = useCallback(
    async (input: {
      topic: SupportTopic;
      bookingRef: string;
      message: string;
    }): Promise<boolean> => {
      if (!firebaseUser) {
        toast('Sign in to message Customer Care.');
        return false;
      }
      try {
        const saved = await createSupportMessage(firebaseUser.uid, input);
        setSupportMessages((prev) => [saved, ...prev]);
        void pushNotification(
          'Message sent to Customer Care',
          `Topic: ${input.topic}. We have saved your request.`,
          'support',
          'support'
        );
        toast('Message sent to Customer Care.');
        return true;
      } catch (error) {
        console.error('Support message failed:', error);
        toast('Could not send your message. Please try again.');
        return false;
      }
    },
    [firebaseUser, pushNotification, toast]
  );

  const openProvider = (id: string) => {
    if (!dynamicProviderById[id]) return;
    setActiveProviderId(id);
  };

  const bookFromProfile = (p: ProviderProfileData) => {
    closeProvider();
    openBooking(`${p.category} — ${p.name}`, p);
  };

  const handleSelectLocation = async (
    label: string,
    detail: string,
    lat?: number,
    lng?: number
  ) => {
    const nextLat = typeof lat === 'number' && Number.isFinite(lat) ? lat : currentLocation.lat;
    const nextLng = typeof lng === 'number' && Number.isFinite(lng) ? lng : currentLocation.lng;
    setCurrentLocation({ label, detail, lat: nextLat, lng: nextLng });
    setLocationPickerOpen(false);
    toast(`Location set to ${label} · Providers sorted by distance`);

    if (firebaseUser) {
      try {
        await updateUserActiveLocation(firebaseUser.uid, {
          label,
          detail,
          lat: nextLat,
          lng: nextLng,
        });
      } catch (error) {
        console.error('Failed to persist active location:', error);
      }
    }
  };

  const handleSaveAddress = async (addr: {
    label: string;
    line: string;
    city: string;
    pin: string;
    landmark: string;
    detail: string;
    lat?: number;
    lng?: number;
  }) => {
    if (!firebaseUser) {
      const localRecord: SavedLocation = {
        id: `local_${Date.now()}`,
        ...addr,
      };
      setSavedLocations((prev) => [localRecord, ...prev]);
      toast('Address applied for this session. Sign in with Google to save permanently.');
      return;
    }
    try {
      const saved = await createSavedAddress(firebaseUser.uid, addr);
      setSavedLocations((prev) => [saved, ...prev]);
      toast('Address saved to your account.');
    } catch (error) {
      console.error('Save address failed:', error);
      toast('Could not save address. Please try again.');
    }
  };

  const handleDeleteAddress = async (addressId: string) => {
    if (!firebaseUser) {
      setSavedLocations((prev) => prev.filter((a) => a.id !== addressId));
      return;
    }
    try {
      await removeSavedAddress(firebaseUser.uid, addressId);
      setSavedLocations((prev) => prev.filter((a) => a.id !== addressId));
      toast('Saved address deleted.');
    } catch (error) {
      console.error('Delete address failed:', error);
      toast('Could not delete address.');
    }
  };

  const searchAll = () => {
    const q = globalSearch.trim();
    if (!q) {
      toast('Type a service, machine or vehicle to search.');
      return;
    }
    setSearchFilters({ ...DEFAULT_FILTER_STATE, query: q });
    navigate({ page: 'search' });
  };

  const activeCategory = mergedCategoryBySlug[activeCategorySlug] || mergedCategories[0] || ALL_CATEGORIES[0];
  const activeCategoryProviders = dynamicProvidersByCategory[activeCategory.slug] || [];
  const electricianShowcaseList = (dynamicProvidersByCategory.electrician || []).slice(0, 4);
  const popularShowcaseList = useMemo(
    () =>
      [...dynamicProviders]
        .sort((a, b) => a.distanceKm - b.distanceKm || b.rating - a.rating)
        .slice(0, 6),
    [dynamicProviders]
  );

  const showBackButton = currentPage !== 'home' && history.length > 1;
  const isAuthScreen = currentPage === 'login';
  const showCustomerChrome =
    !isAuthScreen &&
    !roleMismatch &&
    currentPage !== 'admin' &&
    currentPage !== 'partner' &&
    currentPage !== 'provider' &&
    (effectiveRole === 'customer' || !firebaseUser);
  const shortUserName = accountName.split(' ')[0] || 'Account';
  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );
  const myReviews = useMemo(
    () => (firebaseUser ? allReviews.filter((r) => r.ownerId === firebaseUser.uid) : []),
    [allReviews, firebaseUser]
  );
  const reviewByBookingId = useMemo(
    () => new Map(allReviews.map((r) => [r.bookingId, r])),
    [allReviews]
  );
  const activeProviderReviews = useMemo(
    () =>
      activeProvider ? allReviews.filter((r) => r.providerId === activeProvider.id) : [],
    [allReviews, activeProvider]
  );

  return (
    <>
      {showCustomerChrome && (
        <>
          <header className={headerScrolled ? 'scrolled' : undefined}>
            <nav className="nav">
              <a
                className="logo"
                href="#home"
                onClick={(e) => {
                  e.preventDefault();
                  setMenuOpen(false);
                  showPage('home');
                }}
              >
                SahaayFix
              </a>
              <div id="nv" className={`navlinks${menuOpen ? ' open' : ''}`}>
                <a
                  href="#home"
                  className={currentPage === 'home' ? 'is-current on' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    setMenuOpen(false);
                    showPage('home');
                  }}
                >
                  {t(language, 'navHome')}
                </a>
                <a
                  href="#home-services"
                  className={
                    currentPage === 'home-services' ||
                    (currentPage === 'category' && activeCategory.verticalPage === 'home-services')
                      ? 'is-current on'
                      : undefined
                  }
                  onClick={(e) => {
                    e.preventDefault();
                    setMenuOpen(false);
                    showPage('home-services');
                  }}
                >
                  {t(language, 'navHomeServices')}
                </a>
                <a
                  href="#agriculture"
                  className={
                    currentPage === 'agriculture' ||
                    (currentPage === 'category' && activeCategory.verticalPage === 'agriculture')
                      ? 'is-current on'
                      : undefined
                  }
                  onClick={(e) => {
                    e.preventDefault();
                    setMenuOpen(false);
                    showPage('agriculture');
                  }}
                >
                  {t(language, 'navAgriculture')}
                </a>
                <a
                  href="#construction"
                  className={
                    currentPage === 'construction' ||
                    (currentPage === 'category' && activeCategory.verticalPage === 'construction')
                      ? 'is-current on'
                      : undefined
                  }
                  onClick={(e) => {
                    e.preventDefault();
                    setMenuOpen(false);
                    showPage('construction');
                  }}
                >
                  {t(language, 'navConstruction')}
                </a>
                <a
                  href="#vehicles"
                  className={
                    currentPage === 'vehicles' ||
                    (currentPage === 'category' && activeCategory.verticalPage === 'vehicles')
                      ? 'is-current on'
                      : undefined
                  }
                  onClick={(e) => {
                    e.preventDefault();
                    setMenuOpen(false);
                    showPage('vehicles');
                  }}
                >
                  {t(language, 'navVehicles')}
                </a>
              </div>
              <div className="nav-actions">
                <button
                  className="icon-btn notification-btn"
                  aria-label={t(language, 'openNotifications')}
                  title={t(language, 'notifications')}
                  onClick={() => setNoticeOpen((o) => !o)}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#171a26" strokeWidth="2" aria-hidden="true">
                    <path d="M6 9a6 6 0 0112 0c0 6 2 8 2 8H4s2-2 2-8M10 21h4" />
                  </svg>
                  {unreadNotifCount > 0 && <i className="dot" />}
                </button>
                {firebaseUser ? (
                  <button
                    className="btn join-now-btn"
                    onClick={() => showPage('profile')}
                    aria-label={t(language, 'myAccountTitle')}
                  >
                    {shortUserName} · {t(language, 'navAccount')}
                  </button>
                ) : (
                  <button
                    className="btn join-now-btn"
                    onClick={() => showPage('login')}
                    aria-label={t(language, 'joinNow')}
                    disabled={!authReady}
                  >
                    {t(language, 'joinNow')}
                  </button>
                )}
                <button
                  id="mb"
                  type="button"
                  className="sf-menu-btn"
                  aria-label="Menu"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((o) => !o)}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" stroke="#171a26" strokeWidth="2" aria-hidden="true">
                    <path d="M4 7h16M4 12h16M4 17h16" />
                  </svg>
                </button>
              </div>
            </nav>
          </header>
        </>
      )}

      <NoticePanel
        language={language}
        isSignedIn={Boolean(firebaseUser)}
        open={noticeOpen}
        notifications={notifications}
        onClose={() => setNoticeOpen(false)}
        onMarkRead={handleMarkNotifRead}
        onMarkAllRead={handleMarkAllNotifsRead}
        onNavigateTarget={(target) => {
          const validPages: PageId[] = [
            'home',
            'orders',
            'profile',
            'provider',
            'reviews',
            'call-logs',
            'support',
            'terms',
            'privacy',
            'refund',
          ];
          if (validPages.includes(target as PageId)) {
            showPage(target as PageId);
          } else {
            showPage('orders');
          }
        }}
      />

      <main>
        {roleMismatch ? (
          <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 16px' }}>
            <div
              className="empty-filter-card"
              style={{
                maxWidth: 520,
                padding: '36px 28px',
                background: 'var(--card-bg, #fff)',
                border: '1px solid var(--line)',
                borderRadius: 24,
                boxShadow: '0 20px 40px rgba(0,0,0,0.08)',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: 52, marginBottom: 14 }}>⚠️</div>
              <h2 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 10px', color: 'var(--text)' }}>
                Role Mismatch
              </h2>
              <p style={{ fontSize: 15, lineHeight: 1.6, color: 'var(--muted)', margin: '0 0 24px' }}>
                {roleMismatch.message}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{
                    padding: '12px 28px',
                    fontSize: 15,
                    fontWeight: 600,
                    background: '#ef4444',
                    borderColor: '#ef4444',
                  }}
                  onClick={() => void handleSignOut()}
                >
                  🚪 Log Out
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            <button
              id="pageBackButton"
              className={`page-back-btn${showBackButton ? ' visible' : ''}`}
              type="button"
              onClick={goBackPage}
              aria-label={t(language, 'back')}
              title={t(language, 'back')}
            >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
          <span>{t(language, 'back')}</span>
        </button>

        {/* Home Page (Cinematic Hero + Glassmorphic Marketplace) */}
        <section
          id="home"
          className={`page cinematic-home${currentPage === 'home' ? ' active' : ''}`}
        >
          {catalogError && (
            <div className="status-banner is-error" role="alert" style={{ marginTop: 14 }}>
              <span>⚠️ {t(language, 'errorLoadProviders')}</span>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => void loadPublicCatalog()}
              >
                {t(language, 'retry')}
              </button>
            </div>
          )}

          <div
            className="hero cinematic-hero"
            id="cinematicHero"
            onMouseEnter={() => setHeroPaused(true)}
            onMouseLeave={() => setHeroPaused(false)}
          >
            <div className="hero-slides" aria-hidden="true">
              {HERO_SLIDES.map((s, idx) => (
                <div
                  key={s.slidePhoto}
                  className={`hero-slide${heroSlide === idx ? ' is-active' : ''}`}
                  style={{ '--hero-photo': `url('${s.slidePhoto}')` } as React.CSSProperties}
                />
              ))}
            </div>
            <div className="hero-shade" aria-hidden="true" />
            <div className="hero-mist" aria-hidden="true" />

            <div className="hero-copy">
              <div className="eyebrow hero-kicker">
                <span className="live-dot" />
                {t(language, 'heroKicker', { loc: currentLocation.label.toUpperCase() })}
              </div>
              <div className="hero-title-mask">
                <h1 id="cinematicTitle" className={heroSwitching ? 'is-switching' : undefined}>
                  {t(language, HERO_SLIDES[heroSlide].title1Key)}
                  <br />
                  <span>{t(language, HERO_SLIDES[heroSlide].title2Key)}</span>
                </h1>
              </div>
              <p
                id="cinematicDescription"
                className={heroSwitching ? 'is-switching' : undefined}
              >
                {t(language, HERO_SLIDES[heroSlide].descKey)}
              </p>

              <div className="location-search hero-search">
                <button
                  className="location-select location-trigger"
                  id="locationTrigger"
                  type="button"
                  onClick={() => setLocationPickerOpen(true)}
                  aria-label="Choose your location"
                >
                  <span id="currentLocationLabel">{currentLocation.label}</span>
                </button>
                <input
                  className="search-input"
                  id="globalSearch"
                  placeholder={t(language, 'heroSearchPlaceholder')}
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') searchAll();
                  }}
                />
                <button className="search-submit" onClick={searchAll} aria-label="Search">
                  ⌕
                </button>
              </div>

              <div className="trust-row hero-trust">
                <span>{t(language, 'trustLocal')}</span>
                <span>{t(language, 'trustBooking')}</span>
                <span>{t(language, 'trustCategories')}</span>
              </div>
            </div>

            <div className="hero-rail" aria-label="Explore SahaayFix categories">
              {HERO_SLIDES.map((s, idx) => (
                <button
                  key={s.thumbPhoto}
                  type="button"
                  className={`hero-thumb${heroSlide === idx ? ' active' : ''}`}
                  aria-label={t(language, s.railKey)}
                  aria-pressed={heroSlide === idx}
                  onClick={() => selectHeroSlide(idx)}
                >
                  <img src={s.thumbPhoto} alt={s.thumbAlt} />
                  <span>{t(language, s.railKey)}</span>
                </button>
              ))}
              <div className="hero-progress" aria-hidden="true">
                <i id="heroProgress" style={{ height: `${heroProgress}%` }} />
              </div>
            </div>

            <div className="hero-bottom-note">
              <span>SAHAAYFIX</span>
              <span>{t(language, 'heroBottomTag')}</span>
            </div>
          </div>

          <section className="section">
            <div className="section-head">
              <div>
                <h2>{t(language, 'exploreTitle')}</h2>
                <p>{t(language, 'exploreSubtitle')}</p>
              </div>
              <a
                className="view-link"
                href="#home-services"
                onClick={(e) => {
                  e.preventDefault();
                  showPage('home-services');
                }}
              >
                {t(language, 'viewAll')}
              </a>
            </div>
            <div className="category-grid">
              {homeExploreCategories.map((cat) => (
                <button
                  key={cat.title}
                  className="category"
                  onClick={() =>
                    cat.categorySlug ? openCategory(cat.categorySlug) : showPage(cat.targetPage)
                  }
                >
                  <span className="cat-icon">
                    <img
                      src={cat.photo}
                      alt={
                        cat.categorySlug
                          ? translateCategoryTitle(language, cat.categorySlug, cat.title)
                          : cat.title
                      }
                      referrerPolicy="no-referrer"
                    />
                  </span>
                  <span>
                    <strong>
                      {cat.categorySlug
                        ? translateCategoryTitle(language, cat.categorySlug, cat.title)
                        : cat.title}
                    </strong>
                    <small>{cat.subtitle}</small>
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="section">
            <div className="section-head">
              <div>
                <h2>{t(language, 'browseMarketTitle')}</h2>
                <p>{t(language, 'browseMarketSubtitle')}</p>
              </div>
            </div>
            <div className="market-grid">
              <article className="market-card">
                <div className="market-banner home-theme">
                  <div>
                    <h3>{t(language, 'marketHomeTitle')}</h3>
                    <p>{t(language, 'marketHomeDesc')}</p>
                  </div>
                  <span className="big-emoji" aria-hidden="true" />
                </div>
                <div className="market-bottom">
                  <small>{t(language, 'marketHomeMeta')}</small>
                  <button className="btn btn-outline" onClick={() => showPage('home-services')}>
                    {t(language, 'exploreBtn')}
                  </button>
                </div>
              </article>
              <article className="market-card">
                <div className="market-banner agri-theme">
                  <div>
                    <h3>{t(language, 'marketAgriTitle')}</h3>
                    <p>{t(language, 'marketAgriDesc')}</p>
                  </div>
                  <span className="big-emoji" aria-hidden="true" />
                </div>
                <div className="market-bottom">
                  <small>{t(language, 'marketAgriMeta')}</small>
                  <button className="btn btn-green" onClick={() => showPage('agriculture')}>
                    {t(language, 'exploreBtn')}
                  </button>
                </div>
              </article>
              <article className="market-card">
                <div className="market-banner build-theme">
                  <div>
                    <h3>{t(language, 'marketBuildTitle')}</h3>
                    <p>{t(language, 'marketBuildDesc')}</p>
                  </div>
                  <span className="big-emoji" aria-hidden="true" />
                </div>
                <div className="market-bottom">
                  <small>{t(language, 'marketBuildMeta')}</small>
                  <button className="btn btn-yellow" onClick={() => showPage('construction')}>
                    {t(language, 'exploreBtn')}
                  </button>
                </div>
              </article>
              <article className="market-card">
                <div className="market-banner vehicle-theme">
                  <div>
                    <h3>{t(language, 'marketVehicleTitle')}</h3>
                    <p>{t(language, 'marketVehicleDesc')}</p>
                  </div>
                  <span className="big-emoji" aria-hidden="true" />
                </div>
                <div className="market-bottom">
                  <small>{t(language, 'marketVehicleMeta')}</small>
                  <button className="btn btn-outline" onClick={() => showPage('vehicles')}>
                    {t(language, 'exploreBtn')}
                  </button>
                </div>
              </article>
            </div>
          </section>

          <section className="section">
            <div className="section-head">
              <div>
                <h2>{t(language, 'popularNear', { loc: currentLocation.label })}</h2>
                <p>{t(language, 'sortedNearest', { loc: currentLocation.label })}</p>
              </div>
              <a
                className="view-link"
                href="#search"
                onClick={(e) => {
                  e.preventDefault();
                  setSearchFilters({ ...DEFAULT_FILTER_STATE });
                  showPage('search');
                }}
              >
                {t(language, 'seeAllProviders')}
              </a>
            </div>
            <div className="provider-grid">
              {popularNearGokak.map((prov) => (
                <article className="provider" key={prov.title}>
                  <div className="provider-top">
                    <div className="avatar">
                      <img src={prov.photo} alt={prov.title} referrerPolicy="no-referrer" />
                    </div>
                    <div>
                      <h4>{prov.title}</h4>
                      <small>
                        {translateCategoryTitle(language, prov.categorySlug, prov.category)}
                      </small>
                    </div>
                  </div>
                  <div className="provider-meta">
                    <span className="star">★ {prov.rating}</span>
                    <span>
                      ●{' '}
                      {dynamicProvidersByCategory[prov.categorySlug]?.[0]?.distance ||
                        t(language, 'nearby')}
                    </span>
                  </div>
                  <button
                    className="btn btn-outline btn-block"
                    onClick={() => openCategory(prov.categorySlug)}
                  >
                    {t(language, 'viewDetails')}
                  </button>
                </article>
              ))}
            </div>
          </section>

          <section className="provider-showcase" aria-label="Nearby service providers">
            <div className="section-head">
              <div>
                <h2>
                  {t(language, 'electriciansNear', { loc: currentLocation.label })}{' '}
                  <span style={{ fontSize: 14, color: '#8a96a8', fontWeight: 500 }}>
                    {t(language, 'nearestCount', { count: electricianShowcaseList.length })}
                  </span>
                </h2>
                <p>{t(language, 'electriciansSub')}</p>
              </div>
              <a
                className="view-link"
                href="#electrician"
                onClick={(e) => {
                  e.preventDefault();
                  openCategory('electrician');
                }}
              >
                {t(language, 'viewAll')}
              </a>
            </div>
            {catalogLoading && (
              <div className="status-banner is-loading" role="status" style={{ margin: '0 22px 12px' }}>
                <span>⏳ {t(language, 'loadingProviders')}</span>
              </div>
            )}
            <div className="provider-scroll">
              {electricianShowcaseList.map((tile) => (
                <article
                  key={tile.id}
                  className="provider-tile"
                  onClick={() => openProvider(tile.id)}
                >
                  <img
                    className="provider-photo"
                    src={tile.photo || DEFAULT_AVATAR_SVG}
                    alt={tile.name}
                    referrerPolicy="no-referrer"
                  />
                  <h3>{tile.name}</h3>
                  <div className="provider-kind">
                    {translateCategoryTitle(language, tile.categorySlug, tile.category)}
                    <span className={`source-chip${tile.phone ? ' is-live' : ''}`}>
                      {tile.phone ? t(language, 'registeredBadge') : t(language, 'sampleBadge')}
                    </span>
                  </div>
                  <div className="provider-line">
                    <span>★ {tile.rating.toFixed(1)}</span>
                    <span>📍 {tile.distance}</span>
                  </div>
                  <button
                    className="tile-call"
                    onClick={(e) => {
                      e.stopPropagation();
                      openProvider(tile.id);
                    }}
                  >
                    {t(language, 'viewProfileArrow')}
                  </button>
                </article>
              ))}
            </div>
            <div className="section-head" style={{ marginTop: 8 }}>
              <div>
                <h2>{t(language, 'nearestProsTitle')}</h2>
                <p>{t(language, 'nearestProsSub', { loc: currentLocation.label })}</p>
              </div>
            </div>
            <div className="provider-scroll">
              {popularShowcaseList.map((tile) => (
                <article
                  key={`pop-${tile.id}`}
                  className="provider-tile"
                  onClick={() => openProvider(tile.id)}
                >
                  <img
                    className="provider-photo"
                    src={tile.photo || DEFAULT_AVATAR_SVG}
                    alt={tile.name}
                    referrerPolicy="no-referrer"
                  />
                  <h3>{tile.name}</h3>
                  <div className="provider-kind">
                    {translateCategoryTitle(language, tile.categorySlug, tile.category)}
                    <span className={`source-chip${tile.phone ? ' is-live' : ''}`}>
                      {tile.phone ? t(language, 'registeredBadge') : t(language, 'sampleBadge')}
                    </span>
                  </div>
                  <div className="provider-line">
                    <span>★ {tile.rating.toFixed(1)}</span>
                    <span>📍 {tile.distance}</span>
                  </div>
                  <button
                    className="tile-call"
                    onClick={(e) => {
                      e.stopPropagation();
                      openProvider(tile.id);
                    }}
                  >
                    {t(language, 'viewDetailsArrow')}
                  </button>
                </article>
              ))}
            </div>
          </section>

          <div className="promo">
            <div className="promo-left">
              <div className="promo-icon">⚡</div>
              <div>
                <h3>{t(language, 'promoTitle')}</h3>
                <p>{t(language, 'promoDesc')}</p>
              </div>
            </div>
            <button
              className="btn btn-primary"
              onClick={() => openBooking('Instant Booking', null, true)}
            >
              {t(language, 'requestServiceBtn')}
            </button>
          </div>
        </section>

        {/* Vertical Overview Pages: Home Services, Agriculture, Construction, Vehicles */}
        {VERTICAL_PAGES.map((cfg) => {
          const vMeta = VERTICAL_META[cfg.vertical];
          const vCategories = mergedCategoriesByVertical[cfg.vertical];
          const vFilters = verticalFilters[cfg.vertical];
          const vProviders = dynamicProviders.filter((p) => p.vertical === cfg.vertical);
          const q = vFilters.query.trim().toLowerCase();

          const filteredCategories = q
            ? vCategories.filter((cat) =>
                `${cat.title} ${cat.shortTitle} ${cat.subtitle} ${cat.keywords.join(' ')}`
                  .toLowerCase()
                  .includes(q)
              )
            : vCategories;

          const filteredProviders = filterAndSortProviders(vProviders, vFilters);
          const filtersActive = hasActiveFilters(vFilters);
          const verticalLabel = translateVerticalLabel(language, cfg.vertical, vMeta.label);
          const eyebrowKey = `verticalEyebrow_${cfg.vertical}` as const;
          const headingKey = `verticalHeading_${cfg.vertical}` as const;
          const descKey = `verticalDesc_${cfg.vertical}` as const;

          return (
            <section
              key={cfg.pageId}
              id={cfg.pageId}
              className={`page${currentPage === cfg.pageId ? ' active' : ''}`}
            >
              <div className="page-title">
                <div className="glass-panel">
                  <div className="eyebrow">{t(language, eyebrowKey)}</div>
                  <h1>{t(language, headingKey)}</h1>
                  <p>{t(language, descKey)}</p>
                </div>
              </div>

              {catalogLoading && (
                <div className="status-banner is-loading" role="status">
                  <span>⏳ {t(language, 'loadingProviders')}</span>
                </div>
              )}
              {catalogError && (
                <div className="status-banner is-error" role="alert">
                  <span>⚠️ {t(language, 'errorLoadProviders')}</span>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => void loadPublicCatalog()}
                  >
                    {t(language, 'retry')}
                  </button>
                </div>
              )}

              <FilterBar
                language={language}
                filters={vFilters}
                onChange={(next) =>
                  setVerticalFilters((prev) => ({ ...prev, [cfg.vertical]: next }))
                }
                priceOptions={vMeta.priceOptions}
                searchPlaceholder={vMeta.searchPlaceholder}
                resultCount={filteredProviders.length}
                categoryOptions={vCategories}
                selectedCategorySlug="all"
                onSelectCategory={(slug) => {
                  if (slug !== 'all') openCategory(slug);
                }}
                allCategoriesLabel={verticalLabel}
              />

              {filteredCategories.length > 0 && (
                <div className="category-grid" id={cfg.listId}>
                  {filteredCategories.map((cat) => {
                    const count = dynamicProvidersByCategory[cat.slug]?.length || 0;
                    const catTitle = translateCategoryTitle(language, cat.slug, cat.title);
                    return (
                      <button
                        key={cat.slug}
                        className="category"
                        onClick={() => openCategory(cat.slug)}
                      >
                        <span className="cat-icon">
                          <img src={cat.photo} alt={catTitle} referrerPolicy="no-referrer" />
                        </span>
                        <span>
                          <strong>{catTitle}</strong>
                          <small>
                            {cat.subtitle} · {t(language, 'providersCount', { count })}
                          </small>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="section">
                <div className="section-head">
                  <div>
                    <h2>
                      {filtersActive
                        ? `${verticalLabel} · ${t(language, 'showingCountMany', {
                            count: filteredProviders.length,
                          })}`
                        : t(language, 'nearLocation', {
                            title: verticalLabel,
                            loc: currentLocation.label,
                          })}
                    </h2>
                    <p>{t(language, 'sortedNearest', { loc: currentLocation.label })}</p>
                  </div>
                </div>

                {filteredProviders.length > 0 ? (
                  <div className="listing-provider-grid">
                    {filteredProviders.map((prov) => (
                      <ProviderCard
                        key={prov.id}
                        language={language}
                        provider={prov}
                        onOpenProfile={openProvider}
                        onBook={openBookingFromCard}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="empty-filter-card">
                    <div style={{ fontSize: 40 }}>🔎</div>
                    <h3>{t(language, 'noMatches')}</h3>
                    <p>{t(language, 'adjustFiltersHint')}</p>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() =>
                        setVerticalFilters((prev) => ({
                          ...prev,
                          [cfg.vertical]: { ...DEFAULT_FILTER_STATE },
                        }))
                      }
                    >
                      {t(language, 'resetFilters')}
                    </button>
                  </div>
                )}
              </div>
            </section>
          );
        })}

        {/* Dedicated Category Listing Page */}
        <CategoryListingPage
          language={language}
          active={currentPage === 'category'}
          category={activeCategory}
          siblingCategories={mergedCategoriesByVertical[activeCategory.vertical]}
          locationLabel={currentLocation.label}
          providers={activeCategoryProviders}
          filters={categoryFilters}
          catalogLoading={catalogLoading}
          catalogError={catalogError}
          onRetryCatalog={() => void loadPublicCatalog()}
          onFiltersChange={setCategoryFilters}
          onSelectCategory={(slug) => openCategory(slug)}
          onNavigateVertical={(page) => showPage(page)}
          onOpenProfile={openProvider}
          onBook={openBookingFromCard}
          onResetFilters={() => setCategoryFilters({ ...DEFAULT_FILTER_STATE })}
        />

        {/* Global Search Results Page */}
        <SearchResultsPage
          language={language}
          active={currentPage === 'search'}
          locationLabel={currentLocation.label}
          allCategories={mergedCategories}
          allProviders={dynamicProviders}
          filters={searchFilters}
          catalogLoading={catalogLoading}
          catalogError={catalogError}
          onRetryCatalog={() => void loadPublicCatalog()}
          onFiltersChange={setSearchFilters}
          onSelectCategory={(slug) => openCategory(slug)}
          onOpenProfile={openProvider}
          onBook={openBookingFromCard}
          onResetFilters={() => setSearchFilters({ ...DEFAULT_FILTER_STATE })}
        />

        {/* Orders Page */}
        <section id="orders" className={`page${currentPage === 'orders' ? ' active' : ''}`}>
          <div className="page-title">
            <div className="eyebrow">{t(language, 'ordersEyebrow')}</div>
            <h1>{t(language, 'myOrdersTitle')}</h1>
            <p>{t(language, 'myOrdersSub')}</p>
          </div>
          {!firebaseUser ? (
            <div
              style={{
                background: '#fff',
                border: '1px solid var(--line)',
                borderRadius: 20,
                padding: 28,
                textAlign: 'center',
                maxWidth: 650,
                margin: '20px auto',
              }}
            >
              <div style={{ fontSize: 52 }}>🔐</div>
              <h2 style={{ margin: '10px 0 6px', fontWeight: 700, fontSize: 22 }}>
                {t(language, 'signInOrdersTitle')}
              </h2>
              <p style={{ color: 'var(--muted)', lineHeight: 1.6, margin: '0 0 18px' }}>
                {t(language, 'signInOrdersSub')}
              </p>
              <button className="btn btn-primary" onClick={() => showPage('login')}>
                {t(language, 'signInGoogle')}
              </button>
            </div>
          ) : (() => {
            const counts: Record<'all' | BookingStatus, number> = {
              all: bookings.length,
              pending: bookings.filter((b) => b.status === 'pending').length,
              accepted: bookings.filter((b) => b.status === 'accepted').length,
              completed: bookings.filter((b) => b.status === 'completed').length,
              cancelled: bookings.filter((b) => b.status === 'cancelled').length,
            };
            const visibleOrders =
              orderTab === 'all'
                ? bookings
                : bookings.filter((b) => b.status === orderTab);
            const tabs: Array<{ id: 'all' | BookingStatus; label: string }> = [
              { id: 'all', label: translateStatus(language, 'all') },
              { id: 'pending', label: translateStatus(language, 'pending') },
              { id: 'accepted', label: translateStatus(language, 'accepted') },
              { id: 'completed', label: translateStatus(language, 'completed') },
              { id: 'cancelled', label: translateStatus(language, 'cancelled') },
            ];
            return (
              <>
                <div className="order-tabs" role="tablist" aria-label="Filter orders by status">
                  {tabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={orderTab === tab.id}
                      className={`order-tab${orderTab === tab.id ? ' is-active' : ''}`}
                      onClick={() => setOrderTab(tab.id)}
                    >
                      {tab.label} <span>{counts[tab.id]}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    className="btn btn-outline refresh-dash-btn"
                    disabled={refreshingOrders}
                    onClick={() => void refreshCustomerOrders()}
                  >
                    {refreshingOrders ? t(language, 'syncing') : t(language, 'refresh')}
                  </button>
                </div>

                {refreshingOrders && (
                  <div className="status-banner is-loading" role="status" style={{ maxWidth: 760, margin: '0 auto 12px' }}>
                    <span>⏳ {t(language, 'loadingOrders')}</span>
                  </div>
                )}
                {ordersError && (
                  <div className="status-banner is-error" role="alert" style={{ maxWidth: 760, margin: '0 auto 12px' }}>
                    <span>⚠️ {t(language, 'errorLoadOrders')}</span>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => void refreshCustomerOrders()}
                    >
                      {t(language, 'retry')}
                    </button>
                  </div>
                )}

                {visibleOrders.length === 0 ? (
                  <div
                    style={{
                      background: '#fff',
                      border: '1px solid var(--line)',
                      borderRadius: 20,
                      padding: 28,
                      textAlign: 'center',
                      maxWidth: 650,
                      margin: '20px auto',
                    }}
                  >
                    <div style={{ fontSize: 52 }}>📋</div>
                    <h2 style={{ margin: '10px 0 6px', fontWeight: 700, fontSize: 22 }}>
                      {orderTab === 'all'
                        ? t(language, 'noOrdersTitle')
                        : t(language, 'noFilteredOrdersTitle', {
                            status: translateStatus(language, orderTab),
                          })}
                    </h2>
                    <p style={{ color: 'var(--muted)', lineHeight: 1.6, margin: '0 0 18px' }}>
                      {orderTab === 'all'
                        ? t(language, 'noOrdersSub')
                        : t(language, 'noFilteredOrdersSub')}
                    </p>
                    <button
                      className="btn btn-primary"
                      onClick={() =>
                        orderTab === 'all' ? showPage('home') : setOrderTab('all')
                      }
                    >
                      {orderTab === 'all'
                        ? t(language, 'exploreServices')
                        : t(language, 'showAllOrders')}
                    </button>
                  </div>
                ) : (
                  <div className="orders-list">
                    {visibleOrders.map((order) => (
                      <article className="order-card" key={order.id}>
                        <div className="order-card-head">
                          <div>
                            <span className={`order-type-pill is-${order.bookingType}`}>
                              {order.bookingType === 'rental'
                                ? t(language, 'typeRental')
                                : t(language, 'typeService')}
                            </span>
                            <h3>{order.serviceName}</h3>
                          </div>
                          <span className={`order-status is-${order.status}`}>
                            {translateStatus(language, order.status)}
                          </span>
                        </div>

                        <div className="order-meta">
                          <div>
                            <strong>{order.providerName || order.serviceName}</strong>
                            {order.providerPhone && (
                              <>
                                {' '}
                                ·{' '}
                                <a
                                  href={`tel:${order.providerPhone}`}
                                  className="link"
                                  onClick={() =>
                                    handleLogCall(
                                      order.providerName || order.serviceName,
                                      order.providerPhone!,
                                      'My Orders'
                                    )
                                  }
                                >
                                  +91 {order.providerPhone}
                                </a>
                              </>
                            )}{' '}
                            · {order.customerName}
                            {order.isInstant && (
                              <span className="instant-badge" style={{ marginLeft: 8 }}>
                                {t(language, 'instantBadge')}
                              </span>
                            )}
                          </div>
                          {(order.bookingDate || order.timeSlot) && (
                            <div>
                              🗓 {order.bookingDate || 'Flexible'}{' '}
                              {order.timeSlot ? `at ${order.timeSlot}` : ''}
                            </div>
                          )}
                          {order.address && <div>📍 {order.address}</div>}

                          {order.bookingType === 'rental' && order.rentalUnit !== 'none' && (
                            <div className="order-rental-details">
                              <span>
                                Rate: {formatInr(order.unitRate)}/{order.rentalUnit} ×{' '}
                                {order.duration} {order.rentalUnit}
                                {order.duration > 1 ? 's' : ''}
                              </span>
                              <span>
                                {order.withOperator
                                  ? `With ${
                                      ['car', 'bike', 'driver', 'goods-vehicle', 'tempo-traveller', 'auto'].includes(
                                        order.categorySlug
                                      )
                                        ? 'driver'
                                        : 'operator'
                                    } (+${formatInr(order.operatorFee)}/${order.rentalUnit})`
                                  : `Without ${
                                      ['car', 'bike', 'driver', 'goods-vehicle', 'tempo-traveller', 'auto'].includes(
                                        order.categorySlug
                                      )
                                        ? 'driver'
                                        : 'operator'
                                    }`}
                              </span>
                              {order.totalPrice > 0 && (
                                <strong className="order-total-price">
                                  {t(language, 'totalLabel')} {formatInr(order.totalPrice)}
                                </strong>
                              )}
                            </div>
                          )}

                          {order.bookingType === 'service' && order.totalPrice > 0 && (
                            <div>
                              <strong className="order-total-price">
                                {t(language, 'estCharge')} {formatInr(order.totalPrice)}
                              </strong>
                            </div>
                          )}

                          {order.problemDescription && (
                            <div className="order-problem-text">
                              “{order.problemDescription}”
                            </div>
                          )}
                        </div>

                        {order.photoDataUrl && (
                          <div className="order-photo-wrap">
                            <img
                              src={order.photoDataUrl}
                              alt="Problem photo attached to booking"
                              className="order-photo-thumb"
                            />
                          </div>
                        )}

                        {order.status === 'accepted' && (
                          <CustomerLiveTrackingCard
                            dispatchId={order.id}
                            jobLat={order.lat}
                            jobLng={order.lng}
                            onDispatchUpdate={handleLiveDispatchUpdate}
                          />
                        )}

                        <div className="order-actions" style={{ gap: 8, flexWrap: 'wrap' }}>
                          {order.providerPhone && (
                            <a
                              href={`tel:${order.providerPhone}`}
                              className="btn btn-outline"
                              onClick={() =>
                                handleLogCall(
                                  order.providerName || order.serviceName,
                                  order.providerPhone!,
                                  'My Orders'
                                )
                              }
                            >
                              {t(language, 'call')}
                            </a>
                          )}
                          {order.status === 'accepted' &&
                            (() => {
                              const waUrl = buildWhatsAppUrl(order.providerPhone, {
                                bookingId: order.id,
                                bookingDate: order.bookingDate,
                                timeSlot: order.timeSlot,
                                serviceName: order.serviceName,
                                senderRole: 'customer',
                              });
                              if (!waUrl) return null;
                              return (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="btn sf-whatsapp-btn"
                                >
                                  Message on WhatsApp
                                </a>
                              );
                            })()}
                          {(order.status === 'pending' || order.status === 'accepted') && (
                            <button
                              type="button"
                              className="btn btn-outline"
                              onClick={() => void handleCancelBooking(order)}
                            >
                              {t(language, 'cancelBooking')}
                            </button>
                          )}
                          {order.status === 'completed' &&
                            (() => {
                              const existing = reviewByBookingId.get(order.id);
                              if (existing) {
                                return (
                                  <span className="review-stars-badge">
                                    {renderStars(existing.rating)} {t(language, 'ratedBadge')}
                                  </span>
                                );
                              }
                              return (
                                <button
                                  type="button"
                                  className="btn btn-primary"
                                  onClick={() => setReviewTargetBooking(order)}
                                >
                                  {t(language, 'rateAndReview')}
                                </button>
                              );
                            })()}
                        </div>
                        {orderActionErrorById[order.id] && (
                          <small
                            className="sf-share-err"
                            role="alert"
                            style={{ display: 'block', marginTop: 8 }}
                          >
                            {orderActionErrorById[order.id]}
                          </small>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </>
            );
          })()}
        </section>

        {/* Profile Page */}
        <section id="profile" className={`page${currentPage === 'profile' ? ' active' : ''}`}>
          <div className="account-page">
            <div className="account-heading">
              <button
                className="back"
                type="button"
                onClick={() => showPage('home')}
                aria-label={t(language, 'back')}
              >
                ←
              </button>
              <div>
                <h1>{t(language, 'myAccountTitle')}</h1>
                <p>{t(language, 'myAccountSub')}</p>
              </div>
            </div>
            {accountLoading && (
              <div className="status-banner is-loading" role="status">
                <span>⏳ {t(language, 'loadingAccount')}</span>
              </div>
            )}
            {accountError && firebaseUser && (
              <div className="status-banner is-error" role="alert">
                <span>⚠️ {t(language, 'errorLoadAccount')}</span>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => void hydrateUserData(firebaseUser)}
                >
                  {t(language, 'retry')}
                </button>
              </div>
            )}
            <div className="account-hero">
              <div className="account-user">
                <button
                  type="button"
                  className="account-avatar-wrap"
                  aria-label={t(language, 'changePhoto')}
                  title={t(language, 'changePhoto')}
                  onClick={() => {
                    if (!firebaseUser) {
                      toast(t(language, 'signInPhotoPrompt'));
                      showPage('login');
                      return;
                    }
                    setPhotoModalOpen(true);
                  }}
                >
                  <div className="account-avatar-large" id="accountInitial">
                    {accountPhoto ? (
                      <img src={accountPhoto} alt={accountName} />
                    ) : (
                      accountName.charAt(0).toUpperCase()
                    )}
                  </div>
                  <span className="avatar-edit-badge" aria-hidden="true">
                    📷
                  </span>
                </button>
                <div>
                  <div className="account-name-row">
                    <h2 id="accountName">{accountName}</h2>
                    {firebaseUser && (
                      <span className={`role-badge is-${userRole}`}>
                        {userRole === 'admin'
                          ? t(language, 'roleAdmin')
                          : userRole === 'partner'
                            ? t(language, 'rolePartner')
                            : t(language, 'roleCustomer')}
                      </span>
                    )}
                  </div>
                  <p>✉️ {accountEmail || t(language, 'signInGoogle')}</p>
                  <p>
                    ☎️{' '}
                    {firebaseUser ? (
                      <button
                        type="button"
                        onClick={() => setMobileModalOpen(true)}
                        id="accountPhone"
                      >
                        {accountMobile ? `+91 ${accountMobile}` : t(language, 'addMobilePrompt')}
                      </button>
                    ) : (
                      <button type="button" onClick={() => showPage('login')} id="accountPhone">
                        {t(language, 'signInAddMobile')}
                      </button>
                    )}
                  </p>
                </div>
              </div>
            </div>

            <div className="account-grid">
              <button className="account-tile" onClick={() => showPage('orders')}>
                <span className="tile-icon">▣</span>
                <strong>
                  {t(language, 'tileOrders')} <span style={{ float: 'right' }}>›</span>
                </strong>
                <small>{t(language, 'savedCount', { count: bookings.length })}</small>
              </button>
              <button className="account-tile" onClick={() => showPage('reviews')}>
                <span className="tile-icon">♡</span>
                <strong>
                  {t(language, 'tileReviews')} <span style={{ float: 'right' }}>›</span>
                </strong>
                <small>
                  {myReviews.length
                    ? t(language, 'postedCount', { count: myReviews.length })
                    : t(language, 'yourRatings')}
                </small>
              </button>
              <button className="account-tile" onClick={() => setLocationPickerOpen(true)}>
                <span className="tile-icon">⌖</span>
                <strong>
                  {t(language, 'tileAddresses')} <span style={{ float: 'right' }}>›</span>
                </strong>
                <small>
                  {savedLocations.length
                    ? t(language, 'savedCount', { count: savedLocations.length })
                    : t(language, 'savedPlaces')}
                </small>
              </button>
            </div>
            <h2 className="account-section-title">{t(language, 'preferencesTitle')}</h2>
            <p className="account-subtitle">{t(language, 'preferencesSub')}</p>
            <div className="account-setting">
              <span className="tile-icon">文</span>
              <span>
                <strong>{t(language, 'appLanguage')}</strong>
                <small>{t(language, 'chooseLanguage')}</small>
              </span>
              <select
                aria-label={t(language, 'appLanguage')}
                value={normalizeLanguage(language)}
                onChange={(e) => {
                  void handleLanguageChange(e.target.value);
                  toast(`${e.target.value}`);
                }}
              >
                <option value="English">English</option>
                <option value="ಕನ್ನಡ">ಕನ್ನಡ</option>
                <option value="हिन्दी">हिन्दी</option>
              </select>
            </div>
            <h2 className="account-section-title">{t(language, 'moreOptionsTitle')}</h2>
            <p className="account-subtitle">{t(language, 'moreOptionsSub')}</p>
            <button className="account-setting" onClick={() => showPage('call-logs')}>
              <span className="tile-icon">☎</span>
              <span>
                <strong>{t(language, 'callLogsTitle')}</strong>
                <small>
                  {callLogs.length
                    ? t(language, 'callsLoggedCount', { count: callLogs.length })
                    : t(language, 'viewCallHistory')}
                </small>
              </span>
              <span className="chevron">›</span>
            </button>
            <button className="account-setting" onClick={() => setNoticeOpen(true)}>
              <span className="tile-icon">♧</span>
              <span>
                <strong>{t(language, 'notifications')}</strong>
                <small>
                  {unreadNotifCount > 0
                    ? t(language, 'notificationsSubUnread', { count: unreadNotifCount })
                    : t(language, 'notificationsSubEmpty')}
                </small>
              </span>
              <span className="chevron">›</span>
            </button>
            <button className="account-setting" onClick={() => showPage('support')}>
              <span className="tile-icon">❔</span>
              <span>
                <strong>{t(language, 'helpSupportTitle')}</strong>
                <small>{t(language, 'helpSupportSub')}</small>
              </span>
              <span className="chevron">›</span>
            </button>
            <button className="account-setting" onClick={() => showPage('terms')}>
              <span className="tile-icon">ⓘ</span>
              <span>
                <strong>{t(language, 'aboutTitle')}</strong>
                <small>{t(language, 'aboutSub')}</small>
              </span>
              <span className="chevron">›</span>
            </button>
            {firebaseUser ? (
              <button
                className="account-setting"
                onClick={() => void handleSignOut()}
                style={{ color: '#c43241' }}
              >
                <span className="tile-icon" style={{ background: '#feecee', color: '#c43241' }}>
                  ↪
                </span>
                <span>
                  <strong>{t(language, 'signOut')}</strong>
                  <small>{accountEmail}</small>
                </span>
                <span className="chevron">›</span>
              </button>
            ) : (
              <button className="account-setting" onClick={() => showPage('login')}>
                <span className="tile-icon">🔐</span>
                <span>
                  <strong>{t(language, 'signInGoogle')}</strong>
                  <small>{t(language, 'signInSub')}</small>
                </span>
                <span className="chevron">›</span>
              </button>
            )}
          </div>
        </section>

        {/* Partner Registration & Dashboard Hub (/partner) */}
        <ProviderHub
          language={language}
          active={currentPage === 'partner' || currentPage === 'provider'}
          uid={firebaseUser?.uid || null}
          emailVerified={Boolean(firebaseUser?.emailVerified)}
          emailAddress={firebaseUser?.email || accountEmail}
          authBusy={authBusy}
          userRole={userRole}
          categories={mergedCategories}
          defaultName={accountName}
          defaultPhone={accountMobile}
          activeLocation={currentLocation}
          provider={myProvider}
          idProof={myIdProof}
          allReviews={allReviews}
          onProviderSaved={(savedProv, savedProof) => {
            setMyProvider(savedProv);
            setMyIdProof(savedProof);
            setRegisteredProviders((prev) => {
              const rest = prev.filter((p) => p.id !== savedProv.id);
              return savedProv.approvalStatus === 'approved' ? [savedProv, ...rest] : rest;
            });
            void loadPublicCatalog();
            void pushNotification(
              savedProv.approvalStatus === 'approved'
                ? 'Provider listing updated'
                : 'Partner application submitted',
              savedProv.approvalStatus === 'approved'
                ? `${savedProv.businessName} is live in ${savedProv.serviceArea}.`
                : `${savedProv.businessName} is pending admin review before going live.`,
              'provider',
              'partner'
            );
          }}
          onCatalogChanged={loadPublicCatalog}
          onRefreshStatus={refreshPartnerIdentity}
          refreshingStatus={refreshingPartnerStatus}
          onLogCall={handleLogCall}
          onSignInPrompt={() => showPage('login')}
          onResendVerification={handleResendVerification}
          onCheckEmailVerified={handleCheckEmailVerified}
          onToast={toast}
          onSignOut={() => void handleSignOut()}
        />

        {/* Platform Governance Console (/admin) */}
        <AdminPage
          language={language}
          active={currentPage === 'admin'}
          uid={firebaseUser?.uid || null}
          isAdmin={isAdminUser}
          managedCategoryConfigs={managedCategories}
          allReviews={allReviews}
          onSignInPrompt={() => showPage('login')}
          onSignOut={() => void handleSignOut()}
          onCatalogChanged={loadPublicCatalog}
          onToast={toast}
        />

        {/* My Reviews Page */}
        <MyReviewsPage
          language={language}
          active={currentPage === 'reviews'}
          isSignedIn={Boolean(firebaseUser)}
          loading={catalogLoading || accountLoading}
          error={catalogError}
          onRetry={() => void loadPublicCatalog()}
          reviews={myReviews}
          onExploreOrders={() => {
            setOrderTab('completed');
            showPage('orders');
          }}
          onSignInPrompt={() => showPage('login')}
        />

        {/* Call Logs Page */}
        <CallLogsPage
          language={language}
          active={currentPage === 'call-logs'}
          isSignedIn={Boolean(firebaseUser)}
          loading={accountLoading}
          error={accountError}
          onRetry={() => {
            if (firebaseUser) void hydrateUserData(firebaseUser);
          }}
          logs={callLogs}
          onLogCall={handleLogCall}
          onDeleteLog={handleDeleteCallLog}
          onSignInPrompt={() => showPage('login')}
        />

        {/* Customer Care Messages Page */}
        <CustomerCarePage
          language={language}
          active={currentPage === 'support'}
          isSignedIn={Boolean(firebaseUser)}
          loading={accountLoading}
          error={accountError}
          onRetry={() => {
            if (firebaseUser) void hydrateUserData(firebaseUser);
          }}
          bookings={bookings}
          messages={supportMessages}
          onSubmitMessage={handleSubmitSupportMessage}
          onSignInPrompt={() => showPage('login')}
          onToast={toast}
        />

        {/* Legal Placeholder Pages */}
        <LegalPage
          language={language}
          id="terms"
          active={currentPage === 'terms'}
          onNavigate={(p) => showPage(p)}
        />
        <LegalPage
          language={language}
          id="privacy"
          active={currentPage === 'privacy'}
          onNavigate={(p) => showPage(p)}
        />
        <LegalPage
          language={language}
          id="refund"
          active={currentPage === 'refund'}
          onNavigate={(p) => showPage(p)}
        />

        {/* Login Page (Email & Password + Google Sign-In + Save Mobile Number) */}
        <LoginPage
          active={currentPage === 'login'}
          isSignedIn={Boolean(firebaseUser)}
          emailVerified={Boolean(firebaseUser?.emailVerified)}
          userDisplayName={accountName}
          userEmail={accountEmail}
          existingMobile={accountMobile}
          language={language}
          onLanguageChange={(val) => void handleLanguageChange(val)}
          consent={loginConsent}
          onConsentChange={setLoginConsent}
          authBusy={authBusy}
          onGoogleSignIn={() => void handleGoogleSignIn()}
          onEmailSignIn={handleEmailSignIn}
          onEmailSignUp={handleEmailSignUp}
          onPasswordReset={handlePasswordReset}
          onCheckEmailVerified={handleCheckEmailVerified}
          onResendVerification={handleResendVerification}
          onSignOut={() => void handleSignOut()}
          onSaveMobile={handleSaveMobileNumber}
          onSkipMobile={() => navigate({ page: 'home' }, true)}
          onOpenLegal={(p) => showPage(p)}
          roleIntent={roleIntent}
          onRoleIntentChange={setRoleIntent}
          onToast={toast}
          onNavigateHome={() => navigate({ page: 'home' }, true)}
        />
        </>
        )}
      </main>

      {showCustomerChrome && (
        <>
          <nav className="mobile-bottom-nav" aria-label="Main navigation">
            <button
              type="button"
              data-page="home"
              onClick={() => showPage('home')}
              className={
                currentPage === 'home' ||
                currentPage === 'category' ||
                currentPage === 'search' ||
                currentPage === 'home-services' ||
                currentPage === 'agriculture' ||
                currentPage === 'construction' ||
                currentPage === 'vehicles'
                  ? 'active'
                  : ''
              }
            >
              <span className="nav-emoji">⌂</span>
              <span>{t(language, 'navHome')}</span>
            </button>
            <button
              type="button"
              data-page="orders"
              onClick={() => showPage('orders')}
              className={currentPage === 'orders' ? 'active' : ''}
            >
              <span className="nav-emoji">▤</span>
              <span>{t(language, 'navOrders')}</span>
            </button>
            <button
              type="button"
              data-page="profile"
              onClick={() => showPage('profile')}
              className={
                currentPage === 'profile' ||
                currentPage === 'reviews' ||
                currentPage === 'call-logs' ||
                currentPage === 'support' ||
                currentPage === 'terms' ||
                currentPage === 'privacy' ||
                currentPage === 'refund'
                  ? 'active'
                  : ''
              }
            >
              <span className="nav-emoji">♙</span>
              <span>{t(language, 'navProfile')}</span>
            </button>
          </nav>

          <footer>
            <div className="footer-inner">
              <div>
                <div className="logo" style={{ color: 'white' }}>
                  <span className="logo-mark">S</span>
                  <span>SahaayFix</span>
                </div>
                <p>{t(language, 'footerDesc')}</p>
              </div>
              <div>
                <h4>{t(language, 'footerExplore')}</h4>
                <div className="footer-links">
                  <a
                    href="#home-services"
                    onClick={(e) => {
                      e.preventDefault();
                      showPage('home-services');
                    }}
                  >
                    {t(language, 'artHome')}
                  </a>
                  <a
                    href="#agriculture"
                    onClick={(e) => {
                      e.preventDefault();
                      showPage('agriculture');
                    }}
                  >
                    {t(language, 'artAgri')}
                  </a>
                  <a
                    href="#construction"
                    onClick={(e) => {
                      e.preventDefault();
                      showPage('construction');
                    }}
                  >
                    {t(language, 'artBuild')}
                  </a>
                  <a
                    href="#vehicles"
                    onClick={(e) => {
                      e.preventDefault();
                      showPage('vehicles');
                    }}
                  >
                    {t(language, 'marketVehicleTitle')}
                  </a>
                </div>
              </div>
              <div>
                <h4>{t(language, 'footerAccount')}</h4>
                <div className="footer-links">
                  <a
                    href="#login"
                    onClick={(e) => {
                      e.preventDefault();
                      showPage(firebaseUser ? 'profile' : 'login');
                    }}
                  >
                    {t(language, 'footerCustomerLogin')}
                  </a>
                  <a
                    href="#orders"
                    onClick={(e) => {
                      e.preventDefault();
                      showPage('orders');
                    }}
                  >
                    {t(language, 'footerMyBookings')}
                  </a>
                </div>
              </div>
              <div>
                <h4>{t(language, 'footerHelp')}</h4>
                <div className="footer-links">
                  <a
                    href="#support"
                    onClick={(e) => {
                      e.preventDefault();
                      showPage('support');
                    }}
                  >
                    {t(language, 'footerCustomerCare')}
                  </a>
                  <a
                    href="#terms"
                    onClick={(e) => {
                      e.preventDefault();
                      showPage('terms');
                    }}
                  >
                    {t(language, 'termsTitle')}
                  </a>
                  <a
                    href="#privacy"
                    onClick={(e) => {
                      e.preventDefault();
                      showPage('privacy');
                    }}
                  >
                    {t(language, 'privacyTitle')}
                  </a>
                  <a
                    href="#refund"
                    onClick={(e) => {
                      e.preventDefault();
                      showPage('refund');
                    }}
                  >
                    {t(language, 'refundTitle')}
                  </a>
                </div>
              </div>
            </div>
            <div className="copyright">{t(language, 'footerCopyright')}</div>
          </footer>
        </>
      )}

      <BookingModal
        open={bookingOpen}
        service={bookingTarget.service}
        provider={bookingTarget.provider}
        isInstant={bookingTarget.isInstant}
        categories={mergedCategories}
        defaultName={firebaseUser ? accountName : ''}
        defaultPhone={accountMobile}
        defaultAddress={currentLocation.detail}
        activeAreaLabel={currentLocation.label}
        activeLat={currentLocation.lat}
        activeLng={currentLocation.lng}
        savedLocations={savedLocations}
        isSignedIn={Boolean(firebaseUser)}
        onClose={closeBooking}
        onSubmitBooking={handleSubmitBooking}
        onToast={toast}
      />

      <LocationPickerSheet
        open={locationPickerOpen}
        isSignedIn={Boolean(firebaseUser)}
        savedLocations={savedLocations}
        onClose={closeLocationPicker}
        onSelectLocation={(label, detail, lat, lng) =>
          void handleSelectLocation(label, detail, lat, lng)
        }
        onSaveAddress={handleSaveAddress}
        onDeleteAddress={handleDeleteAddress}
        onSignInPrompt={() => showPage('login')}
        onToast={toast}
      />

      <ProviderProfileSheet
        language={language}
        provider={activeProvider}
        reviews={activeProviderReviews}
        onClose={closeProvider}
        onBook={bookFromProfile}
        onLogCall={handleLogCall}
        onToast={toast}
      />

      <MobileEditModal
        language={language}
        open={mobileModalOpen}
        initialMobile={accountMobile}
        onClose={() => setMobileModalOpen(false)}
        onSave={handleSaveMobileNumber}
        onToast={toast}
      />

      <ProfilePhotoModal
        language={language}
        open={photoModalOpen}
        initialPhoto={accountPhoto}
        fallbackInitial={accountName.charAt(0).toUpperCase()}
        onClose={() => setPhotoModalOpen(false)}
        onSave={handleSaveProfilePhoto}
        onToast={toast}
      />

      <ReviewModal
        language={language}
        booking={reviewTargetBooking}
        onClose={() => setReviewTargetBooking(null)}
        onSubmit={handleSubmitReview}
        onToast={toast}
      />

      {showCustomerChrome && <ChatWidget />}

      <Toast message={toastMessage} />
    </>
  );
}
