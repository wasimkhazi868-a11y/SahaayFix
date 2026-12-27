import React, { useMemo, useState } from 'react';
import {
  ALL_TRANSLATION_KEYS,
  DICTS,
  EN,
  HI,
  KN,
  setCustomTranslations,
  type AppLanguage,
  type TranslationKey,
} from '../../lib/i18n';
import {
  getSiteConfig,
  saveSiteConfig,
  type SiteContentConfig,
} from '../../lib/firestoreService';

interface AdminTranslationsTabProps {
  onToast: (msg: string) => void;
  onCatalogChanged?: () => Promise<void>;
  askDelete: (action: {
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  }) => void;
}

export function AdminTranslationsTab({
  onToast,
  onCatalogChanged,
  askDelete,
}: AdminTranslationsTabProps) {
  const [selectedLang, setSelectedLang] = useState<AppLanguage>('English');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [overrides, setOverrides] = useState<Record<string, Record<string, string>>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Load from Firestore on mount
  React.useEffect(() => {
    let mounted = true;
    void (async () => {
      setLoading(true);
      try {
        const config = await getSiteConfig<SiteContentConfig>('content', {
          customTranslations: {},
        });
        if (mounted && config.customTranslations) {
          setOverrides(config.customTranslations);
          setCustomTranslations(config.customTranslations);
        }
      } catch (err) {
        console.error('Failed to load translations config:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleTextChange = (key: TranslationKey, value: string) => {
    setOverrides((prev) => {
      const langMap = { ...(prev[selectedLang] || {}) };
      const defaultVal = DICTS[selectedLang][key] ?? EN[key] ?? '';
      if (value.trim() === '' || value === defaultVal) {
        delete langMap[key];
      } else {
        langMap[key] = value;
      }
      const next = { ...prev, [selectedLang]: langMap };
      setCustomTranslations(next);
      return next;
    });
  };

  const handleResetKey = (key: TranslationKey) => {
    setOverrides((prev) => {
      const langMap = { ...(prev[selectedLang] || {}) };
      delete langMap[key];
      const next = { ...prev, [selectedLang]: langMap };
      setCustomTranslations(next);
      return next;
    });
    onToast(`Reset "${key}" to built-in default.`);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveSiteConfig('content', { customTranslations: overrides });
      setCustomTranslations(overrides);
      onToast('All translations saved to Firestore successfully.');
      if (onCatalogChanged) await onCatalogChanged();
    } catch (err) {
      console.error('Save translations failed:', err);
      onToast('Failed to save translations to Firestore.');
    } finally {
      setSaving(false);
    }
  };

  const askRestoreAll = () => {
    askDelete({
      title: 'Restore Default Translations?',
      message: `Reset all custom translations for ${selectedLang} back to their original built-in phrasing? This will remove all custom edits in this language.`,
      confirmLabel: 'Restore Defaults',
      onConfirm: async () => {
        const next = { ...overrides };
        delete next[selectedLang];
        setOverrides(next);
        setCustomTranslations(next);
        await saveSiteConfig('content', { customTranslations: next });
        onToast(`Restored all ${selectedLang} translations to default.`);
        if (onCatalogChanged) await onCatalogChanged();
      },
    });
  };

  // Grouping helper
  const getCategoryForKey = (key: string): string => {
    if (key.startsWith('nav') || key === 'topbar' || key === 'joinNow') return 'nav';
    if (key.startsWith('hero') || key.startsWith('market') || key.startsWith('explore')) return 'hero';
    if (key.startsWith('order') || key.startsWith('myOrder')) return 'orders';
    if (key.startsWith('account') || key.startsWith('myAccount') || key.startsWith('tile')) return 'account';
    if (key.startsWith('provider') || key.startsWith('kpi')) return 'provider';
    if (key.startsWith('review') || key.startsWith('rate')) return 'reviews';
    if (key.startsWith('support') || key.startsWith('terms') || key.startsWith('privacy') || key.startsWith('refund')) return 'support';
    if (key.startsWith('auth') || key.startsWith('login') || key.startsWith('verify')) return 'auth';
    if (key.startsWith('admin')) return 'admin';
    return 'general';
  };

  const filteredKeys = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_TRANSLATION_KEYS.filter((key) => {
      if (activeCategory !== 'all' && getCategoryForKey(key) !== activeCategory) {
        return false;
      }
      if (!q) return true;
      const currentVal = overrides[selectedLang]?.[key] || DICTS[selectedLang][key] || EN[key] || '';
      const enVal = EN[key] || '';
      return (
        key.toLowerCase().includes(q) ||
        currentVal.toLowerCase().includes(q) ||
        enVal.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, activeCategory, selectedLang, overrides]);

  // Current values for live preview card
  const previewTopbar = overrides[selectedLang]?.['topbar'] || DICTS[selectedLang]['topbar'] || EN.topbar;
  const previewHero1 = overrides[selectedLang]?.['heroTitle1'] || DICTS[selectedLang]['heroTitle1'] || EN.heroTitle1;
  const previewHero2 = overrides[selectedLang]?.['heroTitle2'] || DICTS[selectedLang]['heroTitle2'] || EN.heroTitle2;
  const previewDesc = overrides[selectedLang]?.['heroDesc'] || DICTS[selectedLang]['heroDesc'] || EN.heroDesc;
  const previewBook = overrides[selectedLang]?.['book'] || DICTS[selectedLang]['book'] || EN.book;
  const previewAccept = overrides[selectedLang]?.['acceptBooking'] || DICTS[selectedLang]['acceptBooking'] || EN.acceptBooking;

  return (
    <div className="orders-list admin-list-wide">
      {/* Action Header */}
      <div className="admin-toolbar" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {(['English', 'ಕನ್ನಡ', 'हिन्दी'] as AppLanguage[]).map((lang) => (
            <button
              key={lang}
              type="button"
              className={`order-tab${selectedLang === lang ? ' is-active' : ''}`}
              onClick={() => setSelectedLang(lang)}
            >
              {lang}
              {overrides[lang] && Object.keys(overrides[lang]).length > 0 && (
                <span style={{ marginLeft: 6, background: '#2563eb', color: '#fff' }}>
                  {Object.keys(overrides[lang]).length} edited
                </span>
              )}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginLeft: 'auto' }}>
          <button
            type="button"
            className="btn btn-outline"
            style={{ borderColor: '#ef4444', color: '#dc2626' }}
            onClick={askRestoreAll}
          >
            ↺ Restore All {selectedLang} Defaults
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={saving}
            onClick={() => void handleSave()}
          >
            {saving ? 'Saving…' : '💾 Save Translations'}
          </button>
        </div>
      </div>

      {/* Live Preview Card */}
      <div
        className="order-card"
        style={{
          background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
          color: '#fff',
          border: '1px solid #334155',
          marginBottom: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1, color: '#94a3b8' }}>
            🔴 LIVE TRANSLATION PREVIEW ({selectedLang})
          </span>
          <span style={{ fontSize: 12, color: '#38bdf8' }}>Updates instantly as you type below</span>
        </div>
        <div
          style={{
            background: 'rgba(255,255,255,0.08)',
            padding: '8px 12px',
            borderRadius: 6,
            fontSize: 13,
            marginBottom: 12,
          }}
        >
          {previewTopbar}
        </div>
        <div style={{ marginBottom: 12 }}>
          <h2 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 4px', color: '#fff' }}>
            {previewHero1}{' '}
            <span style={{ color: '#38bdf8' }}>{previewHero2}</span>
          </h2>
          <p style={{ fontSize: 13, color: '#cbd5e1', margin: 0, maxWidth: 640 }}>
            {previewDesc}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary"
            style={{ fontSize: 13, padding: '8px 14px', minHeight: 44, flex: '1 1 140px' }}
          >
            {previewBook} Service
          </button>
          <button
            type="button"
            className="btn btn-outline"
            style={{ fontSize: 13, padding: '8px 14px', minHeight: 44, flex: '1 1 140px', color: '#fff', borderColor: '#64748b' }}
          >
            {previewAccept} (Partner)
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="admin-toolbar" style={{ gap: 8, flexWrap: 'wrap' }}>
        <input
          type="search"
          className="admin-search-input"
          placeholder={`Search ${selectedLang} text or key (e.g. heroTitle1, book, cancel)...`}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <select
          value={activeCategory}
          onChange={(e) => setActiveCategory(e.target.value)}
          style={{
            padding: '8px 12px',
            minHeight: 44,
            flex: '1 1 200px',
            borderRadius: 8,
            border: '1px solid #d1d5db',
            background: '#fff',
            fontSize: 14,
          }}
        >
          <option value="all">All Sections ({ALL_TRANSLATION_KEYS.length})</option>
          <option value="nav">Navigation & Topbar</option>
          <option value="hero">Hero, Categories & Market</option>
          <option value="orders">Orders & Bookings</option>
          <option value="account">Account & Profile</option>
          <option value="provider">Partner Hub & Jobs</option>
          <option value="reviews">Reviews & Ratings</option>
          <option value="support">Customer Care & Support</option>
          <option value="auth">Auth & Sign In</option>
          <option value="admin">Admin Console</option>
        </select>
      </div>

      {/* Translation Keys List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {loading && <div style={{ padding: 20, textAlign: 'center' }}>Loading translations…</div>}
        {!loading && filteredKeys.length === 0 && (
          <div className="empty-filter-card">
            <p>No translation keys found matching “{searchQuery}”.</p>
          </div>
        )}

        {filteredKeys.map((key) => {
          const defaultVal = DICTS[selectedLang][key] ?? EN[key] ?? '';
          const enRef = EN[key] ?? '';
          const customVal = overrides[selectedLang]?.[key];
          const isOverridden = customVal !== undefined && customVal !== defaultVal;

          return (
            <article
              key={key}
              className="order-card"
              style={{
                borderLeft: isOverridden ? '4px solid #2563eb' : '1px solid #e5e7eb',
                padding: '14px 16px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
                <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                  <code style={{ fontSize: 13, fontWeight: 700, color: '#1e293b', background: '#f1f5f9', padding: '2px 6px', borderRadius: 4 }}>
                    {key}
                  </code>
                  {selectedLang !== 'English' && (
                    <small style={{ display: 'block', color: '#64748b', marginTop: 4 }}>
                      EN: “{enRef}”
                    </small>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {isOverridden && (
                    <span style={{ fontSize: 11, background: '#dbeafe', color: '#1d4ed8', fontWeight: 600, padding: '2px 8px', borderRadius: 12 }}>
                      Modified
                    </span>
                  )}
                  {isOverridden && (
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ fontSize: 13, padding: '8px 12px', minHeight: 44 }}
                      onClick={() => handleResetKey(key)}
                    >
                      ↺ Default
                    </button>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <textarea
                  rows={defaultVal.length > 80 ? 3 : 2}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: 6,
                    border: isOverridden ? '1.5px solid #2563eb' : '1px solid #d1d5db',
                    fontSize: 14,
                    lineHeight: 1.4,
                    fontFamily: 'inherit',
                  }}
                  value={customVal !== undefined ? customVal : defaultVal}
                  onChange={(e) => handleTextChange(key, e.target.value)}
                  placeholder={defaultVal}
                />
                <small style={{ color: '#94a3b8' }}>
                  Default: “{defaultVal}”
                </small>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
