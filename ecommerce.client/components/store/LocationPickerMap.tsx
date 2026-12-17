import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AimOutlined,
  EnvironmentOutlined,
  LoadingOutlined,
  CheckOutlined,
  CloseOutlined,
} from '@ant-design/icons';

interface LocationPickerMapProps {
  lat?: number;
  lng?: number;
  cityHint?: string;
  isOpen?: boolean;
  onClose?: () => void;
  title?: string;
  pinLabel?: string;
  buttonLabel?: string;
  onSelectLocation: (loc: {
    lat: number;
    lng: number;
    street?: string;
    district?: string;
    zone?: string;
    city?: string;
    country?: string;
  }) => void;
}

const DEFAULT_CENTER = { lat: 27.7172, lng: 85.3240 }; // Kathmandu, Nepal

function createPickerIcon(pinLabel = 'Delivery Pin (Drag or Click)'): L.DivIcon {
  return L.divIcon({
    className: 'checkout-location-pin',
    html: `
      <div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
        <div style="background:#0284c7;color:#fff;padding:2px 8px;border-radius:9999px;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.35);margin-bottom:3px;border:1.5px solid #fff;">
          ${pinLabel}
        </div>
        <div style="width:16px;height:16px;border-radius:9999px;background:#0284c7;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.45);"></div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export const LocationPickerMap: React.FC<LocationPickerMapProps> = ({
  lat,
  lng,
  cityHint,
  isOpen: controlledOpen,
  onClose,
  title,
  pinLabel,
  buttonLabel,
  onSelectLocation,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);

  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : internalOpen;
  const handleClose = () => {
    if (isControlled) {
      onClose?.();
    } else {
      setInternalOpen(false);
    }
  };
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: lat ?? DEFAULT_CENTER.lat,
    lng: lng ?? DEFAULT_CENTER.lng,
  });
  const [hasPinned, setHasPinned] = useState(lat !== undefined && lng !== undefined);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [tileError, setTileError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof lat === 'number' && typeof lng === 'number' && !Number.isNaN(lat) && !Number.isNaN(lng)) {
      setCoords({ lat, lng });
      setHasPinned(true);
    }
  }, [lat, lng]);

  const reverseGeocodeAndNotify = useCallback(
    async (nextLat: number, nextLng: number) => {
      setCoords({ lat: nextLat, lng: nextLng });
      setHasPinned(true);
      let streetText: string | undefined;
      let districtText: string | undefined;
      let zoneText: string | undefined;
      let cityText: string | undefined;
      let countryText: string | undefined;
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${nextLat}&lon=${nextLng}&zoom=18&addressdetails=1`
        );
        const data = await res.json();
        if (data?.address) {
          const a = data.address;
          const parts = [
            a.road || a.pedestrian || a.neighbourhood || a.suburb,
            a.city_district || a.town || a.village,
          ].filter(Boolean);
          streetText = parts.length > 0 ? parts.join(', ') : data.display_name?.split(',').slice(0, 2).join(', ');
          districtText = a.state_district || a.county || a.city || a.town || a.district;
          zoneText = a.state || a.region || a.province;
          cityText = a.city || a.town || a.village || a.municipality || a.county || a.state_district;
          countryText = a.country;
        }
      } catch {
        // Ignore reverse-geocode network errors; still save exact coordinates
      }
      onSelectLocation({
        lat: nextLat,
        lng: nextLng,
        street: streetText,
        district: districtText,
        zone: zoneText,
        city: cityText,
        country: countryText,
      });
    },
    [onSelectLocation]
  );

  // Initialize Leaflet map only when the modal is open
  useEffect(() => {
    if (!isOpen) return;
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [coords.lat, coords.lng],
      zoom: 14,
      zoomControl: true,
    });
    mapRef.current = map;

    const tileProviders = [
      {
        url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '&copy; OpenStreetMap contributors',
      },
      {
        url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
        attribution: '&copy; OpenStreetMap contributors, HOT',
      },
      {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Tiles &copy; Esri',
      },
    ];

    let providerIdx = 0;
    let errorCount = 0;

    const attachTileLayer = (idx: number) => {
      if (tileRef.current) {
        map.removeLayer(tileRef.current);
      }
      const cfg = tileProviders[idx];
      const layer = L.tileLayer(cfg.url, {
        maxZoom: 19,
        attribution: cfg.attribution,
      });
      layer.on('tileload', () => {
        errorCount = 0;
        setTileError(null);
      });
      layer.on('tileerror', () => {
        errorCount += 1;
        if (errorCount >= 3) {
          if (providerIdx + 1 < tileProviders.length) {
            providerIdx += 1;
            errorCount = 0;
            attachTileLayer(providerIdx);
          } else {
            setTileError('Map tiles are blocked by your browser/network (try disabling Shields/ad-blocker for localhost).');
          }
        }
      });
      layer.addTo(map);
      tileRef.current = layer;
    };

    attachTileLayer(0);

    const marker = L.marker([coords.lat, coords.lng], {
      icon: createPickerIcon(pinLabel),
      draggable: true,
    }).addTo(map);
    markerRef.current = marker;

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      reverseGeocodeAndNotify(pos.lat, pos.lng);
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      marker.setLatLng(e.latlng);
      reverseGeocodeAndNotify(e.latlng.lat, e.latlng.lng);
    });

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize({ animate: false });
          })
        : null;
    resizeObserver?.observe(container);

    return () => {
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      tileRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Recenter map gently when user picks a District/City if they haven't pinned GPS yet
  useEffect(() => {
    if (!cityHint || lat !== undefined || hasPinned) return;
    let cancelled = false;
    fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(`${cityHint}, Nepal`)}`
    )
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data) && data.length > 0) {
          const nextLat = parseFloat(data[0].lat);
          const nextLng = parseFloat(data[0].lon);
          if (!Number.isNaN(nextLat) && !Number.isNaN(nextLng)) {
            setCoords({ lat: nextLat, lng: nextLng });
            if (mapRef.current && markerRef.current) {
              mapRef.current.setView([nextLat, nextLng], 14, { animate: true });
              markerRef.current.setLatLng([nextLat, nextLng]);
            }
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [cityHint, lat, hasPinned]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by your browser.');
      return;
    }
    setGpsError(null);
    setLocating(true);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = pos.coords.latitude;
        const nextLng = pos.coords.longitude;
        if (mapRef.current && markerRef.current) {
          mapRef.current.setView([nextLat, nextLng], 16, { animate: true });
          markerRef.current.setLatLng([nextLat, nextLng]);
        }
        reverseGeocodeAndNotify(nextLat, nextLng).finally(() => setLocating(false));
      },
      (err) => {
        setLocating(false);
        setGpsError(err.message || 'Unable to get your current location.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  if (isControlled && !isOpen) return null;

  return (
    <>
      {!isControlled && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setInternalOpen(true)}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100/80 hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-slate-700 hover:text-[#0284c7] text-xs font-medium transition cursor-pointer"
          >
            <EnvironmentOutlined className="text-[#0284c7]" />
            <span>{buttonLabel || (hasPinned ? 'Change Map Pin' : 'Pin Location on Map')}</span>
          </button>

          {hasPinned && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
            </span>
          )}
        </div>
      )}

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 w-screen h-screen z-[9999] bg-black/75 backdrop-blur-md flex items-center justify-center p-2 sm:p-4"
            onClick={handleClose}
          >
            <div
              className="w-[90vw] h-[90vh] rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-2xl flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Toolbar */}
              <div className="px-3.5 py-2.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <EnvironmentOutlined className="text-[#0284c7]" />
                  <span>{title || 'Click map or drag pin to set exact delivery location'}</span>
                  <span className="hidden sm:inline-block font-mono text-[11px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                    {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleUseCurrentLocation}
                    disabled={locating}
                    className="px-2.5 py-1.5 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shadow-2xs"
                  >
                    {locating ? <LoadingOutlined /> : <AimOutlined />}
                    <span>{locating ? 'Locating...' : 'Use My Current Location'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleClose}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shadow-2xs"
                  >
                    <CheckOutlined />
                    <span>Confirm & Close</span>
                  </button>

                  <button
                    type="button"
                    aria-label="Close map"
                    onClick={handleClose}
                    className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition cursor-pointer"
                  >
                    <CloseOutlined className="text-xs" />
                  </button>
                </div>
              </div>

              {(gpsError || tileError) && (
                <div className="px-3.5 py-1.5 bg-rose-50 border-b border-rose-200 text-rose-700 text-xs">
                  {gpsError || tileError}
                </div>
              )}

              {/* Interactive Map Canvas */}
              <div
                ref={containerRef}
                className="w-full flex-1 min-h-0 bg-slate-100 z-0"
              />
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export default LocationPickerMap;
