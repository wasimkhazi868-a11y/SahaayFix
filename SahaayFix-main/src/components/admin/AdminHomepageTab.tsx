import React, { useEffect, useState } from 'react';
import {
  DEFAULT_HOME_SECTIONS_CONFIG,
  getSiteConfig,
  saveSiteConfig,
  type HomeSectionItem,
  type SiteHomeSectionsConfig,
} from '../../lib/firestoreService';

interface AdminHomepageTabProps {
  onToast: (msg: string) => void;
  onCatalogChanged?: () => Promise<void>;
  askDelete: (action: {
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  }) => void;
}

export function AdminHomepageTab({
  onToast,
  onCatalogChanged,
  askDelete,
}: AdminHomepageTabProps) {
  const [config, setConfig] = useState<SiteHomeSectionsConfig>(DEFAULT_HOME_SECTIONS_CONFIG);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      setLoading(true);
      try {
        const loaded = await getSiteConfig<SiteHomeSectionsConfig>(
          'homeSections',
          DEFAULT_HOME_SECTIONS_CONFIG
        );
        if (mounted) setConfig(loaded);
      } catch (err) {
        console.error('Failed to load homeSections config:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const moveSection = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= config.sections.length) return;

    setConfig((prev) => {
      const next = [...prev.sections];
      const [item] = next.splice(index, 1);
      next.splice(targetIndex, 0, item);
      return {
        ...prev,
        sections: next.map((s, idx) => ({ ...s, order: idx + 1 })),
      };
    });
  };

  const toggleVisibility = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      sections: prev.sections.map((s) => (s.id === id ? { ...s, visible: !s.visible } : s)),
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveSiteConfig('homeSections', config);
      onToast('Homepage section order and visibility saved to Firestore.');
      if (onCatalogChanged) await onCatalogChanged();
    } catch (err) {
      console.error('Save homeSections failed:', err);
      onToast('Failed to save homepage layout.');
    } finally {
      setSaving(false);
    }
  };

  const askRestoreDefault = () => {
    askDelete({
      title: 'Restore Default Homepage Layout?',
      message: 'Reset homepage section order and visibility to SahaayFix default sequence?',
      confirmLabel: 'Restore Default',
      onConfirm: async () => {
        setConfig(DEFAULT_HOME_SECTIONS_CONFIG);
        await saveSiteConfig('homeSections', DEFAULT_HOME_SECTIONS_CONFIG);
        onToast('Homepage layout restored to default.');
        if (onCatalogChanged) await onCatalogChanged();
      },
    });
  };

  return (
    <div className="orders-list admin-list-wide">
      {/* Top Action Bar */}
      <div className="admin-toolbar" style={{ justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 18 }}>📐 Homepage Sections & Layout Order</h3>
          <small style={{ color: '#64748b' }}>
            Show or hide homepage modules and change their display order with one click
          </small>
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
            {saving ? 'Saving…' : '💾 Save Layout Order'}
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
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.8, color: '#475569' }}>
            🔴 LIVE SECTION ORDER FLOW
          </span>
          <span style={{ fontSize: 11, color: '#64748b' }}>Top-to-bottom layout on the live site</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {config.sections.map((section, idx) => {
            const isVisible = section.visible;
            return (
              <div
                key={section.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '8px 12px',
                  background: isVisible ? '#ffffff' : '#f1f5f9',
                  border: isVisible ? '1px solid #cbd5e1' : '1px dashed #cbd5e1',
                  borderRadius: 6,
                  opacity: isVisible ? 1 : 0.5,
                }}
              >
                <span
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    background: isVisible ? '#2563eb' : '#94a3b8',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  {idx + 1}
                </span>
                <strong style={{ fontSize: 13, color: isVisible ? '#0f172a' : '#64748b' }}>
                  {section.name}
                </strong>
                <span style={{ marginLeft: 'auto', fontSize: 11, fontWeight: 600, color: isVisible ? '#059669' : '#dc2626' }}>
                  {isVisible ? '✓ Visible' : '✗ Hidden'}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {loading && <div style={{ padding: 20, textAlign: 'center' }}>Loading homepage sections…</div>}

      {/* Sections Manager List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {config.sections.map((section, idx) => (
          <article
            key={section.id}
            className="order-card"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              padding: '14px 18px',
              background: section.visible ? '#fff' : '#f8fafc',
              borderLeft: section.visible ? '4px solid #2563eb' : '4px solid #94a3b8',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 'min(260px, 100%)' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={idx === 0}
                  style={{ padding: '6px 10px', fontSize: 13, minWidth: 44, minHeight: 44 }}
                  onClick={() => moveSection(idx, 'up')}
                  title="Move Up"
                >
                  ▲
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={idx === config.sections.length - 1}
                  style={{ padding: '6px 10px', fontSize: 13, minWidth: 44, minHeight: 44 }}
                  onClick={() => moveSection(idx, 'down')}
                  title="Move Down"
                >
                  ▼
                </button>
              </div>

              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 11, background: '#e2e8f0', padding: '1px 6px', borderRadius: 4, fontWeight: 700 }}>
                    #{idx + 1}
                  </span>
                  <strong style={{ fontSize: 15, color: '#0f172a' }}>{section.name}</strong>
                </div>
                <small style={{ color: '#64748b', display: 'block', marginTop: 2 }}>
                  {section.description}
                </small>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={section.visible}
                  onChange={() => toggleVisibility(section.id)}
                  style={{ width: 18, height: 18, cursor: 'pointer' }}
                />
                {section.visible ? 'Visible' : 'Hidden'}
              </label>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
