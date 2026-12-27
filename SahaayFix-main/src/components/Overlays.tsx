import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_CATEGORIES,
  CATEGORY_BY_SLUG,
  type CategoryMeta,
  type PickedLocation,
  type ProviderProfileData,
  type SavedLocation,
} from '../data/sahaayfixData';
import {
  TIME_SLOTS,
  formatInr,
  getBookingTypeForVertical,
  getDefaultRentalUnit,
  getRentalRatesForProvider,
  getTodayIsoDate,
  type RentalUnit,
} from '../lib/bookingPricing';
import {
  DoubleBookingError,
  getBookedTimeSlots,
  type BookingRecord,
  type CreateBookingPayload,
  type NotificationRecord,
  type ReviewRecord,
} from '../lib/firestoreService';
import { geocodeAddressQuery, reverseGeocodeCoords } from '../lib/geo';
import { captureVideoFrameToDataUrl, compressImageToDataUrl } from '../lib/imageUtil';
import { t, translateCategoryTitle } from '../lib/i18n';
import { JobPinPickerMap } from './LiveTrackingMap';

interface NoticePanelProps {
  language: string;
  open: boolean;
  isSignedIn: boolean;
  notifications: NotificationRecord[];
  onClose: () => void;
  onMarkRead: (notifId: string) => void;
  onMarkAllRead: () => void;
  onNavigateTarget: (targetPage: string) => void;
}

function notifIcon(kind: NotificationRecord['kind']): string {
  if (kind === 'booking') return '📅';
  if (kind === 'provider') return '🧰';
  if (kind === 'review') return '⭐';
  if (kind === 'support') return '💬';
  return '🔔';
}

export function NoticePanel({
  language,
  open,
  isSignedIn,
  notifications,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onNavigateTarget,
}: NoticePanelProps) {
  const unreadCount = notifications.filter((n) => !n.read).length;
  return (
    <div className={`notice-panel${open ? ' show' : ''}`} id="noticePanel" role="dialog" aria-label={t(language, 'notifications')}>
      <div className="notice-head">
        <strong>
          {t(language, 'notifications')}
          {unreadCount > 0 ? ` (${t(language, 'unreadCount', { count: unreadCount })})` : ''}
        </strong>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {unreadCount > 0 && (
            <button
              type="button"
              className="filter-reset-btn"
              onClick={onMarkAllRead}
            >
              {t(language, 'markAllRead')}
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label={t(language, 'closeNotifications')}
          >
            ×
          </button>
        </div>
      </div>

      {notifications.length > 0 ? (
        <div className="notice-scroll">
          {notifications.slice(0, 12).map((item) => (
            <button
              key={item.id}
              type="button"
              className={`notice-item notice-item-btn${item.read ? '' : ' is-unread'}`}
              onClick={() => {
                if (!item.read) onMarkRead(item.id);
                if (item.targetPage) onNavigateTarget(item.targetPage);
                onClose();
              }}
            >
              <span>{notifIcon(item.kind)}</span>
              <div>
                <b>{item.title}</b>
                <small>{item.message}</small>
              </div>
              {!item.read && <i className="notice-unread-dot" />}
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="notice-item">
            <span>🔔</span>
            <div>
              <b>{t(language, 'notifWelcomeTitle')}</b>
              <small>{t(language, 'notifWelcomeDesc')}</small>
            </div>
          </div>
          <div className="notice-item">
            <span>⚡</span>
            <div>
              <b>{t(language, 'notifInstantTitle')}</b>
              <small>{t(language, 'notifInstantDesc')}</small>
            </div>
          </div>
          {!isSignedIn && (
            <div className="notice-item">
              <span>🔐</span>
              <div>
                <b>{t(language, 'signInGoogle')}</b>
                <small>{t(language, 'notifSignInHint')}</small>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

interface BookingModalProps {
  open: boolean;
  service: string;
  provider: ProviderProfileData | null;
  isInstant?: boolean;
  categories?: CategoryMeta[];
  defaultName: string;
  defaultPhone: string;
  defaultAddress: string;
  activeAreaLabel: string;
  activeLat: number;
  activeLng: number;
  savedLocations: SavedLocation[];
  isSignedIn: boolean;
  onClose: () => void;
  onSubmitBooking: (payload: CreateBookingPayload) => Promise<boolean>;
  onToast: (message: string) => void;
}

const RENTAL_UNITS: Array<{ id: RentalUnit; label: string; suffix: string }> = [
  { id: 'hour', label: 'Per Hour', suffix: 'hr' },
  { id: 'day', label: 'Per Day', suffix: 'day' },
  { id: 'acre', label: 'Per Acre', suffix: 'acre' },
];

export function BookingModal({
  open,
  service,
  provider,
  isInstant = false,
  categories,
  defaultName,
  defaultPhone,
  defaultAddress,
  activeAreaLabel,
  activeLat,
  activeLng,
  savedLocations,
  isSignedIn,
  onClose,
  onSubmitBooking,
  onToast,
}: BookingModalProps) {
  const effectiveCategories = categories && categories.length > 0 ? categories : ALL_CATEGORIES;
  const catBySlug = useMemo(
    () => Object.fromEntries(effectiveCategories.map((c) => [c.slug, c])),
    [effectiveCategories]
  );
  const [instantCategorySlug, setInstantCategorySlug] = useState('electrician');
  const instantCategory = catBySlug[instantCategorySlug] || effectiveCategories[0] || ALL_CATEGORIES[0];

  const effectiveProviderId = isInstant ? 'instant-open' : provider?.id || 'instant-request';
  const effectiveProviderName = isInstant
    ? 'Waiting for nearby provider'
    : provider?.name || 'SahaayFix Provider';
  const effectiveCategorySlug = isInstant
    ? instantCategory.slug
    : provider?.categorySlug || 'general';
  const effectiveVertical = isInstant
    ? instantCategory.vertical
    : provider?.vertical || 'home';
  const bookingType: 'service' | 'rental' = getBookingTypeForVertical(effectiveVertical);
  const rentalRates = useMemo(
    () =>
      bookingType === 'rental'
        ? getRentalRatesForProvider(provider, instantCategory.basePrice)
        : null,
    [bookingType, provider, instantCategory.basePrice]
  );

  const [name, setName] = useState(defaultName);
  const [phone, setPhone] = useState(defaultPhone);
  const [address, setAddress] = useState(defaultAddress);
  const [selectedSavedId, setSelectedSavedId] = useState('');
  const [bookingDate, setBookingDate] = useState(getTodayIsoDate());
  const [timeSlot, setTimeSlot] = useState<string>('');
  const [bookedSlots, setBookedSlots] = useState<Set<string>>(new Set());
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotError, setSlotError] = useState(false);

  // Service-specific fields
  const [problemDescription, setProblemDescription] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [photoName, setPhotoName] = useState('');
  const [compressingPhoto, setCompressingPhoto] = useState(false);

  // Rental-specific fields
  const [rentalUnit, setRentalUnit] = useState<RentalUnit>('hour');
  const [duration, setDuration] = useState(1);
  const [withOperator, setWithOperator] = useState(true);

  const [jobLat, setJobLat] = useState(activeLat);
  const [jobLng, setJobLng] = useState(activeLng);
  const [locatingJobPin, setLocatingJobPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const loadBookedSlots = useCallback(
    async (provId: string, dateStr: string) => {
      if (!isSignedIn || !dateStr) {
        setBookedSlots(new Set());
        setSlotError(false);
        return;
      }
      setLoadingSlots(true);
      setSlotError(false);
      try {
        const taken = await getBookedTimeSlots(provId, dateStr);
        setBookedSlots(taken);
        setTimeSlot((prev) => (prev && taken.has(prev) ? '' : prev));
      } catch (err) {
        console.error('Could not check slot availability:', err);
        setBookedSlots(new Set());
        setSlotError(true);
      } finally {
        setLoadingSlots(false);
      }
    },
    [isSignedIn]
  );

  useEffect(() => {
    if (open) {
      setName(defaultName);
      setPhone(defaultPhone);
      setAddress(defaultAddress);
      setSelectedSavedId('');
      setBookingDate(getTodayIsoDate());
      setTimeSlot('');
      setProblemDescription('');
      setPhotoDataUrl('');
      setPhotoName('');
      setRentalUnit(getDefaultRentalUnit(provider));
      setDuration(1);
      setWithOperator(provider?.operatorOption !== 'not_included');
      setJobLat(Number.isFinite(activeLat) ? activeLat : 16.1691);
      setJobLng(Number.isFinite(activeLng) ? activeLng : 74.8239);
      setSubmitError(null);
    }
  }, [open, defaultName, defaultPhone, defaultAddress, provider, activeLat, activeLng]);

  useEffect(() => {
    if (open && isSignedIn && bookingDate && !isInstant) {
      void loadBookedSlots(effectiveProviderId, bookingDate);
    } else {
      setBookedSlots(new Set());
    }
  }, [open, isSignedIn, isInstant, effectiveProviderId, bookingDate, loadBookedSlots]);

  const operatorOption = !isInstant && provider?.operatorOption ? provider.operatorOption : 'optional';
  const effectiveWithOperator =
    operatorOption === 'included'
      ? true
      : operatorOption === 'not_included'
      ? false
      : withOperator;
  const unitRate = rentalRates ? rentalRates[rentalUnit] : 0;
  const operatorFee =
    rentalRates && effectiveWithOperator ? rentalRates.operatorFeePerUnit[rentalUnit] : 0;
  const safeDuration = Math.max(1, Math.min(365, Number(duration) || 1));
  const baseSubtotal = unitRate * safeDuration;
  const operatorSubtotal = operatorFee * safeDuration;
  const baseServicePrice = isInstant ? instantCategory.basePrice : provider?.price || 0;
  const totalPrice =
    bookingType === 'rental' ? baseSubtotal + operatorSubtotal : baseServicePrice;

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressingPhoto(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setPhotoDataUrl(dataUrl);
      setPhotoName(file.name);
      onToast('Photo attached.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not attach photo.';
      onToast(msg);
      setPhotoDataUrl('');
      setPhotoName('');
    } finally {
      setCompressingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async () => {
    setSubmitError(null);
    const trimmedName = name.trim();
    const trimmedPhone = phone.replace(/\D/g, '').slice(0, 10);
    const trimmedAddress = address.trim();
    const trimmedProblem = problemDescription.trim();

    const failValidation = (msg: string) => {
      setSubmitError(msg);
      onToast(msg);
    };

    if (!trimmedName || !/^[6-9][0-9]{9}$/.test(trimmedPhone)) {
      failValidation('Please enter your name and a valid 10-digit Indian mobile number.');
      return;
    }
    if (!trimmedAddress) {
      failValidation('Please enter the service or delivery address.');
      return;
    }
    if (!bookingDate || bookingDate < getTodayIsoDate()) {
      failValidation('Please pick today or a future date.');
      return;
    }
    if (!timeSlot) {
      failValidation('Please choose an available time slot.');
      return;
    }
    if (bookedSlots.has(timeSlot)) {
      failValidation('That time slot is already booked. Please choose another slot.');
      return;
    }
    if (bookingType === 'service' && !trimmedProblem) {
      failValidation('Please describe the problem so the provider can prepare.');
      return;
    }

    const selectedSaved = savedLocations.find((loc) => loc.id === selectedSavedId);
    const payload: CreateBookingPayload = {
      bookingType,
      isInstant,
      providerId: effectiveProviderId,
      partnerUid: isInstant ? undefined : provider?.ownerUid || provider?.id,
      providerName: effectiveProviderName,
      categorySlug: effectiveCategorySlug,
      serviceName: isInstant
        ? `Instant ${instantCategory.title} request`
        : service || provider?.category || 'Service request',
      customerName: trimmedName,
      mobileNumber: trimmedPhone,
      address: trimmedAddress,
      areaLabel: selectedSaved?.city || activeAreaLabel || 'Local area',
      lat: Number.isFinite(jobLat) ? jobLat : typeof selectedSaved?.lat === 'number' ? selectedSaved.lat : activeLat,
      lng: Number.isFinite(jobLng) ? jobLng : typeof selectedSaved?.lng === 'number' ? selectedSaved.lng : activeLng,
      bookingDate,
      timeSlot,
      problemDescription: trimmedProblem,
      photoDataUrl: bookingType === 'service' ? photoDataUrl : '',
      rentalUnit: bookingType === 'rental' ? rentalUnit : 'none',
      duration: bookingType === 'rental' ? safeDuration : 0,
      withOperator: bookingType === 'rental' ? effectiveWithOperator : false,
      unitRate: bookingType === 'rental' ? unitRate : 0,
      operatorFee: bookingType === 'rental' ? operatorFee : 0,
      totalPrice,
    };

    setSubmitting(true);
    try {
      const ok = await onSubmitBooking(payload);
      if (ok) {
        onClose();
      }
    } catch (err) {
      if (err instanceof DoubleBookingError) {
        setSubmitError(err.message);
        onToast(err.message);
        await loadBookedSlots(effectiveProviderId, bookingDate);
        setTimeSlot('');
      } else {
        const msg =
          err instanceof Error && err.message
            ? err.message
            : 'Could not save booking. Please try again.';
        setSubmitError(msg);
        onToast(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const activeUnitSuffix =
    RENTAL_UNITS.find((u) => u.id === rentalUnit)?.suffix || 'unit';
  const operatorWord = rentalRates?.operatorLabel || 'operator';
  const operatorTitle = operatorWord === 'driver' ? 'Driver' : 'Operator';

  return (
    <div
      className={`modal-backdrop${open ? ' show' : ''}`}
      id="bookingModal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal booking-modal">
        <div className="booking-modal-head">
          <div>
            <span className={`order-type-pill is-${bookingType}`}>
              {isInstant
                ? '⚡ Instant Booking Broadcast'
                : bookingType === 'rental'
                ? 'Equipment / Vehicle Rental'
                : 'Home Service'}
            </span>
            <h3 id="bookingTitle">
              {isInstant ? `Instant ${instantCategory.title}` : service || 'Request a service'}
            </h3>
          </div>
          <button
            type="button"
            className="location-close booking-close-btn"
            onClick={onClose}
            aria-label="Close booking form"
          >
            ×
          </button>
        </div>

        <p>
          {isInstant
            ? 'Sent immediately to nearby registered providers in this category. The first provider to accept gets the job.'
            : isSignedIn
            ? 'Slot availability is checked live and double booking is blocked automatically.'
            : 'Sign in with Google when submitting to lock your slot and save to My Orders.'}
        </p>

        {isInstant && (
          <div className="field">
            <label htmlFor="instantCategorySelect">Select category</label>
            <select
              id="instantCategorySelect"
              value={instantCategorySlug}
              onChange={(e) => setInstantCategorySlug(e.target.value)}
            >
              {effectiveCategories.map((cat) => (
                <option key={cat.slug} value={cat.slug}>
                  {cat.icon} {cat.title} ({cat.verticalLabel})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="booking-two-col">
          <div className="field">
            <label htmlFor="bookingName">Your name</label>
            <input
              id="bookingName"
              placeholder="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="bookingPhone">Mobile number</label>
            <input
              id="bookingPhone"
              placeholder="10-digit mobile"
              maxLength={10}
              inputMode="numeric"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
            />
          </div>
        </div>

        {savedLocations.length > 0 && (
          <div className="field">
            <label htmlFor="bookingSavedAddress">Quick-fill saved address</label>
            <select
              id="bookingSavedAddress"
              value={selectedSavedId}
              onChange={(e) => {
                const id = e.target.value;
                setSelectedSavedId(id);
                const found = savedLocations.find((loc) => loc.id === id);
                if (found) {
                  setAddress(found.detail);
                  if (typeof found.lat === 'number' && Number.isFinite(found.lat)) setJobLat(found.lat);
                  if (typeof found.lng === 'number' && Number.isFinite(found.lng)) setJobLng(found.lng);
                }
              }}
            >
              <option value="">Choose a saved address…</option>
              {savedLocations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.label} — {loc.city || loc.pin}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="field">
          <label htmlFor="bookingAddress">
            {bookingType === 'rental' ? 'Work site / delivery address' : 'Service address'}
          </label>
          <input
            id="bookingAddress"
            placeholder="House/plot, street, village or PIN code"
            value={address}
            onChange={(e) => {
              setSelectedSavedId('');
              setAddress(e.target.value);
            }}
          />
        </div>

        <div className="field">
          <label>Confirm job location pin</label>
          <JobPinPickerMap
            visible={open}
            lat={jobLat}
            lng={jobLng}
            locating={locatingJobPin}
            onChange={(nextLat, nextLng) => {
              setJobLat(nextLat);
              setJobLng(nextLng);
            }}
            onUseGps={() => {
              if (!navigator.geolocation) {
                onToast('Location is not supported by this browser. Drag the pin instead.');
                return;
              }
              setLocatingJobPin(true);
              navigator.geolocation.getCurrentPosition(
                (pos) => {
                  setJobLat(Number(pos.coords.latitude.toFixed(6)));
                  setJobLng(Number(pos.coords.longitude.toFixed(6)));
                  setLocatingJobPin(false);
                  onToast('Job pin updated to your current GPS position.');
                },
                (err) => {
                  setLocatingJobPin(false);
                  onToast(
                    err.code === 1
                      ? 'Allow location access or tap the map to place the pin.'
                      : 'Could not read GPS location. Tap or drag the pin on the map.'
                  );
                },
                { enableHighAccuracy: true, timeout: 10000 }
              );
            }}
          />
        </div>

        <div className="field">
          <label htmlFor="bookingDate">Date</label>
          <input
            id="bookingDate"
            type="date"
            min={getTodayIsoDate()}
            value={bookingDate}
            onChange={(e) => {
              setBookingDate(e.target.value);
              setTimeSlot('');
            }}
          />
        </div>

        <div className="field">
          <label>
            Time slot{' '}
            {loadingSlots && (
              <span className="slot-loading-note">(checking availability…)</span>
            )}
          </label>
          {slotError && (
            <small style={{ display: 'block', color: '#b45309', marginBottom: 6 }}>
              Could not verify booked slots right now. Double-booking check still runs when you submit.
            </small>
          )}
          <div className="slot-grid" role="group" aria-label="Choose a time slot">
            {TIME_SLOTS.map((slot) => {
              const isBooked = bookedSlots.has(slot);
              const isSelected = timeSlot === slot && !isBooked;
              return (
                <button
                  key={slot}
                  type="button"
                  disabled={isBooked}
                  className={`slot-btn${isSelected ? ' is-selected' : ''}${
                    isBooked ? ' is-booked' : ''
                  }`}
                  onClick={() => setTimeSlot(slot)}
                >
                  <span>{slot}</span>
                  {isBooked && <small>Booked</small>}
                </button>
              );
            })}
          </div>
        </div>

        {bookingType === 'service' ? (
          <>
            <div className="field">
              <label htmlFor="bookingProblem">Problem description</label>
              <textarea
                id="bookingProblem"
                rows={3}
                maxLength={600}
                placeholder="Describe the issue (e.g. ceiling fan sparking, kitchen tap leaking, AC not cooling)..."
                value={problemDescription}
                onChange={(e) => setProblemDescription(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="bookingPhoto">Problem photo (optional)</label>
              {photoDataUrl ? (
                <div className="photo-preview-wrap">
                  <img
                    src={photoDataUrl}
                    alt="Uploaded problem preview"
                    className="photo-preview-img"
                  />
                  <div className="photo-preview-meta">
                    <span>{photoName || 'Attached photo'}</span>
                    <button
                      type="button"
                      className="btn btn-outline photo-remove-btn"
                      onClick={() => {
                        setPhotoDataUrl('');
                        setPhotoName('');
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <label className="photo-upload-box" htmlFor="bookingPhoto">
                  <span>
                    {compressingPhoto
                      ? 'Compressing photo…'
                      : '📷 Tap to upload a photo (JPG, PNG, WebP)'}
                  </span>
                  <input
                    id="bookingPhoto"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/*"
                    className="hidden"
                    disabled={compressingPhoto}
                    onChange={(e) => void handlePhotoChange(e)}
                  />
                </label>
              )}
            </div>

            {provider && (
              <div className="booking-summary-box">
                <div className="summary-row">
                  <span>Estimated base charge</span>
                  <strong>{formatInr(provider.price)}</strong>
                </div>
                <small>Final cost confirmed after on-site inspection.</small>
              </div>
            )}
          </>
        ) : (
          rentalRates && (
            <>
              <div className="field">
                <label>Pricing unit</label>
                <div className="unit-toggle-row" role="group" aria-label="Select pricing unit">
                  {RENTAL_UNITS.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      className={`unit-toggle-btn${rentalUnit === u.id ? ' is-selected' : ''}`}
                      onClick={() => setRentalUnit(u.id)}
                    >
                      <strong>{u.label}</strong>
                      <small>{formatInr(rentalRates[u.id])}/{u.suffix}</small>
                    </button>
                  ))}
                </div>
              </div>

              <div className="booking-two-col">
                <div className="field">
                  <label htmlFor="bookingDuration">
                    Duration ({activeUnitSuffix}
                    {safeDuration > 1 ? 's' : ''})
                  </label>
                  <input
                    id="bookingDuration"
                    type="number"
                    min={1}
                    max={365}
                    inputMode="numeric"
                    value={duration}
                    onChange={(e) => {
                      const v = parseInt(e.target.value, 10);
                      setDuration(Number.isFinite(v) ? Math.max(1, Math.min(365, v)) : 1);
                    }}
                  />
                </div>
                <div className="field">
                  <label>{operatorTitle}</label>
                  {operatorOption === 'included' ? (
                    <div className="unit-toggle-row compact">
                      <button type="button" className="unit-toggle-btn is-selected" disabled>
                        <strong>{operatorTitle} included</strong>
                        <small>₹0 extra</small>
                      </button>
                    </div>
                  ) : operatorOption === 'not_included' ? (
                    <div className="unit-toggle-row compact">
                      <button type="button" className="unit-toggle-btn is-selected" disabled>
                        <strong>Self-operated only</strong>
                        <small>No {operatorWord}</small>
                      </button>
                    </div>
                  ) : (
                    <div className="unit-toggle-row compact">
                      <button
                        type="button"
                        className={`unit-toggle-btn${effectiveWithOperator ? ' is-selected' : ''}`}
                        onClick={() => setWithOperator(true)}
                      >
                        <strong>With {operatorWord}</strong>
                        <small>+{formatInr(rentalRates.operatorFeePerUnit[rentalUnit])}/{activeUnitSuffix}</small>
                      </button>
                      <button
                        type="button"
                        className={`unit-toggle-btn${!effectiveWithOperator ? ' is-selected' : ''}`}
                        onClick={() => setWithOperator(false)}
                      >
                        <strong>Without</strong>
                        <small>Self</small>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="field">
                <label htmlFor="bookingNotes">Work details / instructions (optional)</label>
                <textarea
                  id="bookingNotes"
                  rows={2}
                  maxLength={600}
                  placeholder="Optional site notes, field size, or pickup instructions..."
                  value={problemDescription}
                  onChange={(e) => setProblemDescription(e.target.value)}
                />
              </div>

              <div className="booking-summary-box">
                <div className="summary-row">
                  <span>
                    Base ({formatInr(unitRate)} × {safeDuration} {activeUnitSuffix}
                    {safeDuration > 1 ? 's' : ''})
                  </span>
                  <span>{formatInr(baseSubtotal)}</span>
                </div>
                <div className="summary-row">
                  <span>
                    {operatorOption === 'included'
                      ? `${operatorTitle} included`
                      : effectiveWithOperator
                      ? `With ${operatorWord} (${formatInr(operatorFee)} × ${safeDuration})`
                      : `Without ${operatorWord}`}
                  </span>
                  <span>{operatorOption === 'included' ? 'Included' : formatInr(operatorSubtotal)}</span>
                </div>
                <div className="summary-row is-total">
                  <strong>Estimated total</strong>
                  <strong>{formatInr(totalPrice)}</strong>
                </div>
              </div>
            </>
          )
        )}

        {submitError && (
          <div className="status-banner is-error" role="alert" style={{ marginBottom: 10 }}>
            <span>⚠️ {submitError}</span>
          </div>
        )}

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-outline"
            style={{ flex: 1 }}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            style={{ flex: 1 }}
            disabled={submitting || compressingPhoto}
            onClick={() => void handleSubmit()}
          >
            {submitting
              ? 'Booking…'
              : bookingType === 'rental'
              ? `Confirm booking · ${formatInr(totalPrice)}`
              : 'Confirm booking'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface LocationPickerSheetProps {
  open: boolean;
  isSignedIn: boolean;
  savedLocations: SavedLocation[];
  onClose: () => void;
  onSelectLocation: (label: string, detail: string, lat?: number, lng?: number) => void;
  onSaveAddress: (addr: {
    label: string;
    line: string;
    city: string;
    pin: string;
    landmark: string;
    detail: string;
    lat?: number;
    lng?: number;
  }) => Promise<void>;
  onDeleteAddress: (addressId: string) => Promise<void>;
  onSignInPrompt: () => void;
  onToast: (message: string) => void;
}

export function LocationPickerSheet({
  open,
  isSignedIn,
  savedLocations,
  onClose,
  onSelectLocation,
  onSaveAddress,
  onDeleteAddress,
  onSignInPrompt,
  onToast,
}: LocationPickerSheetProps) {
  const [subview, setSubview] = useState<'main' | 'pin' | 'address'>('main');
  const [pinInput, setPinInput] = useState('');
  const [pinResults, setPinResults] = useState<PickedLocation[]>([]);
  const [pinStatus, setPinStatus] = useState<string | null>(null);
  const [pickedLocation, setPickedLocation] = useState<PickedLocation | null>(null);
  const [confirmingPin, setConfirmingPin] = useState(false);

  const [addressLabel, setAddressLabel] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [addressCity, setAddressCity] = useState('');
  const [addressPin, setAddressPin] = useState('');
  const [addressLandmark, setAddressLandmark] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);

  const switchView = (next: 'main' | 'pin' | 'address') => {
    setSubview(next);
    setPickedLocation(null);
  };

  const handleClose = () => {
    setSubview('main');
    setPickedLocation(null);
    onClose();
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      onToast('Location is not supported by this browser. Use PIN code instead.');
      return;
    }
    onToast('Getting your current location…');
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          const { label, detail } = await reverseGeocodeCoords(latitude, longitude);
          onSelectLocation(label, detail, latitude, longitude);
        } catch {
          onSelectLocation(
            'Current location',
            `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
            latitude,
            longitude
          );
        }
        setSubview('main');
      },
      (error) => {
        onToast(
          error.code === 1
            ? 'Allow location access in your browser, or search by PIN code.'
            : 'Could not get location. Please search by PIN code.'
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  };

  const searchPinCode = async () => {
    const pin = pinInput.trim();
    setPinResults([]);
    setPickedLocation(null);
    setPinStatus(null);
    if (!/^[1-9][0-9]{5}$/.test(pin)) {
      onToast('Enter a valid 6-digit Indian PIN code.');
      return;
    }
    setPinStatus('Searching PIN code…');
    try {
      const response = await fetch(`https://api.postalpincode.in/pincode/${pin}`);
      const data = await response.json();
      const postOffices: Array<{ Name?: string; District?: string; State?: string }> =
        data?.[0]?.PostOffice || [];
      if (!postOffices.length) throw new Error('No post offices found');
      const mapped = postOffices.slice(0, 12).map((office) => ({
        label: office.Name || 'Locality',
        detail: [office.District, office.State, pin].filter(Boolean).join(', '),
        pin,
      }));
      setPinResults(mapped);
      setPinStatus(null);
    } catch {
      setPinStatus('No matching post office found. Check the PIN code and try again.');
    }
  };

  const confirmPickedLocation = async () => {
    if (!pickedLocation) return;
    setConfirmingPin(true);
    try {
      let coords = await geocodeAddressQuery(`${pickedLocation.label}, ${pickedLocation.detail}`);
      if (!coords && pickedLocation.pin) {
        coords = await geocodeAddressQuery(`${pickedLocation.pin}, India`);
      }
      onSelectLocation(pickedLocation.label, pickedLocation.detail, coords?.lat, coords?.lng);
      setSubview('main');
      setPickedLocation(null);
    } finally {
      setConfirmingPin(false);
    }
  };

  const handleSaveNewAddress = async () => {
    const label = addressLabel.trim() || 'Saved address';
    const line = addressLine.trim();
    const city = addressCity.trim();
    const pin = addressPin.trim();
    const landmark = addressLandmark.trim();
    if (!line || !city || !/^[1-9][0-9]{5}$/.test(pin)) {
      onToast('Enter address, city and a valid 6-digit PIN code.');
      return;
    }
    setSavingAddress(true);
    try {
      const detail = [line, city, landmark, pin].filter(Boolean).join(', ');
      let coords = await geocodeAddressQuery(`${line}, ${city}, ${pin}, India`);
      if (!coords) coords = await geocodeAddressQuery(`${city}, ${pin}, India`);
      if (!coords) coords = await geocodeAddressQuery(`${pin}, India`);
      await onSaveAddress({
        label,
        line,
        city,
        pin,
        landmark,
        detail,
        lat: coords?.lat,
        lng: coords?.lng,
      });
      onSelectLocation(city, detail, coords?.lat, coords?.lng);
      setAddressLabel('');
      setAddressLine('');
      setAddressCity('');
      setAddressPin('');
      setAddressLandmark('');
      setSubview('main');
    } finally {
      setSavingAddress(false);
    }
  };

  return (
    <div
      className={`location-sheet-backdrop${open ? ' show' : ''}`}
      id="locationPicker"
      role="dialog"
      aria-modal="true"
      aria-labelledby="locationPickerTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="location-sheet">
        <div className="location-sheet-head">
          <h2 id="locationPickerTitle">Select Location</h2>
          <button
            className="location-close"
            type="button"
            onClick={handleClose}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <div id="locationMainView" style={{ display: subview === 'main' ? 'block' : 'none' }}>
          <button className="location-option" type="button" onClick={useCurrentLocation}>
            <span className="loc-symbol">➤</span>
            <span>Use current location</span>
            <span className="loc-arrow">›</span>
          </button>
          <button className="location-option" type="button" onClick={() => switchView('address')}>
            <span className="loc-symbol">＋</span>
            <span>Add new address</span>
            <span className="loc-arrow">›</span>
          </button>
          <button className="location-option" type="button" onClick={() => switchView('pin')}>
            <span className="loc-symbol">＃</span>
            <span>PIN code</span>
            <span className="loc-arrow">›</span>
          </button>
          <div className="saved-address-block">
            <strong>SAVED ADDRESSES</strong>
            {!isSignedIn ? (
              <div style={{ marginTop: 12 }}>
                <p id="savedAddressMessage" style={{ margin: '0 0 10px' }}>
                  Sign in with Google to save and sync your addresses.
                </p>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    handleClose();
                    onSignInPrompt();
                  }}
                >
                  Sign in with Google
                </button>
              </div>
            ) : savedLocations.length === 0 ? (
              <p id="savedAddressMessage">No saved addresses yet. Add one above.</p>
            ) : (
              <div className="saved-address-list">
                {savedLocations.map((addr) => (
                  <div className="saved-address-item" key={addr.id}>
                    <button
                      type="button"
                      className="saved-address-select"
                      onClick={() => {
                        onSelectLocation(addr.city || addr.label, addr.detail, addr.lat, addr.lng);
                        setSubview('main');
                      }}
                    >
                      <span className="loc-symbol">📍</span>
                      <span>
                        <b>{addr.label}</b>
                        <small>{addr.detail}</small>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="saved-address-delete"
                      aria-label={`Delete ${addr.label}`}
                      title="Delete address"
                      onClick={() => void onDeleteAddress(addr.id)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className={`location-subview${subview === 'pin' ? ' active' : ''}`} id="pinSubview">
          <button className="location-back" type="button" onClick={() => switchView('main')}>
            ← Back
          </button>
          <h3 style={{ margin: '0 0 5px', fontWeight: 700, fontSize: 18 }}>Enter PIN Code</h3>
          <p className="location-hint">Enter a 6-digit Indian PIN code to find your locality.</p>
          <div className="pin-search-row">
            <input
              id="pinInput"
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="6-digit PIN"
              aria-label="6-digit PIN code"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void searchPinCode();
              }}
            />
            <button type="button" onClick={() => void searchPinCode()} aria-label="Search PIN code">
              ⌕
            </button>
          </div>
          <div id="pinResults" className="pin-results">
            {pinStatus && <p className="location-hint">{pinStatus}</p>}
            {pinResults.map((item) => {
              const selected =
                pickedLocation?.label === item.label && pickedLocation?.detail === item.detail;
              return (
                <button
                  key={`${item.label}-${item.detail}`}
                  type="button"
                  className={`pin-result${selected ? ' selected' : ''}`}
                  onClick={() => setPickedLocation(item)}
                >
                  <span className="radio-dot" />
                  <span>
                    <b>{item.label}</b>
                    <small>{item.detail}</small>
                  </span>
                </button>
              );
            })}
          </div>
          <button
            className="location-confirm"
            id="confirmPinButton"
            type="button"
            disabled={!pickedLocation || confirmingPin}
            onClick={() => void confirmPickedLocation()}
          >
            {confirmingPin ? 'Finding coordinates…' : 'Confirm Location'}
          </button>
        </div>

        <div
          className={`location-subview${subview === 'address' ? ' active' : ''}`}
          id="addressSubview"
        >
          <button className="location-back" type="button" onClick={() => switchView('main')}>
            ← Back
          </button>
          <h3 style={{ margin: '0 0 5px', fontWeight: 700, fontSize: 18 }}>Add new address</h3>
          <p className="location-hint">
            {isSignedIn
              ? 'This address will be saved securely to your SahaayFix account.'
              : 'Sign in with Google to save addresses permanently. You can still use this address now.'}
          </p>
          <div className="address-form">
            <input
              id="addressLabel"
              placeholder="Address label (Home, Farm, Work)"
              value={addressLabel}
              onChange={(e) => setAddressLabel(e.target.value)}
            />
            <input
              id="addressLine"
              placeholder="House / street / area"
              value={addressLine}
              onChange={(e) => setAddressLine(e.target.value)}
            />
            <input
              id="addressCity"
              placeholder="Village / city"
              value={addressCity}
              onChange={(e) => setAddressCity(e.target.value)}
            />
            <input
              id="addressPin"
              inputMode="numeric"
              maxLength={6}
              placeholder="6-digit PIN code"
              value={addressPin}
              onChange={(e) => setAddressPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
            <textarea
              id="addressLandmark"
              placeholder="Nearby landmark (optional)"
              value={addressLandmark}
              onChange={(e) => setAddressLandmark(e.target.value)}
            />
          </div>
          <button
            className="location-confirm"
            type="button"
            disabled={savingAddress}
            onClick={() => void handleSaveNewAddress()}
          >
            {savingAddress ? 'Saving address…' : 'Save and use this address'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface ProviderProfileSheetProps {
  language: string;
  provider: ProviderProfileData | null;
  reviews: ReviewRecord[];
  onClose: () => void;
  onBook: (provider: ProviderProfileData) => void;
  onLogCall: (contactName: string, phoneNumber: string, context: string) => void;
  onToast: (message: string) => void;
}

export function ProviderProfileSheet({
  language,
  provider,
  reviews,
  onClose,
  onBook,
  onLogCall,
  onToast,
}: ProviderProfileSheetProps) {
  const handleCall = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!provider || !provider.phone) {
      e.preventDefault();
      onToast(t(language, 'profileNoPhoneToast'));
      return;
    }
    onLogCall(provider.name, provider.phone, `${provider.category} profile`);
  };

  return (
    <div
      className={`provider-profile${provider ? ' show' : ''}`}
      id="providerProfile"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="provider-sheet">
        <button
          className="profile-back"
          type="button"
          onClick={onClose}
          aria-label={t(language, 'close')}
        >
          ←
        </button>
        {provider && (
          <>
            <div className="profile-top">
              <img
                id="profilePhoto"
                className="profile-photo"
                src={provider.photo}
                alt={provider.name}
              />
              <div>
                <span className="profile-pill" id="profileCategory">
                  {translateCategoryTitle(language, provider.categorySlug, provider.category)}
                </span>
                <h2 className="profile-name" id="profileName">
                  {provider.name}
                </h2>
                <div className="profile-meta">
                  <span id="profileDistance">📍 {provider.distance}</span>
                  <span>
                    ★ {provider.rating.toFixed(1)} ({provider.reviews})
                  </span>
                  <span>{provider.priceLabel}</span>
                  <span
                    className={`source-chip${provider.phone ? ' is-live' : ''}`}
                  >
                    {provider.phone
                      ? t(language, 'registeredBadge')
                      : t(language, 'sampleBadge')}
                  </span>
                  <span
                    className={`avail-badge${provider.available ? ' is-open' : ' is-busy'}`}
                  >
                    <i className="avail-dot" />
                    {provider.available
                      ? t(language, 'availableNow')
                      : t(language, 'currentlyBusy')}
                  </span>
                </div>
              </div>
            </div>

            <div className="profile-section">
              <h3>{t(language, 'profileAbout')}</h3>
              <p id="profileAbout" style={{ margin: 0, color: '#526176', lineHeight: 1.65 }}>
                {provider.about}
              </p>
              <div className="profile-disclaimer">{t(language, 'profileDisclaimer')}</div>
            </div>

            <div className="profile-section">
              <h3>{t(language, 'profileServices')}</h3>
              <div id="profileServices">
                {provider.services.map(([serviceName, price]) => (
                  <div className="profile-service" key={serviceName}>
                    <span>{serviceName}</span>
                    <strong className="price-note">{price}</strong>
                  </div>
                ))}
                {provider.operatorOption && (
                  <div className="profile-service">
                    <span>{provider.vertical === 'vehicles' ? 'Driver option' : 'Operator / Driver'}</span>
                    <strong className="price-note">
                      {provider.operatorOption === 'included'
                        ? 'Included in rate'
                        : provider.operatorOption === 'not_included'
                        ? 'Not included (self)'
                        : provider.operatorFee && provider.operatorFee > 0
                        ? `Optional (+${formatInr(provider.operatorFee)}${provider.priceUnit})`
                        : 'Optional'}
                    </strong>
                  </div>
                )}
              </div>
            </div>

            <div className="profile-section" style={{ borderBottom: 0 }}>
              <h3>{t(language, 'profileReviews', { count: reviews.length })}</h3>
              {reviews.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: 14 }}>
                  {t(language, 'profileNoReviews')}
                </p>
              ) : (
                <div className="profile-reviews-list">
                  {reviews.slice(0, 6).map((rev) => {
                    const safeStars = Math.max(0, Math.min(5, Math.round(rev.rating)));
                    return (
                      <div className="profile-review-item" key={rev.id}>
                        <div className="profile-review-head">
                          <strong>{rev.authorName}</strong>
                          <span className="star">
                            {'★'.repeat(safeStars)}
                            {'☆'.repeat(5 - safeStars)}
                          </span>
                        </div>
                        {rev.comment && <p>{rev.comment}</p>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="profile-actions">
              <a
                id="profileCall"
                href={provider.phone ? `tel:${provider.phone}` : '#'}
                className={`profile-call${provider.phone ? '' : ' disabled'}`}
                aria-label={
                  provider.phone ? `${t(language, 'call')} ${provider.name}` : t(language, 'sampleBadge')
                }
                onClick={handleCall}
              >
                {t(language, 'call')}
              </a>
              <button
                type="button"
                className="profile-book"
                onClick={() => onBook(provider)}
              >
                {t(language, 'profileBookBtn')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

interface MobileModalProps {
  language: string;
  open: boolean;
  initialMobile: string;
  onClose: () => void;
  onSave: (mobile: string) => Promise<boolean>;
  onToast: (message: string) => void;
}

export function MobileEditModal({
  language,
  open,
  initialMobile,
  onClose,
  onSave,
  onToast,
}: MobileModalProps) {
  const [value, setValue] = useState(initialMobile);
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (open) setValue(initialMobile);
  }, [open, initialMobile]);

  const handleSave = async () => {
    const digits = value.replace(/\D/g, '').slice(0, 10);
    if (!/^[6-9][0-9]{9}$/.test(digits)) {
      onToast(t(language, 'mobilePlaceholder'));
      return;
    }
    setSaving(true);
    try {
      const ok = await onSave(digits);
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={`modal-backdrop${open ? ' show' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal">
        <h3>{t(language, 'mobileModalTitle')}</h3>
        <p>{t(language, 'mobileModalSub')}</p>
        <div className="field">
          <label htmlFor="editMobileInput">{t(language, 'mobileLabel')}</label>
          <input
            id="editMobileInput"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            placeholder={t(language, 'mobilePlaceholder')}
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/\D/g, '').slice(0, 10))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleSave();
            }}
          />
        </div>
        <div className="modal-actions">
          <button className="btn btn-outline" style={{ flex: 1 }} onClick={onClose}>
            {t(language, 'cancel')}
          </button>
          <button
            className="btn btn-primary"
            style={{ flex: 1 }}
            disabled={saving}
            onClick={() => void handleSave()}
          >
            {saving ? t(language, 'saving') : t(language, 'save')}
          </button>
        </div>
      </div>
    </div>
  );
}

interface ReviewModalProps {
  language: string;
  booking: BookingRecord | null;
  onClose: () => void;
  onSubmit: (booking: BookingRecord, rating: number, comment: string) => Promise<boolean>;
  onToast: (message: string) => void;
}

export function ReviewModal({
  language,
  booking,
  onClose,
  onSubmit,
  onToast,
}: ReviewModalProps) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (booking) {
      setRating(5);
      setComment('');
    }
  }, [booking]);

  const handleSubmit = async () => {
    if (!booking) return;
    if (rating < 1 || rating > 5) {
      onToast(t(language, 'reviewTitle'));
      return;
    }
    setSaving(true);
    try {
      const ok = await onSubmit(booking, rating, comment.trim());
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={`modal-backdrop${booking ? ' show' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal">
        <h3>{t(language, 'reviewTitle')}</h3>
        <p>
          {booking
            ? t(language, 'reviewPrompt', {
                name: booking.providerName || booking.serviceName,
              })
            : ''}
        </p>
        <div className="star-picker" role="group" aria-label={t(language, 'reviewTitle')}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              className={`star-picker-btn${n <= rating ? ' is-lit' : ''}`}
              aria-label={`${n} ★`}
              onClick={() => setRating(n)}
            >
              ★
            </button>
          ))}
        </div>
        <div className="field">
          <label htmlFor="reviewCommentInput">{t(language, 'reviewLabel')}</label>
          <textarea
            id="reviewCommentInput"
            rows={3}
            maxLength={500}
            placeholder={t(language, 'reviewPlaceholder')}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            style={{
              width: '100%',
              padding: '12px 14px',
              border: '1px solid #dce4ef',
              borderRadius: 12,
              outline: 0,
            }}
          />
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={onClose}>
            {t(language, 'cancel')}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            style={{ flex: 1 }}
            disabled={saving}
            onClick={() => void handleSubmit()}
          >
            {saving ? t(language, 'reviewSubmitting') : t(language, 'reviewSubmit')}
          </button>
        </div>
      </div>
    </div>
  );
}

interface ProfilePhotoModalProps {
  language: string;
  open: boolean;
  initialPhoto: string;
  fallbackInitial: string;
  onClose: () => void;
  onSave: (photoDataUrl: string) => Promise<boolean>;
  onToast: (message: string) => void;
}

export function ProfilePhotoModal({
  language,
  open,
  initialPhoto,
  fallbackInitial,
  onClose,
  onSave,
  onToast,
}: ProfilePhotoModalProps) {
  const [draftPhoto, setDraftPhoto] = useState(initialPhoto);
  const [mode, setMode] = useState<'preview' | 'camera'>('preview');
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    if (open) {
      setDraftPhoto(initialPhoto);
      setMode('preview');
      setCameraError(null);
      setCameraStarting(false);
    } else {
      stopCamera();
    }
  }, [open, initialPhoto, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const startCamera = async () => {
    setCameraError(null);
    setMode('camera');
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setCameraError(t(language, 'cameraPermissionError'));
      return;
    }
    setCameraStarting(true);
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch {
      setCameraError(t(language, 'cameraPermissionError'));
    } finally {
      setCameraStarting(false);
    }
  };

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      const dataUrl = captureVideoFrameToDataUrl(video);
      setDraftPhoto(dataUrl);
      stopCamera();
      setMode('preview');
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Could not capture photo.');
    }
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      stopCamera();
      setDraftPhoto(dataUrl);
      setMode('preview');
      setCameraError(null);
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Could not load image.');
    }
  };

  const handleClose = () => {
    stopCamera();
    onClose();
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const ok = await onSave(draftPhoto);
      if (ok) {
        stopCamera();
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  const hasChanges = draftPhoto !== initialPhoto;

  return (
    <div
      className={`modal-backdrop${open ? ' show' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="profilePhotoModalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="modal photo-modal">
        <div className="booking-modal-head">
          <h3 id="profilePhotoModalTitle">{t(language, 'profilePhotoTitle')}</h3>
          <button
            type="button"
            className="location-close booking-close-btn"
            aria-label={t(language, 'close')}
            onClick={handleClose}
          >
            ×
          </button>
        </div>
        <p>{t(language, 'profilePhotoSub')}</p>

        {mode === 'camera' ? (
          <div className="photo-camera-stage">
            {cameraError ? (
              <div className="status-banner is-error" role="alert" style={{ margin: 0 }}>
                <span>⚠️ {cameraError}</span>
                <label className="btn btn-outline" style={{ cursor: 'pointer' }}>
                  📷 {t(language, 'openDeviceCamera')}
                  <input
                    type="file"
                    accept="image/*"
                    capture="user"
                    onChange={(e) => void handleFilePick(e)}
                    style={{ display: 'none' }}
                  />
                </label>
              </div>
            ) : (
              <>
                <div className="photo-camera-frame">
                  <video
                    ref={videoRef}
                    className="photo-camera-video"
                    playsInline
                    muted
                    autoPlay
                  />
                  {cameraStarting && (
                    <div className="photo-camera-loading">{t(language, 'cameraStarting')}</div>
                  )}
                </div>
                <div className="photo-picker-actions">
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => {
                      stopCamera();
                      setMode('preview');
                    }}
                  >
                    {t(language, 'cancel')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={cameraStarting}
                    onClick={handleCapture}
                  >
                    📸 {t(language, 'capturePhoto')}
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <>
            <div className="photo-modal-preview">
              <div className="photo-modal-circle">
                {draftPhoto ? (
                  <img src={draftPhoto} alt={t(language, 'profilePhotoTitle')} />
                ) : (
                  <span>{fallbackInitial}</span>
                )}
              </div>
            </div>

            <div className="photo-picker-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void startCamera()}
              >
                📷 {draftPhoto ? t(language, 'retakePhoto') : t(language, 'takePhotoCamera')}
              </button>
              <label className="btn btn-outline" style={{ cursor: 'pointer' }}>
                🖼️ {t(language, 'chooseFromGallery')}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleFilePick(e)}
                  style={{ display: 'none' }}
                />
              </label>
            </div>

            {draftPhoto && (
              <div style={{ textAlign: 'center', marginTop: 10 }}>
                <button
                  type="button"
                  className="photo-remove-link"
                  onClick={() => setDraftPhoto('')}
                >
                  {t(language, 'removePhoto')}
                </button>
              </div>
            )}
          </>
        )}

        <div className="modal-actions">
          <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={handleClose}>
            {t(language, 'cancel')}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            style={{ flex: 1 }}
            disabled={saving || mode === 'camera' || !hasChanges}
            onClick={() => void handleSave()}
          >
            {saving ? t(language, 'saving') : t(language, 'save')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Toast({ message }: { message: string | null }) {
  return (
    <div className={`toast${message ? ' show' : ''}`} id="toast">
      {message || ''}
    </div>
  );
}
