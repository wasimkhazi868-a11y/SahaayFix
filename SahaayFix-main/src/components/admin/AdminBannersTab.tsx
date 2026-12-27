import React, { useEffect, useState } from 'react';
import {
  DEFAULT_BANNERS_CONFIG,
  getSiteConfig,
  saveSiteConfig,
  type HeroSlideConfig,
  type PromoOfferConfig,
  type SiteBannersConfig,
} from '../../lib/firestoreService';
import { compressImageToDataUrl } from '../../lib/imageUtil';

interface AdminBannersTabProps {
  onToast: (msg: string) => void;
  onCatalogChanged?: () => Promise<void>;
  askDelete: (action: {
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  }) => void;
}

export function AdminBannersTab({
  onToast,
  onCatalogChanged,
  askDelete,
}: AdminBannersTabProps) {
  const [config, setConfig] = useState<SiteBannersConfig>(DEFAULT_BANNERS_CONFIG);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeSlidePreviewIdx, setActiveSlidePreviewIdx] = useState(0);

  // New slide form modal state
  const [editingSlide, setEditingSlide] = useState<HeroSlideConfig | null>(null);
  const [isNewSlide, setIsNewSlide] = useState(false);

  // New offer form state
  const [newOffer, setNewOffer] = useState<PromoOfferConfig>({
    id: '',
    badge: 'SPECIAL',
    title: '',
    desc: '',
    actionText: 'View Deal',
    active: true,
  });
  const [addingOffer, setAddingOffer] = useState(false);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      setLoading(true);
      try {
        const loaded = await getSiteConfig<SiteBannersConfig>('banners', DEFAULT_BANNERS_CONFIG);
        if (mounted) setConfig(loaded);
      } catch (err) {
        console.error('Failed to load banners config:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleSlideImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, isThumb = false) => {
    const file = e.target.files?.[0];
    if (!file || !editingSlide) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setEditingSlide((prev) =>
        prev
          ? {
              ...prev,
              [isThumb ? 'thumbPhoto' : 'slidePhoto']: dataUrl,
            }
          : null
      );
      onToast(`${isThumb ? 'Thumbnail' : 'Slide photo'} uploaded.`);
    } catch {
      onToast('Could not process image.');
    }
  };

  const handleSaveSlideForm = () => {
    if (!editingSlide) return;
    if (!editingSlide.title1.trim() || !editingSlide.slidePhoto.trim()) {
      onToast('Please provide a title and photo for the slide.');
      return;
    }
    setConfig((prev) => {
      const slides = [...prev.heroSlides];
      if (isNewSlide) {
        slides.push(editingSlide);
      } else {
        const idx = slides.findIndex((s) => s.id === editingSlide.id);
        if (idx >= 0) slides[idx] = editingSlide;
      }
      return { ...prev, heroSlides: slides };
    });
    setEditingSlide(null);
    onToast(isNewSlide ? 'Slide added.' : 'Slide updated.');
  };

  const askDeleteSlide = (slide: HeroSlideConfig) => {
    askDelete({
      title: 'Delete Hero Slide?',
      message: `Are you sure you want to delete the slide "${slide.title1} ${slide.title2}"?`,
      confirmLabel: 'Delete Slide',
      onConfirm: async () => {
        setConfig((prev) => ({
          ...prev,
          heroSlides: prev.heroSlides.filter((s) => s.id !== slide.id),
        }));
        onToast('Slide deleted.');
      },
    });
  };

  const handleAddOffer = () => {
    if (!newOffer.title.trim() || !newOffer.desc.trim()) {
      onToast('Enter offer title and description.');
      return;
    }
    const created: PromoOfferConfig = {
      ...newOffer,
      id: `offer-${Date.now()}`,
    };
    setConfig((prev) => ({
      ...prev,
      offers: [...prev.offers, created],
    }));
    setNewOffer({
      id: '',
      badge: 'SPECIAL',
      title: '',
      desc: '',
      actionText: 'View Deal',
      active: true,
    });
    setAddingOffer(false);
    onToast('Promotional offer added.');
  };

  const askDeleteOffer = (offer: PromoOfferConfig) => {
    askDelete({
      title: 'Delete Offer?',
      message: `Delete promotional offer "${offer.title}"?`,
      confirmLabel: 'Delete Offer',
      onConfirm: async () => {
        setConfig((prev) => ({
          ...prev,
          offers: prev.offers.filter((o) => o.id !== offer.id),
        }));
        onToast('Offer deleted.');
      },
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveSiteConfig('banners', config);
      onToast('Banners, photos, announcements and offers saved to Firestore.');
      if (onCatalogChanged) await onCatalogChanged();
    } catch (err) {
      console.error('Save banners failed:', err);
      onToast('Failed to save banners.');
    } finally {
      setSaving(false);
    }
  };

  const askRestoreDefault = () => {
    askDelete({
      title: 'Restore Default Banners & Offers?',
      message: 'Reset all hero slides, photos, announcement notices and promotional offers back to SahaayFix default images and text?',
      confirmLabel: 'Restore Default',
      onConfirm: async () => {
        setConfig(DEFAULT_BANNERS_CONFIG);
        await saveSiteConfig('banners', DEFAULT_BANNERS_CONFIG);
        onToast('Banners restored to default.');
        if (onCatalogChanged) await onCatalogChanged();
      },
    });
  };

  const currentPreviewSlide =
    config.heroSlides[activeSlidePreviewIdx] || config.heroSlides[0] || DEFAULT_BANNERS_CONFIG.heroSlides[0];

  return (
    <div className="orders-list admin-list-wide">
      {/* Top Action Bar */}
      <div className="admin-toolbar" style={{ justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 18 }}>🖼️ Banners, Photos, Offers & Announcements</h3>
          <small style={{ color: '#64748b' }}>Manage homepage cinematic slides, urgent callouts, and promotions</small>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="btn btn-outline"
            style={{ borderColor: '#ef4444', color: '#dc2626' }}
            onClick={askRestoreDefault}
          >
            ↺ Restore Defaults
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={saving}
            onClick={() => void handleSave()}
          >
            {saving ? 'Saving…' : '💾 Save Banners & Offers'}
          </button>
        </div>
      </div>

      {/* Live Preview Card */}
      <div
        className="order-card"
        style={{
          background: '#090d16',
          borderRadius: 12,
          padding: 18,
          color: '#fff',
          marginBottom: 16,
          position: 'relative',
          overflow: 'hidden',
          minHeight: 220,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1, color: '#94a3b8' }}>
            🔴 LIVE HERO CAROUSEL PREVIEW (Slide {activeSlidePreviewIdx + 1} of {config.heroSlides.length})
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            {config.heroSlides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveSlidePreviewIdx(idx)}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  fontSize: 11,
                  background: activeSlidePreviewIdx === idx ? '#38bdf8' : '#334155',
                  color: activeSlidePreviewIdx === idx ? '#0f172a' : '#fff',
                  border: 'none',
                  cursor: 'pointer',
                  fontWeight: 700,
                }}
              >
                {idx + 1}
              </button>
            ))}
          </div>
        </div>

        {/* Slide Preview Content */}
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center' }}>
          <div
            style={{
              width: 140,
              height: 100,
              borderRadius: 8,
              background: `url('${currentPreviewSlide.slidePhoto}') center/cover no-repeat`,
              border: '2px solid rgba(255,255,255,0.2)',
              flexShrink: 0,
            }}
          />
          <div style={{ flex: 1, minWidth: 'min(260px, 100%)' }}>
            <span style={{ fontSize: 11, color: '#38bdf8', fontWeight: 700, letterSpacing: 0.8 }}>
              {currentPreviewSlide.railLabel.toUpperCase()}
            </span>
            <h2 style={{ fontSize: 24, fontWeight: 900, margin: '2px 0 6px', color: '#fff', lineHeight: 1.1 }}>
              {currentPreviewSlide.title1} <span style={{ color: '#38bdf8' }}>{currentPreviewSlide.title2}</span>
            </h2>
            <p style={{ margin: 0, fontSize: 13, color: '#cbd5e1', maxWidth: 520, lineHeight: 1.4 }}>
              {currentPreviewSlide.description}
            </p>
          </div>
        </div>

        {/* Urgent Request Preview */}
        {config.promoNotice?.active && (
          <div
            style={{
              marginTop: 14,
              padding: '10px 14px',
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.15)',
              borderRadius: 8,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <strong style={{ fontSize: 13, color: '#fbbf24' }}>⚡ {config.promoNotice.title}</strong>
              <span style={{ fontSize: 12, color: '#e2e8f0', marginLeft: 8 }}>
                {config.promoNotice.description}
              </span>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              style={{ fontSize: 13, padding: '8px 14px', minHeight: 44 }}
            >
              {config.promoNotice.buttonText}
            </button>
          </div>
        )}
      </div>

      {loading && <div style={{ padding: 20, textAlign: 'center' }}>Loading banners…</div>}

      {/* Urgent Request Banner Editor */}
      <article className="order-card" style={{ padding: 16, marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <h4 style={{ margin: 0, fontSize: 16 }}>⚡ Urgent Help Callout Banner</h4>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer', minHeight: 44 }}>
            <input
              type="checkbox"
              checked={config.promoNotice?.active ?? true}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  promoNotice: { ...p.promoNotice, active: e.target.checked },
                }))
              }
            />
            Show on Homepage
          </label>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))', gap: 12 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
              Banner Title
            </label>
            <input
              type="text"
              className="admin-search-input"
              style={{ width: '100%' }}
              value={config.promoNotice?.title || ''}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  promoNotice: { ...p.promoNotice, title: e.target.value },
                }))
              }
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
              Button Action Text
            </label>
            <input
              type="text"
              className="admin-search-input"
              style={{ width: '100%' }}
              value={config.promoNotice?.buttonText || ''}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  promoNotice: { ...p.promoNotice, buttonText: e.target.value },
                }))
              }
            />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
              Description
            </label>
            <input
              type="text"
              className="admin-search-input"
              style={{ width: '100%' }}
              value={config.promoNotice?.description || ''}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  promoNotice: { ...p.promoNotice, description: e.target.value },
                }))
              }
            />
          </div>
        </div>
      </article>

      {/* Hero Slides Manager */}
      <article className="order-card" style={{ padding: 16, marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div style={{ minWidth: 0 }}>
            <h4 style={{ margin: 0, fontSize: 16 }}>Hero Carousel Slides ({config.heroSlides.length})</h4>
            <small style={{ color: '#64748b' }}>Slides automatically cycle every 6.5 seconds on the homepage</small>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            style={{ fontSize: 13, minHeight: 44 }}
            onClick={() => {
              setIsNewSlide(true);
              setEditingSlide({
                id: `slide-${Date.now()}`,
                slidePhoto: '',
                thumbPhoto: '',
                thumbAlt: '',
                railLabel: 'New Service',
                title1: 'HEADER ONE.',
                title2: 'HEADER TWO.',
                description: 'Short description of this service offering.',
                categorySlug: 'electrician',
              });
            }}
          >
            + Add New Slide
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {config.heroSlides.map((slide, idx) => (
            <div
              key={slide.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '10px 14px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 8,
                flexWrap: 'wrap',
              }}
            >
              <div
                style={{
                  width: 50,
                  height: 38,
                  borderRadius: 6,
                  background: `url('${slide.thumbPhoto || slide.slidePhoto}') center/cover no-repeat`,
                  border: '1px solid #cbd5e1',
                  flexShrink: 0,
                }}
              />
              <div style={{ flex: 1, minWidth: 'min(200px, 100%)' }}>
                <strong style={{ fontSize: 14 }}>
                  {idx + 1}. {slide.title1} {slide.title2}
                </strong>
                <div style={{ fontSize: 12, color: '#64748b' }}>
                  Rail: {slide.railLabel} · Category: {slide.categorySlug || 'none'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ fontSize: 13, padding: '8px 12px', minHeight: 44 }}
                  onClick={() => {
                    setIsNewSlide(false);
                    setEditingSlide({ ...slide });
                  }}
                >
                  ✏️ Edit
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ borderColor: '#ef4444', color: '#dc2626', fontSize: 13, padding: '8px 12px', minHeight: 44 }}
                  onClick={() => askDeleteSlide(slide)}
                >
                  🗑️ Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </article>

      {/* Slide Edit Modal */}
      {editingSlide && (
        <div className="modal-backdrop show" role="dialog" aria-modal="true">
          <div className="modal" style={{ maxWidth: 540 }}>
            <h3 style={{ marginTop: 0 }}>{isNewSlide ? 'Add Hero Slide' : 'Edit Hero Slide'}</h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 2 }}>
                  Title Part 1
                </label>
                <input
                  type="text"
                  className="admin-search-input"
                  style={{ width: '100%' }}
                  value={editingSlide.title1}
                  onChange={(e) => setEditingSlide((p) => p ? { ...p, title1: e.target.value } : null)}
                  placeholder="e.g. LOCAL HELP."
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 2 }}>
                  Title Part 2 (Highlighted)
                </label>
                <input
                  type="text"
                  className="admin-search-input"
                  style={{ width: '100%' }}
                  value={editingSlide.title2}
                  onChange={(e) => setEditingSlide((p) => p ? { ...p, title2: e.target.value } : null)}
                  placeholder="e.g. RIGHT AROUND YOU."
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 2 }}>
                  Description
                </label>
                <textarea
                  rows={2}
                  style={{ width: '100%', padding: '6px 8px', borderRadius: 6, border: '1px solid #cbd5e1' }}
                  value={editingSlide.description}
                  onChange={(e) => setEditingSlide((p) => p ? { ...p, description: e.target.value } : null)}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))', gap: 10 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 2 }}>
                    Rail Label (Tab text)
                  </label>
                  <input
                    type="text"
                    className="admin-search-input"
                    style={{ width: '100%' }}
                    value={editingSlide.railLabel}
                    onChange={(e) => setEditingSlide((p) => p ? { ...p, railLabel: e.target.value } : null)}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 2 }}>
                    Category Slug Link
                  </label>
                  <input
                    type="text"
                    className="admin-search-input"
                    style={{ width: '100%' }}
                    value={editingSlide.categorySlug || ''}
                    onChange={(e) => setEditingSlide((p) => p ? { ...p, categorySlug: e.target.value } : null)}
                    placeholder="e.g. tractor, electrician"
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 2 }}>
                  Slide Background Photo URL (or upload)
                </label>
                <input
                  type="text"
                  className="admin-search-input"
                  style={{ width: '100%', marginBottom: 4 }}
                  value={editingSlide.slidePhoto}
                  onChange={(e) => setEditingSlide((p) => p ? { ...p, slidePhoto: e.target.value } : null)}
                />
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleSlideImageUpload(e, false)}
                  style={{ fontSize: 12 }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 2 }}>
                  Thumbnail Photo URL (or upload)
                </label>
                <input
                  type="text"
                  className="admin-search-input"
                  style={{ width: '100%', marginBottom: 4 }}
                  value={editingSlide.thumbPhoto}
                  onChange={(e) => setEditingSlide((p) => p ? { ...p, thumbPhoto: e.target.value } : null)}
                />
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleSlideImageUpload(e, true)}
                  style={{ fontSize: 12 }}
                />
              </div>
            </div>

            <div className="modal-actions" style={{ marginTop: 16 }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setEditingSlide(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSaveSlideForm}
              >
                {isNewSlide ? 'Add Slide' : 'Update Slide'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Promotional Offers Manager */}
      <article className="order-card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div style={{ minWidth: 0 }}>
            <h4 style={{ margin: 0, fontSize: 16 }}>Promotional Offers & Announcements ({config.offers.length})</h4>
            <small style={{ color: '#64748b' }}>Custom promo badges and special deal banners</small>
          </div>
          <button
            type="button"
            className="btn btn-outline"
            style={{ fontSize: 13, minHeight: 44 }}
            onClick={() => setAddingOffer((v) => !v)}
          >
            {addingOffer ? 'Cancel' : '+ Add Promo Offer'}
          </button>
        </div>

        {addingOffer && (
          <div style={{ background: '#f8fafc', padding: 14, borderRadius: 8, marginBottom: 14, border: '1px solid #cbd5e1' }}>
            <span style={{ fontSize: 13, fontWeight: 700, display: 'block', marginBottom: 8 }}>New Promotional Offer</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: 8 }}>
              <input
                type="text"
                placeholder="Badge (e.g. 20% OFF)"
                value={newOffer.badge}
                onChange={(e) => setNewOffer((p) => ({ ...p, badge: e.target.value }))}
                style={{ padding: '8px 10px', minHeight: 44, fontSize: 14, borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
              <input
                type="text"
                placeholder="Title"
                value={newOffer.title}
                onChange={(e) => setNewOffer((p) => ({ ...p, title: e.target.value }))}
                style={{ padding: '8px 10px', minHeight: 44, fontSize: 14, borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
              <input
                type="text"
                placeholder="Description"
                value={newOffer.desc}
                onChange={(e) => setNewOffer((p) => ({ ...p, desc: e.target.value }))}
                style={{ padding: '8px 10px', minHeight: 44, fontSize: 14, borderRadius: 6, border: '1px solid #cbd5e1', gridColumn: '1 / -1' }}
              />
              <input
                type="text"
                placeholder="Button text (e.g. Claim Now)"
                value={newOffer.actionText}
                onChange={(e) => setNewOffer((p) => ({ ...p, actionText: e.target.value }))}
                style={{ padding: '8px 10px', minHeight: 44, fontSize: 14, borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
              <button
                type="button"
                className="btn btn-primary"
                style={{ fontSize: 13, minHeight: 44 }}
                onClick={handleAddOffer}
              >
                Save New Offer
              </button>
            </div>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))', gap: 10 }}>
          {config.offers.map((offer) => (
            <div
              key={offer.id}
              style={{
                padding: '12px 14px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 8,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <div>
                <span style={{ fontSize: 11, fontWeight: 700, background: '#fef3c7', color: '#b45309', padding: '2px 6px', borderRadius: 4 }}>
                  {offer.badge}
                </span>
                <strong style={{ display: 'block', fontSize: 14, marginTop: 4 }}>{offer.title}</strong>
                <p style={{ margin: '2px 0 0', fontSize: 12, color: '#64748b' }}>{offer.desc}</p>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
                <span style={{ fontSize: 12, color: '#2563eb', fontWeight: 600 }}>{offer.actionText} →</span>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ borderColor: '#ef4444', color: '#dc2626', fontSize: 13, padding: '8px 12px', minHeight: 44 }}
                  onClick={() => askDeleteOffer(offer)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </article>
    </div>
  );
}
