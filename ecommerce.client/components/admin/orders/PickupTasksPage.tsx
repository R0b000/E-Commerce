import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Breadcrumb, Tag } from 'antd';
import {
  SyncOutlined,
  CheckCircleOutlined,
  CarOutlined,
  EnvironmentOutlined,
  ShopOutlined,
  InboxOutlined,
  LeftOutlined,
  SendOutlined,
  LockOutlined,
  RocketOutlined,
  CompassOutlined,
} from '@ant-design/icons';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { useToast } from '../../../context/ToastContext';
import { AppButton, AppSelect } from 'shared-components';

const TASK_STATUS_META: Record<string, { label: string; color: string }> = {
  pending_pickup: { label: 'Ready to Collect', color: 'gold' },
  assigned: { label: 'Ready on Route', color: 'blue' },
  picked_up: { label: 'Collected (PIN Verified)', color: 'orange' },
  delivered_to_hub: { label: 'Submitted to Main Store', color: 'green' },
  cancelled: { label: 'Cancelled', color: 'red' },
};

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createRiderIcon(): L.DivIcon {
  return L.divIcon({
    className: 'rider-origin-pin',
    html: `
      <div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);cursor:grab;">
        <div style="background:#f97316;color:#fff;padding:2px 9px;border-radius:9999px;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.28);margin-bottom:3px;border:1.5px solid #fff;">
          Rider · You
        </div>
        <div style="width:16px;height:16px;border-radius:9999px;background:#f97316;border:3px solid #ffffff;box-shadow:0 0 0 4px rgba(249,115,22,0.28),0 2px 8px rgba(0,0,0,0.4);"></div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function createHubIcon(labelText: string): L.DivIcon {
  const safeLabel = escapeHtml(labelText);
  return L.divIcon({
    className: 'mainstore-hub-pin',
    html: `
      <div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
        <div style="background:#0f172a;color:#fff;padding:3px 10px;border-radius:9999px;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.3);margin-bottom:3px;border:1.5px solid #fff;">
          ${safeLabel}
        </div>
        <div style="width:16px;height:16px;border-radius:4px;background:#0f172a;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.45);"></div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function createSellerStopIcon(
  seq: number | null,
  sellerName: string,
  status: string,
  isSelected: boolean
): L.DivIcon {
  const isCollected = status === 'picked_up';
  const isDone = status === 'delivered_to_hub';
  const bg = isDone ? '#10b981' : isCollected ? '#16a34a' : isSelected ? '#f97316' : '#0096C7';
  const badge = isDone ? '✓' : isCollected ? '✓' : seq ? String(seq) : '•';
  const shortName = sellerName.length > 18 ? `${sellerName.slice(0, 16)}…` : sellerName;
  return L.divIcon({
    className: 'seller-stop-pin',
    html: `
      <div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);cursor:pointer;">
        <div style="background:${bg};color:#fff;padding:2px 8px;border-radius:9999px;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.28);margin-bottom:3px;border:${isSelected ? '2px solid #0f172a' : '1.5px solid #fff'};display:flex;align-items:center;gap:4px;">
          <span style="background:rgba(255,255,255,0.25);padding:0 5px;border-radius:999px;font-size:9px;">${badge}</span>
          <span>${escapeHtml(shortName)}</span>
        </div>
        <div style="width:14px;height:14px;border-radius:9999px;background:${bg};border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.4);"></div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export const PickupTasksPage: React.FC = () => {
  const { showToast } = useToast();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);

  const [tasks, setTasks] = useState<any[]>([]);
  const [roadRouteCoords, setRoadRouteCoords] = useState<[number, number][] | null>(null);
  const [activeLegCoords, setActiveLegCoords] = useState<[number, number][] | null>(null);
  const [roadMetrics, setRoadMetrics] = useState<{ km: number; mins: number } | null>(null);
  const [hubLocation, setHubLocation] = useState<{ name: string; address: string; areaName?: string; lat: number; lng: number }>({
    name: 'Main Store Hub',
    address: 'Kathmandu Main Store',
    lat: 27.7172,
    lng: 85.324,
  });
  const [areaHubs, setAreaHubs] = useState<any[]>([]);
  const [selectedHubFilter, setSelectedHubFilter] = useState('all');
  const [riderPos, setRiderPos] = useState<{ lat: number; lng: number }>({ lat: 27.709, lng: 85.315 });
  const [usingRealGps, setUsingRealGps] = useState(false);
  const [routeSummary, setRouteSummary] = useState<{
    stopsCount: number;
    totalRouteKm: number;
    lastLegToHubKm: number;
  }>({ stopsCount: 0, totalRouteKm: 0, lastLegToHubKm: 0 });

  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [journeyStarted, setJourneyStarted] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [submittingPin, setSubmittingPin] = useState(false);
  const [submittingHub, setSubmittingHub] = useState(false);

  const loadTasks = useCallback(
    async (latVal = riderPos.lat, lngVal = riderPos.lng) => {
      setLoading(true);
      try {
        const res = await ecommerceService.getPickupTasks({
          status: statusFilter,
          mainStoreId: selectedHubFilter !== 'all' ? selectedHubFilter : undefined,
          lat: latVal,
          lng: lngVal,
        });
        if (res.success && res.data) {
          setTasks(res.data.tasks || []);
          if (res.data.hubLocation) setHubLocation(res.data.hubLocation);
          if (Array.isArray(res.data.areaHubs)) setAreaHubs(res.data.areaHubs);
          if (res.data.routeSummary) setRouteSummary(res.data.routeSummary);
        }
      } catch {
        showToast('Failed to load pickup route', 'error');
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [statusFilter, selectedHubFilter, riderPos.lat, riderPos.lng]
  );

  // Detect browser geolocation on mount (gracefully fallback to Kathmandu test point if denied)
  const detectMyGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      showToast('Browser geolocation unavailable — drag "Rider · You" pin on map to set position.', 'info');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 10000) / 10000;
        const lng = Math.round(pos.coords.longitude * 10000) / 10000;
        setRiderPos({ lat, lng });
        setUsingRealGps(true);
        showToast('Rider GPS position updated! Collection route recalculated.', 'success');
      },
      () => {
        showToast('GPS permission denied — drag the orange Rider pin anywhere on map.', 'info');
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  }, [showToast]);

  useEffect(() => {
    loadTasks(riderPos.lat, riderPos.lng);
  }, [loadTasks, riderPos.lat, riderPos.lng]);

  // Derived route collections
  const readyStops = useMemo(
    () =>
      tasks
        .filter((t) => ['pending_pickup', 'assigned'].includes(t.status))
        .sort((a, b) => (a.routeSequence || 999) - (b.routeSequence || 999)),
    [tasks]
  );
  const collectedTasks = useMemo(() => tasks.filter((t) => t.status === 'picked_up'), [tasks]);
  const deliveredTasks = useMemo(() => tasks.filter((t) => t.status === 'delivered_to_hub'), [tasks]);

  const selectedTask = useMemo(
    () => tasks.find((t) => String(t._id) === String(selectedTaskId)) || null,
    [tasks, selectedTaskId]
  );

  // Clear PIN field when switching selected seller
  useEffect(() => {
    setPinInput('');
    setPinError('');
  }, [selectedTaskId]);

  // Initialize Leaflet Map
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [riderPos.lat, riderPos.lng],
      zoom: 13,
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
    routeLayerRef.current = L.layerGroup().addTo(map);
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
      routeLayerRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch real street-following driving route from OSRM: Rider -> Ready Sellers -> Main Store Hub
  useEffect(() => {
    const waypoints: [number, number][] = [[riderPos.lat, riderPos.lng]];
    for (const s of readyStops) {
      if (typeof s.sellerLat === 'number' && typeof s.sellerLng === 'number') {
        waypoints.push([s.sellerLat, s.sellerLng]);
      }
    }
    if (readyStops.length > 0 || collectedTasks.length > 0) {
      waypoints.push([hubLocation.lat, hubLocation.lng]);
    }

    if (waypoints.length < 2) {
      setRoadRouteCoords(null);
      setActiveLegCoords(null);
      setRoadMetrics(null);
      return;
    }

    const controller = new AbortController();
    const coordStr = waypoints.map(([lat, lng]) => `${lng},${lat}`).join(';');
    const url = `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson&steps=true`;

    fetch(url, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const route = data?.routes?.[0];
        if (!route?.geometry?.coordinates?.length) {
          setRoadRouteCoords(null);
          setActiveLegCoords(null);
          setRoadMetrics(null);
          return;
        }
        const fullLine: [number, number][] = route.geometry.coordinates.map(
          ([lng, lat]: [number, number]) => [lat, lng]
        );
        setRoadRouteCoords(fullLine);
        setRoadMetrics({
          km: Math.round((route.distance / 1000) * 100) / 100,
          mins: Math.max(2, Math.round(route.duration / 60)),
        });

        // First leg (Rider -> immediate next stop / Main Store Hub)
        const firstLegSteps = route.legs?.[0]?.steps;
        if (Array.isArray(firstLegSteps) && firstLegSteps.length > 0) {
          const legPts: [number, number][] = [];
          for (const st of firstLegSteps) {
            const coords = st.geometry?.coordinates;
            if (Array.isArray(coords)) {
              for (const [lng, lat] of coords) {
                legPts.push([lat, lng]);
              }
            }
          }
          setActiveLegCoords(legPts.length >= 2 ? legPts : null);
        } else {
          setActiveLegCoords(null);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setRoadRouteCoords(null);
          setActiveLegCoords(null);
          setRoadMetrics(null);
        }
      });

    return () => controller.abort();
  }, [riderPos, hubLocation, readyStops, collectedTasks]);

  // Draw road polyline cleanly whenever street geometry updates
  useEffect(() => {
    const rGroup = routeLayerRef.current;
    if (!rGroup) return;
    rGroup.clearLayers();

    const fallbackCoords: L.LatLngExpression[] = [[riderPos.lat, riderPos.lng]];
    for (const s of readyStops) {
      if (typeof s.sellerLat === 'number' && typeof s.sellerLng === 'number') {
        fallbackCoords.push([s.sellerLat, s.sellerLng]);
      }
    }
    if (readyStops.length > 0 || collectedTasks.length > 0) {
      fallbackCoords.push([hubLocation.lat, hubLocation.lng]);
    }

    const lineToRender = roadRouteCoords || fallbackCoords;
    if (lineToRender.length >= 2) {
      // Soft halo under-stroke for road clarity
      L.polyline(lineToRender, {
        color: '#ffffff',
        weight: 7,
        opacity: 0.75,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(rGroup);

      L.polyline(lineToRender, {
        color: journeyStarted ? '#0284c7' : '#64748b',
        weight: 4,
        opacity: journeyStarted ? 0.85 : 0.65,
        dashArray: roadRouteCoords ? (journeyStarted ? undefined : '6, 8') : '6, 8',
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(rGroup);
    }

    // Highlight active next-stop leg in vibrant orange/cyan when navigating along streets
    if (journeyStarted && activeLegCoords && activeLegCoords.length >= 2) {
      L.polyline(activeLegCoords, {
        color: '#f97316',
        weight: 5,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(rGroup);
    }
  }, [roadRouteCoords, activeLegCoords, riderPos, hubLocation, readyStops, collectedTasks, journeyStarted]);

  // Re-plot markers when rider position, journey, or tasks update
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: L.LatLngExpression[] = [[riderPos.lat, riderPos.lng], [hubLocation.lat, hubLocation.lng]];

    // Draggable Rider Marker (Current Position)
    const riderMarker = L.marker([riderPos.lat, riderPos.lng], {
      icon: createRiderIcon(),
      draggable: true,
      zIndexOffset: 900,
    }).addTo(group);
    riderMarker.on('dragend', (ev: any) => {
      const ll = ev.target.getLatLng();
      setUsingRealGps(false);
      setRiderPos({
        lat: Math.round(ll.lat * 10000) / 10000,
        lng: Math.round(ll.lng * 10000) / 10000,
      });
    });

    // 3. Main Store Hub Marker
    const hubMarker = L.marker([hubLocation.lat, hubLocation.lng], {
      icon: createHubIcon(hubLocation.name || 'Main Store Hub'),
      zIndexOffset: 750,
    }).addTo(group);
    hubMarker.on('click', () => {
      setSelectedTaskId(null);
    });

    // 4. Seller Stop Markers
    const visibleStops =
      journeyStarted && readyStops.length > 0
        ? [...readyStops, ...collectedTasks]
        : [...readyStops, ...collectedTasks, ...deliveredTasks];

    for (const task of visibleStops) {
      if (typeof task.sellerLat !== 'number' || typeof task.sellerLng !== 'number') continue;
      boundsPoints.push([task.sellerLat, task.sellerLng]);
      const isSelected = String(task._id) === String(selectedTaskId);
      const marker = L.marker([task.sellerLat, task.sellerLng], {
        icon: createSellerStopIcon(task.routeSequence, task.sellerName || 'Seller', task.status, isSelected),
        zIndexOffset: isSelected ? 850 : 600,
      }).addTo(group);

      marker.on('click', () => {
        setSelectedTaskId(String(task._id));
        map.panTo([task.sellerLat, task.sellerLng], { animate: true });
      });
    }

    if (boundsPoints.length >= 2 && !selectedTaskId) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [55, 55], maxZoom: 14 });
    }
  }, [
    riderPos,
    hubLocation,
    readyStops,
    collectedTasks,
    deliveredTasks,
    journeyStarted,
    selectedTaskId,
  ]);

  const handleStartJourney = () => {
    setJourneyStarted(true);
    if (readyStops.length > 0) {
      const firstStop = readyStops[0];
      setSelectedTaskId(String(firstStop._id));
      if (mapRef.current && typeof firstStop.sellerLat === 'number') {
        mapRef.current.flyTo([firstStop.sellerLat, firstStop.sellerLng], 14, { duration: 0.6 });
      }
      showToast(`Journey started! Follow Stop 1: ${firstStop.sellerName}.`, 'success');
    } else if (collectedTasks.length > 0) {
      showToast('All stops collected! Head to Main Store Hub to submit.', 'info');
    } else {
      showToast('No ready seller pickups queued yet.', 'info');
    }
  };

  const handleConfirmPickupWithPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask) return;
    const cleanPin = pinInput.trim();
    if (!/^\d{4}$/.test(cleanPin)) {
      setPinError('Enter the 4-digit code given by the seller.');
      return;
    }

    setPinError('');
    setSubmittingPin(true);
    try {
      const res = await ecommerceService.updatePickupTaskStatus(selectedTask._id, {
        status: 'picked_up',
        pickupPin: cleanPin,
      });
      if (res.success) {
        showToast(`PIN verified! Collected Order #${selectedTask.orderNumber}.`, 'success');
        setPinInput('');
        const nextStop = readyStops.find((s) => String(s._id) !== String(selectedTask._id));
        await loadTasks(riderPos.lat, riderPos.lng);
        if (nextStop) {
          setSelectedTaskId(String(nextStop._id));
          if (mapRef.current && typeof nextStop.sellerLat === 'number') {
            mapRef.current.flyTo([nextStop.sellerLat, nextStop.sellerLng], 14, { duration: 0.6 });
          }
        } else {
          setSelectedTaskId(null);
          showToast('All route items collected! Proceed to Main Store Hub to submit.', 'success');
        }
      } else {
        const msg = res.messages?.[0] || 'Incorrect 4-digit PIN.';
        setPinError(msg);
        showToast(msg, 'error');
      }
    } catch (err: any) {
      const msg = err?.response?.data?.messages?.[0] || 'PIN verification failed.';
      setPinError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmittingPin(false);
    }
  };

  const handleDropSingleToHub = async (taskId: string) => {
    setSubmittingHub(true);
    try {
      const res = await ecommerceService.submitCollectedToMainStore({ taskIds: [taskId] });
      if (res.success) {
        showToast('Submitted to Main Store! Main Store dispatch updated.', 'success');
        setSelectedTaskId(null);
        await loadTasks(riderPos.lat, riderPos.lng);
      } else {
        showToast(res.messages?.[0] || 'Failed to submit to Main Store', 'error');
      }
    } catch {
      showToast('Error submitting to Main Store', 'error');
    } finally {
      setSubmittingHub(false);
    }
  };

  const handleSubmitAllToMainStore = async () => {
    if (collectedTasks.length === 0) {
      showToast('Collect at least one seller order first before submitting.', 'error');
      return;
    }
    setSubmittingHub(true);
    try {
      const res = await ecommerceService.submitCollectedToMainStore({
        taskIds: collectedTasks.map((t) => String(t._id)),
      });
      if (res.success) {
        showToast(
          res.messages?.[0] || `Submitted ${collectedTasks.length} collected order(s) to Main Store!`,
          'success'
        );
        setSelectedTaskId(null);
        setJourneyStarted(false);
        await loadTasks(riderPos.lat, riderPos.lng);
      } else {
        showToast(res.messages?.[0] || 'Failed to submit to Main Store', 'error');
      }
    } catch {
      showToast('Error submitting collected items', 'error');
    } finally {
      setSubmittingHub(false);
    }
  };

  const focusSellerStop = (task: any) => {
    setSelectedTaskId(String(task._id));
    if (mapRef.current && typeof task.sellerLat === 'number' && typeof task.sellerLng === 'number') {
      mapRef.current.flyTo([task.sellerLat, task.sellerLng], 15, { duration: 0.5 });
    }
  };

  return (
    <div className="w-full h-full flex flex-col min-h-0 overflow-hidden font-['Poppins','Inter',sans-serif] space-y-2.5">
      {/* Breadcrumb */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
        <Breadcrumb
          className="text-[11px] leading-none text-slate-500 [&_*]:border-0 font-semibold"
          items={[
            {
              title: (
                <Link to="/portal" className="text-slate-500 hover:text-[#0096C7] transition-colors font-semibold">
                  Portal
                </Link>
              ),
            },
            { title: <span className="text-slate-500 font-semibold">Task</span> },
            { title: <span className="text-slate-800 font-bold">Orders Pickup</span> },
          ]}
        />
      </div>

      {/* Main Two-Column Map + Rider Route Collection Panel */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row items-stretch gap-3 sm:gap-4 overflow-hidden">
        {/* Left Main Area: Live Map + Top Route Controls */}
        <div className="flex-1 min-w-0 h-full bg-white rounded-2xl shadow-xs overflow-hidden flex flex-col">
          {/* Map Top Toolbar */}
          <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 bg-white shrink-0">
            <h3 className="text-base font-bold text-slate-900 tracking-tight whitespace-nowrap flex items-center gap-2">
              <CarOutlined className="text-[#0096C7]" />
              <span>Rider Collection Route Map</span>
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              {areaHubs.length > 0 && (
                <div className="w-[185px]">
                  <AppSelect
                    value={selectedHubFilter}
                    onChange={(val) => setSelectedHubFilter(String(val || 'all'))}
                    options={[
                      { label: 'All Area Main Stores', value: 'all' },
                      ...areaHubs.map((h) => ({
                        label: `${h.name} (${h.areaName})`,
                        value: h.id,
                      })),
                    ]}
                  />
                </div>
              )}

              <div className="w-[155px]">
                <AppSelect
                  value={statusFilter}
                  onChange={(val) => setStatusFilter(String(val || 'all'))}
                  options={[
                    { label: 'All Route Stops', value: 'all' },
                    { label: 'Ready to Collect', value: 'available' },
                    { label: 'Collected (In Bag)', value: 'picked_up' },
                    { label: 'At Main Store', value: 'delivered_to_hub' },
                  ]}
                />
              </div>

              <AppButton variant="outlined" size="small" onClick={detectMyGps}>
                <CompassOutlined /> {usingRealGps ? 'GPS Active' : 'Use My GPS'}
              </AppButton>

              <AppButton variant="outlined" size="small" onClick={() => loadTasks(riderPos.lat, riderPos.lng)}>
                <SyncOutlined spin={loading} /> Refresh
              </AppButton>
            </div>
          </div>

          {/* Interactive Leaflet Map Canvas */}
          <div className="flex-1 min-h-0 relative">
            <div ref={mapContainerRef} className="w-full h-full z-0" />

            {/* Top-Left Live Route Telemetry Overlay */}
            <div className="absolute top-3 left-3 z-[400] bg-white/95 backdrop-blur rounded-xl shadow-md px-3 py-2 text-[11px] flex flex-wrap items-center gap-3 pointer-events-none">
              <span className="font-bold text-slate-900">
                {journeyStarted ? 'Journey Active' : 'Route Ready'}
              </span>
              <span className="text-slate-500">
                <strong className="text-[#0096C7]">{readyStops.length}</strong> stop(s) remaining
              </span>
              <span className="text-slate-500">
                Road Route:{' '}
                <strong className="text-slate-800">
                  {roadMetrics ? `${roadMetrics.km} km · ~${roadMetrics.mins} min` : `${routeSummary.totalRouteKm} km`}
                </strong>
              </span>
              <span className="text-[10px] text-slate-400">
                Drag orange pin to move Rider position
              </span>
            </div>

            {/* Bottom-Left Map Legend */}
            <div className="absolute bottom-3 left-3 z-[400] bg-white/95 backdrop-blur rounded-xl shadow-md px-3 py-1.5 flex flex-wrap items-center gap-3 text-[10px] font-semibold text-slate-700 pointer-events-none">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#f97316]" /> Rider (You)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0096C7]" /> Seller Stop (#)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Collected
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-900" /> Main Store Hub
              </span>
            </div>
          </div>
        </div>

        {/* Right Panel: Journey Controls + Route Stops OR Selected Seller Packed Order + 4-Digit PIN */}
        <div className="w-full lg:w-[340px] xl:w-[385px] shrink-0 h-full flex flex-col gap-3 overflow-hidden">
          {/* Card 1: Start Journey / Submit to Main Store Action Card */}
          <div className="bg-white rounded-2xl shadow-xs p-3.5 space-y-2.5 shrink-0">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-900">
                {journeyStarted ? 'Active Collection Run' : 'Ready to Collect'}
              </span>
              <span className="text-[11px] font-bold text-[#0096C7] bg-sky-50 px-2.5 py-0.5 rounded-full">
                {readyStops.length} Ready · {collectedTasks.length} Collected
              </span>
            </div>

            {!journeyStarted ? (
              <button
                type="button"
                onClick={handleStartJourney}
                className="w-full h-[36px] rounded-xl bg-gradient-to-r from-[#0284c7] to-[#0369a1] hover:opacity-95 text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-xs cursor-pointer transition"
              >
                <RocketOutlined />
                <span>Start Collection Journey</span>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setJourneyStarted(false)}
                  className="h-[34px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs cursor-pointer transition"
                >
                  Pause Route
                </button>
                <button
                  type="button"
                  disabled={submittingHub || collectedTasks.length === 0}
                  onClick={handleSubmitAllToMainStore}
                  className="h-[34px] rounded-xl bg-[#f97316] hover:bg-[#ea580c] disabled:opacity-45 disabled:cursor-not-allowed text-white font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition shadow-xs"
                >
                  <SendOutlined />
                  <span>{submittingHub ? 'Submitting...' : `Submit Hub (${collectedTasks.length})`}</span>
                </button>
              </div>
            )}

            {!journeyStarted && collectedTasks.length > 0 && (
              <button
                type="button"
                disabled={submittingHub}
                onClick={handleSubmitAllToMainStore}
                className="w-full h-[32px] rounded-xl bg-[#f97316] hover:bg-[#ea580c] disabled:opacity-60 text-white font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition shadow-xs"
              >
                <SendOutlined />
                <span>Submit Collected to Main Store ({collectedTasks.length})</span>
              </button>
            )}
          </div>

          {/* Card 2: Selected Seller Packed Order (Rider POV + 4-Digit PIN) OR Route List */}
          <div className="flex-1 min-h-0 bg-white rounded-2xl shadow-xs overflow-hidden flex flex-col">
            {selectedTask ? (
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                {/* Back to Route Bar */}
                <div className="px-4 py-2.5 flex items-center justify-between border-b border-slate-100 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedTaskId(null)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0096C7] hover:underline cursor-pointer"
                  >
                    <LeftOutlined className="text-[10px]" /> All Route Stops
                  </button>
                  <Tag color={(TASK_STATUS_META[selectedTask.status] || { color: 'default' }).color} className="m-0 font-semibold text-[10px]">
                    {(TASK_STATUS_META[selectedTask.status] || { label: selectedTask.status }).label}
                  </Tag>
                </div>

                {/* Seller & Packed Order Body */}
                <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3.5">
                  <div className="p-3 rounded-xl bg-sky-50/70 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <ShopOutlined className="text-[#0096C7]" />
                        {selectedTask.sellerName}
                      </span>
                      {selectedTask.routeSequence && (
                        <span className="px-2 py-0.5 rounded-full bg-[#0096C7] text-white text-[10px] font-bold">
                          Stop #{selectedTask.routeSequence}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-600 flex items-center gap-1">
                      <EnvironmentOutlined className="text-[#0096C7]" />
                      <span>{selectedTask.sellerAddress || selectedTask.area}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center justify-between pt-1">
                      <span className="font-mono font-semibold text-[#0096C7]">
                        Order #{selectedTask.orderNumber} · {selectedTask.taskNumber}
                      </span>
                      {typeof selectedTask.distanceFromRiderKm === 'number' && (
                        <span className="font-semibold text-slate-700">
                          {selectedTask.distanceFromRiderKm} km away
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Packed Order Items */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <InboxOutlined className="text-[#0096C7]" />
                      <span>Seller Packed Order ({(selectedTask.items || []).length} item(s))</span>
                    </div>
                    <div className="space-y-1.5">
                      {(selectedTask.items || []).map((item: any, idx: number) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-xl bg-slate-50 flex items-center justify-between gap-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {item.image && (
                              <img
                                src={item.image}
                                alt={item.name}
                                className="w-9 h-9 rounded-lg object-cover shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 truncate">{item.name}</div>
                              <div className="text-[11px] text-slate-500">Qty: {item.quantity}</div>
                            </div>
                          </div>
                          <Tag color="green" className="m-0 text-[10px] font-bold shrink-0">
                            Packed
                          </Tag>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Rider 4-Digit Confirmation PIN Form (When ready for pickup) */}
                  {['pending_pickup', 'assigned'].includes(selectedTask.status) && (
                    <form
                      onSubmit={handleConfirmPickupWithPin}
                      className="p-3.5 rounded-xl bg-orange-50/70 space-y-2.5"
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                        <LockOutlined className="text-[#f97316]" />
                        <span>Confirm Order Pickup (4-Digit Seller PIN)</span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-snug">
                        Ask <strong>{selectedTask.sellerName}</strong> for the 4-digit Pickup PIN shown on their order card and enter it below to confirm collection.
                      </p>

                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={pinInput}
                        onChange={(e) => {
                          setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                          if (pinError) setPinError('');
                        }}
                        placeholder="Enter 4-digit PIN"
                        className="w-full h-10 px-3 rounded-xl bg-white border border-orange-200 focus:outline-none focus:border-[#0096C7] text-center font-mono text-lg font-extrabold tracking-[0.45em] text-slate-900"
                      />

                      {pinError && (
                        <div className="text-[11px] font-semibold text-rose-600">{pinError}</div>
                      )}

                      <button
                        type="submit"
                        disabled={submittingPin || pinInput.length !== 4}
                        className="w-full h-[36px] rounded-xl bg-[#0096C7] hover:bg-[#0083ae] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition shadow-xs"
                      >
                        <CheckCircleOutlined />
                        <span>{submittingPin ? 'Verifying PIN...' : 'Confirm Order'}</span>
                      </button>
                    </form>
                  )}

                  {selectedTask.status === 'picked_up' && (
                    <div className="p-3.5 rounded-xl bg-emerald-50 space-y-2.5">
                      <div className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                        <CheckCircleOutlined /> PIN Verified · Order in Your Bag
                      </div>
                      <p className="text-[11px] text-emerald-700 leading-snug">
                        Head to <strong>{hubLocation.name}</strong> and submit this handoff to unlock Main Store dispatch.
                      </p>
                      <button
                        type="button"
                        disabled={submittingHub}
                        onClick={() => handleDropSingleToHub(selectedTask._id)}
                        className="w-full h-[34px] rounded-xl bg-[#f97316] hover:bg-[#ea580c] disabled:opacity-60 text-white font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
                      >
                        <SendOutlined />
                        <span>{submittingHub ? 'Submitting...' : 'Submit to Main Store'}</span>
                      </button>
                    </div>
                  )}

                  {selectedTask.status === 'delivered_to_hub' && (
                    <div className="p-3 rounded-xl bg-emerald-50 text-xs font-semibold text-emerald-700 flex items-center gap-2">
                      <CheckCircleOutlined /> Submitted and received at Main Store Hub.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Ordered Route Stops List */
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between shrink-0">
                  <span className="text-xs font-bold text-slate-900">
                    {journeyStarted ? 'Collection Route Order' : 'Scheduled Seller Stops'}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-400">
                    Click stop or map pin
                  </span>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
                  {loading && tasks.length === 0 ? (
                    <div className="text-xs text-slate-400 text-center py-10">Loading collection route...</div>
                  ) : tasks.length === 0 ? (
                    <div className="text-xs text-slate-400 text-center py-10">
                      No ready seller orders right now. Sellers mark orders Ready on Seller Orders.
                    </div>
                  ) : (
                    <>
                      {/* Ready Stops in Route Sequence */}
                      {readyStops.map((stop) => (
                        <div
                          key={stop._id}
                          onClick={() => focusSellerStop(stop)}
                          className="p-3 rounded-xl bg-sky-50/50 hover:bg-sky-100/70 cursor-pointer transition flex items-start justify-between gap-2.5"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span className="w-6 h-6 rounded-full bg-[#0096C7] text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                              {stop.routeSequence || '•'}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 truncate">{stop.sellerName}</div>
                              <div className="text-[11px] text-slate-500 truncate">
                                #{stop.orderNumber} · {(stop.items || []).length} item(s) · {stop.area}
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="block text-[10px] font-bold text-[#0096C7]">
                              {stop.distanceFromRiderKm ?? 0} km
                            </span>
                            <Tag color="blue" className="m-0 text-[9px] font-bold mt-0.5">
                              Collect
                            </Tag>
                          </div>
                        </div>
                      ))}

                      {/* Already Collected Stops (Ready for Main Store Submission) */}
                      {collectedTasks.map((stop) => (
                        <div
                          key={stop._id}
                          onClick={() => focusSellerStop(stop)}
                          className="p-3 rounded-xl bg-emerald-50/60 hover:bg-emerald-100/70 cursor-pointer transition flex items-start justify-between gap-2.5"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                              ✓
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 truncate">{stop.sellerName}</div>
                              <div className="text-[11px] text-emerald-700 truncate">
                                #{stop.orderNumber} · In Rider Bag
                              </div>
                            </div>
                          </div>
                          <Tag color="orange" className="m-0 text-[9px] font-bold shrink-0">
                            To Hub
                          </Tag>
                        </div>
                      ))}

                      {/* Delivered History */}
                      {deliveredTasks.slice(0, 8).map((stop) => (
                        <div
                          key={stop._id}
                          onClick={() => focusSellerStop(stop)}
                          className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 cursor-pointer transition flex items-center justify-between gap-2 opacity-75"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-700 truncate">{stop.sellerName}</div>
                            <div className="text-[10px] text-slate-400">#{stop.orderNumber}</div>
                          </div>
                          <Tag color="green" className="m-0 text-[9px] font-bold shrink-0">
                            At Hub
                          </Tag>
                        </div>
                      ))}

                      {/* Final Stop: Main Store Hub Dropoff */}
                      {(readyStops.length > 0 || collectedTasks.length > 0) && (
                        <div className="p-3 rounded-xl bg-slate-900 text-white space-y-2 mt-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold flex items-center gap-1.5">
                              <InboxOutlined className="text-[#38bdf8]" />
                              Final Stop: {hubLocation.name}
                            </span>
                            <span className="text-[10px] text-slate-300">
                              {routeSummary.lastLegToHubKm} km leg
                            </span>
                          </div>
                          {collectedTasks.length > 0 && (
                            <button
                              type="button"
                              disabled={submittingHub}
                              onClick={handleSubmitAllToMainStore}
                              className="w-full h-[32px] rounded-lg bg-[#f97316] hover:bg-[#ea580c] text-white font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
                            >
                              <SendOutlined />
                              <span>
                                {submittingHub
                                  ? 'Submitting...'
                                  : `Submit ${collectedTasks.length} Order(s) to Main Store`}
                              </span>
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PickupTasksPage;
