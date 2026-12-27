import React, { useState } from 'react';
import {
  SUPPORT_TOPICS,
  type BookingRecord,
  type CallLogRecord,
  type ReviewRecord,
  type SupportMessageRecord,
  type SupportTopic,
} from '../lib/firestoreService';
import { t, translateStatus } from '../lib/i18n';

function formatShortDate(ms?: number): string {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function renderStars(rating: number): string {
  const full = Math.max(0, Math.min(5, Math.round(rating)));
  return '★'.repeat(full) + '☆'.repeat(5 - full);
}

interface MyReviewsPageProps {
  language: string;
  active: boolean;
  isSignedIn: boolean;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  reviews: ReviewRecord[];
  onExploreOrders: () => void;
  onSignInPrompt: () => void;
}

export function MyReviewsPage({
  language,
  active,
  isSignedIn,
  loading,
  error,
  onRetry,
  reviews,
  onExploreOrders,
  onSignInPrompt,
}: MyReviewsPageProps) {
  return (
    <section id="reviews" className={`page${active ? ' active' : ''}`}>
      <div className="page-title">
        <div className="eyebrow">{t(language, 'reviewsEyebrow')}</div>
        <h1>{t(language, 'tileReviews')}</h1>
        <p>{t(language, 'reviewsSub')}</p>
      </div>

      {loading && (
        <div className="status-banner is-loading" role="status">
          <span>⏳ {t(language, 'loading')}</span>
        </div>
      )}
      {error && (
        <div className="status-banner is-error" role="alert">
          <span>⚠️ {t(language, 'errorLoadReviews')}</span>
          {onRetry && (
            <button type="button" className="btn btn-outline" onClick={onRetry}>
              {t(language, 'retry')}
            </button>
          )}
        </div>
      )}

      {!isSignedIn ? (
        <div className="empty-filter-card">
          <div style={{ fontSize: 44 }}>⭐</div>
          <h3>{t(language, 'signInReviewsTitle')}</h3>
          <p>{t(language, 'signInReviewsSub')}</p>
          <button type="button" className="btn btn-primary" onClick={onSignInPrompt}>
            {t(language, 'signInGoogle')}
          </button>
        </div>
      ) : !loading && reviews.length === 0 ? (
        <div className="empty-filter-card">
          <div style={{ fontSize: 44 }}>⭐</div>
          <h3>{t(language, 'noReviewsTitle')}</h3>
          <p>{t(language, 'noReviewsSub')}</p>
          <button type="button" className="btn btn-primary" onClick={onExploreOrders}>
            {t(language, 'goToOrders')}
          </button>
        </div>
      ) : (
        <div className="orders-list">
          {reviews.map((rev) => (
            <article className="order-card" key={rev.id}>
              <div className="order-card-head">
                <div>
                  <h3>{rev.providerName}</h3>
                  <small style={{ color: 'var(--muted)' }}>
                    {formatShortDate(rev.createdAtMs)}
                  </small>
                </div>
                <span className="review-stars-badge">{renderStars(rev.rating)}</span>
              </div>
              {rev.comment ? (
                <div className="order-problem-text">“{rev.comment}”</div>
              ) : (
                <small style={{ color: 'var(--muted)' }}>{rev.rating}/5 ★</small>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

interface CallLogsPageProps {
  language: string;
  active: boolean;
  isSignedIn: boolean;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  logs: CallLogRecord[];
  onLogCall: (contactName: string, phoneNumber: string, context: string) => void;
  onDeleteLog: (logId: string) => Promise<void>;
  onSignInPrompt: () => void;
}

export function CallLogsPage({
  language,
  active,
  isSignedIn,
  loading,
  error,
  onRetry,
  logs,
  onLogCall,
  onDeleteLog,
  onSignInPrompt,
}: CallLogsPageProps) {
  return (
    <section id="call-logs" className={`page${active ? ' active' : ''}`}>
      <div className="page-title">
        <div className="eyebrow">{t(language, 'callLogsEyebrow')}</div>
        <h1>{t(language, 'callLogsTitle')}</h1>
        <p>{t(language, 'callLogsSub')}</p>
      </div>

      {loading && (
        <div className="status-banner is-loading" role="status">
          <span>⏳ {t(language, 'loading')}</span>
        </div>
      )}
      {error && (
        <div className="status-banner is-error" role="alert">
          <span>⚠️ {t(language, 'errorLoadAccount')}</span>
          {onRetry && (
            <button type="button" className="btn btn-outline" onClick={onRetry}>
              {t(language, 'retry')}
            </button>
          )}
        </div>
      )}

      {!isSignedIn ? (
        <div className="empty-filter-card">
          <div style={{ fontSize: 44 }}>☎</div>
          <h3>{t(language, 'signInCallsTitle')}</h3>
          <p>{t(language, 'signInCallsSub')}</p>
          <button type="button" className="btn btn-primary" onClick={onSignInPrompt}>
            {t(language, 'signInGoogle')}
          </button>
        </div>
      ) : !loading && logs.length === 0 ? (
        <div className="empty-filter-card">
          <div style={{ fontSize: 44 }}>☎</div>
          <h3>{t(language, 'noCallsTitle')}</h3>
          <p>{t(language, 'noCallsSub')}</p>
        </div>
      ) : (
        <div className="orders-list">
          {logs.map((log) => (
            <article className="order-card call-log-card" key={log.id}>
              <div>
                <h3 style={{ margin: '0 0 3px', fontSize: 15 }}>{log.contactName}</h3>
                <div className="order-meta">
                  <span>+91 {log.phoneNumber} · {log.context}</span>
                  {log.createdAtMs && <small>{formatShortDate(log.createdAtMs)}</small>}
                </div>
              </div>
              <div className="call-log-actions">
                <a
                  href={`tel:${log.phoneNumber}`}
                  className="btn btn-outline"
                  onClick={() => onLogCall(log.contactName, log.phoneNumber, 'Call Logs redial')}
                >
                  {t(language, 'call')}
                </a>
                <button
                  type="button"
                  className="saved-address-delete"
                  aria-label={`${t(language, 'delete')} ${log.contactName}`}
                  onClick={() => void onDeleteLog(log.id)}
                >
                  ×
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

interface CustomerCarePageProps {
  language: string;
  active: boolean;
  isSignedIn: boolean;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  bookings: BookingRecord[];
  messages: SupportMessageRecord[];
  onSubmitMessage: (input: {
    topic: SupportTopic;
    bookingRef: string;
    message: string;
  }) => Promise<boolean>;
  onSignInPrompt: () => void;
  onToast: (message: string) => void;
}

export function CustomerCarePage({
  language,
  active,
  isSignedIn,
  loading,
  error,
  onRetry,
  bookings,
  messages,
  onSubmitMessage,
  onSignInPrompt,
  onToast,
}: CustomerCarePageProps) {
  const [topic, setTopic] = useState<SupportTopic>('Booking Help');
  const [bookingRef, setBookingRef] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onSignInPrompt();
      return;
    }
    const clean = message.trim();
    if (clean.length < 5) {
      onToast(t(language, 'supportMsgPlaceholder'));
      return;
    }
    setSending(true);
    try {
      const ok = await onSubmitMessage({ topic, bookingRef, message: clean });
      if (ok) {
        setMessage('');
        setBookingRef('');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <section id="support" className={`page${active ? ' active' : ''}`}>
      <div className="page-title">
        <div className="eyebrow">{t(language, 'supportEyebrow')}</div>
        <h1>{t(language, 'helpSupportTitle')}</h1>
        <p>{t(language, 'supportSub')}</p>
      </div>

      {loading && (
        <div className="status-banner is-loading" role="status">
          <span>⏳ {t(language, 'loading')}</span>
        </div>
      )}
      {error && (
        <div className="status-banner is-error" role="alert">
          <span>⚠️ {t(language, 'errorLoadAccount')}</span>
          {onRetry && (
            <button type="button" className="btn btn-outline" onClick={onRetry}>
              {t(language, 'retry')}
            </button>
          )}
        </div>
      )}

      <form className="provider-reg-card" onSubmit={(e) => void handleSubmit(e)}>
        <div className="booking-two-col">
          <div className="field">
            <label htmlFor="supportTopic">{t(language, 'supportTopicLabel')}</label>
            <select
              id="supportTopic"
              value={topic}
              onChange={(e) => setTopic(e.target.value as SupportTopic)}
            >
              {SUPPORT_TOPICS.map((tp) => (
                <option key={tp} value={tp}>
                  {tp}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="supportBookingRef">{t(language, 'supportBookingLabel')}</label>
            <select
              id="supportBookingRef"
              value={bookingRef}
              onChange={(e) => setBookingRef(e.target.value)}
            >
              <option value="">{t(language, 'supportGeneral')}</option>
              {bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.serviceName} ({b.bookingDate})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="supportMessageInput">{t(language, 'supportMsgLabel')}</label>
          <textarea
            id="supportMessageInput"
            rows={4}
            maxLength={800}
            placeholder={t(language, 'supportMsgPlaceholder')}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>

        <div className="modal-actions">
          <button type="submit" className="btn btn-primary" disabled={sending}>
            {sending
              ? t(language, 'supportSending')
              : isSignedIn
              ? t(language, 'supportSendBtn')
              : t(language, 'supportSignInBtn')}
          </button>
        </div>
      </form>

      {isSignedIn && (
        <div className="orders-list" style={{ maxWidth: 820, marginTop: 22 }}>
          <h2 style={{ fontSize: 18, margin: '0 0 4px', fontWeight: 700 }}>
            {t(language, 'supportHistoryTitle', { count: messages.length })}
          </h2>
          {messages.length === 0 ? (
            <div className="order-card">
              <p style={{ margin: 0, color: 'var(--muted)', fontSize: 14 }}>
                {t(language, 'supportEmpty')}
              </p>
            </div>
          ) : (
            messages.map((m) => (
              <article className="order-card" key={m.id}>
                <div className="order-card-head">
                  <div>
                    <span className="order-type-pill">{m.topic}</span>
                    {m.bookingRef && (
                      <small style={{ marginLeft: 8, color: 'var(--muted)' }}>
                        Ref: {m.bookingRef.slice(0, 14)}
                      </small>
                    )}
                  </div>
                  <span className={`order-status is-${m.status === 'open' ? 'pending' : 'completed'}`}>
                    {translateStatus(language, m.status)}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: 14, color: '#3c4a60', lineHeight: 1.55 }}>
                  {m.message}
                </p>
                {m.adminReply && (
                  <div
                    style={{
                      marginTop: 10,
                      padding: '10px 12px',
                      borderRadius: 12,
                      background: '#f3f7ff',
                      border: '1px solid #d7e4fb',
                      fontSize: 13.5,
                      color: '#20324d',
                    }}
                  >
                    <strong style={{ display: 'block', marginBottom: 4, fontSize: 12, color: '#335c9c' }}>
                      SahaayFix Support Reply
                    </strong>
                    <span>{m.adminReply}</span>
                  </div>
                )}
                {m.createdAtMs && (
                  <small style={{ color: 'var(--muted)' }}>{formatShortDate(m.createdAtMs)}</small>
                )}
              </article>
            ))
          )}
        </div>
      )}
    </section>
  );
}

interface LegalPageProps {
  language: string;
  id: 'terms' | 'privacy' | 'refund';
  active: boolean;
  onNavigate: (page: 'terms' | 'privacy' | 'refund' | 'support') => void;
}

const LEGAL_CONTENT: Record<
  'terms' | 'privacy' | 'refund',
  {
    sections: Array<{ heading: string; body: string }>;
  }
> = {
  terms: {
    sections: [
      {
        heading: '1. Platform Role',
        body: 'SahaayFix acts as a local marketplace connecting customers with independent service professionals, equipment owners, and vehicle rental providers. Placeholder terms: confirm scope, pricing, and on-site safety directly with the provider before work begins.',
      },
      {
        heading: '2. Accounts & Acceptable Use',
        body: 'Users sign in via Google and provide accurate contact numbers and addresses. Misuse, fraudulent bookings, spam requests, or fake reviews may result in account suspension. Replace this paragraph with your final compliance terms.',
      },
      {
        heading: '3. Bookings, Pricing & Disputes',
        body: 'Displayed prices are indicative base rates unless otherwise confirmed. Rental durations (hour, day, acre) and operator or driver fees are calculated at booking time. Any disputes should be raised through Customer Care.',
      },
      {
        heading: '4. Provider Responsibilities',
        body: 'Registered providers agree to keep availability accurate, honour accepted bookings, and maintain valid licences or ID documents as required by local law.',
      },
    ],
  },
  privacy: {
    sections: [
      {
        heading: '1. Information We Collect',
        body: 'When you sign in with Google, we store your display name, verified email, mobile number, saved addresses, and booking details. Placeholder policy: explain any future analytics or payment processors you add.',
      },
      {
        heading: '2. Private Provider ID Proof',
        body: 'ID proof images submitted during provider registration are stored strictly in an owner-only account vault and are never displayed on public listings or shared with customers.',
      },
      {
        heading: '3. Customer Contact Sharing',
        body: 'For instant booking broadcasts, only the category, general area, date/time, and job summary are shown to nearby providers. Your name, mobile number, and exact address are unlocked only to the provider you book or who accepts your request.',
      },
      {
        heading: '4. Live Location Sharing',
        body: 'After a booking is accepted, a partner may optionally tap "I\'m on the way" and grant browser location permission to share their live position on an OpenStreetMap view (via Leaflet) with the customer. We store only the latest latitude, longitude, accuracy, status, and update time—never a location history trail. Only that booking\'s customer, its accepted partner, and the platform admin can view it, and sharing stops automatically when the partner taps "Arrived", taps "Stop sharing", or when the booking is completed or cancelled.',
      },
      {
        heading: '5. Data Retention & Requests',
        body: 'You can delete saved addresses and call history from your account. To request full account deletion or data export, send a message through Help & Support.',
      },
    ],
  },
  refund: {
    sections: [
      {
        heading: '1. Customer Cancellations',
        body: 'Pending or accepted bookings can be cancelled directly from My Orders, which immediately releases the reserved time slot. Placeholder rule: add any cancellation window or fee schedule once online payments are enabled.',
      },
      {
        heading: '2. Provider Cancellations / Rejections',
        body: 'If a provider rejects or cancels a booking, the reserved slot is released and you may choose another nearby provider or place an Instant Booking request.',
      },
      {
        heading: '3. Refunds & Adjustments',
        body: 'If online payments are introduced later, eligible refunds will be processed back to the original payment method within 5–7 business days. Replace this text with your actual payment gateway refund timelines.',
      },
      {
        heading: '4. Need Assistance?',
        body: 'For cancellation disputes or billing questions, contact SahaayFix Customer Care via the Help & Support page with your booking reference ID.',
      },
    ],
  },
};

export function LegalPage({ language, id, active, onNavigate }: LegalPageProps) {
  const docContent = LEGAL_CONTENT[id];
  const titleKey = id === 'terms' ? 'termsTitle' : id === 'privacy' ? 'privacyTitle' : 'refundTitle';
  return (
    <section id={id} className={`page${active ? ' active' : ''}`}>
      <div className="page-title">
        <div className="eyebrow">{t(language, 'legalPlaceholderEyebrow')}</div>
        <h1>{t(language, titleKey)}</h1>
        <p>{t(language, 'legalPlaceholderSub')}</p>
      </div>

      <div className="order-tabs" style={{ maxWidth: 820 }}>
        <button
          type="button"
          className={`order-tab${id === 'terms' ? ' is-active' : ''}`}
          onClick={() => onNavigate('terms')}
        >
          {t(language, 'termsTitle')}
        </button>
        <button
          type="button"
          className={`order-tab${id === 'privacy' ? ' is-active' : ''}`}
          onClick={() => onNavigate('privacy')}
        >
          {t(language, 'privacyTitle')}
        </button>
        <button
          type="button"
          className={`order-tab${id === 'refund' ? ' is-active' : ''}`}
          onClick={() => onNavigate('refund')}
        >
          {t(language, 'refundTitle')}
        </button>
      </div>

      <article className="provider-reg-card legal-doc-card">
        {docContent.sections.map((sec) => (
          <div className="legal-section" key={sec.heading}>
            <h2>{sec.heading}</h2>
            <p>{sec.body}</p>
          </div>
        ))}
        <div style={{ marginTop: 18 }}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => onNavigate('support')}
          >
            {t(language, 'contactCustomerCare')}
          </button>
        </div>
      </article>
    </section>
  );
}

