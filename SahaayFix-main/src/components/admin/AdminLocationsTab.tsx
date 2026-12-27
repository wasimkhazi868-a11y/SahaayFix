import React, { useEffect, useState } from 'react';
import {
  DEFAULT_LOCATIONS_PRICING_CONFIG,
  getSiteConfig,
  saveSiteConfig,
  type PriceUnitItem,
  type ServiceHubItem,
  type SiteLocationsPricingConfig,
} from '../../lib/firestoreService';

interface AdminLocationsTabProps {
  onToast: (msg: string) => void;
  onCatalogChanged?: () => Promise<void>;
  askDelete: (action: {
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  }) => void;
}

export function AdminLocationsTab({
  onToast,
  onCatalogChanged,
  askDelete,
}: AdminLocationsTabProps) {
  const [config, setConfig] = useState<SiteLocationsPricingConfig>(DEFAULT_LOCATIONS_PRICING_CONFIG);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // New Hub form state
  const [newHub, setNewHub] = useState<Omit<ServiceHubItem, 'id'>>({
    name: '',
    city: '',
    state: 'Karnataka',
    pincode: '',
    lat: 16.1667,
    lng: 74.8333,
    active: true,
  });
  const [addingHub, setAddingHub] = useState(false);

  // New Price Unit form state
  const [newUnit, setNewUnit] = useState<Omit<PriceUnitItem, 'id'>>({
    unit: '',
    label: '',
    description: '',
    active: true,
  });
  const [addingUnit, setAddingUnit] = useState(false);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      setLoading(true);
      try {
        const loaded = await getSiteConfig<SiteLocationsPricingConfig>(
          'locationsAndPricing',
          DEFAULT_LOCATIONS_PRICING_CONFIG
        );
        if (mounted) setConfig(loaded);
      } catch (err) {
        console.error('Failed to load locations & pricing:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleAddHub = () => {
    if (!newHub.name.trim() || !newHub.city.trim() || !newHub.pincode.trim()) {
      onToast('Enter hub name, city, and 6-digit PIN code.');
      return;
    }
    const created: ServiceHubItem = {
      ...newHub,
      id: `hub-${Date.now()}`,
    };
    setConfig((prev) => ({
      ...prev,
      serviceHubs: [...prev.serviceHubs, created],
    }));
    setNewHub({
      name: '',
      city: '',
      state: 'Karnataka',
      pincode: '',
      lat: 16.1667,
      lng: 74.8333,
      active: true,
    });
    setAddingHub(false);
    onToast(`Added service hub "${created.name}".`);
  };

  const askDeleteHub = (hub: ServiceHubItem) => {
    askDelete({
      title: 'Delete Service Hub?',
      message: `Delete service location hub "${hub.name}" (${hub.city})? Providers and customers will no longer have this quick preset.`,
      confirmLabel: 'Delete Hub',
      onConfirm: async () => {
        setConfig((prev) => ({
          ...prev,
          serviceHubs: prev.serviceHubs.filter((h) => h.id !== hub.id),
        }));
        onToast(`Deleted hub "${hub.name}".`);
      },
    });
  };

  const handleAddUnit = () => {
    if (!newUnit.unit.trim() || !newUnit.label.trim()) {
      onToast('Enter unit string (e.g. /session) and label.');
      return;
    }
    const formattedUnit = newUnit.unit.startsWith('/') ? newUnit.unit : `/${newUnit.unit}`;
    const created: PriceUnitItem = {
      ...newUnit,
      unit: formattedUnit,
      id: `unit-${Date.now()}`,
    };
    setConfig((prev) => ({
      ...prev,
      priceUnits: [...prev.priceUnits, created],
    }));
    setNewUnit({
      unit: '',
      label: '',
      description: '',
      active: true,
    });
    setAddingUnit(false);
    onToast(`Added price unit "${created.unit}".`);
  };

  const askDeleteUnit = (item: PriceUnitItem) => {
    askDelete({
      title: 'Delete Price Unit?',
      message: `Delete price unit "${item.unit}" (${item.label})? Categories or listings using this unit should be updated.`,
      confirmLabel: 'Delete Unit',
      onConfirm: async () => {
        setConfig((prev) => ({
          ...prev,
          priceUnits: prev.priceUnits.filter((u) => u.id !== item.id),
        }));
        onToast(`Deleted price unit "${item.unit}".`);
      },
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveSiteConfig('locationsAndPricing', config);
      onToast('Locations, service hubs and price units saved to Firestore.');
      if (onCatalogChanged) await onCatalogChanged();
    } catch (err) {
      console.error('Save locations & pricing failed:', err);
      onToast('Failed to save locations.');
    } finally {
      setSaving(false);
    }
  };

  const askRestoreDefault = () => {
    askDelete({
      title: 'Restore Default Locations & Price Units?',
      message: 'Reset all service hubs (Gokak, Belagavi, etc.) and price units back to SahaayFix default settings?',
      confirmLabel: 'Restore Default',
      onConfirm: async () => {
        setConfig(DEFAULT_LOCATIONS_PRICING_CONFIG);
        await saveSiteConfig('locationsAndPricing', DEFAULT_LOCATIONS_PRICING_CONFIG);
        onToast('Locations & price units restored to default.');
        if (onCatalogChanged) await onCatalogChanged();
      },
    });
  };

  return (
    <div className="orders-list admin-list-wide">
      {/* Top Action Bar */}
      <div className="admin-toolbar" style={{ justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 18 }}>📍 Locations, Service Hubs & Price Units</h3>
          <small style={{ color: '#64748b' }}>
            Manage supported service hubs, town GPS coordinates, and pricing units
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
            {saving ? 'Saving…' : '💾 Save Locations & Pricing'}
          </button>
        </div>
      </div>

      {loading && <div style={{ padding: 20, textAlign: 'center' }}>Loading locations…</div>}

      {/* Service Hubs Manager */}
      <article className="order-card" style={{ padding: 16, marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div style={{ minWidth: 0 }}>
            <h4 style={{ margin: 0, fontSize: 16 }}>Service Location Hubs ({config.serviceHubs.length})</h4>
            <small style={{ color: '#64748b' }}>Available for one-tap location selection in the customer app</small>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            style={{ fontSize: 13, minHeight: 44 }}
            onClick={() => setAddingHub((v) => !v)}
          >
            {addingHub ? 'Cancel' : '+ Add Service Hub'}
          </button>
        </div>

        {addingHub && (
          <div style={{ background: '#f8fafc', padding: 14, borderRadius: 8, marginBottom: 14, border: '1px solid #cbd5e1' }}>
            <span style={{ fontSize: 13, fontWeight: 700, display: 'block', marginBottom: 8 }}>Add New Service Hub</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))', gap: 8 }}>
              <input
                type="text"
                placeholder="Hub Name (e.g. Gokak Town)"
                value={newHub.name}
                onChange={(e) => setNewHub((p) => ({ ...p, name: e.target.value }))}
                style={{ padding: '8px 10px', minHeight: 44, fontSize: 14, borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
              <input
                type="text"
                placeholder="City"
                value={newHub.city}
                onChange={(e) => setNewHub((p) => ({ ...p, city: e.target.value }))}
                style={{ padding: '8px 10px', minHeight: 44, fontSize: 14, borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
              <input
                type="text"
                placeholder="State"
                value={newHub.state}
                onChange={(e) => setNewHub((p) => ({ ...p, state: e.target.value }))}
                style={{ padding: '8px 10px', minHeight: 44, fontSize: 14, borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
              <input
                type="text"
                placeholder="PIN Code (e.g. 591307)"
                value={newHub.pincode}
                onChange={(e) => setNewHub((p) => ({ ...p, pincode: e.target.value }))}
                style={{ padding: '8px 10px', minHeight: 44, fontSize: 14, borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
              <input
                type="number"
                step="0.0001"
                placeholder="Latitude"
                value={newHub.lat}
                onChange={(e) => setNewHub((p) => ({ ...p, lat: parseFloat(e.target.value) || 0 }))}
                style={{ padding: '8px 10px', minHeight: 44, fontSize: 14, borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
              <input
                type="number"
                step="0.0001"
                placeholder="Longitude"
                value={newHub.lng}
                onChange={(e) => setNewHub((p) => ({ ...p, lng: parseFloat(e.target.value) || 0 }))}
                style={{ padding: '8px 10px', minHeight: 44, fontSize: 14, borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
              <button
                type="button"
                className="btn btn-primary"
                style={{ fontSize: 13, minHeight: 44, gridColumn: '1 / -1' }}
                onClick={handleAddHub}
              >
                Save Hub
              </button>
            </div>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))', gap: 10 }}>
          {config.serviceHubs.map((hub) => (
            <div
              key={hub.id}
              style={{
                padding: '12px 14px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 8,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <strong style={{ fontSize: 14 }}>📍 {hub.name}</strong>
                <div style={{ fontSize: 12, color: '#64748b' }}>
                  {hub.city}, {hub.state} - {hub.pincode}
                </div>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>
                  GPS: {hub.lat.toFixed(4)}, {hub.lng.toFixed(4)}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-outline"
                style={{ borderColor: '#ef4444', color: '#dc2626', fontSize: 13, padding: '8px 12px', minHeight: 44 }}
                onClick={() => askDeleteHub(hub)}
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      </article>

      {/* Price Units Manager */}
      <article className="order-card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div style={{ minWidth: 0 }}>
            <h4 style={{ margin: 0, fontSize: 16 }}>Price & Billing Units ({config.priceUnits.length})</h4>
            <small style={{ color: '#64748b' }}>Units available when pricing services, rentals, and equipment</small>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            style={{ fontSize: 13, minHeight: 44 }}
            onClick={() => setAddingUnit((v) => !v)}
          >
            {addingUnit ? 'Cancel' : '+ Add Price Unit'}
          </button>
        </div>

        {addingUnit && (
          <div style={{ background: '#f8fafc', padding: 14, borderRadius: 8, marginBottom: 14, border: '1px solid #cbd5e1' }}>
            <span style={{ fontSize: 13, fontWeight: 700, display: 'block', marginBottom: 8 }}>Add New Price Unit</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: 8 }}>
              <input
                type="text"
                placeholder="Unit code (e.g. /km, /session)"
                value={newUnit.unit}
                onChange={(e) => setNewUnit((p) => ({ ...p, unit: e.target.value }))}
                style={{ padding: '8px 10px', minHeight: 44, fontSize: 14, borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
              <input
                type="text"
                placeholder="Display Label (e.g. Per Kilometre)"
                value={newUnit.label}
                onChange={(e) => setNewUnit((p) => ({ ...p, label: e.target.value }))}
                style={{ padding: '8px 10px', minHeight: 44, fontSize: 14, borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
              <input
                type="text"
                placeholder="Description"
                value={newUnit.description}
                onChange={(e) => setNewUnit((p) => ({ ...p, description: e.target.value }))}
                style={{ padding: '8px 10px', minHeight: 44, fontSize: 14, borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
              <button
                type="button"
                className="btn btn-primary"
                style={{ fontSize: 13, minHeight: 44 }}
                onClick={handleAddUnit}
              >
                Save Unit
              </button>
            </div>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))', gap: 10 }}>
          {config.priceUnits.map((item) => (
            <div
              key={item.id}
              style={{
                padding: '10px 14px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 8,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <code style={{ fontSize: 14, fontWeight: 700, color: '#2563eb' }}>{item.unit}</code>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{item.label}</div>
                {item.description && (
                  <div style={{ fontSize: 11, color: '#64748b' }}>{item.description}</div>
                )}
              </div>
              <button
                type="button"
                className="btn btn-outline"
                style={{ borderColor: '#ef4444', color: '#dc2626', fontSize: 13, padding: '8px 12px', minHeight: 44 }}
                onClick={() => askDeleteUnit(item)}
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      </article>
    </div>
  );
}
