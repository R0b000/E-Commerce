import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AimOutlined,
  EnvironmentOutlined,
  LoadingOutlined,
  FullscreenOutlined,
  CheckOutlined,
} from '@ant-design/icons';

interface LocationPickerMapProps {
  lat?: number;
  lng?: number;
  cityHint?: string;
  onSelectLocation: (loc: {
    lat: number;
    lng: number;
    street?: string;
    district?: string;
    zone?: string;
  }) => void;
}

const DEFAULT_CENTER = { lat: 27.7172, lng: 85.3240 }; // Kathmandu, Nepal

function createPickerIcon(): L.DivIcon {
  return L.divIcon({
    className: 'checkout-location-pin',
    html: `
      <div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
        <div style="background:#0284c7;color:#fff;padding:2px 8px;border-radius:9999px;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.35);margin-bottom:3px;border:1.5px solid #fff;">
          Delivery Pin (Drag or Click)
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
  onSelectLocation,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);

  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: lat ?? DEFAULT_CENTER.lat,
    lng: lng ?? DEFAULT_CENTER.lng,
  });
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [provider, setProvider] = useState<'osm' | 'galli'>('osm');
  const [isExpanded, setIsExpanded] = useState(false);

  // Trigger Leaflet resize & tile redraw when toggling between inline and modal view
  useEffect(() => {
    const refreshMap = () => {
      if (!mapRef.current) return;
      mapRef.current.invalidateSize({ animate: false });
      mapRef.current.setView([coords.lat, coords.lng], mapRef.current.getZoom(), { animate: false });
      tileRef.current?.redraw();
    };
    const t1 = setTimeout(refreshMap, 50);
    const t2 = setTimeout(refreshMap, 250);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isExpanded, coords.lat, coords.lng]);

  const galliToken =
    (import.meta as any).env?.VITE_GALLI_MAPS_TOKEN ||
    (typeof window !== 'undefined' ? localStorage.getItem('galli_maps_token') : '') ||
    '';

  const reverseGeocodeAndNotify = useCallback(
    async (nextLat: number, nextLng: number) => {
      setCoords({ lat: nextLat, lng: nextLng });
      let streetText: string | undefined;
      let districtText: string | undefined;
      let zoneText: string | undefined;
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
      });
    },
    [onSelectLocation]
  );

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [coords.lat, coords.lng],
      zoom: 14,
      zoomControl: true,
    });
    mapRef.current = map;

    const marker = L.marker([coords.lat, coords.lng], {
      icon: createPickerIcon(),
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

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      tileRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update tile layer when switching OSM / Galli
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }

    const useGalli = provider === 'galli' && Boolean(galliToken);
    const tileUrl = useGalli
      ? `https://map.gallimap.com/maps/v1/raster/{z}/{x}/{y}.png?accessToken=${encodeURIComponent(galliToken)}`
      : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
    const attribution = useGalli ? '&copy; Galli Maps Nepal' : '&copy; OpenStreetMap contributors';

    tileRef.current = L.tileLayer(tileUrl, { maxZoom: 19, attribution }).addTo(map);
  }, [provider, galliToken]);

  // Recenter map gently when user picks a District/City if they haven't pinned GPS yet
  useEffect(() => {
    if (!cityHint || lat !== undefined) return;
    let cancelled = false;
    fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(`${cityHint}, Nepal`)}`
    )
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data) && data.length > 0 && mapRef.current && markerRef.current) {
          const nextLat = parseFloat(data[0].lat);
          const nextLng = parseFloat(data[0].lon);
          if (!Number.isNaN(nextLat) && !Number.isNaN(nextLng)) {
            setCoords({ lat: nextLat, lng: nextLng });
            mapRef.current.setView([nextLat, nextLng], 14, { animate: true });
            markerRef.current.setLatLng([nextLat, nextLng]);
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [cityHint, lat]);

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

  return (
    <div
      className={
        isExpanded
          ? 'fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6'
          : 'mt-2.5'
      }
    >
      <div
        className={
          isExpanded
            ? 'w-full max-w-5xl rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-2xl flex flex-col'
            : 'rounded-xl border border-slate-200 overflow-hidden bg-slate-50 shadow-xs'
        }
      >
        {/* Map Toolbar */}
        <div className="px-3 py-2 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[11px] font-medium text-slate-700">
            <EnvironmentOutlined className="text-[#0284c7]" />
            <span>Click map or drag pin to set exact delivery location</span>
            <span className="hidden sm:inline-block font-mono text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
              {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {galliToken && (
              <div className="flex items-center bg-slate-100 rounded-lg p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setProvider('osm')}
                  className={`px-2 py-0.5 rounded-md cursor-pointer transition ${
                    provider === 'osm' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  OSM
                </button>
                <button
                  type="button"
                  onClick={() => setProvider('galli')}
                  className={`px-2 py-0.5 rounded-md cursor-pointer transition ${
                    provider === 'galli' ? 'bg-amber-500 text-white shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  Galli NP
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={locating}
              className="px-2.5 py-1 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] disabled:opacity-60 text-white text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer shadow-2xs"
            >
              {locating ? <LoadingOutlined /> : <AimOutlined />}
              <span>{locating ? 'Locating...' : 'Use My Current Location'}</span>
            </button>

            <button
              type="button"
              title={isExpanded ? 'Exit Fullscreen Map' : 'Open Larger Map Modal'}
              onClick={() => setIsExpanded((v) => !v)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer border ${
                isExpanded
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
              }`}
            >
              {isExpanded ? <CheckOutlined /> : <FullscreenOutlined />}
              <span>{isExpanded ? 'Confirm & Close' : 'Expand'}</span>
            </button>
          </div>
        </div>

        {gpsError && (
          <div className="px-3 py-1.5 bg-rose-50 border-b border-rose-200 text-rose-700 text-[11px]">
            {gpsError}
          </div>
        )}

        {/* Interactive Map Canvas */}
        <div
          ref={containerRef}
          className={isExpanded ? 'w-full h-[72vh] min-h-[420px] bg-slate-100 z-0' : 'w-full h-56 bg-slate-100 z-0'}
        />
      </div>
    </div>
  );
};

export default LocationPickerMap;
