import React, { useState } from 'react';
import { t } from '../lib/i18n';

interface LoginPageProps {
  active: boolean;
  isSignedIn: boolean;
  emailVerified: boolean;
  userDisplayName: string;
  userEmail: string;
  existingMobile: string;
  language: string;
  onLanguageChange: (val: string) => void;
  consent: boolean;
  onConsentChange: (val: boolean) => void;
  authBusy: boolean;
  onGoogleSignIn: () => void;
  onEmailSignIn: (email: string, password: string) => Promise<string | null>;
  onEmailSignUp: (name: string, email: string, password: string) => Promise<string | null>;
  onPasswordReset: (email: string) => Promise<string | null>;
  onCheckEmailVerified: () => Promise<void>;
  onResendVerification: () => Promise<void>;
  onSignOut: () => void;
  onSaveMobile: (mobile: string) => Promise<boolean>;
  onSkipMobile: () => void;
  onOpenLegal: (page: 'terms' | 'privacy' | 'refund') => void;
  roleIntent: 'customer' | 'partner' | 'admin';
  onRoleIntentChange: (intent: 'customer' | 'partner' | 'admin') => void;
  onToast: (message: string) => void;
  onNavigateHome: () => void;
}

const EMBED_COPY = {
  English: {
    home: 'Home',
    login: 'Log in',
    createAccount: 'Create account',
    accessSub: 'Access your SahaayFix account',
    customer: 'Customer',
    partner: 'Partner',
    admin: 'Admin',
    google: 'Continue with Google',
    or: 'or',
    fullName: 'Full name',
    emailAddress: 'Email address',
    password: 'Password',
    forgot: 'Forgot password?',
    newHere: 'New here?',
    alreadyHave: 'Already have an account?',
    loginInstead: 'Log in instead',
    sideHeading: 'Local services and rentals, near you',
    sideItems: [
      'Home services',
      'Agriculture equipment rentals',
      'Construction equipment rentals',
      'Vehicles and drivers',
    ],
  },
  'ಕನ್ನಡ': {
    home: 'ಮುಖಪುಟ',
    login: 'ಲಾಗಿನ್',
    createAccount: 'ಖಾತೆ ರಚಿಸಿ',
    accessSub: 'ನಿಮ್ಮ SahaayFix ಖಾತೆಗೆ ಪ್ರವೇಶಿಸಿ',
    customer: 'ಗ್ರಾಹಕ',
    partner: 'ಪಾಲುದಾರ',
    admin: 'ನಿರ್ವಾಹಕ',
    google: 'Google ಮೂಲಕ ಮುಂದುವರಿಯಿರಿ',
    or: 'ಅಥವಾ',
    fullName: 'ಪೂರ್ಣ ಹೆಸರು',
    emailAddress: 'ಇಮೇಲ್ ವಿಳಾಸ',
    password: 'ಪಾಸ್‌ವರ್ಡ್',
    forgot: 'ಪಾಸ್‌ವರ್ಡ್ ಮರೆತಿರಾ?',
    newHere: 'ಹೊಸಬರೇ?',
    alreadyHave: 'ಈಗಾಗಲೇ ಖಾತೆ ಇದೆಯೇ?',
    loginInstead: 'ಲಾಗಿನ್ ಮಾಡಿ',
    sideHeading: 'ನಿಮ್ಮ ಹತ್ತಿರದ ಸೇವೆಗಳು ಮತ್ತು ಬಾಡಿಗೆ',
    sideItems: [
      'ಮನೆ ಸೇವೆಗಳು',
      'ಕೃಷಿ ಉಪಕರಣ ಬಾಡಿಗೆ',
      'ನಿರ್ಮಾಣ ಉಪಕರಣ ಬಾಡಿಗೆ',
      'ವಾಹನಗಳು ಮತ್ತು ಚಾಲಕರು',
    ],
  },
  'हिन्दी': {
    home: 'होम',
    login: 'लॉग इन',
    createAccount: 'खाता बनाएँ',
    accessSub: 'अपने SahaayFix खाते में जाएँ',
    customer: 'ग्राहक',
    partner: 'पार्टनर',
    admin: 'एडमिन',
    google: 'Google से जारी रखें',
    or: 'या',
    fullName: 'पूरा नाम',
    emailAddress: 'ईमेल पता',
    password: 'पासवर्ड',
    forgot: 'पासवर्ड भूल गए?',
    newHere: 'नए हैं?',
    alreadyHave: 'पहले से खाता है?',
    loginInstead: 'लॉग इन करें',
    sideHeading: 'आपके पास की सेवाएँ और किराया',
    sideItems: [
      'घरेलू सेवाएँ',
      'कृषि उपकरण किराया',
      'निर्माण उपकरण किराया',
      'वाहन और ड्राइवर',
    ],
  },
} as const;

export function LoginPage({
  active,
  isSignedIn,
  emailVerified,
  userDisplayName,
  userEmail,
  existingMobile,
  language,
  onLanguageChange,
  onConsentChange,
  authBusy,
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onPasswordReset,
  onCheckEmailVerified,
  onResendVerification,
  onSignOut,
  onSaveMobile,
  onSkipMobile,
  onOpenLegal,
  roleIntent,
  onRoleIntentChange,
  onToast,
  onNavigateHome,
}: LoginPageProps) {
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [resetBusy, setResetBusy] = useState(false);

  const [mobile, setMobile] = useState(existingMobile);
  const [saving, setSaving] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const isAdminIntent = roleIntent === 'admin';
  const effectiveAuthMode: 'signin' | 'signup' = isAdminIntent ? 'signin' : authMode;

  const copy =
    EMBED_COPY[language as keyof typeof EMBED_COPY] || EMBED_COPY.English;

  React.useEffect(() => {
    if (isAdminIntent) {
      setAuthMode('signin');
      setFormError(null);
    }
  }, [isAdminIntent]);

  React.useEffect(() => {
    setMobile(existingMobile);
  }, [existingMobile]);

  React.useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    onConsentChange(true);

    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError(t(language, 'enterValidEmail'));
      return;
    }
    if (password.length < 6) {
      setFormError(t(language, 'enterValidPassword'));
      return;
    }
    if (effectiveAuthMode === 'signup') {
      const cleanName = fullName.trim();
      if (cleanName.length < 2) {
        setFormError(t(language, 'enterFullName'));
        return;
      }
      const err = await onEmailSignUp(cleanName, cleanEmail, password);
      if (err) setFormError(err);
      else setPassword('');
    } else {
      const err = await onEmailSignIn(cleanEmail, password);
      if (err) setFormError(err);
      else setPassword('');
    }
  };

  const handleForgotPassword = async () => {
    setFormError(null);
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      const msg = t(language, 'enterValidEmail');
      setFormError(msg);
      onToast(msg);
      return;
    }
    setResetBusy(true);
    try {
      const err = await onPasswordReset(cleanEmail);
      if (err) setFormError(err);
      else onToast(t(language, 'resetSentToast'));
    } finally {
      setResetBusy(false);
    }
  };

  const handleMobileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = mobile.replace(/\D/g, '').slice(0, 10);
    setMobile(cleaned);
    if (!/^[6-9][0-9]{9}$/.test(cleaned)) {
      onToast('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    setSaving(true);
    try {
      await onSaveMobile(cleaned);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      id="login"
      className={`page${active ? ' active' : ''}`}
      lang={language === 'ಕನ್ನಡ' ? 'kn' : language === 'हिन्दी' ? 'hi' : 'en'}
    >
      <style>{`
        #login .sf-page {
          box-sizing: border-box;
          font-family: Urbanist, system-ui, sans-serif;
          background: #f4f5f7;
          color: #171a26;
          min-height: 100vh;
          display: grid;
          place-items: center;
          padding: 60px 12px 12px;
        }
        #login .sf-page * {
          box-sizing: border-box;
        }
        #login .sf-side {
          display: none;
        }
        #login main.sf-card {
          background: #fff;
          border: 1px solid #dfe1e6;
          border-radius: 8px;
          padding: 20px 28px;
          margin: 0;
          width: 100%;
          max-width: 400px;
          text-align: left;
          box-shadow: none;
        }
        #login .sf-card h1 {
          font-size: 26px;
          line-height: 1.2;
          letter-spacing: 0;
          font-weight: 700;
          color: #171a26;
          margin: 16px 0 4px;
        }
        #login .sf-card p {
          color: #5b6070;
          font-size: 14px;
          line-height: 1.4;
          margin: 0;
        }
        #login .sf-card label {
          display: block;
          font-size: 14px;
          font-weight: 600;
          color: #171a26;
          margin-top: 12px;
        }
        #login .sf-card input,
        #login .sf-card button {
          font: inherit;
          width: 100%;
          height: 44px;
          border-radius: 6px;
          border: 1px solid #cfd1d9;
          padding: 0 12px;
          margin-top: 8px;
          background: #fff;
          color: #171a26;
        }
        #login .sf-card label input {
          margin-top: 4px;
          font-weight: 400;
        }
        #login .sf-card button {
          cursor: pointer;
          font-weight: 600;
        }
        #login .sf-card button:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }
        #login .sf-card button.sf-btn-main {
          background: #15233d;
          border-color: #15233d;
          color: #fff;
        }
        #login .sf-tabs {
          display: flex;
          background: #f1f1f5;
          border-radius: 6px;
          padding: 3px;
          margin-top: 10px;
        }
        #login .sf-tabs button {
          margin: 0;
          min-height: 44px;
          height: auto;
          border: 0;
          background: none;
          color: #171a26;
          border-radius: 6px;
          padding: 6px 8px;
        }
        #login .sf-tabs button.on {
          background: #fff;
          color: #15233d;
        }
        #login .sf-card button.sf-link {
          border: 0;
          width: auto;
          min-height: 44px;
          height: auto;
          padding: 8px 4px;
          background: transparent;
          color: #15233d;
          margin-top: 4px;
          font-size: 14px;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
        }
        #login .sf-card a {
          color: #15233d;
          text-decoration: underline;
        }
        #login .sf-card input:focus,
        #login .sf-card button:focus-visible,
        #login .sf-top a:focus-visible,
        #login .sf-top select:focus-visible {
          outline: 2px solid #15233d;
          outline-offset: 1px;
        }
        #login .sf-card p.sf-err {
          color: #b91c1c;
          font-size: 13px;
          margin-top: 8px;
        }
        #login .sf-top {
          position: fixed;
          top: 10px;
          right: 12px;
          max-width: calc(100vw - 24px);
          display: flex;
          gap: 8px;
          align-items: center;
          z-index: 100;
        }
        #login .sf-top a,
        #login .sf-top select {
          font: inherit;
          font-size: 14px;
          font-weight: 600;
          color: #15233d;
          background: #fff;
          border: 1px solid #cfd1d9;
          border-radius: 6px;
          min-height: 44px;
          padding: 8px 12px;
          display: inline-flex;
          align-items: center;
          text-decoration: none;
          cursor: pointer;
          line-height: 1.25;
        }
        @media (max-width: 480px) {
          #login .sf-page {
            padding: 66px 12px 16px;
          }
          #login main.sf-card {
            padding: 18px 16px;
          }
        }
        @media (min-width: 860px) {
          #login .sf-page {
            display: grid;
            grid-template-columns: 1fr 1fr;
            place-items: stretch;
            padding: 0;
            background: #fff;
          }
          #login .sf-side {
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            background: #15233d;
            color: #fff;
            padding: 48px 56px;
            text-align: left;
          }
          #login .sf-side b {
            font-size: 24px;
            font-weight: 700;
            color: #fff;
          }
          #login .sf-side h2 {
            font-size: 38px;
            line-height: 1.15;
            max-width: 430px;
            font-weight: 600;
            color: #fff;
            margin: 0;
          }
          #login .sf-side ul {
            list-style: none;
            margin: 28px 0 0;
            padding: 0;
            max-width: 420px;
          }
          #login .sf-side li {
            padding: 13px 0;
            border-top: 1px solid rgba(255, 255, 255, 0.15);
            font-size: 17px;
            color: #fff;
          }
          #login .sf-side small {
            color: #b8c0d0;
            font-size: 13.5px;
          }
          #login main.sf-card {
            border: 0;
            place-self: center;
            padding: 0;
            margin: 0;
            max-width: 400px;
            width: 100%;
          }
        }
      `}</style>

      <div className="sf-page">
        <aside className="sf-side">
          <b>SahaayFix</b>
          <div>
            <h2>{copy.sideHeading}</h2>
            <ul>
              {copy.sideItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <small>Gokak, Karnataka</small>
        </aside>

        <main className="sf-card">
          <svg
            viewBox="0 0 240 92"
            width="200"
            role="img"
            aria-label="SahaayFix, local help right around the corner"
            style={{ display: 'block', margin: 'auto' }}
          >
            <path
              d="M78 30L120 6l42 24"
              fill="none"
              stroke="#15233d"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path d="M112 22h16v13h-16z" fill="#15233d" />
            <text
              x="120"
              y="68"
              textAnchor="middle"
              fontFamily="Urbanist,sans-serif"
              fontSize="38"
              fontWeight="700"
              fill="#15233d"
            >
              SahaayFix
            </text>
            <text
              x="120"
              y="86"
              textAnchor="middle"
              fontFamily="Urbanist,sans-serif"
              fontSize="11.5"
              fontWeight="600"
              fill="#46526b"
            >
              Local help. Right around the corner.
            </text>
          </svg>

          {!isSignedIn ? (
            <>
              <h1 id="t">
                {effectiveAuthMode === 'signup' ? copy.createAccount : copy.login}
              </h1>
              <p>{copy.accessSub}</p>

              <div className="sf-tabs" role="tablist" aria-label="Account type">
                <button
                  type="button"
                  role="tab"
                  aria-selected={roleIntent === 'customer'}
                  className={roleIntent === 'customer' ? 'on' : ''}
                  onClick={() => onRoleIntentChange('customer')}
                >
                  {copy.customer}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={roleIntent === 'partner'}
                  className={roleIntent === 'partner' ? 'on' : ''}
                  onClick={() => onRoleIntentChange('partner')}
                >
                  {copy.partner}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={roleIntent === 'admin'}
                  className={roleIntent === 'admin' ? 'on' : ''}
                  onClick={() => onRoleIntentChange('admin')}
                >
                  {copy.admin}
                </button>
              </div>

              <button
                type="button"
                id="g"
                disabled={authBusy}
                onClick={() => {
                  onConsentChange(true);
                  setFormError(null);
                  onGoogleSignIn();
                }}
              >
                {copy.google}
              </button>

              <p style={{ marginTop: 8 }}>{copy.or}</p>

              <form id="f" onSubmit={handleEmailSubmit}>
                {effectiveAuthMode === 'signup' && (
                  <label>
                    {copy.fullName}
                    <input
                      id="nm"
                      type="text"
                      aria-label={copy.fullName}
                      autoComplete="name"
                      maxLength={100}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />
                  </label>
                )}

                <label>
                  {copy.emailAddress}
                  <input
                    type="email"
                    aria-label={copy.emailAddress}
                    inputMode="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </label>

                <label>
                  {copy.password}
                  <input
                    type="password"
                    aria-label={copy.password}
                    autoComplete={
                      effectiveAuthMode === 'signup' ? 'new-password' : 'current-password'
                    }
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </label>

                {effectiveAuthMode === 'signin' && (
                  <div style={{ textAlign: 'right' }}>
                    <button
                      type="button"
                      className="sf-link"
                      id="fp"
                      disabled={resetBusy || authBusy}
                      onClick={() => void handleForgotPassword()}
                    >
                      {copy.forgot}
                    </button>
                  </div>
                )}

                <button
                  type="submit"
                  className="sf-btn-main"
                  id="go"
                  disabled={authBusy}
                >
                  {authBusy
                    ? t(language, 'loading')
                    : effectiveAuthMode === 'signup'
                      ? copy.createAccount
                      : copy.login}
                </button>
              </form>

              {!isAdminIntent && (
                <p style={{ marginTop: 8 }}>
                  {effectiveAuthMode === 'signin' ? copy.newHere : copy.alreadyHave}{' '}
                  <button
                    type="button"
                    className="sf-link"
                    id="sw"
                    onClick={() => {
                      setAuthMode(effectiveAuthMode === 'signin' ? 'signup' : 'signin');
                      setFormError(null);
                    }}
                  >
                    {effectiveAuthMode === 'signin' ? copy.createAccount : copy.loginInstead}
                  </button>
                </p>
              )}

              <p style={{ fontSize: 12, marginTop: 6 }}>
                By continuing you agree to the{' '}
                <a
                  href="#terms"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenLegal('terms');
                  }}
                >
                  Terms
                </a>
                ,{' '}
                <a
                  href="#privacy"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenLegal('privacy');
                  }}
                >
                  Privacy Policy
                </a>{' '}
                and{' '}
                <a
                  href="#refund"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenLegal('refund');
                  }}
                >
                  Refund Policy
                </a>
                .
              </p>

              <p id="m" role="status" className={formError ? 'sf-err' : undefined}>
                {formError || ''}
              </p>
            </>
          ) : !emailVerified ? (
            <>
              <h1>{t(language, 'verifyEmailTitle')}</h1>
              <p style={{ margin: '8px 0 12px' }}>
                {t(language, 'verifyEmailSub', { email: userEmail })}
              </p>
              <button
                type="button"
                className="sf-btn-main"
                disabled={authBusy}
                onClick={() => void onCheckEmailVerified()}
              >
                {authBusy ? t(language, 'loading') : t(language, 'verifyCheckBtn')}
              </button>
              <div style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="sf-link"
                  disabled={authBusy || resendCooldown > 0}
                  onClick={async () => {
                    setResendCooldown(30);
                    await onResendVerification();
                  }}
                >
                  {resendCooldown > 0
                    ? `Resend email in ${resendCooldown}s`
                    : t(language, 'verifyResendBtn')}
                </button>
              </div>
              <div style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="sf-link"
                  onClick={onSignOut}
                  style={{ color: '#b91c1c' }}
                >
                  {t(language, 'signOut')}
                </button>
              </div>
            </>
          ) : (
            <>
              <h1>{t(language, 'loginMobileTitle')}</h1>
              <p style={{ margin: '8px 0 12px' }}>
                {t(language, 'loginMobileSub', { name: userDisplayName || userEmail })}
              </p>
              <form onSubmit={handleMobileSubmit}>
                <label>
                  {t(language, 'mobileLabel')}
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={mobile}
                    onChange={(e) =>
                      setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))
                    }
                    required
                  />
                </label>
                <button type="submit" className="sf-btn-main" disabled={saving}>
                  {saving ? t(language, 'saving') : t(language, 'save')}
                </button>
                <div style={{ marginTop: 10 }}>
                  <button
                    type="button"
                    className="sf-link"
                    onClick={onSkipMobile}
                  >
                    {t(language, 'loginSkip')}
                  </button>
                </div>
              </form>
            </>
          )}
        </main>

        <div className="sf-top">
          <a
            href="/"
            id="home"
            onClick={(e) => {
              e.preventDefault();
              onNavigateHome();
            }}
          >
            {copy.home}
          </a>
          <select
            id="lang"
            aria-label="Language"
            value={language}
            onChange={(e) => onLanguageChange(e.target.value)}
          >
            <option value="English">English</option>
            <option value="ಕನ್ನಡ">ಕನ್ನಡ</option>
            <option value="हिन्दी">हिन्दी</option>
          </select>
        </div>
      </div>
    </section>
  );
}
