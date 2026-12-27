import React, { useEffect, useState } from 'react';
import {
  DEFAULT_BRANDING_CONFIG,
  getSiteConfig,
  saveSiteConfig,
  type NavItemConfig,
  type SiteBrandingConfig,
} from '../../lib/firestoreService';
import { compressImageToDataUrl } from '../../lib/imageUtil';

interface AdminBrandingTabProps {
  onToast: (msg: string) => void;
  onCatalogChanged?: () => Promise<void>;
  askDelete: (action: {
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  }) => void;
}

export function AdminBrandingTab({
  onToast,
  onCatalogChanged,
  askDelete,
}: AdminBrandingTabProps) {
  const [config, setConfig] = useState<SiteBrandingConfig>(DEFAULT_BRANDING_CONFIG);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // New menu item form state
  const [newMenuLabel, setNewMenuLabel] = useState('');
  const [newMenuPage, setNewMenuPage] = useState('home');

  useEffect(() => {
    let mounted = true;
    void (async () => {
      setLoading(true);
      try {
        const loaded = await getSiteConfig<SiteBrandingConfig>('branding', DEFAULT_BRANDING_CONFIG);
        if (mounted) setConfig(loaded);
      } catch (err) {
        console.error('Failed to load branding config:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setConfig((prev) => ({ ...prev, logoUrl: dataUrl }));
      onToast('Logo image uploaded.');
    } catch {
      onToast('Could not process image file.');
    }
  };

  const handleAddMenuItem = () => {
    const label = newMenuLabel.trim();
    if (!label) {
      onToast('Enter a menu item label.');
      return;
    }
    const newItem: NavItemConfig = {
      id: `nav-${Date.now()}`,
      label,
      pageId: newMenuPage,
    };
    setConfig((prev) => ({
      ...prev,
      navItems: [...prev.navItems, newItem],
    }));
    setNewMenuLabel('');
    onToast(`Added "${label}" to menu.`);
  };

  const askDeleteMenuItem = (item: NavItemConfig) => {
    askDelete({
      title: 'Remove Navigation Item?',
      message: `Are you sure you want to remove "${item.label}" from the main menu?`,
      confirmLabel: 'Remove Item',
      onConfirm: async () => {
        setConfig((prev) => ({
          ...prev,
          navItems: prev.navItems.filter((i) => i.id !== item.id),
        }));
        onToast(`Removed "${item.label}" from menu.`);
      },
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveSiteConfig('branding', config);
      onToast('Branding, colours, menu and contact details saved to Firestore.');
      if (onCatalogChanged) await onCatalogChanged();
    } catch (err) {
      console.error('Save branding failed:', err);
      onToast('Failed to save branding.');
    } finally {
      setSaving(false);
    }
  };

  const askRestoreDefault = () => {
    askDelete({
      title: 'Restore Default Branding?',
      message: 'Reset logo, brand colours, menu links, contact info, and footer to SahaayFix default settings?',
      confirmLabel: 'Restore Default',
      onConfirm: async () => {
        setConfig(DEFAULT_BRANDING_CONFIG);
        await saveSiteConfig('branding', DEFAULT_BRANDING_CONFIG);
        onToast('Branding restored to default.');
        if (onCatalogChanged) await onCatalogChanged();
      },
    });
  };

  return (
    <div className="orders-list admin-list-wide">
      {/* Top Action Bar */}
      <div className="admin-toolbar" style={{ justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 18 }}>🎨 Branding, Colours, Menu & Contact</h3>
          <small style={{ color: '#64748b' }}>Customise visual identity, navigation, and support details in real-time</small>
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
            {saving ? 'Saving…' : '💾 Save Branding'}
          </button>
        </div>
      </div>

      {/* Live Preview Card */}
      <div
        className="order-card"
        style={{
          background: '#f8fafc',
          border: '1.5px solid #e2e8f0',
          borderRadius: 12,
          padding: 16,
          marginBottom: 16,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.8, color: '#475569' }}>
            🔴 LIVE NAVBAR & FOOTER PREVIEW
          </span>
          <span style={{ fontSize: 11, color: '#64748b' }}>Preview reflects primary & accent colors</span>
        </div>

        {/* Simulated Topbar */}
        <div
          style={{
            background: config.primaryColor,
            color: '#fff',
            padding: '6px 12px',
            borderRadius: '6px 6px 0 0',
            fontSize: 12,
            textAlign: 'center',
            fontWeight: 500,
          }}
        >
          {config.topbarAnnouncement || 'Topbar announcement'}
        </div>

        {/* Simulated Header */}
        <div
          style={{
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderTop: 'none',
            padding: '10px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {config.logoUrl ? (
              <img
                src={config.logoUrl}
                alt={config.brandName}
                style={{ width: 34, height: 34, objectFit: 'contain', borderRadius: 6 }}
              />
            ) : (
              <span
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  background: config.primaryColor,
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 800,
                  fontSize: 18,
                }}
              >
                {config.logoMark || 'S'}
              </span>
            )}
            <strong style={{ fontSize: 18, color: '#0f172a' }}>{config.brandName}</strong>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {config.navItems.map((item, idx) => (
              <span
                key={item.id}
                style={{
                  fontSize: 13,
                  fontWeight: idx === 0 ? 700 : 500,
                  color: idx === 0 ? config.primaryColor : '#475569',
                  borderBottom: idx === 0 ? `2px solid ${config.primaryColor}` : 'none',
                  padding: '2px 4px',
                }}
              >
                {item.label}
              </span>
            ))}
          </div>

          <button
            type="button"
            className="btn btn-primary"
            style={{
              background: config.accentColor,
              borderColor: config.accentColor,
              color: '#fff',
              fontSize: 12,
              padding: '5px 12px',
            }}
          >
            Sample Button
          </button>
        </div>

        {/* Simulated Footer */}
        <div
          style={{
            background: '#0f172a',
            color: '#94a3b8',
            borderRadius: '0 0 6px 6px',
            padding: '12px 16px',
            fontSize: 12,
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ maxWidth: 360 }}>
            <strong style={{ color: '#fff', display: 'block', marginBottom: 2 }}>{config.brandName}</strong>
            <p style={{ margin: 0, fontSize: 11, lineHeight: 1.4 }}>{config.footerDesc}</p>
          </div>
          <div>
            <div>☎️ {config.contactPhone}</div>
            <div>✉️ {config.contactEmail}</div>
            <div>📍 {config.contactAddress}</div>
            <div>⏰ {config.businessHours}</div>
          </div>
        </div>
      </div>

      {loading && <div style={{ padding: 20, textAlign: 'center' }}>Loading branding…</div>}

      {/* Editor Sections */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))', gap: 16 }}>
        {/* Brand & Logo Card */}
        <article className="order-card" style={{ padding: 16 }}>
          <h4 style={{ margin: '0 0 14px', fontSize: 16 }}>Brand & Logo</h4>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                Brand Name
              </label>
              <input
                type="text"
                className="admin-search-input"
                style={{ width: '100%' }}
                value={config.brandName}
                onChange={(e) => setConfig((p) => ({ ...p, brandName: e.target.value }))}
                placeholder="e.g. SahaayFix"
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                Logo Mark (Single letter or initials)
              </label>
              <input
                type="text"
                maxLength={4}
                className="admin-search-input"
                style={{ width: '100%' }}
                value={config.logoMark}
                onChange={(e) => setConfig((p) => ({ ...p, logoMark: e.target.value }))}
                placeholder="S"
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                Logo Image URL (or upload below)
              </label>
              <input
                type="url"
                className="admin-search-input"
                style={{ width: '100%', marginBottom: 6 }}
                value={config.logoUrl || ''}
                onChange={(e) => setConfig((p) => ({ ...p, logoUrl: e.target.value }))}
                placeholder="https://example.com/logo.png"
              />
              <input
                type="file"
                accept="image/*"
                onChange={(e) => void handleLogoUpload(e)}
                style={{ fontSize: 12 }}
              />
              {config.logoUrl && (
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ fontSize: 13, padding: '8px 12px', marginTop: 6, minHeight: 44 }}
                  onClick={() => setConfig((p) => ({ ...p, logoUrl: '' }))}
                >
                  Clear Custom Logo
                </button>
              )}
            </div>
          </div>
        </article>

        {/* Colors Card */}
        <article className="order-card" style={{ padding: 16 }}>
          <h4 style={{ margin: '0 0 14px', fontSize: 16 }}>Colours & Appearance</h4>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                Primary Theme Colour
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="color"
                  value={config.primaryColor}
                  onChange={(e) => setConfig((p) => ({ ...p, primaryColor: e.target.value }))}
                  style={{ width: 44, height: 44, border: 'none', borderRadius: 6, cursor: 'pointer' }}
                />
                <input
                  type="text"
                  className="admin-search-input"
                  style={{ width: 120, minHeight: 44, fontFamily: 'monospace' }}
                  value={config.primaryColor}
                  onChange={(e) => setConfig((p) => ({ ...p, primaryColor: e.target.value }))}
                />
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                {['#2563eb', '#059669', '#7c3aed', '#dc2626', '#0f172a'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    style={{ width: 44, height: 44, borderRadius: '50%', background: c, border: '1px solid #cbd5e1', cursor: 'pointer' }}
                    onClick={() => setConfig((p) => ({ ...p, primaryColor: c }))}
                    title={c}
                  />
                ))}
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                Accent Colour (Buttons, Highlights)
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="color"
                  value={config.accentColor}
                  onChange={(e) => setConfig((p) => ({ ...p, accentColor: e.target.value }))}
                  style={{ width: 44, height: 44, border: 'none', borderRadius: 6, cursor: 'pointer' }}
                />
                <input
                  type="text"
                  className="admin-search-input"
                  style={{ width: 120, minHeight: 44, fontFamily: 'monospace' }}
                  value={config.accentColor}
                  onChange={(e) => setConfig((p) => ({ ...p, accentColor: e.target.value }))}
                />
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                {['#f59e0b', '#10b981', '#f43f5e', '#0ea5e9', '#8b5cf6'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    style={{ width: 44, height: 44, borderRadius: '50%', background: c, border: '1px solid #cbd5e1', cursor: 'pointer' }}
                    onClick={() => setConfig((p) => ({ ...p, accentColor: c }))}
                    title={c}
                  />
                ))}
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                Topbar Announcement Notice
              </label>
              <input
                type="text"
                className="admin-search-input"
                style={{ width: '100%' }}
                value={config.topbarAnnouncement}
                onChange={(e) => setConfig((p) => ({ ...p, topbarAnnouncement: e.target.value }))}
                placeholder="✨ Your neighbourhood marketplace..."
              />
            </div>
          </div>
        </article>

        {/* Contact Details Card */}
        <article className="order-card" style={{ padding: 16 }}>
          <h4 style={{ margin: '0 0 14px', fontSize: 16 }}>Contact & Customer Care Details</h4>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                Customer Care Phone
              </label>
              <input
                type="text"
                className="admin-search-input"
                style={{ width: '100%' }}
                value={config.contactPhone}
                onChange={(e) => setConfig((p) => ({ ...p, contactPhone: e.target.value }))}
                placeholder="+91 98765 43210"
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                Customer Care Email
              </label>
              <input
                type="email"
                className="admin-search-input"
                style={{ width: '100%' }}
                value={config.contactEmail}
                onChange={(e) => setConfig((p) => ({ ...p, contactEmail: e.target.value }))}
                placeholder="care@sahaayfix.in"
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                Office / Operating Address
              </label>
              <input
                type="text"
                className="admin-search-input"
                style={{ width: '100%' }}
                value={config.contactAddress}
                onChange={(e) => setConfig((p) => ({ ...p, contactAddress: e.target.value }))}
                placeholder="Station Road, Gokak, Karnataka 591307"
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                Operating / Business Hours
              </label>
              <input
                type="text"
                className="admin-search-input"
                style={{ width: '100%' }}
                value={config.businessHours}
                onChange={(e) => setConfig((p) => ({ ...p, businessHours: e.target.value }))}
                placeholder="Monday – Sunday: 7:00 AM – 9:00 PM"
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                Footer Description
              </label>
              <textarea
                rows={2}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: 6,
                  border: '1px solid #d1d5db',
                  fontSize: 13,
                  fontFamily: 'inherit',
                }}
                value={config.footerDesc}
                onChange={(e) => setConfig((p) => ({ ...p, footerDesc: e.target.value }))}
              />
            </div>
          </div>
        </article>

        {/* Menu Items Card */}
        <article className="order-card" style={{ padding: 16 }}>
          <h4 style={{ margin: '0 0 14px', fontSize: 16 }}>Header Navigation Menu Links</h4>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
            {config.navItems.map((item) => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                  padding: '8px 10px',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: 6,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <strong style={{ fontSize: 14 }}>{item.label}</strong>
                  <span style={{ fontSize: 12, color: '#64748b', marginLeft: 8 }}>
                    → #{item.pageId}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ borderColor: '#ef4444', color: '#dc2626', fontSize: 13, padding: '8px 12px', minHeight: 44 }}
                  onClick={() => askDeleteMenuItem(item)}
                >
                  Delete
                </button>
              </div>
            ))}
          </div>

          {/* Add Menu Item */}
          <div style={{ background: '#f1f5f9', padding: 12, borderRadius: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 6 }}>
              Add Menu Link
            </span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="text"
                placeholder="Link Label (e.g. Rentals)"
                value={newMenuLabel}
                onChange={(e) => setNewMenuLabel(e.target.value)}
                style={{ flex: '1 1 140px', minWidth: 0, minHeight: 44, padding: '8px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 14 }}
              />
              <select
                value={newMenuPage}
                onChange={(e) => setNewMenuPage(e.target.value)}
                style={{ flex: '1 1 120px', minHeight: 44, padding: '8px 10px', borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff', fontSize: 14 }}
              >
                <option value="home">home</option>
                <option value="home-services">home-services</option>
                <option value="agriculture">agriculture</option>
                <option value="construction">construction</option>
                <option value="vehicles">vehicles</option>
                <option value="orders">orders</option>
                <option value="profile">profile</option>
                <option value="support">support</option>
              </select>
              <button
                type="button"
                className="btn btn-primary"
                style={{ fontSize: 13, padding: '8px 14px', minHeight: 44 }}
                onClick={handleAddMenuItem}
              >
                + Add Link
              </button>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
