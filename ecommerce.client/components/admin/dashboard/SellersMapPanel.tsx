import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  EnvironmentOutlined,
  ShopOutlined,
  SyncOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import { ecommerceService } from '../../../services/EcommerceAPIService';

export interface SellerMapItem {
  id: string;
  sellerName: string;
  storeName: string;
  email: string;
  phone: string;
  businessLocation: string;
  businessCategory: string;
  isApproved: boolean;
  isActive: boolean;
  latitude: number;
  longitude: number;
  hasExactCoords: boolean;
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createSellerPinIcon(storeName: string, isApproved: boolean): L.DivIcon {
  const color = isApproved ? '#0284c7' : '#f59e0b';
  const label = escapeHtml(storeName.length > 22 ? `${storeName.slice(0, 20)}…` : storeName);
  return L.divIcon({
    className: 'admin-seller-map-pin',
    html: `
      <div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
        <div style="background:${color};color:#fff;padding:2px 8px;border-radius:9999px;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.28);margin-bottom:3px;border:1.5px solid #fff;">
          ${label}
        </div>
        <div style="width:14px;height:14px;border-radius:9999px;background:${color};border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.4);"></div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export const SellersMapPanel: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [sellers, setSellers] = useState<SellerMapItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const fetchSellers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await ecommerceService.getSellersMap();
      if (res.success && Array.isArray(res.data)) {
        setSellers(res.data);
      }
    } catch {
      // ignore fetch errors silently
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSellers();
  }, [fetchSellers]);

  // Initialize Leaflet map once
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [27.7172, 85.324],
      zoom: 12,
      zoomControl: true,
    });
    mapRef.current = map;

    const tileProviders = [
      {
        url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '&copy; OpenStreetMap contributors',
      },
      {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Tiles &copy; Esri',
      },
    ];

    let providerIdx = 0;
    let errorCount = 0;
    let tileLayer: L.TileLayer | null = null;

    const attachTiles = (idx: number) => {
      if (tileLayer) map.removeLayer(tileLayer);
      const cfg = tileProviders[idx];
      const layer = L.tileLayer(cfg.url, { maxZoom: 19, attribution: cfg.attribution });
      layer.on('tileload', () => {
        errorCount = 0;
      });
      layer.on('tileerror', () => {
        errorCount += 1;
        if (errorCount >= 3 && providerIdx + 1 < tileProviders.length) {
          providerIdx += 1;
          errorCount = 0;
          attachTiles(providerIdx);
        }
      });
      layer.addTo(map);
      tileLayer = layer;
    };

    attachTiles(0);
    layerGroupRef.current = L.layerGroup().addTo(map);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => map.invalidateSize({ animate: false }))
        : null;
    resizeObserver?.observe(container);

    return () => {
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  // Render seller markers whenever sellers change
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    markersRef.current.clear();

    if (sellers.length === 0) return;

    const bounds: L.LatLngTuple[] = [];

    sellers.forEach((s) => {
      const marker = L.marker([s.latitude, s.longitude], {
        icon: createSellerPinIcon(s.storeName, s.isApproved),
      });

      const popupHtml = `
        <div style="min-width:190px;font-family:Poppins,Inter,sans-serif;font-size:12px;line-height:1.45;">
          <div style="font-weight:700;color:#0f172a;font-size:13px;margin-bottom:2px;">${escapeHtml(s.storeName)}</div>
          <div style="color:#475569;font-size:11px;margin-bottom:6px;">Owner: ${escapeHtml(s.sellerName)}</div>
          <div style="color:#334155;font-size:11px;"><strong>Category:</strong> ${escapeHtml(s.businessCategory)}</div>
          <div style="color:#334155;font-size:11px;"><strong>Location:</strong> ${escapeHtml(s.businessLocation)}</div>
          <div style="color:#64748b;font-size:11px;">${escapeHtml(s.email)}${s.phone ? ' • ' + escapeHtml(s.phone) : ''}</div>
          <div style="margin-top:6px;font-size:10px;font-weight:700;color:${s.isApproved ? '#059669' : '#d97706'};">
            ${s.isApproved ? '✓ Approved Seller' : '⏳ Pending Approval'}
          </div>
        </div>
      `;
      marker.bindPopup(popupHtml);
      marker.on('click', () => setSelectedId(s.id));
      marker.addTo(group);
      markersRef.current.set(s.id, marker);
      bounds.push([s.latitude, s.longitude]);
    });

    if (bounds.length === 1) {
      map.setView(bounds[0], 14, { animate: true });
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 14 });
    }
  }, [sellers]);

  const focusSeller = (s: SellerMapItem) => {
    setSelectedId(s.id);
    const map = mapRef.current;
    const marker = markersRef.current.get(s.id);
    if (map) {
      map.setView([s.latitude, s.longitude], 15, { animate: true });
    }
    if (marker) {
      marker.openPopup();
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-slate-900 tracking-tight">
              Registered Sellers Map
            </h3>
            <span className="text-[11px] font-bold text-[#0284c7] bg-sky-50 border border-sky-200/70 px-2.5 py-0.5 rounded-full">
              {sellers.length} {sellers.length === 1 ? 'Seller' : 'Sellers'}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Admin overview of all registered sellers and their shop locations.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchSellers}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-xs font-semibold text-slate-700 hover:text-[#0284c7] transition cursor-pointer self-start sm:self-auto"
        >
          <SyncOutlined spin={loading} />
          <span>Refresh Map</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Interactive Map */}
        <div className="lg:col-span-8 relative">
          <div
            ref={containerRef}
            className="w-full h-[340px] sm:h-[380px] rounded-xl border border-slate-200 bg-slate-100 overflow-hidden z-0"
          />
        </div>

        {/* Registered Sellers Directory */}
        <div className="lg:col-span-4 flex flex-col max-h-[380px] rounded-xl border border-slate-200/80 bg-slate-50/60 overflow-hidden">
          <div className="px-3.5 py-2.5 bg-white border-b border-slate-200/80 flex items-center justify-between text-xs font-bold text-slate-700">
            <span className="flex items-center gap-1.5">
              <ShopOutlined className="text-[#0284c7]" />
              Registered Sellers
            </span>
            <span className="text-[11px] font-medium text-slate-400">Click to locate</span>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
            {sellers.length === 0 && !loading ? (
              <div className="text-center py-8 text-xs text-slate-400">
                No sellers registered yet.
              </div>
            ) : (
              sellers.map((s) => {
                const isSelected = selectedId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => focusSeller(s)}
                    className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-sky-50 border-sky-300 shadow-2xs'
                        : 'bg-white border-slate-200/80 hover:border-sky-200 hover:bg-sky-50/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-bold text-xs text-slate-900 truncate">{s.storeName}</div>
                      {s.isApproved ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full shrink-0">
                          <CheckCircleOutlined /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-full shrink-0">
                          <ClockCircleOutlined /> Pending
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                      {s.sellerName} • {s.businessCategory}
                    </div>
                    <div className="flex items-center gap-1 text-[11px] text-slate-600 mt-1 truncate">
                      <EnvironmentOutlined className="text-[#0284c7] shrink-0" />
                      <span className="truncate">{s.businessLocation}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SellersMapPanel;
