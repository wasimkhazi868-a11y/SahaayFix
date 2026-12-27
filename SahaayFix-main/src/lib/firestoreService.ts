import type { User } from 'firebase/auth';
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import type { VerticalId } from '../data/categoriesData';
import { TIME_SLOTS } from './bookingPricing';
import { OperationType, auth, db, handleFirestoreError } from './firebase';

export const BLUEPRINT_LIMITS = {
  DISPLAY_NAME_MAX: 100,
  EMAIL_MAX: 254,
  MOBILE_REGEX: /^[6-9][0-9]{9}$/,
  PIN_REGEX: /^[1-9][0-9]{5}$/,
  LOC_LABEL_MAX: 80,
  LOC_DETAIL_MAX: 320,
  ADDR_LABEL_MAX: 60,
  ADDR_LINE_MAX: 180,
  ADDR_CITY_MAX: 80,
  ADDR_LANDMARK_MAX: 160,
  ADDR_DETAIL_MAX: 360,
  BOOKING_SERVICE_MAX: 140,
  BOOKING_PROVIDER_NAME_MAX: 120,
  BOOKING_NAME_MAX: 100,
  BOOKING_ADDR_MAX: 360,
  BOOKING_PROBLEM_MAX: 600,
  BOOKING_PHOTO_MAX: 85000,
  PROVIDER_NAME_MAX: 120,
  PROVIDER_AREA_MAX: 160,
  PROVIDER_AVAIL_MAX: 80,
  PROVIDER_ABOUT_MAX: 500,
  PROVIDER_EXP_MAX: 40,
  PROVIDER_PHOTOS_MAX: 3,
} as const;

export const ALLOWED_LANGUAGES = ['English', 'ಕನ್ನಡ', 'हिन्दी'] as const;
export type SupportedLanguage = (typeof ALLOWED_LANGUAGES)[number];

export const ID_TYPES = [
  'Aadhaar Card',
  'Driving Licence',
  'Voter ID',
  'PAN Card',
] as const;
export type ProviderIdType = (typeof ID_TYPES)[number];

export const PRICE_UNITS = [
  '/visit',
  '/service',
  '/session',
  '/hr',
  '/day',
  '/acre',
  '/trip',
] as const;
export type PriceUnit = (typeof PRICE_UNITS)[number];

export type BookingStatus = 'pending' | 'accepted' | 'completed' | 'cancelled';

export type UserRole = 'customer' | 'partner' | 'admin';
export type PartnerApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type OperatorOption = 'included' | 'optional' | 'not_included';

export const BOOTSTRAP_ADMIN_EMAIL = 'neoadix757@gmail.com';

export function isBootstrapAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === BOOTSTRAP_ADMIN_EMAIL);
}

export interface UserProfileRecord {
  ownerId: string;
  displayName: string;
  email: string;
  mobileNumber: string;
  language: SupportedLanguage;
  role: UserRole;
  photoDataUrl?: string;
  activeLocationLabel?: string;
  activeLocationDetail?: string;
  activeLat?: number;
  activeLng?: number;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export interface SavedAddressRecord {
  id: string;
  ownerId: string;
  label: string;
  line: string;
  city: string;
  pin: string;
  landmark: string;
  detail: string;
  lat?: number;
  lng?: number;
}

export interface ProviderListingRecord {
  id: string;
  ownerId: string;
  businessName: string;
  categorySlug: string;
  vertical: VerticalId;
  price: number;
  priceUnit: PriceUnit;
  serviceArea: string;
  servicePin: string;
  serviceRadiusKm: number;
  lat: number;
  lng: number;
  available: boolean;
  availabilityText: string;
  about: string;
  experience: string;
  phone: string;
  photos: string[];
  idProofVerified: boolean;
  operatorOption: OperatorOption;
  operatorFee: number;
  approvalStatus: PartnerApprovalStatus;
  reviewNote: string;
  createdAtMs?: number;
}

export interface PartnerFleetListingRecord {
  id: string;
  ownerId: string;
  partnerName: string;
  title: string;
  categorySlug: string;
  vertical: VerticalId;
  price: number;
  priceUnit: PriceUnit;
  operatorOption: OperatorOption;
  operatorFee: number;
  serviceArea: string;
  servicePin: string;
  serviceRadiusKm: number;
  lat: number;
  lng: number;
  available: boolean;
  availabilityText: string;
  about: string;
  phone: string;
  photos: string[];
  approvalStatus: 'approved' | 'suspended';
  createdAtMs?: number;
}

export interface ProviderPrivateIdProofRecord {
  ownerId: string;
  idType: ProviderIdType;
  idLast4: string;
  idProofDataUrl: string;
  status: 'submitted';
  updatedAtMs?: number;
}

export interface BookingRecord {
  id: string;
  ownerId: string;
  bookingType: 'service' | 'rental';
  isInstant?: boolean;
  providerId: string;
  assignedProviderId?: string;
  providerName: string;
  providerPhone?: string;
  categorySlug: string;
  serviceName: string;
  customerName: string;
  mobileNumber: string;
  address: string;
  bookingDate: string;
  timeSlot: string;
  slotId: string;
  problemDescription: string;
  photoDataUrl: string;
  rentalUnit: 'none' | 'hour' | 'day' | 'acre';
  duration: number;
  withOperator: boolean;
  unitRate: number;
  operatorFee: number;
  totalPrice: number;
  status: BookingStatus;
  lat?: number;
  lng?: number;
  createdAtMs?: number;
}

export interface DispatchRequestRecord {
  id: string;
  customerUid: string;
  bookingId: string;
  slotId: string;
  isInstant: boolean;
  openInstant: boolean;
  targetProviderId: string;
  claimedByUid: string;
  claimedByName: string;
  claimedByPhone: string;
  bookingType: 'service' | 'rental';
  categorySlug: string;
  serviceName: string;
  areaLabel: string;
  lat: number;
  lng: number;
  bookingDate: string;
  timeSlot: string;
  problemDescription: string;
  photoDataUrl: string;
  rentalUnit: 'none' | 'hour' | 'day' | 'acre';
  duration: number;
  withOperator: boolean;
  unitRate: number;
  operatorFee: number;
  totalPrice: number;
  status: BookingStatus;
  onTheWay?: boolean;
  onTheWayAtMs?: number;
  partnerLat?: number;
  partnerLng?: number;
  partnerLocationUpdatedAtMs?: number;
  partnerArrived?: boolean;
  createdAtMs?: number;
}

export interface DispatchContactRecord {
  customerUid: string;
  bookingId: string;
  targetProviderId: string;
  claimedByUid: string;
  customerName: string;
  customerEmail?: string;
  mobileNumber: string;
  address: string;
}

export interface DispatchLocationRecord {
  dispatchId: string;
  customerUid: string;
  partnerUid: string;
  bookingId: string;
  lat: number;
  lng: number;
  accuracy: number;
  sharing: boolean;
  arrived: boolean;
  updatedAtMs: number;
}

export class DoubleBookingError extends Error {
  constructor(
    message = 'This provider is already booked for that date and time. Please choose another slot.'
  ) {
    super(message);
    this.name = 'DoubleBookingError';
  }
}

export class AlreadyClaimedError extends Error {
  constructor(
    message = 'Another nearby provider already accepted this instant request.'
  ) {
    super(message);
    this.name = 'AlreadyClaimedError';
  }
}

export function sanitizeIdSegment(raw: string, fallback = 'general'): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || fallback;
}

export function buildSlotId(providerId: string, bookingDate: string, timeSlot: string): string {
  const safeProvider = sanitizeIdSegment(providerId, 'provider').slice(0, 80);
  const safeTime = timeSlot.replace(':', '-');
  return `${safeProvider}__${bookingDate}__${safeTime}`;
}

function clamp(str: string, max: number): string {
  return str.trim().slice(0, max);
}

function safeLang(lang: string): SupportedLanguage {
  return (ALLOWED_LANGUAGES as readonly string[]).includes(lang)
    ? (lang as SupportedLanguage)
    : 'English';
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function mapDispatchDoc(id: string, data: Record<string, unknown>): DispatchRequestRecord {
  const ts = data.createdAt as Timestamp | undefined;
  const onTheWayTs = data.onTheWayAt as Timestamp | undefined;
  const locTs = data.partnerLocationUpdatedAt as Timestamp | undefined;
  const rawStatus = String(data.status || 'pending');
  const status: BookingStatus =
    rawStatus === 'accepted' || rawStatus === 'completed' || rawStatus === 'cancelled'
      ? rawStatus
      : 'pending';
  return {
    id,
    customerUid: String(data.customerUid || ''),
    bookingId: String(data.bookingId || id),
    slotId: String(data.slotId || ''),
    isInstant: Boolean(data.isInstant),
    openInstant: Boolean(data.openInstant),
    targetProviderId: String(data.targetProviderId || ''),
    claimedByUid: String(data.claimedByUid || ''),
    claimedByName: String(data.claimedByName || ''),
    claimedByPhone: String(data.claimedByPhone || ''),
    bookingType: data.bookingType === 'rental' ? 'rental' : 'service',
    categorySlug: String(data.categorySlug || ''),
    serviceName: String(data.serviceName || ''),
    areaLabel: String(data.areaLabel || ''),
    lat: typeof data.lat === 'number' ? data.lat : 0,
    lng: typeof data.lng === 'number' ? data.lng : 0,
    bookingDate: String(data.bookingDate || ''),
    timeSlot: String(data.timeSlot || ''),
    problemDescription: String(data.problemDescription || ''),
    photoDataUrl: String(data.photoDataUrl || ''),
    rentalUnit: (data.rentalUnit || 'none') as DispatchRequestRecord['rentalUnit'],
    duration: typeof data.duration === 'number' ? data.duration : 0,
    withOperator: Boolean(data.withOperator),
    unitRate: typeof data.unitRate === 'number' ? data.unitRate : 0,
    operatorFee: typeof data.operatorFee === 'number' ? data.operatorFee : 0,
    totalPrice: typeof data.totalPrice === 'number' ? data.totalPrice : 0,
    status,
    onTheWay: Boolean(data.onTheWay),
    onTheWayAtMs:
      onTheWayTs && typeof onTheWayTs.toMillis === 'function' ? onTheWayTs.toMillis() : undefined,
    partnerLat:
      typeof data.partnerLat === 'number' && Number.isFinite(data.partnerLat)
        ? data.partnerLat
        : undefined,
    partnerLng:
      typeof data.partnerLng === 'number' && Number.isFinite(data.partnerLng)
        ? data.partnerLng
        : undefined,
    partnerLocationUpdatedAtMs:
      locTs && typeof locTs.toMillis === 'function' ? locTs.toMillis() : undefined,
    partnerArrived: Boolean(data.partnerArrived),
    createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : undefined,
  };
}

function mapProviderDoc(id: string, data: Record<string, unknown>): ProviderListingRecord {
  const ts = data.createdAt as Timestamp | undefined;
  const rawVertical = String(data.vertical || 'home');
  const vertical: VerticalId =
    rawVertical === 'agriculture' || rawVertical === 'construction' || rawVertical === 'vehicles'
      ? rawVertical
      : 'home';
  const rawUnit = String(data.priceUnit || '/visit');
  const priceUnit: PriceUnit = (PRICE_UNITS as readonly string[]).includes(rawUnit)
    ? (rawUnit as PriceUnit)
    : '/visit';
  const rawApproval = String(data.approvalStatus || 'pending');
  const approvalStatus: PartnerApprovalStatus =
    rawApproval === 'approved' || rawApproval === 'rejected' || rawApproval === 'suspended'
      ? rawApproval
      : 'pending';
  const rawOp = String(data.operatorOption || 'optional');
  const operatorOption: OperatorOption =
    rawOp === 'included' || rawOp === 'not_included' ? rawOp : 'optional';
  return {
    id,
    ownerId: String(data.ownerId || id),
    businessName: String(data.businessName || ''),
    categorySlug: String(data.categorySlug || 'electrician'),
    vertical,
    price: typeof data.price === 'number' ? data.price : 200,
    priceUnit,
    serviceArea: String(data.serviceArea || ''),
    servicePin: String(data.servicePin || ''),
    serviceRadiusKm: typeof data.serviceRadiusKm === 'number' ? data.serviceRadiusKm : 15,
    lat: typeof data.lat === 'number' ? data.lat : 16.1691,
    lng: typeof data.lng === 'number' ? data.lng : 74.8239,
    available: data.available !== false,
    availabilityText: String(data.availabilityText || ''),
    about: String(data.about || ''),
    experience: String(data.experience || 'Verified local'),
    phone: String(data.phone || ''),
    photos: Array.isArray(data.photos)
      ? data.photos.filter((p): p is string => typeof p === 'string').slice(0, 3)
      : [],
    idProofVerified: Boolean(data.idProofVerified),
    operatorOption,
    operatorFee: typeof data.operatorFee === 'number' ? data.operatorFee : 0,
    approvalStatus,
    reviewNote: String(data.reviewNote || ''),
    createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : undefined,
  };
}

function mapFleetListingDoc(id: string, data: Record<string, unknown>): PartnerFleetListingRecord {
  const ts = data.createdAt as Timestamp | undefined;
  const rawVertical = String(data.vertical || 'agriculture');
  const vertical: VerticalId =
    rawVertical === 'home' || rawVertical === 'construction' || rawVertical === 'vehicles'
      ? rawVertical
      : 'agriculture';
  const rawUnit = String(data.priceUnit || '/hr');
  const priceUnit: PriceUnit = (PRICE_UNITS as readonly string[]).includes(rawUnit)
    ? (rawUnit as PriceUnit)
    : '/hr';
  const rawOp = String(data.operatorOption || 'optional');
  const operatorOption: OperatorOption =
    rawOp === 'included' || rawOp === 'not_included' ? rawOp : 'optional';
  return {
    id,
    ownerId: String(data.ownerId || ''),
    partnerName: String(data.partnerName || ''),
    title: String(data.title || ''),
    categorySlug: String(data.categorySlug || 'tractor'),
    vertical,
    price: typeof data.price === 'number' ? data.price : 500,
    priceUnit,
    operatorOption,
    operatorFee: typeof data.operatorFee === 'number' ? data.operatorFee : 0,
    serviceArea: String(data.serviceArea || ''),
    servicePin: String(data.servicePin || ''),
    serviceRadiusKm: typeof data.serviceRadiusKm === 'number' ? data.serviceRadiusKm : 15,
    lat: typeof data.lat === 'number' ? data.lat : 16.1691,
    lng: typeof data.lng === 'number' ? data.lng : 74.8239,
    available: data.available !== false,
    availabilityText: String(data.availabilityText || ''),
    about: String(data.about || ''),
    phone: String(data.phone || ''),
    photos: Array.isArray(data.photos)
      ? data.photos.filter((p): p is string => typeof p === 'string').slice(0, 3)
      : [],
    approvalStatus: data.approvalStatus === 'suspended' ? 'suspended' : 'approved',
    createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : undefined,
  };
}

function safeUserRole(raw: unknown, email?: string | null): UserRole {
  if (raw === 'admin' || raw === 'partner' || raw === 'customer') return raw;
  return isBootstrapAdminEmail(email) ? 'admin' : 'customer';
}

function fallbackUserProfile(user: User, preferredLanguage: string): UserProfileRecord {
  return {
    ownerId: user.uid,
    displayName:
      clamp(user.displayName || 'SahaayFix User', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) ||
      'SahaayFix User',
    email: clamp(user.email || '', BLUEPRINT_LIMITS.EMAIL_MAX),
    mobileNumber: '',
    language: safeLang(preferredLanguage),
    role: isBootstrapAdminEmail(user.email) ? 'admin' : 'customer',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

const inFlightProfileEnsures = new Map<string, Promise<UserProfileRecord>>();

export function ensureUserProfile(
  user: User,
  preferredLanguage: string
): Promise<UserProfileRecord> {
  const existingPromise = inFlightProfileEnsures.get(user.uid);
  if (existingPromise) return existingPromise;

  const task = (async (): Promise<UserProfileRecord> => {
    const path = `users/${user.uid}`;
    const ref = doc(db, 'users', user.uid);
    const isOfflineErr = (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      return (
        msg.includes('client is offline') ||
        msg.includes('unavailable') ||
        msg.includes('Could not reach Cloud Firestore')
      );
    };

    try {
      let snap;
      try {
        snap = await getDoc(ref);
      } catch (readErr: unknown) {
        if (isOfflineErr(readErr)) {
          return fallbackUserProfile(user, preferredLanguage);
        }
        handleFirestoreError(readErr, OperationType.GET, path);
      }

      if (snap && snap.exists()) {
        const data = snap.data() as Record<string, unknown>;
        const resolvedRole = safeUserRole(data.role, user.email);
        if (!data.role) {
          try {
            await updateDoc(ref, {
              role: resolvedRole,
              updatedAt: serverTimestamp(),
            });
          } catch {
            // Non-fatal if legacy doc lacks role migration permissions
          }
        }
        return {
          ...(data as unknown as UserProfileRecord),
          role: resolvedRole,
        };
      }

      const profile = fallbackUserProfile(user, preferredLanguage);
      try {
        return await runTransaction(db, async (tx) => {
          const txSnap = await tx.get(ref);
          if (txSnap.exists()) {
            const data = txSnap.data() as Record<string, unknown>;
            return {
              ...(data as unknown as UserProfileRecord),
              role: safeUserRole(data.role, user.email),
            };
          }
          tx.set(ref, profile);
          return profile;
        });
      } catch (writeErr: unknown) {
        if (isOfflineErr(writeErr)) {
          return profile;
        }
        handleFirestoreError(writeErr, OperationType.CREATE, path);
      }
    } catch (error) {
      if (isOfflineErr(error)) {
        return fallbackUserProfile(user, preferredLanguage);
      }
      throw error;
    }
  })().finally(() => {
    inFlightProfileEnsures.delete(user.uid);
  });

  inFlightProfileEnsures.set(user.uid, task);
  return task;
}

export async function updateUserProfileFields(
  uid: string,
  updates: {
    displayName?: string;
    mobileNumber?: string;
    language?: string;
    email?: string;
    photoDataUrl?: string;
  }
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.displayName !== undefined) {
    payload.displayName =
      clamp(updates.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'SahaayFix User';
  }
  if (updates.mobileNumber !== undefined) {
    const digits = updates.mobileNumber.replace(/\D/g, '').slice(0, 10);
    if (digits && !BLUEPRINT_LIMITS.MOBILE_REGEX.test(digits)) {
      throw new Error('Invalid 10-digit Indian mobile number.');
    }
    payload.mobileNumber = digits;
  }
  if (updates.language !== undefined) {
    payload.language = safeLang(updates.language);
  }
  if (updates.email !== undefined) {
    payload.email = clamp(updates.email, BLUEPRINT_LIMITS.EMAIL_MAX);
  }
  if (updates.photoDataUrl !== undefined) {
    const val = updates.photoDataUrl;
    if (
      val !== '' &&
      (val.length > BLUEPRINT_LIMITS.BOOKING_PHOTO_MAX ||
        !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(val))
    ) {
      throw new Error('Profile photo is invalid or too large. Please choose another photo.');
    }
    payload.photoDataUrl = val;
  }

  try {
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserActiveLocation(
  uid: string,
  location: { label: string; detail: string; lat?: number; lng?: number }
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const payload: Record<string, unknown> = {
    activeLocationLabel: clamp(location.label, BLUEPRINT_LIMITS.LOC_LABEL_MAX),
    activeLocationDetail: clamp(location.detail, BLUEPRINT_LIMITS.LOC_DETAIL_MAX),
    updatedAt: serverTimestamp(),
  };
  if (
    typeof location.lat === 'number' &&
    Number.isFinite(location.lat) &&
    location.lat >= -90 &&
    location.lat <= 90
  ) {
    payload.activeLat = location.lat;
  }
  if (
    typeof location.lng === 'number' &&
    Number.isFinite(location.lng) &&
    location.lng >= -180 &&
    location.lng <= 180
  ) {
    payload.activeLng = location.lng;
  }
  try {
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listSavedAddresses(uid: string): Promise<SavedAddressRecord[]> {
  const path = `users/${uid}/addresses`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const ts = data.createdAt as Timestamp | undefined;
        return {
          id: d.id,
          ownerId: String(data.ownerId || uid),
          label: String(data.label || 'Saved address'),
          line: String(data.line || ''),
          city: String(data.city || ''),
          pin: String(data.pin || ''),
          landmark: String(data.landmark || ''),
          detail: String(data.detail || ''),
          lat: typeof data.lat === 'number' ? data.lat : undefined,
          lng: typeof data.lng === 'number' ? data.lng : undefined,
          _createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0,
        };
      })
      .sort((a, b) => b._createdAtMs - a._createdAtMs)
      .map(({ _createdAtMs: _ignore, ...rest }) => rest);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSavedAddress(
  uid: string,
  input: {
    label: string;
    line: string;
    city: string;
    pin: string;
    landmark: string;
    detail: string;
    lat?: number;
    lng?: number;
  }
): Promise<SavedAddressRecord> {
  const id = makeDocId('addr');
  const path = `users/${uid}/addresses/${id}`;
  const cleanPin = input.pin.replace(/\D/g, '').slice(0, 6);
  if (!BLUEPRINT_LIMITS.PIN_REGEX.test(cleanPin)) {
    throw new Error('Invalid 6-digit Indian PIN code.');
  }

  const docData: Record<string, unknown> = {
    ownerId: uid,
    label: clamp(input.label || 'Saved address', BLUEPRINT_LIMITS.ADDR_LABEL_MAX) || 'Saved address',
    line: clamp(input.line, BLUEPRINT_LIMITS.ADDR_LINE_MAX),
    city: clamp(input.city, BLUEPRINT_LIMITS.ADDR_CITY_MAX),
    pin: cleanPin,
    landmark: clamp(input.landmark, BLUEPRINT_LIMITS.ADDR_LANDMARK_MAX),
    detail: clamp(input.detail, BLUEPRINT_LIMITS.ADDR_DETAIL_MAX),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (
    typeof input.lat === 'number' &&
    Number.isFinite(input.lat) &&
    input.lat >= -90 &&
    input.lat <= 90
  ) {
    docData.lat = input.lat;
  }
  if (
    typeof input.lng === 'number' &&
    Number.isFinite(input.lng) &&
    input.lng >= -180 &&
    input.lng <= 180
  ) {
    docData.lng = input.lng;
  }

  try {
    await setDoc(doc(db, 'users', uid, 'addresses', id), docData);
    return {
      id,
      ownerId: uid,
      label: docData.label as string,
      line: docData.line as string,
      city: docData.city as string,
      pin: cleanPin,
      landmark: docData.landmark as string,
      detail: docData.detail as string,
      lat: typeof docData.lat === 'number' ? docData.lat : undefined,
      lng: typeof docData.lng === 'number' ? docData.lng : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeSavedAddress(uid: string, addressId: string): Promise<void> {
  const path = `users/${uid}/addresses/${addressId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'addresses', addressId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Provider Registration & Public Catalog
// -----------------------------------------------------------------------------

export async function listAllRegisteredProviders(): Promise<ProviderListingRecord[]> {
  const path = 'providers';
  try {
    const q = query(
      collection(db, path),
      where('approvalStatus', '==', 'approved'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapProviderDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    console.warn('Could not load registered providers:', error);
    return [];
  }
}

export async function getProviderListing(uid: string): Promise<ProviderListingRecord | null> {
  const path = `providers/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'providers', uid));
    if (!snap.exists()) return null;
    return mapProviderDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (
      msg.includes('client is offline') ||
      msg.includes('unavailable') ||
      msg.includes('Could not reach Cloud Firestore')
    ) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getProviderPrivateIdProof(
  uid: string
): Promise<ProviderPrivateIdProofRecord | null> {
  const path = `users/${uid}/providerPrivate/idProof`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'providerPrivate', 'idProof'));
    if (!snap.exists()) return null;
    const data = snap.data();
    const ts = data.updatedAt as Timestamp | undefined;
    return {
      ownerId: String(data.ownerId || uid),
      idType: (data.idType || 'Aadhaar Card') as ProviderIdType,
      idLast4: String(data.idLast4 || ''),
      idProofDataUrl: String(data.idProofDataUrl || ''),
      status: 'submitted',
      updatedAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : undefined,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (
      msg.includes('client is offline') ||
      msg.includes('unavailable') ||
      msg.includes('Could not reach Cloud Firestore')
    ) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export interface SaveProviderInput {
  businessName: string;
  categorySlug: string;
  vertical: VerticalId;
  price: number;
  priceUnit: PriceUnit;
  serviceArea: string;
  servicePin: string;
  serviceRadiusKm: number;
  lat: number;
  lng: number;
  available: boolean;
  availabilityText: string;
  about: string;
  experience: string;
  phone: string;
  photos: string[];
  operatorOption: OperatorOption;
  operatorFee: number;
}

export interface SaveIdProofInput {
  idType: ProviderIdType;
  idLast4: string;
  idProofDataUrl: string;
}

export async function saveProviderRegistrationAtomic(
  uid: string,
  listing: SaveProviderInput,
  idProof: SaveIdProofInput | null
): Promise<{
  provider: ProviderListingRecord;
  idProof: ProviderPrivateIdProofRecord | null;
}> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== uid) {
    throw new Error('Please sign in again before submitting partner registration.');
  }
  if (!currentUser.emailVerified) {
    throw new Error('Please verify your email address before submitting partner registration.');
  }
  const phone = listing.phone.replace(/\D/g, '').slice(0, 10);
  if (!BLUEPRINT_LIMITS.MOBILE_REGEX.test(phone)) {
    throw new Error('Enter a valid 10-digit Indian mobile number.');
  }
  const pin = listing.servicePin.replace(/\D/g, '').slice(0, 6);
  if (!BLUEPRINT_LIMITS.PIN_REGEX.test(pin)) {
    throw new Error('Enter a valid 6-digit Indian PIN code.');
  }
  const safeCategorySlug = sanitizeIdSegment(listing.categorySlug, 'electrician')
    .toLowerCase()
    .slice(0, 60);
  const safePhotos = listing.photos
    .filter((p) => typeof p === 'string' && p.length >= 24 && p.length <= BLUEPRINT_LIMITS.BOOKING_PHOTO_MAX)
    .slice(0, BLUEPRINT_LIMITS.PROVIDER_PHOTOS_MAX);

  const providerRef = doc(db, 'providers', uid);
  const idProofRef = doc(db, 'users', uid, 'providerPrivate', 'idProof');

  const listingFields = {
    businessName: clamp(listing.businessName, BLUEPRINT_LIMITS.PROVIDER_NAME_MAX),
    categorySlug: safeCategorySlug,
    vertical: listing.vertical,
    price: Math.max(1, Math.min(500000, Math.round(Number(listing.price) || 1))),
    priceUnit: listing.priceUnit,
    serviceArea: clamp(listing.serviceArea, BLUEPRINT_LIMITS.PROVIDER_AREA_MAX),
    servicePin: pin,
    serviceRadiusKm: Math.max(1, Math.min(100, Math.round(Number(listing.serviceRadiusKm) || 15))),
    lat: Math.max(-90, Math.min(90, Number(listing.lat) || 16.1691)),
    lng: Math.max(-180, Math.min(180, Number(listing.lng) || 74.8239)),
    available: Boolean(listing.available),
    availabilityText: clamp(listing.availabilityText, BLUEPRINT_LIMITS.PROVIDER_AVAIL_MAX),
    about: clamp(listing.about, BLUEPRINT_LIMITS.PROVIDER_ABOUT_MAX),
    experience: clamp(listing.experience, BLUEPRINT_LIMITS.PROVIDER_EXP_MAX),
    phone,
    photos: safePhotos,
    operatorOption: listing.operatorOption,
    operatorFee:
      listing.operatorOption === 'optional'
        ? Math.max(0, Math.min(50000, Math.round(Number(listing.operatorFee) || 0)))
        : 0,
  };

  try {
    let savedProof: ProviderPrivateIdProofRecord | null = null;
    let savedApprovalStatus: PartnerApprovalStatus = 'pending';
    let savedIdProofVerified = false;
    let savedReviewNote = '';
    await runTransaction(db, async (tx) => {
      const existingProvider = await tx.get(providerRef);
      const existingProof = idProof ? await tx.get(idProofRef) : null;

      if (existingProvider.exists()) {
        const prev = existingProvider.data();
        const prevStatus = String(prev.approvalStatus || 'pending') as PartnerApprovalStatus;
        savedApprovalStatus = prevStatus === 'rejected' ? 'pending' : prevStatus;
        savedIdProofVerified = Boolean(prev.idProofVerified);
        savedReviewNote = String(prev.reviewNote || '');
        tx.update(providerRef, {
          ...listingFields,
          approvalStatus: savedApprovalStatus,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(providerRef, {
          ownerId: uid,
          ...listingFields,
          idProofVerified: false,
          approvalStatus: 'pending' as PartnerApprovalStatus,
          reviewNote: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (idProof) {
        const cleanLast4 = idProof.idLast4.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase();
        if (cleanLast4.length !== 4) {
          throw new Error('Enter the last 4 characters of your ID number.');
        }
        if (existingProof && existingProof.exists()) {
          tx.update(idProofRef, {
            idType: idProof.idType,
            idLast4: cleanLast4,
            idProofDataUrl: idProof.idProofDataUrl,
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.set(idProofRef, {
            ownerId: uid,
            idType: idProof.idType,
            idLast4: cleanLast4,
            idProofDataUrl: idProof.idProofDataUrl,
            status: 'submitted' as const,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        savedProof = {
          ownerId: uid,
          idType: idProof.idType,
          idLast4: cleanLast4,
          idProofDataUrl: idProof.idProofDataUrl,
          status: 'submitted',
          updatedAtMs: Date.now(),
        };
      }
    });

    return {
      provider: {
        id: uid,
        ownerId: uid,
        ...listingFields,
        idProofVerified: savedIdProofVerified,
        approvalStatus: savedApprovalStatus,
        reviewNote: savedReviewNote,
        createdAtMs: Date.now(),
      },
      idProof: savedProof,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `providers/${uid}`);
  }
}

export async function toggleProviderAvailability(
  uid: string,
  available: boolean,
  availabilityText: string
): Promise<void> {
  const path = `providers/${uid}`;
  try {
    await updateDoc(doc(db, 'providers', uid), {
      available,
      availabilityText: clamp(availabilityText, BLUEPRINT_LIMITS.PROVIDER_AVAIL_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface SaveFleetListingInput {
  id?: string;
  title: string;
  categorySlug: string;
  vertical: VerticalId;
  price: number;
  priceUnit: PriceUnit;
  operatorOption: OperatorOption;
  operatorFee: number;
  about: string;
  available: boolean;
  availabilityText: string;
  photos: string[];
}

export async function listAllApprovedPartnerListings(): Promise<PartnerFleetListingRecord[]> {
  const path = 'partnerListings';
  try {
    const q = query(
      collection(db, path),
      where('approvalStatus', '==', 'approved'),
      limit(150)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapFleetListingDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    console.warn('Could not load partner fleet listings:', error);
    return [];
  }
}

export async function listMyPartnerFleetListings(
  uid: string
): Promise<PartnerFleetListingRecord[]> {
  const path = 'partnerListings';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapFleetListingDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function savePartnerFleetListing(
  uid: string,
  partner: ProviderListingRecord,
  input: SaveFleetListingInput
): Promise<PartnerFleetListingRecord> {
  if (partner.approvalStatus !== 'approved') {
    throw new Error('Only approved partners can publish additional machines or vehicles.');
  }
  const listingId = input.id ? sanitizeIdSegment(input.id, 'lst') : makeDocId('lst');
  const path = `partnerListings/${listingId}`;
  const safeTitle = clamp(input.title, BLUEPRINT_LIMITS.PROVIDER_NAME_MAX);
  if (safeTitle.length < 2) {
    throw new Error('Enter a machine or vehicle name (at least 2 characters).');
  }
  const safeCat = sanitizeIdSegment(input.categorySlug, 'tractor').toLowerCase().slice(0, 60);
  const safePhotos = input.photos
    .filter((p) => typeof p === 'string' && p.length >= 24 && p.length <= BLUEPRINT_LIMITS.BOOKING_PHOTO_MAX)
    .slice(0, BLUEPRINT_LIMITS.PROVIDER_PHOTOS_MAX);

  const mutableFields = {
    partnerName: clamp(partner.businessName, BLUEPRINT_LIMITS.PROVIDER_NAME_MAX),
    title: safeTitle,
    categorySlug: safeCat,
    vertical: input.vertical,
    price: Math.max(1, Math.min(500000, Math.round(Number(input.price) || 1))),
    priceUnit: input.priceUnit,
    operatorOption: input.operatorOption,
    operatorFee:
      input.operatorOption === 'optional'
        ? Math.max(0, Math.min(50000, Math.round(Number(input.operatorFee) || 0)))
        : 0,
    serviceArea: clamp(partner.serviceArea, BLUEPRINT_LIMITS.PROVIDER_AREA_MAX),
    servicePin: partner.servicePin,
    serviceRadiusKm: Math.max(1, Math.min(100, Math.round(Number(partner.serviceRadiusKm) || 15))),
    lat: partner.lat,
    lng: partner.lng,
    available: Boolean(input.available),
    availabilityText: clamp(input.availabilityText || (input.available ? 'Online · Available' : 'Offline'), BLUEPRINT_LIMITS.PROVIDER_AVAIL_MAX),
    about: clamp(input.about, BLUEPRINT_LIMITS.PROVIDER_ABOUT_MAX),
    phone: partner.phone,
    photos: safePhotos,
  };

  try {
    const ref = doc(db, 'partnerListings', listingId);
    if (input.id) {
      await updateDoc(ref, {
        ...mutableFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...mutableFields,
        approvalStatus: 'approved' as const,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      id: listingId,
      ownerId: uid,
      ...mutableFields,
      approvalStatus: 'approved',
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, input.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function togglePartnerFleetListingAvailability(
  listingId: string,
  available: boolean,
  availabilityText: string
): Promise<void> {
  const path = `partnerListings/${listingId}`;
  try {
    await updateDoc(doc(db, 'partnerListings', listingId), {
      available,
      availabilityText: clamp(availabilityText, BLUEPRINT_LIMITS.PROVIDER_AVAIL_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePartnerFleetListing(listingId: string): Promise<void> {
  const path = `partnerListings/${listingId}`;
  try {
    await deleteDoc(doc(db, 'partnerListings', listingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Bookings, Slot Locks & Atomic Dispatch
// -----------------------------------------------------------------------------

export async function getBookedTimeSlots(
  providerId: string,
  bookingDate: string
): Promise<Set<string>> {
  const safeProvider = sanitizeIdSegment(providerId, 'provider').slice(0, 80);
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(bookingDate)) {
    return new Set<string>();
  }
  const path = 'bookingSlots';
  try {
    const snaps = await Promise.all(
      TIME_SLOTS.map((slot) => getDoc(doc(db, path, buildSlotId(safeProvider, bookingDate, slot))))
    );
    const taken = new Set<string>();
    snaps.forEach((snap, idx) => {
      if (snap.exists() && snap.data().status === 'active') {
        taken.add(TIME_SLOTS[idx]);
      }
    });
    return taken;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function listUserBookings(uid: string): Promise<BookingRecord[]> {
  const path = `users/${uid}/bookings`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const ts = data.createdAt as Timestamp | undefined;
        const rawStatus = String(data.status || 'pending');
        const status: BookingStatus =
          rawStatus === 'accepted' || rawStatus === 'completed' || rawStatus === 'cancelled'
            ? rawStatus
            : 'pending';
        return {
          id: d.id,
          ownerId: String(data.ownerId || uid),
          bookingType: (data.bookingType === 'rental' ? 'rental' : 'service') as
            | 'service'
            | 'rental',
          isInstant: Boolean(data.isInstant),
          providerId: String(data.providerId || ''),
          providerName: String(data.providerName || ''),
          categorySlug: String(data.categorySlug || ''),
          serviceName: String(data.serviceName || ''),
          customerName: String(data.customerName || ''),
          mobileNumber: String(data.mobileNumber || ''),
          address: String(data.address || data.area || ''),
          bookingDate: String(data.bookingDate || ''),
          timeSlot: String(data.timeSlot || ''),
          slotId: String(data.slotId || ''),
          problemDescription: String(data.problemDescription || ''),
          photoDataUrl: String(data.photoDataUrl || ''),
          rentalUnit: (data.rentalUnit || 'none') as BookingRecord['rentalUnit'],
          duration: typeof data.duration === 'number' ? data.duration : 0,
          withOperator: Boolean(data.withOperator),
          unitRate: typeof data.unitRate === 'number' ? data.unitRate : 0,
          operatorFee: typeof data.operatorFee === 'number' ? data.operatorFee : 0,
          totalPrice: typeof data.totalPrice === 'number' ? data.totalPrice : 0,
          status,
          createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : undefined,
        };
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listCustomerDispatches(uid: string): Promise<DispatchRequestRecord[]> {
  const path = 'dispatchRequests';
  try {
    const q = query(collection(db, path), where('customerUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDispatchDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    console.warn('Could not sync dispatch statuses:', error);
    return [];
  }
}

export interface CreateBookingPayload {
  bookingType: 'service' | 'rental';
  isInstant?: boolean;
  providerId: string;
  partnerUid?: string;
  providerName: string;
  categorySlug: string;
  serviceName: string;
  customerName: string;
  customerEmail?: string;
  mobileNumber: string;
  address: string;
  areaLabel: string;
  lat: number;
  lng: number;
  bookingDate: string;
  timeSlot: string;
  problemDescription: string;
  photoDataUrl: string;
  rentalUnit: 'none' | 'hour' | 'day' | 'acre';
  duration: number;
  withOperator: boolean;
  unitRate: number;
  operatorFee: number;
  totalPrice: number;
}

export async function createUserBookingAtomic(
  uid: string,
  input: CreateBookingPayload
): Promise<BookingRecord> {
  const digits = input.mobileNumber.replace(/\D/g, '').slice(0, 10);
  if (!BLUEPRINT_LIMITS.MOBILE_REGEX.test(digits)) {
    throw new Error('Enter a valid 10-digit Indian mobile number.');
  }
  const isInstant = Boolean(input.isInstant);
  const bookingId = makeDocId('bkg');
  // Instant requests use a unique per-booking slot providerId so multiple customers
  // can request instant help at the same date & time without blocking each other.
  // Fleet machines/vehicles use their unique listingId for slotId, while routing
  // targetProviderId to the partner's ownerUid so direct bookings arrive in /partner.
  const safeProviderId = isInstant
    ? `instant-${bookingId}`.slice(0, 80)
    : sanitizeIdSegment(input.providerId, 'provider').slice(0, 80);
  const safePartnerUid = input.partnerUid
    ? sanitizeIdSegment(input.partnerUid, safeProviderId).slice(0, 80)
    : safeProviderId;
  const targetProviderId = isInstant ? 'open' : safePartnerUid;
  const safeCategorySlug = sanitizeIdSegment(input.categorySlug, 'service')
    .toLowerCase()
    .slice(0, 60);
  const slotId = buildSlotId(safeProviderId, input.bookingDate, input.timeSlot);

  const bookingPath = `users/${uid}/bookings/${bookingId}`;
  const bookingRef = doc(db, 'users', uid, 'bookings', bookingId);
  const slotRef = doc(db, 'bookingSlots', slotId);
  const dispatchRef = doc(db, 'dispatchRequests', bookingId);
  const contactRef = doc(db, 'dispatchContacts', bookingId);

  const safePhoto =
    input.photoDataUrl && input.photoDataUrl.length <= BLUEPRINT_LIMITS.BOOKING_PHOTO_MAX
      ? input.photoDataUrl
      : '';

  const bookingData = {
    ownerId: uid,
    bookingType: input.bookingType,
    isInstant,
    providerId: safeProviderId,
    providerName:
      clamp(
        isInstant ? 'Waiting for nearby provider' : input.providerName || input.serviceName,
        BLUEPRINT_LIMITS.BOOKING_PROVIDER_NAME_MAX
      ) || 'Provider',
    categorySlug: safeCategorySlug,
    serviceName:
      clamp(input.serviceName || 'Booking request', BLUEPRINT_LIMITS.BOOKING_SERVICE_MAX) ||
      'Booking request',
    customerName: clamp(input.customerName, BLUEPRINT_LIMITS.BOOKING_NAME_MAX),
    mobileNumber: digits,
    address: clamp(input.address, BLUEPRINT_LIMITS.BOOKING_ADDR_MAX),
    bookingDate: input.bookingDate,
    timeSlot: input.timeSlot,
    slotId,
    problemDescription: clamp(input.problemDescription, BLUEPRINT_LIMITS.BOOKING_PROBLEM_MAX),
    photoDataUrl: safePhoto,
    rentalUnit: input.rentalUnit,
    duration: Math.max(0, Math.min(365, Number(input.duration) || 0)),
    withOperator: Boolean(input.withOperator),
    unitRate: Math.max(0, Math.min(500000, Math.round(Number(input.unitRate) || 0))),
    operatorFee: Math.max(0, Math.min(50000, Math.round(Number(input.operatorFee) || 0))),
    totalPrice: Math.max(0, Math.min(5000000, Math.round(Number(input.totalPrice) || 0))),
    status: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const slotData = {
    providerId: safeProviderId,
    bookingDate: input.bookingDate,
    timeSlot: input.timeSlot,
    ownerId: uid,
    bookingId,
    status: 'active' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const dispatchData = {
    customerUid: uid,
    bookingId,
    slotId,
    isInstant,
    openInstant: isInstant,
    targetProviderId,
    claimedByUid: '',
    claimedByName: '',
    claimedByPhone: '',
    bookingType: input.bookingType,
    categorySlug: safeCategorySlug,
    serviceName: bookingData.serviceName,
    areaLabel: clamp(input.areaLabel || 'Local area', 120) || 'Local area',
    lat: Math.max(-90, Math.min(90, Number(input.lat) || 16.1691)),
    lng: Math.max(-180, Math.min(180, Number(input.lng) || 74.8239)),
    bookingDate: input.bookingDate,
    timeSlot: input.timeSlot,
    problemDescription: bookingData.problemDescription,
    photoDataUrl: safePhoto,
    rentalUnit: input.rentalUnit,
    duration: bookingData.duration,
    withOperator: bookingData.withOperator,
    unitRate: bookingData.unitRate,
    operatorFee: bookingData.operatorFee,
    totalPrice: bookingData.totalPrice,
    status: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const contactData = {
    customerUid: uid,
    bookingId,
    targetProviderId,
    claimedByUid: '',
    customerName: bookingData.customerName,
    customerEmail: clamp(input.customerEmail || auth.currentUser?.email || '', BLUEPRINT_LIMITS.EMAIL_MAX),
    mobileNumber: bookingData.mobileNumber,
    address: bookingData.address,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await runTransaction(db, async (tx) => {
      if (!isInstant) {
        const existingSlot = await tx.get(slotRef);
        if (existingSlot.exists() && existingSlot.data().status === 'active') {
          throw new DoubleBookingError();
        }
      }
      tx.set(bookingRef, bookingData);
      tx.set(slotRef, slotData);
      tx.set(dispatchRef, dispatchData);
      tx.set(contactRef, contactData);
    });

    return {
      id: bookingId,
      ownerId: uid,
      bookingType: bookingData.bookingType,
      isInstant,
      providerId: bookingData.providerId,
      providerName: bookingData.providerName,
      categorySlug: bookingData.categorySlug,
      serviceName: bookingData.serviceName,
      customerName: bookingData.customerName,
      mobileNumber: bookingData.mobileNumber,
      address: bookingData.address,
      bookingDate: bookingData.bookingDate,
      timeSlot: bookingData.timeSlot,
      slotId: bookingData.slotId,
      problemDescription: bookingData.problemDescription,
      photoDataUrl: bookingData.photoDataUrl,
      rentalUnit: bookingData.rentalUnit,
      duration: bookingData.duration,
      withOperator: bookingData.withOperator,
      unitRate: bookingData.unitRate,
      operatorFee: bookingData.operatorFee,
      totalPrice: bookingData.totalPrice,
      status: 'pending',
      lat: dispatchData.lat,
      lng: dispatchData.lng,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    if (error instanceof DoubleBookingError) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, bookingPath);
  }
}

export async function cancelUserBookingAtomic(
  uid: string,
  bookingId: string,
  slotId?: string
): Promise<void> {
  const bookingPath = `users/${uid}/bookings/${bookingId}`;
  const bookingRef = doc(db, 'users', uid, 'bookings', bookingId);
  const dispatchRef = doc(db, 'dispatchRequests', bookingId);
  try {
    await runTransaction(db, async (tx) => {
      const bookingSnap = await tx.get(bookingRef);
      if (!bookingSnap.exists()) return;
      const effectiveSlotId = slotId || String(bookingSnap.data().slotId || '');
      const slotRef = effectiveSlotId ? doc(db, 'bookingSlots', effectiveSlotId) : null;
      const slotSnap = slotRef ? await tx.get(slotRef) : null;
      const dispatchSnap = await tx.get(dispatchRef);

      tx.update(bookingRef, {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });

      if (
        dispatchSnap.exists() &&
        dispatchSnap.data().customerUid === uid &&
        dispatchSnap.data().status !== 'completed' &&
        dispatchSnap.data().status !== 'cancelled'
      ) {
        tx.update(dispatchRef, {
          status: 'cancelled',
          openInstant: false,
          updatedAt: serverTimestamp(),
        });
      }

      if (slotRef && slotSnap && slotSnap.exists() && slotSnap.data().ownerId === uid) {
        tx.delete(slotRef);
      }
    });
    await bestEffortStopDispatchLocation(bookingId, false);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, bookingPath);
  }
}

// -----------------------------------------------------------------------------
// Provider Dashboard Queries & First-to-Accept Atomic Actions
// -----------------------------------------------------------------------------

export async function listProviderDashboardDispatches(providerUid: string): Promise<{
  direct: DispatchRequestRecord[];
  claimed: DispatchRequestRecord[];
  openInstant: DispatchRequestRecord[];
}> {
  try {
    const [directSnap, claimedSnap, openSnap] = await Promise.all([
      getDocs(
        query(collection(db, 'dispatchRequests'), where('targetProviderId', '==', providerUid), limit(50))
      ),
      getDocs(
        query(collection(db, 'dispatchRequests'), where('claimedByUid', '==', providerUid), limit(50))
      ),
      getDocs(
        query(
          collection(db, 'dispatchRequests'),
          where('openInstant', '==', true),
          where('status', '==', 'pending'),
          where('claimedByUid', '==', ''),
          limit(100)
        )
      ),
    ]);
    return {
      direct: directSnap.docs
        .map((d) => mapDispatchDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)),
      claimed: claimedSnap.docs
        .map((d) => mapDispatchDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)),
      openInstant: openSnap.docs
        .map((d) => mapDispatchDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'dispatchRequests');
  }
}

export function subscribeProviderDashboardDispatches(
  providerUid: string,
  callbacks: {
    onDirect: (items: DispatchRequestRecord[]) => void;
    onClaimed: (items: DispatchRequestRecord[]) => void;
    onOpenInstant: (items: DispatchRequestRecord[]) => void;
    onError?: (err: unknown) => void;
  }
): () => void {
  const mapSorted = (docs: Array<{ id: string; data: () => unknown }>) =>
    docs
      .map((d) => mapDispatchDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

  const unsubDirect = onSnapshot(
    query(
      collection(db, 'dispatchRequests'),
      where('targetProviderId', '==', providerUid),
      limit(50)
    ),
    (snap) => callbacks.onDirect(mapSorted(snap.docs)),
    (err) => callbacks.onError?.(err)
  );
  const unsubClaimed = onSnapshot(
    query(
      collection(db, 'dispatchRequests'),
      where('claimedByUid', '==', providerUid),
      limit(50)
    ),
    (snap) => callbacks.onClaimed(mapSorted(snap.docs)),
    (err) => callbacks.onError?.(err)
  );
  const unsubOpen = onSnapshot(
    query(
      collection(db, 'dispatchRequests'),
      where('openInstant', '==', true),
      where('status', '==', 'pending'),
      where('claimedByUid', '==', ''),
      limit(100)
    ),
    (snap) => callbacks.onOpenInstant(mapSorted(snap.docs)),
    (err) => callbacks.onError?.(err)
  );

  return () => {
    unsubDirect();
    unsubClaimed();
    unsubOpen();
  };
}

export async function getDispatchContact(
  dispatchId: string
): Promise<DispatchContactRecord | null> {
  const path = `dispatchContacts/${dispatchId}`;
  try {
    const snap = await getDoc(doc(db, 'dispatchContacts', dispatchId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      customerUid: String(data.customerUid || ''),
      bookingId: String(data.bookingId || dispatchId),
      targetProviderId: String(data.targetProviderId || ''),
      claimedByUid: String(data.claimedByUid || ''),
      customerName: String(data.customerName || ''),
      customerEmail: String(data.customerEmail || ''),
      mobileNumber: String(data.mobileNumber || ''),
      address: String(data.address || ''),
    };
  } catch (error) {
    console.warn('Could not load dispatch contact:', error);
    return null;
  }
}

export async function providerAcceptBookingAtomic(
  provider: ProviderListingRecord,
  dispatch: DispatchRequestRecord
): Promise<DispatchContactRecord | null> {
  const dispatchRef = doc(db, 'dispatchRequests', dispatch.id);
  const contactRef = doc(db, 'dispatchContacts', dispatch.id);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(dispatchRef);
      if (!snap.exists()) {
        throw new AlreadyClaimedError('This booking request is no longer available.');
      }
      const data = snap.data();
      if (data.status !== 'pending') {
        throw new AlreadyClaimedError();
      }
      if (data.isInstant) {
        if (!data.openInstant || data.targetProviderId !== 'open' || data.claimedByUid !== '') {
          throw new AlreadyClaimedError();
        }
      } else if (data.targetProviderId !== provider.ownerId) {
        throw new Error('This booking is assigned to a different provider.');
      }

      tx.update(dispatchRef, {
        status: 'accepted',
        openInstant: false,
        claimedByUid: provider.ownerId,
        claimedByName: clamp(provider.businessName, 120),
        claimedByPhone: provider.phone,
        updatedAt: serverTimestamp(),
      });
      // Do NOT tx.get(contactRef) before acceptance: Firestore rules forbid partners
      // from reading dispatchContacts until claimedByUid & status=='accepted' commit.
      tx.update(contactRef, {
        claimedByUid: provider.ownerId,
        updatedAt: serverTimestamp(),
      });
    });
    return await getDispatchContact(dispatch.id);
  } catch (error) {
    if (error instanceof AlreadyClaimedError) throw error;
    handleFirestoreError(error, OperationType.UPDATE, `dispatchRequests/${dispatch.id}`);
  }
}

export async function providerRejectBookingAtomic(
  providerUid: string,
  dispatch: DispatchRequestRecord
): Promise<void> {
  const dispatchRef = doc(db, 'dispatchRequests', dispatch.id);
  const slotRef = dispatch.slotId ? doc(db, 'bookingSlots', dispatch.slotId) : null;
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(dispatchRef);
      if (!snap.exists()) return;
      const data = snap.data();
      if (data.status === 'completed' || data.status === 'cancelled') return;
      if (data.targetProviderId !== providerUid && data.claimedByUid !== providerUid) {
        throw new Error('You can only reject bookings assigned to you.');
      }
      const slotSnap = slotRef ? await tx.get(slotRef) : null;
      tx.update(dispatchRef, {
        status: 'cancelled',
        openInstant: false,
        onTheWay: false,
        updatedAt: serverTimestamp(),
      });
      if (slotRef && slotSnap && slotSnap.exists()) {
        tx.delete(slotRef);
      }
    });
    await bestEffortStopDispatchLocation(dispatch.id, false);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `dispatchRequests/${dispatch.id}`);
  }
}

export async function providerCompleteBookingAtomic(
  providerUid: string,
  dispatch: DispatchRequestRecord
): Promise<void> {
  const dispatchRef = doc(db, 'dispatchRequests', dispatch.id);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(dispatchRef);
      if (!snap.exists()) return;
      const data = snap.data();
      if (data.status !== 'accepted') return;
      if (data.targetProviderId !== providerUid && data.claimedByUid !== providerUid) {
        throw new Error('You can only complete bookings assigned to you.');
      }
      tx.update(dispatchRef, {
        status: 'completed',
        openInstant: false,
        onTheWay: false,
        updatedAt: serverTimestamp(),
      });
    });
    await bestEffortStopDispatchLocation(dispatch.id, false);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `dispatchRequests/${dispatch.id}`);
  }
}

export function extractReadableFirestoreError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  try {
    const parsed = JSON.parse(raw) as { error?: string; path?: string };
    const inner = String(parsed.error || '').trim();
    if (inner) return `${fallback}: ${inner}`;
  } catch {
    // Not a JSON-wrapped Firestore error
  }
  return raw && raw.length > 0 && raw.length < 180 ? `${fallback}: ${raw}` : fallback;
}

// -----------------------------------------------------------------------------
// Live Trip & Location Sync Directly on /dispatchRequests/{bookingId}
// -----------------------------------------------------------------------------

export async function markDispatchOnTheWay(
  dispatchId: string,
  coords?: { lat: number; lng: number } | null
): Promise<number> {
  const path = `dispatchRequests/${dispatchId}`;
  const ref = doc(db, 'dispatchRequests', dispatchId);
  const nowMs = Date.now();
  const payload: Record<string, unknown> = {
    onTheWay: true,
    onTheWayAt: serverTimestamp(),
    partnerArrived: false,
    updatedAt: serverTimestamp(),
  };
  if (
    coords &&
    Number.isFinite(coords.lat) &&
    Number.isFinite(coords.lng)
  ) {
    payload.partnerLat = Math.max(-90, Math.min(90, Number(coords.lat)));
    payload.partnerLng = Math.max(-180, Math.min(180, Number(coords.lng)));
    payload.partnerLocationUpdatedAt = serverTimestamp();
  }
  try {
    await updateDoc(ref, payload);
    return nowMs;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateDispatchPartnerPosition(
  dispatchId: string,
  lat: number,
  lng: number
): Promise<number> {
  const path = `dispatchRequests/${dispatchId}`;
  const ref = doc(db, 'dispatchRequests', dispatchId);
  const nowMs = Date.now();
  const safeLat = Math.max(-90, Math.min(90, Number(lat) || 0));
  const safeLng = Math.max(-180, Math.min(180, Number(lng) || 0));
  try {
    await updateDoc(ref, {
      partnerLat: safeLat,
      partnerLng: safeLng,
      partnerLocationUpdatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return nowMs;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function stopDispatchOnTheWay(
  dispatchId: string,
  arrived = false
): Promise<number> {
  const path = `dispatchRequests/${dispatchId}`;
  const ref = doc(db, 'dispatchRequests', dispatchId);
  const nowMs = Date.now();
  try {
    await updateDoc(ref, {
      onTheWay: false,
      partnerArrived: Boolean(arrived),
      updatedAt: serverTimestamp(),
    });
    return nowMs;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeDispatchRequest(
  dispatchId: string,
  onUpdate: (dispatch: DispatchRequestRecord | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const ref = doc(db, 'dispatchRequests', dispatchId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(mapDispatchDoc(snap.id, snap.data() as Record<string, unknown>));
    },
    (error) => {
      if (onError) onError(error);
      else console.warn('Dispatch subscription error:', error);
    }
  );
}

export function subscribeCustomerDispatches(
  customerUid: string,
  onUpdate: (dispatches: DispatchRequestRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'dispatchRequests'),
    where('customerUid', '==', customerUid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDispatchDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      onUpdate(items);
    },
    (error) => {
      if (onError) onError(error);
      else console.warn('Customer dispatches subscription error:', error);
    }
  );
}

// -----------------------------------------------------------------------------
// Live Partner Location Tracking (/dispatchLocations/{dispatchId})
// Stores ONLY the latest position — no location history is kept.
// -----------------------------------------------------------------------------

function mapDispatchLocationDoc(
  dispatchId: string,
  data: Record<string, unknown>
): DispatchLocationRecord {
  const ts = data.updatedAt as Timestamp | undefined;
  const clientMs = typeof data.updatedAtMs === 'number' && Number.isFinite(data.updatedAtMs)
    ? data.updatedAtMs
    : 0;
  const serverMs = ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0;
  return {
    dispatchId,
    customerUid: String(data.customerUid || ''),
    partnerUid: String(data.partnerUid || ''),
    bookingId: String(data.bookingId || dispatchId),
    lat: typeof data.lat === 'number' && Number.isFinite(data.lat) ? data.lat : 0,
    lng: typeof data.lng === 'number' && Number.isFinite(data.lng) ? data.lng : 0,
    accuracy: typeof data.accuracy === 'number' && Number.isFinite(data.accuracy) ? data.accuracy : 0,
    sharing: Boolean(data.sharing),
    arrived: Boolean(data.arrived),
    updatedAtMs: Math.max(clientMs, serverMs),
  };
}

export async function upsertDispatchLocation(
  dispatch: DispatchRequestRecord,
  partnerUid: string,
  coords: {
    lat: number;
    lng: number;
    accuracy: number;
    sharing: boolean;
    arrived: boolean;
  }
): Promise<number> {
  const path = `dispatchLocations/${dispatch.id}`;
  const ref = doc(db, 'dispatchLocations', dispatch.id);
  const nowMs = Date.now();
  const safeLat = Math.max(-90, Math.min(90, Number(coords.lat) || 0));
  const safeLng = Math.max(-180, Math.min(180, Number(coords.lng) || 0));
  const safeAcc = Math.max(0, Math.min(100000, Math.round(Number(coords.accuracy) || 0)));

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        customerUid: dispatch.customerUid,
        partnerUid,
        bookingId: dispatch.id,
        lat: safeLat,
        lng: safeLng,
        accuracy: safeAcc,
        sharing: Boolean(coords.sharing),
        arrived: Boolean(coords.arrived),
        updatedAtMs: nowMs,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        lat: safeLat,
        lng: safeLng,
        accuracy: safeAcc,
        sharing: Boolean(coords.sharing),
        arrived: Boolean(coords.arrived),
        updatedAtMs: nowMs,
        updatedAt: serverTimestamp(),
      });
    }
    return nowMs;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function stopDispatchLocationSharing(
  dispatchId: string,
  arrived = false
): Promise<void> {
  const path = `dispatchLocations/${dispatchId}`;
  const ref = doc(db, 'dispatchLocations', dispatchId);
  const nowMs = Date.now();
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    await updateDoc(ref, {
      sharing: false,
      arrived: Boolean(arrived || snap.data().arrived),
      updatedAtMs: nowMs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

async function bestEffortStopDispatchLocation(
  dispatchId: string,
  arrived = false
): Promise<void> {
  try {
    const ref = doc(db, 'dispatchLocations', dispatchId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data();
    if (!data.sharing && (!arrived || data.arrived)) return;
    const payload: Record<string, unknown> = {
      sharing: false,
      updatedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    };
    if (arrived) payload.arrived = true;
    await updateDoc(ref, payload);
  } catch {
    // Non-fatal: location doc may not exist or already be stopped
  }
}

export function subscribeDispatchLocation(
  dispatchId: string,
  onUpdate: (loc: DispatchLocationRecord | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const ref = doc(db, 'dispatchLocations', dispatchId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(mapDispatchLocationDoc(snap.id, snap.data() as Record<string, unknown>));
    },
    (error) => {
      if (onError) onError(error);
      else console.warn('Live location subscription error:', error);
    }
  );
}

// -----------------------------------------------------------------------------
// Ratings & Reviews, In-App Notifications, Call Click Logs & Customer Care
// -----------------------------------------------------------------------------

export interface ReviewRecord {
  id: string;
  ownerId: string;
  authorName: string;
  bookingId: string;
  providerId: string;
  providerName: string;
  categorySlug: string;
  rating: number;
  comment: string;
  createdAtMs?: number;
}

export type NotificationKind = 'booking' | 'provider' | 'review' | 'support' | 'system';

export interface NotificationRecord {
  id: string;
  ownerId: string;
  title: string;
  message: string;
  kind: NotificationKind;
  targetPage: string;
  read: boolean;
  createdAtMs?: number;
}

export interface CallLogRecord {
  id: string;
  ownerId: string;
  contactName: string;
  phoneNumber: string;
  context: string;
  createdAtMs?: number;
}

export const SUPPORT_TOPICS = [
  'Booking Help',
  'Payment & Refund',
  'Provider Issue',
  'Account & Login',
  'Other',
] as const;
export type SupportTopic = (typeof SUPPORT_TOPICS)[number];

export interface SupportMessageRecord {
  id: string;
  ownerId: string;
  topic: SupportTopic;
  bookingRef: string;
  message: string;
  status: 'open' | 'replied' | 'closed';
  adminReply?: string;
  createdAtMs?: number;
}

export async function listAllReviews(): Promise<ReviewRecord[]> {
  try {
    const q = query(collection(db, 'reviews'), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const ts = data.createdAt as Timestamp | undefined;
        return {
          id: d.id,
          ownerId: String(data.ownerId || ''),
          authorName: String(data.authorName || 'Customer'),
          bookingId: String(data.bookingId || d.id),
          providerId: String(data.providerId || ''),
          providerName: String(data.providerName || ''),
          categorySlug: String(data.categorySlug || ''),
          rating: typeof data.rating === 'number' ? data.rating : 5,
          comment: String(data.comment || ''),
          createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : undefined,
        };
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    console.warn('Could not load reviews:', error);
    return [];
  }
}

export async function listReviewsForProviderIds(providerIds: string[]): Promise<ReviewRecord[]> {
  const uniqueIds = Array.from(
    new Set(providerIds.map((id) => String(id || '').trim()).filter(Boolean))
  );
  if (uniqueIds.length === 0) return [];
  const chunks: string[][] = [];
  for (let i = 0; i < uniqueIds.length; i += 30) {
    chunks.push(uniqueIds.slice(i, i + 30));
  }
  try {
    const snaps = await Promise.all(
      chunks.map((ids) =>
        getDocs(query(collection(db, 'reviews'), where('providerId', 'in', ids), limit(100)))
      )
    );
    const byId = new Map<string, ReviewRecord>();
    for (const snap of snaps) {
      for (const d of snap.docs) {
        const data = d.data();
        const ts = data.createdAt as Timestamp | undefined;
        byId.set(d.id, {
          id: d.id,
          ownerId: String(data.ownerId || ''),
          authorName: String(data.authorName || 'Customer'),
          bookingId: String(data.bookingId || d.id),
          providerId: String(data.providerId || ''),
          providerName: String(data.providerName || ''),
          categorySlug: String(data.categorySlug || ''),
          rating: typeof data.rating === 'number' ? data.rating : 5,
          comment: String(data.comment || ''),
          createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : undefined,
        });
      }
    }
    return Array.from(byId.values()).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    console.warn('Could not load partner reviews:', error);
    return [];
  }
}

export async function createReview(
  uid: string,
  input: {
    authorName: string;
    bookingId: string;
    providerId: string;
    providerName: string;
    categorySlug: string;
    rating: number;
    comment: string;
  }
): Promise<ReviewRecord> {
  const safeBookingId = sanitizeIdSegment(input.bookingId, 'bkg').slice(0, 128);
  const safeProviderId = sanitizeIdSegment(input.providerId, 'provider').slice(0, 80);
  const safeCategorySlug = sanitizeIdSegment(input.categorySlug, 'service')
    .toLowerCase()
    .slice(0, 60);
  const clampedRating = Math.max(1, Math.min(5, Math.round(Number(input.rating) || 5)));
  const data = {
    ownerId: uid,
    authorName: clamp(input.authorName || 'Customer', 100) || 'Customer',
    bookingId: safeBookingId,
    providerId: safeProviderId,
    providerName: clamp(input.providerName || 'Provider', 120) || 'Provider',
    categorySlug: safeCategorySlug,
    rating: clampedRating,
    comment: clamp(input.comment || '', 500),
    createdAt: serverTimestamp(),
  };
  const path = `reviews/${safeBookingId}`;
  try {
    await setDoc(doc(db, 'reviews', safeBookingId), data);
    return {
      id: safeBookingId,
      ownerId: uid,
      authorName: data.authorName,
      bookingId: data.bookingId,
      providerId: data.providerId,
      providerName: data.providerName,
      categorySlug: data.categorySlug,
      rating: clampedRating,
      comment: data.comment,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listUserNotifications(uid: string): Promise<NotificationRecord[]> {
  const path = `users/${uid}/notifications`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const ts = data.createdAt as Timestamp | undefined;
        return {
          id: d.id,
          ownerId: String(data.ownerId || uid),
          title: String(data.title || 'Update'),
          message: String(data.message || ''),
          kind: (data.kind || 'system') as NotificationKind,
          targetPage: String(data.targetPage || 'orders'),
          read: Boolean(data.read),
          createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : undefined,
        };
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    console.warn('Could not load notifications:', error);
    return [];
  }
}

export async function createUserNotification(
  uid: string,
  input: {
    title: string;
    message: string;
    kind: NotificationKind;
    targetPage?: string;
  }
): Promise<NotificationRecord> {
  const id = makeDocId('ntf');
  const path = `users/${uid}/notifications/${id}`;
  const data = {
    ownerId: uid,
    title: clamp(input.title, 100) || 'Notification',
    message: clamp(input.message, 280) || 'Update',
    kind: input.kind,
    targetPage: clamp(input.targetPage || '', 40),
    read: false,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'notifications', id), data);
    return {
      id,
      ownerId: uid,
      title: data.title,
      message: data.message,
      kind: data.kind,
      targetPage: data.targetPage,
      read: false,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    console.warn('Could not save notification:', error);
    return {
      id,
      ownerId: uid,
      title: data.title,
      message: data.message,
      kind: data.kind,
      targetPage: data.targetPage,
      read: false,
      createdAtMs: Date.now(),
    };
  }
}

export async function markNotificationRead(uid: string, notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notifId), { read: true });
  } catch (error) {
    console.warn('Could not mark notification read:', error);
  }
}

export async function listUserCallLogs(uid: string): Promise<CallLogRecord[]> {
  const path = `users/${uid}/callLogs`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const ts = data.createdAt as Timestamp | undefined;
        return {
          id: d.id,
          ownerId: String(data.ownerId || uid),
          contactName: String(data.contactName || 'Provider'),
          phoneNumber: String(data.phoneNumber || ''),
          context: String(data.context || 'Call'),
          createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : undefined,
        };
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    console.warn('Could not load call logs:', error);
    return [];
  }
}

export async function createCallLog(
  uid: string,
  input: { contactName: string; phoneNumber: string; context: string }
): Promise<CallLogRecord | null> {
  const digits = input.phoneNumber.replace(/\D/g, '').slice(-10);
  if (!BLUEPRINT_LIMITS.MOBILE_REGEX.test(digits)) return null;
  const id = makeDocId('call');
  const data = {
    ownerId: uid,
    contactName: clamp(input.contactName || 'Contact', 120) || 'Contact',
    phoneNumber: digits,
    context: clamp(input.context || 'Call button', 80) || 'Call button',
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'callLogs', id), data);
    return {
      id,
      ownerId: uid,
      contactName: data.contactName,
      phoneNumber: digits,
      context: data.context,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    console.warn('Could not log call click:', error);
    return null;
  }
}

export async function deleteCallLog(uid: string, logId: string): Promise<void> {
  const path = `users/${uid}/callLogs/${logId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'callLogs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listUserSupportMessages(uid: string): Promise<SupportMessageRecord[]> {
  const path = `users/${uid}/supportMessages`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const ts = data.createdAt as Timestamp | undefined;
        const rawStatus = String(data.status || 'open');
        const status: SupportMessageRecord['status'] =
          rawStatus === 'replied' || rawStatus === 'closed' ? rawStatus : 'open';
        return {
          id: d.id,
          ownerId: String(data.ownerId || uid),
          topic: (data.topic || 'Booking Help') as SupportTopic,
          bookingRef: String(data.bookingRef || ''),
          message: String(data.message || ''),
          status,
          adminReply: data.adminReply ? String(data.adminReply) : undefined,
          createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : undefined,
        };
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    console.warn('Could not load support messages:', error);
    return [];
  }
}

export async function createSupportMessage(
  uid: string,
  input: { topic: SupportTopic; bookingRef: string; message: string }
): Promise<SupportMessageRecord> {
  const id = makeDocId('sup');
  const path = `users/${uid}/supportMessages/${id}`;
  const cleanMsg = clamp(input.message, 800);
  if (cleanMsg.length < 5) {
    throw new Error('Please write at least 5 characters describing how we can help.');
  }
  const data = {
    ownerId: uid,
    topic: input.topic,
    bookingRef: clamp(input.bookingRef || '', 80),
    message: cleanMsg,
    status: 'open' as const,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'supportMessages', id), data);
    return {
      id,
      ownerId: uid,
      topic: data.topic,
      bookingRef: data.bookingRef,
      message: data.message,
      status: 'open',
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// -----------------------------------------------------------------------------
// Role Verification & Admin Console Operations (Enforced in Firestore Rules)
// -----------------------------------------------------------------------------

export async function checkUserIsAdmin(user: User): Promise<boolean> {
  if (!user.emailVerified) return false;
  if (isBootstrapAdminEmail(user.email)) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function adminListAllProviders(): Promise<ProviderListingRecord[]> {
  const path = 'providers';
  try {
    const snap = await getDocs(query(collection(db, path), limit(150)));
    return snap.docs
      .map((d) => mapProviderDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminGetPartnerIdProof(
  partnerUid: string
): Promise<ProviderPrivateIdProofRecord | null> {
  return getProviderPrivateIdProof(partnerUid);
}

export async function adminDecidePartnerApplication(
  partnerUid: string,
  decision: PartnerApprovalStatus,
  reviewNote: string
): Promise<void> {
  const providerRef = doc(db, 'providers', partnerUid);
  const userRef = doc(db, 'users', partnerUid);
  const cleanNote = clamp(reviewNote, 300);

  try {
    await runTransaction(db, async (tx) => {
      const [provSnap, userSnap] = await Promise.all([tx.get(providerRef), tx.get(userRef)]);
      if (!provSnap.exists()) {
        throw new Error('Partner application not found.');
      }

      tx.update(providerRef, {
        approvalStatus: decision,
        idProofVerified: decision === 'approved',
        reviewNote: cleanNote,
        updatedAt: serverTimestamp(),
      });

      if (userSnap.exists()) {
        const userData = userSnap.data();
        const currentRole = String(userData.role || 'customer');
        // Never downgrade an existing admin when managing their partner listing
        if (currentRole !== 'admin') {
          tx.update(userRef, {
            role: decision === 'approved' ? 'partner' : 'customer',
            updatedAt: serverTimestamp(),
          });
        }
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `providers/${partnerUid}`);
  }
}

export interface AdminUserSummary {
  uid: string;
  displayName: string;
  email: string;
  mobileNumber: string;
  role: UserRole;
  isBootstrapAdmin: boolean;
}

export async function adminListUsers(): Promise<AdminUserSummary[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, path), limit(150)));
    return snap.docs.map((d) => {
      const data = d.data();
      const email = String(data.email || '');
      const bootstrap = isBootstrapAdminEmail(email);
      return {
        uid: d.id,
        displayName: String(data.displayName || 'SahaayFix User'),
        email,
        mobileNumber: String(data.mobileNumber || ''),
        role: safeUserRole(data.role, email),
        isBootstrapAdmin: bootstrap,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminSetUserRole(
  adminUid: string,
  targetUser: AdminUserSummary,
  nextRole: UserRole
): Promise<void> {
  if (targetUser.isBootstrapAdmin && nextRole !== 'admin') {
    throw new Error('The primary platform admin cannot be demoted.');
  }
  const userRef = doc(db, 'users', targetUser.uid);
  const adminRef = doc(db, 'admins', targetUser.uid);

  try {
    if (nextRole === 'admin') {
      await setDoc(adminRef, {
        uid: targetUser.uid,
        email: clamp(targetUser.email || 'user@sahaayfix.local', 254),
        grantedBy: adminUid,
        createdAt: serverTimestamp(),
      });
    } else {
      try {
        await deleteDoc(adminRef);
      } catch {
        // Admin grant doc may not exist; continue updating profile role
      }
    }
    await updateDoc(userRef, {
      role: nextRole,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

export async function adminListAllDispatches(): Promise<DispatchRequestRecord[]> {
  const path = 'dispatchRequests';
  try {
    const snap = await getDocs(query(collection(db, path), limit(150)));
    return snap.docs
      .map((d) => mapDispatchDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminCancelDispatchAtomic(
  dispatch: DispatchRequestRecord
): Promise<void> {
  return adminUpdateDispatchStatusAtomic(dispatch, 'cancelled');
}

export async function adminUpdateDispatchStatusAtomic(
  dispatch: DispatchRequestRecord,
  nextStatus: BookingStatus
): Promise<void> {
  const dispatchRef = doc(db, 'dispatchRequests', dispatch.id);
  const bookingRef = dispatch.customerUid
    ? doc(db, 'users', dispatch.customerUid, 'bookings', dispatch.id)
    : null;
  const slotRef = dispatch.slotId ? doc(db, 'bookingSlots', dispatch.slotId) : null;
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(dispatchRef);
      if (!snap.exists()) return;
      const data = snap.data();
      const bookingSnap = bookingRef ? await tx.get(bookingRef) : null;
      const slotSnap = slotRef ? await tx.get(slotRef) : null;
      const nextOpenInstant =
        Boolean(data.isInstant) &&
        String(data.targetProviderId || '') === 'open' &&
        nextStatus === 'pending' &&
        String(data.claimedByUid || '') === '';
      tx.update(dispatchRef, {
        status: nextStatus,
        openInstant: nextOpenInstant,
        updatedAt: serverTimestamp(),
      });
      if (bookingRef && bookingSnap && bookingSnap.exists()) {
        tx.update(bookingRef, {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      }
      if (nextStatus === 'cancelled' && slotRef && slotSnap && slotSnap.exists()) {
        tx.delete(slotRef);
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `dispatchRequests/${dispatch.id}`);
  }
}

export async function adminDeleteDispatchAtomic(
  dispatch: DispatchRequestRecord
): Promise<void> {
  const dispatchRef = doc(db, 'dispatchRequests', dispatch.id);
  const contactRef = doc(db, 'dispatchContacts', dispatch.id);
  const bookingRef = dispatch.customerUid
    ? doc(db, 'users', dispatch.customerUid, 'bookings', dispatch.id)
    : null;
  const slotRef = dispatch.slotId ? doc(db, 'bookingSlots', dispatch.slotId) : null;
  try {
    await runTransaction(db, async (tx) => {
      const [dispSnap, contactSnap, bookingSnap, slotSnap] = await Promise.all([
        tx.get(dispatchRef),
        tx.get(contactRef),
        bookingRef ? tx.get(bookingRef) : Promise.resolve(null),
        slotRef ? tx.get(slotRef) : Promise.resolve(null),
      ]);
      if (dispSnap.exists()) tx.delete(dispatchRef);
      if (contactSnap.exists()) tx.delete(contactRef);
      if (bookingRef && bookingSnap && bookingSnap.exists()) tx.delete(bookingRef);
      if (slotRef && slotSnap && slotSnap.exists()) tx.delete(slotRef);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `dispatchRequests/${dispatch.id}`);
  }
}

export async function adminListAllPartnerFleetListings(): Promise<PartnerFleetListingRecord[]> {
  const path = 'partnerListings';
  try {
    const snap = await getDocs(query(collection(db, path), limit(150)));
    return snap.docs
      .map((d) => mapFleetListingDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminDeleteFleetListing(listingId: string): Promise<void> {
  const path = `partnerListings/${listingId}`;
  try {
    await deleteDoc(doc(db, 'partnerListings', listingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminDeletePartner(partnerUid: string): Promise<void> {
  const providerRef = doc(db, 'providers', partnerUid);
  const proofRef = doc(db, 'users', partnerUid, 'providerPrivate', 'idProof');
  const userRef = doc(db, 'users', partnerUid);
  try {
    const fleetSnap = await getDocs(
      query(collection(db, 'partnerListings'), where('ownerId', '==', partnerUid), limit(50))
    );
    for (const fDoc of fleetSnap.docs) {
      await deleteDoc(doc(db, 'partnerListings', fDoc.id));
    }
    const [provSnap, proofSnap, userSnap] = await Promise.all([
      getDoc(providerRef),
      getDoc(proofRef),
      getDoc(userRef),
    ]);
    if (proofSnap.exists()) {
      await deleteDoc(proofRef);
    }
    if (provSnap.exists()) {
      await deleteDoc(providerRef);
    }
    if (userSnap.exists() && String(userSnap.data().role || 'customer') !== 'admin') {
      await updateDoc(userRef, {
        role: 'customer',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `providers/${partnerUid}`);
  }
}

export interface CategoryConfigRecord {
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
  createdAtMs?: number;
}

export interface SaveCategoryInput {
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

function mapCategoryDoc(id: string, data: Record<string, unknown>): CategoryConfigRecord {
  const ts = data.createdAt as Timestamp | undefined;
  const rawVertical = String(data.vertical || 'home');
  const vertical: VerticalId =
    rawVertical === 'agriculture' || rawVertical === 'construction' || rawVertical === 'vehicles'
      ? rawVertical
      : 'home';
  const rawUnit = String(data.priceUnit || '/visit') as PriceUnit;
  const priceUnit: PriceUnit = PRICE_UNITS.includes(rawUnit) ? rawUnit : '/visit';
  return {
    slug: String(data.slug || id),
    vertical,
    title: String(data.title || id),
    shortTitle: String(data.shortTitle || data.title || id),
    icon: String(data.icon || '🛠️'),
    subtitle: String(data.subtitle || ''),
    photo: String(data.photo || ''),
    priceUnit,
    basePrice: typeof data.basePrice === 'number' ? data.basePrice : 250,
    active: data.active !== false,
    isCustom: Boolean(data.isCustom),
    createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : undefined,
  };
}

export async function listCategoryConfigs(): Promise<CategoryConfigRecord[]> {
  const path = 'categories';
  try {
    const snap = await getDocs(query(collection(db, path), limit(120)));
    return snap.docs.map((d) => mapCategoryDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    console.warn('Could not load managed categories:', error);
    return [];
  }
}

export async function adminSaveCategoryConfig(
  input: SaveCategoryInput
): Promise<CategoryConfigRecord> {
  const slug = sanitizeIdSegment(input.slug, '').toLowerCase().slice(0, 60);
  if (!/^[a-z0-9_\-]{2,60}$/.test(slug)) {
    throw new Error('Category slug must use 2-60 lowercase letters, numbers, or hyphens.');
  }
  const safeTitle = clamp(input.title, 80);
  if (safeTitle.length < 2) {
    throw new Error('Category title must be at least 2 characters.');
  }
  const safeShortTitle = clamp(input.shortTitle || safeTitle, 40);
  const safeIcon = clamp(input.icon || '🛠️', 16) || '🛠️';
  const safeSubtitle = clamp(input.subtitle || '', 120);
  const rawPhoto = String(input.photo || '').trim();
  const safePhoto =
    rawPhoto === '' ||
    rawPhoto.startsWith('https://') ||
    rawPhoto.startsWith('/assets/') ||
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(rawPhoto)
      ? rawPhoto.slice(0, 85000)
      : '';
  const safePrice = Math.max(1, Math.min(500000, Math.round(Number(input.basePrice) || 100)));
  const path = `categories/${slug}`;
  const ref = doc(db, 'categories', slug);

  try {
    const existingSnap = await getDoc(ref);
    const mutable = {
      vertical: input.vertical,
      title: safeTitle,
      shortTitle: safeShortTitle.length >= 2 ? safeShortTitle : safeTitle.slice(0, 40),
      icon: safeIcon,
      subtitle: safeSubtitle,
      photo: safePhoto,
      priceUnit: input.priceUnit,
      basePrice: safePrice,
      active: Boolean(input.active),
      isCustom: existingSnap.exists()
        ? Boolean(existingSnap.data().isCustom)
        : Boolean(input.isCustom),
    };
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        ...mutable,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        slug,
        ...mutable,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      slug,
      ...mutable,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminDeleteCategoryConfig(
  cat: CategoryConfigRecord,
  isBuiltIn: boolean
): Promise<void> {
  const path = `categories/${cat.slug}`;
  try {
    if (isBuiltIn) {
      await adminSaveCategoryConfig({
        slug: cat.slug,
        vertical: cat.vertical,
        title: cat.title,
        shortTitle: cat.shortTitle,
        icon: cat.icon,
        subtitle: cat.subtitle,
        photo: cat.photo,
        priceUnit: cat.priceUnit,
        basePrice: cat.basePrice,
        active: false,
        isCustom: false,
      });
    } else {
      await deleteDoc(doc(db, 'categories', cat.slug));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminDeleteReview(reviewId: string): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminListSupportTickets(): Promise<SupportMessageRecord[]> {
  const path = 'supportMessages';
  try {
    const snap = await getDocs(query(collectionGroup(db, path), limit(100)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        const ts = data.createdAt as Timestamp | undefined;
        const rawStatus = String(data.status || 'open');
        const status: SupportMessageRecord['status'] =
          rawStatus === 'replied' || rawStatus === 'closed' ? rawStatus : 'open';
        return {
          id: d.id,
          ownerId: String(data.ownerId || ''),
          topic: (data.topic || 'Booking Help') as SupportTopic,
          bookingRef: String(data.bookingRef || ''),
          message: String(data.message || ''),
          status,
          adminReply: data.adminReply ? String(data.adminReply) : undefined,
          createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : undefined,
        };
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminReplySupportTicket(
  ownerId: string,
  ticketId: string,
  status: 'open' | 'replied' | 'closed',
  adminReply: string
): Promise<void> {
  const path = `users/${ownerId}/supportMessages/${ticketId}`;
  try {
    await updateDoc(doc(db, 'users', ownerId, 'supportMessages', ticketId), {
      status,
      adminReply: clamp(adminReply, 800),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteSupportTicket(
  ownerId: string,
  ticketId: string
): Promise<void> {
  const path = `users/${ownerId}/supportMessages/${ticketId}`;
  try {
    await deleteDoc(doc(db, 'users', ownerId, 'supportMessages', ticketId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -------------------------------------------------------------
// Site Configuration & Day-to-Day Editable Content (Firestore)
// -------------------------------------------------------------

export interface NavItemConfig {
  id: string;
  label: string;
  pageId: string;
}

export interface SiteBrandingConfig {
  brandName: string;
  logoMark: string;
  logoUrl?: string;
  primaryColor: string;
  accentColor: string;
  topbarAnnouncement: string;
  contactPhone: string;
  contactEmail: string;
  contactAddress: string;
  businessHours: string;
  footerDesc: string;
  navItems: NavItemConfig[];
}

export const DEFAULT_BRANDING_CONFIG: SiteBrandingConfig = {
  brandName: 'SahaayFix',
  logoMark: 'S',
  logoUrl: '',
  primaryColor: '#2563eb',
  accentColor: '#f59e0b',
  topbarAnnouncement: '✨ Your neighbourhood marketplace for services, rentals & everyday needs',
  contactPhone: '+91 98765 43210',
  contactEmail: 'care@sahaayfix.in',
  contactAddress: 'Station Road, Gokak, Karnataka 591307',
  businessHours: 'Monday – Sunday: 7:00 AM – 9:00 PM',
  footerDesc:
    'Your neighbourhood marketplace for home services, agriculture equipment, construction machinery and vehicle rentals.',
  navItems: [
    { id: 'nav-home', label: 'Home', pageId: 'home' },
    { id: 'nav-home-services', label: 'Home Services', pageId: 'home-services' },
    { id: 'nav-agriculture', label: 'Agriculture', pageId: 'agriculture' },
    { id: 'nav-construction', label: 'Construction', pageId: 'construction' },
    { id: 'nav-vehicles', label: 'Vehicles', pageId: 'vehicles' },
  ],
};

export interface HeroSlideConfig {
  id: string;
  slidePhoto: string;
  thumbPhoto: string;
  thumbAlt: string;
  railLabel: string;
  title1: string;
  title2: string;
  description: string;
  categorySlug?: string;
}

export interface PromoOfferConfig {
  id: string;
  badge: string;
  title: string;
  desc: string;
  actionText: string;
  active: boolean;
}

export interface SiteBannersConfig {
  heroSlides: HeroSlideConfig[];
  promoNotice: {
    title: string;
    description: string;
    buttonText: string;
    active: boolean;
  };
  offers: PromoOfferConfig[];
}

export const DEFAULT_BANNERS_CONFIG: SiteBannersConfig = {
  heroSlides: [
    {
      id: 'slide-0',
      slidePhoto: '/assets/sahaayfix/photo_6_cb5ea369bf.jpg',
      thumbPhoto: '/assets/sahaayfix/photo_10_b8d241105d.jpg',
      thumbAlt: 'Electrician at work',
      railLabel: 'Home services',
      title1: 'LOCAL HELP.',
      title2: 'RIGHT AROUND YOU.',
      description:
        'Find skilled home professionals, dependable farm machinery, construction equipment and vehicles from your local area.',
      categorySlug: 'electrician',
    },
    {
      id: 'slide-1',
      slidePhoto: '/assets/sahaayfix/photo_7_3f855bb48b.jpg',
      thumbPhoto: '/assets/sahaayfix/photo_11_ae265e2879.jpg',
      thumbAlt: 'Green agricultural fields',
      railLabel: 'Agriculture',
      title1: 'POWER YOUR',
      title2: 'FARM SEASON.',
      description:
        'Book tractors, harvesters and reliable agricultural equipment when your fields need them.',
      categorySlug: 'tractor',
    },
    {
      id: 'slide-2',
      slidePhoto: '/assets/sahaayfix/photo_8_5444ef6625.jpg',
      thumbPhoto: '/assets/sahaayfix/photo_12_2b4d7c5f2f.jpg',
      thumbAlt: 'Construction machinery',
      railLabel: 'Construction',
      title1: 'BUILD BIGGER.',
      title2: 'BUILD BETTER.',
      description:
        'Find excavators, JCB machines, cranes and construction equipment for your next project.',
      categorySlug: 'jcb',
    },
    {
      id: 'slide-3',
      slidePhoto: '/assets/sahaayfix/photo_9_52b7ccb581.jpg',
      thumbPhoto: '/assets/sahaayfix/photo_13_595aa2bf1c.jpg',
      thumbAlt: 'Modern car',
      railLabel: 'Vehicles',
      title1: 'GO PLACES.',
      title2: 'YOUR WAY.',
      description:
        'Explore local cars, bikes, goods vehicles and experienced drivers for every journey.',
      categorySlug: 'car',
    },
  ],
  promoNotice: {
    title: 'Need help urgently?',
    description: 'Send a booking request and let nearby providers contact you.',
    buttonText: 'Request a service →',
    active: true,
  },
  offers: [
    {
      id: 'offer-1',
      badge: 'SEASON DEAL',
      title: 'Farm Equipment Rentals',
      desc: 'Get special rates on tractors and harvesters for the upcoming harvest.',
      actionText: 'Browse Tractors',
      active: true,
    },
    {
      id: 'offer-2',
      badge: 'FIRST BOOKING',
      title: '₹50 Off Home Services',
      desc: 'Use coupon FIXFIRST on electrician, plumber, and AC repair visits.',
      actionText: 'Explore Home',
      active: true,
    },
  ],
};

export interface HomeSectionItem {
  id: string;
  name: string;
  description: string;
  visible: boolean;
  order: number;
}

export interface SiteHomeSectionsConfig {
  sections: HomeSectionItem[];
}

export const DEFAULT_HOME_SECTIONS_CONFIG: SiteHomeSectionsConfig = {
  sections: [
    {
      id: 'hero',
      name: 'Cinematic Hero Banner & Search',
      description: 'Rotating hero slides, location switcher, search bar and trust tags',
      visible: true,
      order: 1,
    },
    {
      id: 'explore_categories',
      name: 'Explore Categories Grid',
      description: 'Quick icon cards for most requested home, farm, construction & vehicle services',
      visible: true,
      order: 2,
    },
    {
      id: 'browse_market',
      name: 'Browse Marketplace Verticals',
      description: 'Four vertical gateway cards (Home, Agriculture, Construction, Vehicles)',
      visible: true,
      order: 3,
    },
    {
      id: 'popular_near',
      name: 'Popular Providers Near You',
      description: 'Cards of top-rated providers in the user’s selected town/hub',
      visible: true,
      order: 4,
    },
    {
      id: 'showcase_pros',
      name: 'Nearest Local Professionals Carousel',
      description: 'Horizontal scroll of nearest electricians, tractor drivers, etc.',
      visible: true,
      order: 5,
    },
    {
      id: 'instant_promo',
      name: 'Urgent Request Banner',
      description: 'Call-to-action banner for instant dispatch requests',
      visible: true,
      order: 6,
    },
  ],
};

export interface ServiceHubItem {
  id: string;
  name: string;
  city: string;
  state: string;
  pincode: string;
  lat: number;
  lng: number;
  active: boolean;
}

export interface PriceUnitItem {
  id: string;
  unit: string;
  label: string;
  description: string;
  active: boolean;
}

export interface SiteLocationsPricingConfig {
  serviceHubs: ServiceHubItem[];
  priceUnits: PriceUnitItem[];
}

export const DEFAULT_LOCATIONS_PRICING_CONFIG: SiteLocationsPricingConfig = {
  serviceHubs: [
    {
      id: 'hub-gokak',
      name: 'Gokak (Main Hub)',
      city: 'Gokak',
      state: 'Karnataka',
      pincode: '591307',
      lat: 16.1667,
      lng: 74.8333,
      active: true,
    },
    {
      id: 'hub-belagavi',
      name: 'Belagavi City',
      city: 'Belagavi',
      state: 'Karnataka',
      pincode: '590001',
      lat: 15.8497,
      lng: 74.4977,
      active: true,
    },
    {
      id: 'hub-chikkodi',
      name: 'Chikkodi',
      city: 'Chikkodi',
      state: 'Karnataka',
      pincode: '591201',
      lat: 16.43,
      lng: 74.59,
      active: true,
    },
    {
      id: 'hub-bailhongal',
      name: 'Bailhongal',
      city: 'Bailhongal',
      state: 'Karnataka',
      pincode: '591102',
      lat: 15.8167,
      lng: 74.8667,
      active: true,
    },
    {
      id: 'hub-hubballi',
      name: 'Hubballi',
      city: 'Hubballi',
      state: 'Karnataka',
      pincode: '580020',
      lat: 15.3647,
      lng: 75.124,
      active: true,
    },
    {
      id: 'hub-dharwad',
      name: 'Dharwad',
      city: 'Dharwad',
      state: 'Karnataka',
      pincode: '580001',
      lat: 15.4589,
      lng: 75.0078,
      active: true,
    },
  ],
  priceUnits: [
    { id: 'unit-visit', unit: '/visit', label: 'Per Visit', description: 'Inspection & visiting charge', active: true },
    { id: 'unit-service', unit: '/service', label: 'Per Service', description: 'Fixed price for standard task', active: true },
    { id: 'unit-session', unit: '/session', label: 'Per Session', description: 'Session-based appointment', active: true },
    { id: 'unit-hr', unit: '/hr', label: 'Per Hour', description: 'Hourly machinery or labor rate', active: true },
    { id: 'unit-day', unit: '/day', label: 'Per Day', description: 'Full day machinery or vehicle rental', active: true },
    { id: 'unit-acre', unit: '/acre', label: 'Per Acre', description: 'Farm harvesting or tilling charge', active: true },
    { id: 'unit-trip', unit: '/trip', label: 'Per Trip', description: 'Transport, delivery or taxi trip', active: true },
  ],
};

export interface SiteContentConfig {
  customTranslations: Record<string, Record<string, string>>;
}

export const DEFAULT_CONTENT_CONFIG: SiteContentConfig = {
  customTranslations: {},
};

export async function getSiteConfig<T>(docId: string, defaultValue: T): Promise<T> {
  const path = `siteConfig/${docId}`;
  try {
    const snap = await getDoc(doc(db, 'siteConfig', docId));
    if (!snap.exists()) return defaultValue;
    return { ...defaultValue, ...snap.data() } as T;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return defaultValue;
  }
}

export async function saveSiteConfig<T>(docId: string, data: T): Promise<void> {
  const path = `siteConfig/${docId}`;
  try {
    await setDoc(
      doc(db, 'siteConfig', docId),
      {
        ...data,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeSiteConfig<T>(
  docId: string,
  defaultValue: T,
  onUpdate: (data: T) => void
): () => void {
  const path = `siteConfig/${docId}`;
  return onSnapshot(
    doc(db, 'siteConfig', docId),
    (snap) => {
      if (snap.exists()) {
        onUpdate({ ...defaultValue, ...snap.data() } as T);
      } else {
        onUpdate(defaultValue);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}
