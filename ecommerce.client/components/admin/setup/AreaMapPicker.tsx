import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface MapZoneItem {
  id: string;
  name: string;
  districtName?: string;
  mainStoreName?: string;
  coveredWards?: string[];
  centerLat?: number;
  centerLng?: number;
  radiusKm?: number;
}

interface AreaMapPickerProps {
  centerLat: number;
  centerLng: number;
  radiusKm?: number;
  zones?: MapZoneItem[];
  shops?: { id: string; name: string; lat: number; lng: number }[];
  selectedZoneId?: string;
  onSelectPoint?: (lat: number, lng: number, suggestedLabel?: string) => void;
  onSelectZone?: (zone: MapZoneItem) => void;
  height?: string;
}

export const AreaMapPicker: React.FC<AreaMapPickerProps> = ({
  centerLat,
  centerLng,
  radiusKm = 2.5,
  zones = [],
  shops = [],
  selectedZoneId,
  onSelectPoint,
  onSelectZone,
  height = '240px',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [centerLat || 27.7172, centerLng || 85.324],
      zoom: 13,
      zoomControl: true,
    });
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => map.invalidateSize({ animate: false }))
        : null;
    resizeObserver?.observe(container);

    return () => {
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Attach map click listener when onSelectPoint is supplied
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !onSelectPoint) return;

    const handleClick = async (ev: L.LeafletMouseEvent) => {
      const lat = Math.round(ev.latlng.lat * 10000) / 10000;
      const lng = Math.round(ev.latlng.lng * 10000) / 10000;
      onSelectPoint(lat, lng);

      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=15`
        );
        if (res.ok) {
          const data = await res.json();
          const addr = data?.address || {};
          const suggested =
            addr.suburb ||
            addr.neighbourhood ||
            addr.city_district ||
            addr.municipality ||
            addr.town ||
            addr.village ||
            '';
          if (suggested) {
            onSelectPoint(lat, lng, suggested);
          }
        }
      } catch {
        // Offline / rate-limit fallback silently keeps coordinates
      }
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [onSelectPoint]);

  // Draw existing area zones and active target circle
  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // Draw existing Area coverage circles if provided
    for (const z of zones) {
      if (typeof z.centerLat !== 'number' || typeof z.centerLng !== 'number') continue;
      const isSel = String(z.id) === String(selectedZoneId);
      const circle = L.circle([z.centerLat, z.centerLng], {
        radius: (z.radiusKm || 2.5) * 1000,
        color: isSel ? '#f97316' : '#0284c7',
        weight: isSel ? 3 : 1.5,
        fillColor: isSel ? '#f97316' : '#0096C7',
        fillOpacity: isSel ? 0.25 : 0.1,
      }).addTo(group);

      circle.bindTooltip(
        `<div style="font-size:11px;font-weight:700;">${z.name}${z.mainStoreName ? `<br/><span style="font-weight:500;">${z.mainStoreName}</span>` : ''}</div>`,
        { direction: 'top' }
      );

      if (onSelectZone) {
        circle.on('click', () => onSelectZone(z));
      }
    }

    // Render all shops on the map so no shop is left uncovered
    for (const s of shops) {
      if (typeof s.lat !== 'number' || typeof s.lng !== 'number') continue;
      L.circleMarker([s.lat, s.lng], {
        radius: 5,
        color: '#ffffff',
        weight: 1.5,
        fillColor: '#8b5cf6',
        fillOpacity: 0.95,
      })
        .addTo(group)
        .bindTooltip(`<div style="font-size:11px;font-weight:700;">Shop: ${s.name}</div>`, { direction: 'top' });
    }

    // Active draggable target point & coverage circle when picking point
    if (onSelectPoint && typeof centerLat === 'number' && typeof centerLng === 'number') {
      L.circle([centerLat, centerLng], {
        radius: (radiusKm || 2.5) * 1000,
        color: '#0096C7',
        weight: 2,
        fillColor: '#0096C7',
        fillOpacity: 0.16,
      }).addTo(group);

      const marker = L.marker([centerLat, centerLng], {
        icon: L.divIcon({
          className: 'area-target-pin',
          html: `<div style="width:18px;height:18px;border-radius:9999px;background:#f97316;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.45);transform:translate(-50%,-50%);cursor:grab;"></div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        draggable: true,
      }).addTo(group);

      marker.on('dragend', (ev: any) => {
        const ll = ev.target.getLatLng();
        onSelectPoint(
          Math.round(ll.lat * 10000) / 10000,
          Math.round(ll.lng * 10000) / 10000
        );
      });
    }

    if (typeof centerLat === 'number' && typeof centerLng === 'number') {
      map.panTo([centerLat, centerLng], { animate: true });
    }
  }, [centerLat, centerLng, radiusKm, zones, selectedZoneId, onSelectPoint, onSelectZone]);

  return (
    <div className="rounded-xl overflow-hidden border border-slate-200 relative" style={{ height }}>
      <div ref={containerRef} className="w-full h-full z-0" />
    </div>
  );
};

export default AreaMapPicker;
