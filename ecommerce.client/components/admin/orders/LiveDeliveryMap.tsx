import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  CompassOutlined,
  PlusOutlined,
  MinusOutlined,
  AimOutlined,
  PlayCircleOutlined,
  PauseCircleOutlined,
} from '@ant-design/icons';
import { Order } from '../../../types/ecommerce.types';

export type MapMode = 'streets' | 'dark' | 'satellite';

interface LiveDeliveryMapProps {
  order: Order;
  status: string;
  progress: number;
}

interface LatLng {
  lat: number;
  lng: number;
}

// Patan / Lalitpur Artisan Hub (Default Origin)
const ORIGIN_COORDS: LatLng = { lat: 27.6710, lng: 85.3239 };

// Fallback Nepal city coordinates when address geocoding has no exact match
const CITY_FALLBACKS: Record<string, LatLng> = {
  kathmandu: { lat: 27.7172, lng: 85.3240 },
  lalitpur: { lat: 27.6644, lng: 85.3188 },
  patan: { lat: 27.6710, lng: 85.3239 },
  bhaktapur: { lat: 27.6710, lng: 85.4298 },
  pokhara: { lat: 28.2096, lng: 83.9856 },
  thamel: { lat: 27.7154, lng: 85.3123 },
  baneshwor: { lat: 27.6915, lng: 85.3420 },
  boudha: { lat: 27.7215, lng: 85.3620 },
};

function getFallbackDestination(order: Order): LatLng {
  if (typeof order.shippingAddress?.lat === 'number' && typeof order.shippingAddress?.lng === 'number') {
    return { lat: order.shippingAddress.lat, lng: order.shippingAddress.lng };
  }
  const city = (order.shippingAddress?.city || '').toLowerCase();
  const street = (order.shippingAddress?.street || '').toLowerCase();
  for (const [key, coords] of Object.entries(CITY_FALLBACKS)) {
    if (city.includes(key) || street.includes(key)) {
      return coords;
    }
  }
  // Default to Central Kathmandu (Durbar Marg / Thamel area)
  return { lat: 27.7115, lng: 85.3185 };
}

function createPinIcon(color: string, label: string, pulse = false): L.DivIcon {
  return L.divIcon({
    className: 'custom-live-map-pin',
    html: `
      <div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
        <div style="background:#0f172a;color:#fff;border:1.5px solid ${color};padding:2px 8px;border-radius:9999px;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.4);margin-bottom:4px;">
          ${label}
        </div>
        <div style="position:relative;width:18px;height:18px;display:flex;align-items:center;justify-content:center;">
          ${pulse ? `<span style="position:absolute;inset:-6px;border-radius:9999px;background:${color};opacity:0.35;animation:ping 1.5s cubic-bezier(0,0,0.2,1) infinite;"></span>` : ''}
          <span style="width:14px;height:14px;border-radius:9999px;background:${color};border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.45);"></span>
        </div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export const LiveDeliveryMap: React.FC<LiveDeliveryMapProps> = ({
  order,
  status,
  progress,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const routeLayerRef = useRef<L.Polyline | null>(null);
  const courierMarkerRef = useRef<L.Marker | null>(null);
  const gpsMarkerRef = useRef<L.Marker | null>(null);
  const gpsCircleRef = useRef<L.Circle | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const [mapMode, setMapMode] = useState<MapMode>('streets');
  const [destCoords, setDestCoords] = useState<LatLng>(() => getFallbackDestination(order));
  const [routeCoords, setRouteCoords] = useState<[number, number][]>([
    [ORIGIN_COORDS.lat, ORIGIN_COORDS.lng],
    [getFallbackDestination(order).lat, getFallbackDestination(order).lng],
  ]);
  const [routeMeta, setRouteMeta] = useState<{ distanceKm: number; durationMin: number } | null>(null);

  // Live GPS state
  const [isTrackingGps, setIsTrackingGps] = useState(false);
  const [gpsCoords, setGpsCoords] = useState<(LatLng & { accuracy?: number; speed?: number | null }) | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Simulated courier animation along real road route
  const [isSimulating, setIsSimulating] = useState(false);
  const [simProgress, setSimProgress] = useState(progress);

  useEffect(() => {
    setSimProgress(progress);
  }, [progress]);

  // Geocode customer shipping address via Nominatim (skip if exact lat/lng saved from checkout)
  useEffect(() => {
    const addr = order.shippingAddress;
    if (typeof addr?.lat === 'number' && typeof addr?.lng === 'number') {
      setDestCoords({ lat: addr.lat, lng: addr.lng });
      return;
    }
    let cancelled = false;
    const queryParts = [addr?.street, addr?.city, addr?.state, addr?.country || 'Nepal'].filter(Boolean);
    if (queryParts.length === 0) return;

    const query = encodeURIComponent(queryParts.join(', '));
    fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${query}`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data) && data.length > 0) {
          const lat = parseFloat(data[0].lat);
          const lng = parseFloat(data[0].lon);
          if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
            setDestCoords({ lat, lng });
          }
        }
      })
      .catch(() => {
        // Silently keep fallback coordinates
      });

    return () => {
      cancelled = true;
    };
  }, [order.shippingAddress]);

  // Fetch real road route from OSRM
  useEffect(() => {
    let cancelled = false;
    const url = `https://router.project-osrm.org/route/v1/driving/${ORIGIN_COORDS.lng},${ORIGIN_COORDS.lat};${destCoords.lng},${destCoords.lat}?overview=full&geometries=geojson`;

    fetch(url)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data?.routes?.length > 0) {
          const route = data.routes[0];
          const coords: [number, number][] = route.geometry.coordinates.map(
            ([lng, lat]: [number, number]) => [lat, lng]
          );
          setRouteCoords(coords);
          setRouteMeta({
            distanceKm: Math.round((route.distance / 1000) * 10) / 10,
            durationMin: Math.max(1, Math.round(route.duration / 60)),
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRouteCoords([
            [ORIGIN_COORDS.lat, ORIGIN_COORDS.lng],
            [destCoords.lat, destCoords.lng],
          ]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [destCoords]);

  // Compute courier position along the real road route
  const getCourierPosition = useCallback(
    (t: number): LatLng => {
      if (routeCoords.length === 0) return ORIGIN_COORDS;
      if (t <= 0) return { lat: routeCoords[0][0], lng: routeCoords[0][1] };
      if (t >= 1) {
        const last = routeCoords[routeCoords.length - 1];
        return { lat: last[0], lng: last[1] };
      }
      const exactIdx = t * (routeCoords.length - 1);
      const idx = Math.floor(exactIdx);
      const frac = exactIdx - idx;
      const p1 = routeCoords[idx];
      const p2 = routeCoords[Math.min(idx + 1, routeCoords.length - 1)];
      return {
        lat: p1[0] + (p2[0] - p1[0]) * frac,
        lng: p1[1] + (p2[1] - p1[1]) * frac,
      };
    },
    [routeCoords]
  );

  // Simulation timer
  useEffect(() => {
    if (!isSimulating) return;
    const interval = setInterval(() => {
      setSimProgress((prev) => (prev >= 1 ? 0.05 : Math.min(1, prev + 0.015)));
    }, 350);
    return () => clearInterval(interval);
  }, [isSimulating]);

  // Initialize Leaflet map (free CARTO / Esri tiles + OSRM)
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [ORIGIN_COORDS.lat, ORIGIN_COORDS.lng],
        zoom: 13,
        zoomControl: false,
      });
      mapInstanceRef.current = map;
    }

    const map = mapInstanceRef.current;

    // Update tile layer based on mode
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    let tileUrl = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    let attribution = '&copy; OpenStreetMap contributors';

    if (mapMode === 'dark') {
      tileUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}';
      attribution = 'Tiles &copy; Esri';
    } else if (mapMode === 'satellite') {
      tileUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
      attribution = '&copy; Esri World Imagery';
    }

    const layer = L.tileLayer(tileUrl, { maxZoom: 19, attribution });
    if (mapMode === 'streets') {
      let errors = 0;
      layer.on('tileerror', () => {
        errors += 1;
        if (errors === 3 && tileLayerRef.current === layer) {
          map.removeLayer(layer);
          tileLayerRef.current = L.tileLayer(
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
            { maxZoom: 19, attribution: 'Tiles &copy; Esri' }
          ).addTo(map);
        }
      });
    }
    tileLayerRef.current = layer.addTo(map);
  }, [mapMode]);

  // Draw Origin, Destination, and Route Polyline
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Clear previous non-tile/non-gps/non-courier layers
    if (routeLayerRef.current) {
      map.removeLayer(routeLayerRef.current);
    }

    // Remove existing static pins by tracking them via a layerGroup
    const staticGroup = L.layerGroup().addTo(map);

    L.marker([ORIGIN_COORDS.lat, ORIGIN_COORDS.lng], {
      icon: createPinIcon('#f59e0b', 'Origin: Artisan Hub'),
    }).addTo(staticGroup);

    L.marker([destCoords.lat, destCoords.lng], {
      icon: createPinIcon('#10b981', `Dest: ${order.shippingAddress?.city || 'Customer'}`, true),
    }).addTo(staticGroup);

    const polyline = L.polyline(routeCoords, {
      color: '#0096c7',
      weight: 5,
      opacity: 0.85,
      dashArray: status === 'delivered' ? undefined : '8, 6',
    }).addTo(map);
    routeLayerRef.current = polyline;

    const bounds = polyline.getBounds();
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [55, 55], maxZoom: 15 });
    }

    return () => {
      map.removeLayer(staticGroup);
    };
  }, [routeCoords, destCoords, order.shippingAddress?.city, status]);

  // Update Courier Marker Position
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const pos = getCourierPosition(simProgress);
    const label = status === 'delivered' ? 'Arrived at Doorstep' : 'Courier in Transit';

    if (!courierMarkerRef.current) {
      courierMarkerRef.current = L.marker([pos.lat, pos.lng], {
        icon: createPinIcon('#0096c7', label, true),
        zIndexOffset: 500,
      }).addTo(map);
    } else {
      courierMarkerRef.current.setLatLng([pos.lat, pos.lng]);
      courierMarkerRef.current.setIcon(createPinIcon('#0096c7', label, true));
    }
  }, [simProgress, getCourierPosition, status]);

  // Update Live Browser GPS Marker
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (gpsCoords) {
      if (!gpsMarkerRef.current) {
        gpsMarkerRef.current = L.marker([gpsCoords.lat, gpsCoords.lng], {
          icon: createPinIcon('#8b5cf6', 'My Live GPS', true),
          zIndexOffset: 1000,
        }).addTo(map);
      } else {
        gpsMarkerRef.current.setLatLng([gpsCoords.lat, gpsCoords.lng]);
      }

      if (gpsCoords.accuracy) {
        if (!gpsCircleRef.current) {
          gpsCircleRef.current = L.circle([gpsCoords.lat, gpsCoords.lng], {
            radius: gpsCoords.accuracy,
            color: '#8b5cf6',
            fillColor: '#8b5cf6',
            fillOpacity: 0.12,
            weight: 1,
          }).addTo(map);
        } else {
          gpsCircleRef.current.setLatLng([gpsCoords.lat, gpsCoords.lng]);
          gpsCircleRef.current.setRadius(gpsCoords.accuracy);
        }
      }
    }
  }, [gpsCoords]);

  // Cleanup geolocation & map on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  const toggleLiveGps = () => {
    if (isTrackingGps) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setIsTrackingGps(false);
      return;
    }

    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by your browser.');
      return;
    }

    setGpsError(null);
    setIsTrackingGps(true);

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const next = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
          speed: position.coords.speed,
        };
        setGpsCoords(next);
        if (mapInstanceRef.current) {
          mapInstanceRef.current.setView([next.lat, next.lng], 15, { animate: true });
        }
      },
      (err) => {
        setGpsError(err.message || 'Unable to access live GPS location.');
        setIsTrackingGps(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
  };

  const handleRecenter = () => {
    const map = mapInstanceRef.current;
    if (!map || !routeLayerRef.current) return;
    const bounds = routeLayerRef.current.getBounds();
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [55, 55], maxZoom: 15 });
    }
  };

  const courierPos = getCourierPosition(simProgress);

  return (
    <div className="relative w-full h-[380px] sm:h-[430px] overflow-hidden bg-slate-950 select-none">
      {/* Top-Left Live Telemetry Pill */}
      <div className="absolute left-3 top-3 z-[450] flex flex-wrap items-center gap-2 max-w-[68%] pointer-events-none">
        <div className="px-3 py-1.5 rounded-full bg-slate-900/90 backdrop-blur-md border border-white/15 text-white text-[11px] font-semibold flex items-center gap-2 shadow-lg">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          <span className="text-emerald-400 font-bold">
            {isTrackingGps ? 'BROWSER GPS LIVE' : 'LIVE MAP'}
          </span>
          <span className="text-slate-400">·</span>
          <span className="text-slate-200 truncate">
            Leaflet + OSRM
          </span>
        </div>

        {routeMeta && (
          <div className="px-2.5 py-1 rounded-full bg-[#0096c7]/95 text-white text-[10px] font-bold shadow-md">
            {routeMeta.distanceKm} km · ETA ~{routeMeta.durationMin} mins
          </div>
        )}

        {gpsCoords && (
          <div className="px-2.5 py-1 rounded-full bg-violet-600/95 text-white text-[10px] font-mono font-bold shadow-md">
            GPS: {gpsCoords.lat.toFixed(5)}, {gpsCoords.lng.toFixed(5)}
            {gpsCoords.accuracy ? ` (±${Math.round(gpsCoords.accuracy)}m)` : ''}
          </div>
        )}
      </div>

      {/* Top-Right Style & Live Controls */}
      <div className="absolute right-3 top-3 z-[450] flex flex-col items-end gap-2">
        {/* Tile Mode Switcher */}
        <div className="bg-slate-900/90 backdrop-blur-md p-1 rounded-xl border border-white/15 flex items-center gap-1 shadow-lg text-[10px] font-bold">
          {(['streets', 'dark', 'satellite'] as MapMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setMapMode(mode)}
              className={`px-2 py-0.5 rounded-lg capitalize transition cursor-pointer ${
                mapMode === mode ? 'bg-[#0096c7] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>

        {/* Action & Zoom Controls */}
        <div className="bg-slate-900/90 backdrop-blur-md p-1 rounded-xl border border-white/15 flex flex-col gap-1 shadow-lg">
          <button
            type="button"
            title={isTrackingGps ? 'Stop Live GPS' : 'Track My Live GPS'}
            onClick={toggleLiveGps}
            className={`w-7 h-7 rounded-lg flex items-center justify-center transition cursor-pointer ${
              isTrackingGps ? 'bg-violet-600 text-white' : 'text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            <AimOutlined className="text-xs" />
          </button>
          <button
            type="button"
            title={isSimulating ? 'Pause Courier Simulation' : 'Simulate Courier Along Route'}
            onClick={() => setIsSimulating((s) => !s)}
            className={`w-7 h-7 rounded-lg flex items-center justify-center transition cursor-pointer ${
              isSimulating ? 'bg-[#0096c7] text-white' : 'text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            {isSimulating ? <PauseCircleOutlined className="text-xs" /> : <PlayCircleOutlined className="text-xs" />}
          </button>
          <button
            type="button"
            title="Zoom In"
            onClick={() => mapInstanceRef.current?.zoomIn()}
            className="w-7 h-7 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 flex items-center justify-center transition cursor-pointer"
          >
            <PlusOutlined className="text-xs" />
          </button>
          <button
            type="button"
            title="Zoom Out"
            onClick={() => mapInstanceRef.current?.zoomOut()}
            className="w-7 h-7 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 flex items-center justify-center transition cursor-pointer"
          >
            <MinusOutlined className="text-xs" />
          </button>
          <button
            type="button"
            title="Fit Route"
            onClick={handleRecenter}
            className="w-7 h-7 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 flex items-center justify-center transition cursor-pointer"
          >
            <CompassOutlined className="text-xs" />
          </button>
        </div>
      </div>

      {/* GPS Error Notice */}
      {gpsError && (
        <div className="absolute left-3 top-14 z-[450] px-3 py-1.5 rounded-xl bg-rose-950/90 border border-rose-500/40 text-rose-100 text-[11px] shadow-lg">
          GPS Error: {gpsError}
        </div>
      )}

      {/* Main Map Surface */}
      <div ref={mapContainerRef} className="w-full h-full z-10" />

      {/* Bottom Floating Legend & Live Coordinates */}
      <div className="absolute left-3 bottom-3 z-[450] flex flex-wrap items-center gap-3 bg-slate-900/90 backdrop-blur-md px-3.5 py-2 rounded-xl border border-white/15 text-white text-[11px] shadow-lg">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Artisan Hub
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0096c7]" /> Courier ({courierPos.lat.toFixed(4)}, {courierPos.lng.toFixed(4)})
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Destination
        </span>
      </div>
    </div>
  );
};

export default LiveDeliveryMap;
