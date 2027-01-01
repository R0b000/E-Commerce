import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Breadcrumb, Tag, Dropdown } from 'antd';
import {
  SyncOutlined,
  SearchOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  ShopOutlined,
  BranchesOutlined,
  TeamOutlined,
  DownloadOutlined,
  LeftOutlined,
  RightOutlined,
  DownOutlined,
  CloseOutlined,
  InboxOutlined,
  EnvironmentOutlined,
} from '@ant-design/icons';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { useToast } from '../../../context/ToastContext';
import { AppTable, AppButton, AppInput, AppSelect, TableSkeleton } from 'shared-components';
import { AreaMapPicker, MapZoneItem } from './AreaMapPicker';

type HierarchyTab = 'sellers' | 'districts' | 'areas' | 'main_stores' | 'so_mapping' | 'riders';

const RIGHT_SETUP_MENUS: { key: HierarchyTab; label: string; icon: React.ReactNode }[] = [
  { key: 'so_mapping', label: 'SO Setup', icon: <TeamOutlined /> },
  { key: 'areas', label: 'Area Setup', icon: <BranchesOutlined /> },
  { key: 'main_stores', label: 'Main Store Setup', icon: <InboxOutlined /> },
  { key: 'riders', label: 'Rider Setup', icon: <TeamOutlined /> },
];

const generateAreaCode = (name: string) => {
  const clean = (name || 'AREA')
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .trim()
    .split(/\s+/)
    .map((w) => w.slice(0, 3).toUpperCase())
    .join('')
    .slice(0, 6) || 'ZONE';
  const suffix = String(Math.floor(10 + Math.random() * 90));
  return `AREA-${clean}-${suffix}`;
};

export const TerritoryHierarchyPage: React.FC = () => {
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<HierarchyTab>('areas');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [sellerAssignments, setSellerAssignments] = useState<any[]>([]);
  const [districts, setDistricts] = useState<any[]>([]);
  const [areas, setAreas] = useState<any[]>([]);
  const [mainStores, setMainStores] = useState<any[]>([]);
  const [salesOfficers, setSalesOfficers] = useState<string[]>([]);
  const [riders, setRiders] = useState<any[]>([]);
  const [municipalitiesByDistrict, setMunicipalitiesByDistrict] = useState<
    Record<string, { name: string; wards: number; lat: number; lng: number }[]>
  >({});
  const [customWardInput, setCustomWardInput] = useState('');

  // Cascading Top Filters (Status, District, Area, Main Store, SO + Search)
  const [statusFilter, setStatusFilter] = useState('all');
  const [districtFilter, setDistrictFilter] = useState('all');
  const [areaFilter, setAreaFilter] = useState('all');
  const [mainStoreFilter, setMainStoreFilter] = useState('all');
  const [soFilter, setSoFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  // Modals
  const [assignSellerModal, setAssignSellerModal] = useState<any | null>(null);
  const [assignDistrictId, setAssignDistrictId] = useState('');
  const [assignAreaId, setAssignAreaId] = useState('');
  const [assignSoName, setAssignSoName] = useState('');

  const [districtModal, setDistrictModal] = useState<any | null>(null);
  const [districtForm, setDistrictForm] = useState({ name: '', code: '', zoneName: 'Bagmati', province: 'Bagmati Province' });

  const [areaModal, setAreaModal] = useState<any | null>(null);
  const [areaForm, setAreaForm] = useState({
    districtId: '',
    code: '',
    name: '',
    municipality: '',
    coveredWards: [] as string[],
    centerLat: 27.7172,
    centerLng: 85.324,
    radiusKm: 2.5,
    salesOfficer: '',
    salesOfficerPhone: '',
    mainStoreName: '',
    mainStoreAddress: '',
    latitude: '27.7172',
    longitude: '85.324',
  });

  const [hubModal, setHubModal] = useState<any | null>(null);
  const [hubForm, setHubForm] = useState({
    areaId: '',
    code: '',
    name: '',
    address: '',
    latitude: '27.7172',
    longitude: '85.324',
    managerName: '',
    phone: '',
  });

  const [soModal, setSoModal] = useState<any | null>(null);
  const [soForm, setSoForm] = useState({
    salesOfficer: '',
    salesOfficerPhone: '',
    assignedPickupRider: '',
    assignedDeliveryRider: '',
  });

  const loadHierarchy = async () => {
    setLoading(true);
    try {
      const res = await ecommerceService.getTerritoryHierarchy();
      if (res.success && res.data) {
        setSellerAssignments(res.data.sellerAssignments || []);
        setDistricts(res.data.districts || []);
        setAreas(res.data.areas || []);
        setMainStores(res.data.mainStores || []);
        setSalesOfficers(res.data.salesOfficers || []);
        setRiders(res.data.riders || []);
        setMunicipalitiesByDistrict(res.data.municipalitiesByDistrict || {});
      }
    } catch {
      showToast('Failed to load Territory Hierarchy', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHierarchy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cascading Area options filtered by District
  const filteredAreaOptions = useMemo(() => {
    if (districtFilter === 'all') return areas;
    return areas.filter((a) => String(a.districtId) === String(districtFilter));
  }, [areas, districtFilter]);

  const filteredHubOptions = useMemo(() => {
    let list = mainStores;
    if (districtFilter !== 'all') {
      list = list.filter((h) => String(h.districtId) === String(districtFilter));
    }
    if (areaFilter !== 'all') {
      list = list.filter((h) => String(h.areaId) === String(areaFilter));
    }
    return list;
  }, [mainStores, districtFilter, areaFilter]);

  // Districts shown cleanly in District table (districts with areas or search matched; filter option shows all 77 in dropdowns)
  const visibleRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    if (activeTab === 'sellers') {
      return sellerAssignments.filter((r) => {
        if (statusFilter === 'active' && r.status !== 'Active') return false;
        if (statusFilter === 'inactive' && r.status !== 'Inactive') return false;
        if (statusFilter === 'unassigned' && r.isAssigned) return false;
        if (districtFilter !== 'all' && String(r.districtId) !== String(districtFilter)) return false;
        if (areaFilter !== 'all' && String(r.areaId) !== String(areaFilter)) return false;
        if (mainStoreFilter !== 'all' && String(r.mainStoreId) !== String(mainStoreFilter)) return false;
        if (soFilter !== 'all' && String(r.salesOfficer) !== String(soFilter)) return false;
        if (q) {
          return (
            r.sellerCode.toLowerCase().includes(q) ||
            r.sellerName.toLowerCase().includes(q) ||
            r.businessLocation.toLowerCase().includes(q) ||
            r.areaName.toLowerCase().includes(q) ||
            r.districtName.toLowerCase().includes(q) ||
            r.mainStoreName.toLowerCase().includes(q) ||
            r.salesOfficer.toLowerCase().includes(q)
          );
        }
        return true;
      });
    }

    if (activeTab === 'districts') {
      return districts.filter((d) => {
        if (statusFilter === 'active' && d.isActive === false) return false;
        if (statusFilter === 'inactive' && d.isActive !== false) return false;
        if (districtFilter !== 'all' && String(d.id) !== String(districtFilter)) return false;
        if (q) {
          return (
            (d.name || '').toLowerCase().includes(q) ||
            (d.zoneName || '').toLowerCase().includes(q) ||
            (d.province || '').toLowerCase().includes(q)
          );
        }
        return true;
      });
    }

    if (activeTab === 'areas' || activeTab === 'so_mapping' || activeTab === 'riders') {
      return areas.filter((a) => {
        if (statusFilter === 'active' && a.isActive === false) return false;
        if (statusFilter === 'inactive' && a.isActive !== false) return false;
        if (districtFilter !== 'all' && String(a.districtId) !== String(districtFilter)) return false;
        if (areaFilter !== 'all' && String(a.id) !== String(areaFilter)) return false;
        if (mainStoreFilter !== 'all' && String(a.mainStoreId) !== String(mainStoreFilter)) return false;
        if (soFilter !== 'all' && String(a.salesOfficer) !== String(soFilter)) return false;
        if (q) {
          return (
            (a.name || '').toLowerCase().includes(q) ||
            (a.code || '').toLowerCase().includes(q) ||
            (a.districtName || '').toLowerCase().includes(q) ||
            (a.mainStoreName || '').toLowerCase().includes(q) ||
            (a.salesOfficer || '').toLowerCase().includes(q)
          );
        }
        return true;
      });
    }

    // main_stores
    return mainStores.filter((h) => {
      if (statusFilter === 'active' && h.isActive === false) return false;
      if (statusFilter === 'inactive' && h.isActive !== false) return false;
      if (districtFilter !== 'all' && String(h.districtId) !== String(districtFilter)) return false;
      if (areaFilter !== 'all' && String(h.areaId) !== String(areaFilter)) return false;
      if (mainStoreFilter !== 'all' && String(h.id) !== String(mainStoreFilter)) return false;
      if (q) {
        return (
          (h.name || '').toLowerCase().includes(q) ||
          (h.code || '').toLowerCase().includes(q) ||
          (h.areaName || '').toLowerCase().includes(q) ||
          (h.districtName || '').toLowerCase().includes(q) ||
          (h.address || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activeTab, sellerAssignments, districts, areas, mainStores, statusFilter, districtFilter, areaFilter, mainStoreFilter, soFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(visibleRows.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = visibleRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const exportCsv = () => {
    const header =
      activeTab === 'sellers'
        ? ['Code', 'Seller Name', 'Location', 'District', 'Area', 'Main Store', 'SO', 'Status']
        : activeTab === 'districts'
          ? ['Code', 'District', 'Zone', 'Province', 'Areas', 'Main Stores']
          : activeTab === 'main_stores'
            ? ['Code', 'Main Store', 'Area', 'District', 'Address', 'Lat', 'Lng']
            : ['Code', 'Area', 'District', 'Main Store', 'SO', 'Phone'];

    const lines = visibleRows.map((r: any) => {
      const cells =
        activeTab === 'sellers'
          ? [r.sellerCode, r.sellerName, r.businessLocation, r.districtName, r.areaName, r.mainStoreName, r.salesOfficer, r.status]
          : activeTab === 'districts'
            ? [r.code || '-', r.name, r.zoneName, r.province, r.areasCount, r.hubsCount]
            : activeTab === 'main_stores'
              ? [r.code, r.name, r.areaName, r.districtName, r.address, r.latitude, r.longitude]
              : [r.code, r.name, r.districtName, r.mainStoreName, r.salesOfficer, r.salesOfficerPhone];
      return cells.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',');
    });

    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `territory-${activeTab}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // --- Handlers ---
  const openAssignSeller = (row: any) => {
    setAssignSellerModal(row);
    const matchedDistrict = row.districtId || (areas[0]?.districtId ?? '');
    setAssignDistrictId(matchedDistrict);
    setAssignAreaId(row.areaId || '');
    setAssignSoName(row.salesOfficer === 'Vacant SO' ? '' : row.salesOfficer || '');
  };

  const handleAssignSellerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignSellerModal || !assignAreaId) {
      showToast('Please select a District & Area', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await ecommerceService.assignSellerToArea(assignSellerModal.id, {
        areaId: assignAreaId,
        salesOfficer: assignSoName,
      });
      if (res.success) {
        showToast(res.messages?.[0] || 'Seller assigned to Area & Main Store!', 'success');
        setAssignSellerModal(null);
        await loadHierarchy();
      } else {
        showToast(res.messages?.[0] || 'Failed to assign seller', 'error');
      }
    } catch (err: any) {
      showToast(err?.response?.data?.messages?.[0] || 'Error assigning seller', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDistrict = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = districtModal?.id
        ? await ecommerceService.updateDistrict(districtModal.id, districtForm)
        : await ecommerceService.createDistrict(districtForm);
      if (res.success) {
        showToast(districtModal?.id ? 'District updated' : 'District added', 'success');
        setDistrictModal(null);
        await loadHierarchy();
      } else {
        showToast(res.messages?.[0] || 'Failed to save district', 'error');
      }
    } catch {
      showToast('Error saving district', 'error');
    } finally {
      setSaving(false);
    }
  };

  const selectedAreaDistrictName = useMemo(
    () => districts.find((d) => String(d.id) === String(areaForm.districtId))?.name || '',
    [districts, areaForm.districtId]
  );

  const districtMunicipalities = useMemo(() => {
    if (!selectedAreaDistrictName) return [];
    const exact = municipalitiesByDistrict[selectedAreaDistrictName];
    if (exact) return exact;
    const lower = selectedAreaDistrictName.toLowerCase();
    const matchedKey = Object.keys(municipalitiesByDistrict).find((k) => k.toLowerCase() === lower);
    return matchedKey ? municipalitiesByDistrict[matchedKey] : [];
  }, [municipalitiesByDistrict, selectedAreaDistrictName]);

  const areaMapZones = useMemo<MapZoneItem[]>(
    () =>
      areas
        .filter((a) => !assignDistrictId || String(a.districtId) === String(assignDistrictId))
        .map((a) => ({
          id: a.id,
          name: a.name,
          districtName: a.districtName,
          mainStoreName: a.mainStoreName,
          centerLat: Number(a.centerLat) || 27.7172,
          centerLng: Number(a.centerLng) || 85.324,
          radiusKm: Number(a.radiusKm) || 2.5,
          coveredWards: Array.isArray(a.coveredWards) ? a.coveredWards : [],
        })),
    [areas, assignDistrictId]
  );

  const toggleWard = (wardLabel: string) => {
    setAreaForm((p) => {
      const exists = p.coveredWards.includes(wardLabel);
      const nextWards = exists ? p.coveredWards.filter((w) => w !== wardLabel) : [...p.coveredWards, wardLabel];
      return {
        ...p,
        coveredWards: nextWards,
        name: !p.name.trim() && nextWards.length > 0 ? `${p.municipality || ''} (${nextWards.length} wards)`.trim() : p.name,
      };
    });
  };

  const handleAddCustomWard = () => {
    const clean = customWardInput.trim();
    if (!clean) return;
    setAreaForm((p) => ({
      ...p,
      coveredWards: p.coveredWards.includes(clean) ? p.coveredWards : [...p.coveredWards, clean],
    }));
    setCustomWardInput('');
  };

  const handleSaveArea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!areaForm.name.trim()) {
      showToast('Area name is required', 'error');
      return;
    }

    const newLat = Number(areaForm.centerLat) || 27.7172;
    const newLng = Number(areaForm.centerLng) || 85.324;
    const newRadius = Number(areaForm.radiusKm) || 2.5;

    // Reject if coordinates overlap with an existing area's circle
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const haversineKm = (lat1: number, lng1: number, lat2: number, lng2: number) => {
      const R = 6371;
      const dLat = toRad(lat2 - lat1);
      const dLng = toRad(lng2 - lng1);
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
      return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };

    const overlapping = areas.find((a) => {
      if (areaModal?.id && a.id === areaModal.id) return false;
      const aLat = Number(a.centerLat);
      const aLng = Number(a.centerLng);
      if (!aLat || !aLng) return false;
      const distKm = haversineKm(newLat, newLng, aLat, aLng);
      const aRadius = Number(a.radiusKm) || 2.5;
      return distKm < Math.max(0.3, (newRadius + aRadius) * 0.5);
    });

    if (overlapping) {
      showToast(`Area coordinates overlap with existing area "${overlapping.name}". Please choose another zone.`, 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...areaForm,
        districtId: areaForm.districtId || districts[0]?.id || '',
        centerLat: newLat,
        centerLng: newLng,
        radiusKm: newRadius,
        latitude: Number(areaForm.latitude) || newLat,
        longitude: Number(areaForm.longitude) || newLng,
      };
      const res = areaModal?.id
        ? await ecommerceService.updateArea(areaModal.id, payload)
        : await ecommerceService.createArea(payload);
      if (res.success) {
        showToast(res.messages?.[0] || 'Area saved', 'success');
        setAreaModal(null);
        await loadHierarchy();
      } else {
        showToast(res.messages?.[0] || 'Failed to save area', 'error');
      }
    } catch (err: any) {
      showToast(err?.response?.data?.messages?.[0] || 'Error saving area', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMainStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hubForm.areaId || !hubForm.name.trim()) {
      showToast('Area and Main Store Name are required', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...hubForm,
        latitude: Number(hubForm.latitude) || 27.7172,
        longitude: Number(hubForm.longitude) || 85.324,
      };
      const res = hubModal?.id
        ? await ecommerceService.updateMainStore(hubModal.id, payload)
        : await ecommerceService.createMainStore(payload);
      if (res.success) {
        showToast(res.messages?.[0] || 'Main Store saved', 'success');
        setHubModal(null);
        await loadHierarchy();
      } else {
        showToast(res.messages?.[0] || 'Failed to save Main Store', 'error');
      }
    } catch (err: any) {
      showToast(err?.response?.data?.messages?.[0] || 'Error saving Main Store', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSoMapping = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!soModal?.id) return;
    setSaving(true);
    try {
      const res = await ecommerceService.updateArea(soModal.id, soForm);
      if (res.success) {
        showToast('SO & Rider coverage updated for Area', 'success');
        setSoModal(null);
        await loadHierarchy();
      } else {
        showToast(res.messages?.[0] || 'Failed to update SO mapping', 'error');
      }
    } catch {
      showToast('Error updating SO mapping', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddClick = () => {
    if (activeTab === 'districts') {
      setDistrictModal({});
      setDistrictForm({ name: '', code: '', zoneName: 'Bagmati', province: 'Bagmati Province' });
    } else if (activeTab === 'areas') {
      setAreaModal({});
      setCustomWardInput('');
      setAreaForm({
        districtId: districtFilter !== 'all' ? districtFilter : areas[0]?.districtId || districts[0]?.id || '',
        code: '',
        name: '',
        municipality: '',
        coveredWards: [],
        centerLat: 27.7172,
        centerLng: 85.324,
        radiusKm: 2.5,
        salesOfficer: '',
        salesOfficerPhone: '',
        mainStoreName: '',
        mainStoreAddress: '',
        latitude: '27.7172',
        longitude: '85.324',
      });
    } else if (activeTab === 'main_stores') {
      setHubModal({});
      setHubForm({
        areaId: areaFilter !== 'all' ? areaFilter : areas[0]?.id || '',
        code: '',
        name: '',
        address: '',
        latitude: '27.7172',
        longitude: '85.324',
        managerName: '',
        phone: '',
      });
    } else {
      // Open first unassigned seller or switch to areas setup
      const firstUnassigned = sellerAssignments.find((s) => !s.isAssigned) || sellerAssignments[0];
      if (firstUnassigned) openAssignSeller(firstUnassigned);
    }
  };

  const colCount =
    activeTab === 'sellers'
      ? 11
      : activeTab === 'areas'
        ? 9
        : 8;

  return (
    <div className="w-full h-full flex flex-col min-h-0 overflow-hidden font-['Poppins','Inter',sans-serif] bg-white space-y-2.5">
      {/* Breadcrumb */}
      <div className="shrink-0">
        <Breadcrumb
          className="text-[11px] leading-none text-slate-500 [&_*]:border-0 font-semibold"
          items={[
            {
              title: (
                <Link to="/portal" className="text-slate-500 hover:text-[#0096C7] transition-colors font-semibold">
                  Admin
                </Link>
              ),
            },
            { title: <span className="text-slate-500 font-semibold">Setup</span> },
            { title: <span className="text-slate-800 font-bold">Area &amp; Store Hierarchy</span> },
          ]}
        />
      </div>

      {/* Main Two-Column Setup Layout: Left Hierarchy Table Card + Right Vertical Setup Navigation */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row items-stretch gap-3 sm:gap-4 overflow-hidden">
        {/* Left Main Area: Filters + Data Table + Cyan Footer */}
        <div className="flex-1 min-w-0 h-full bg-white rounded-t-2xl rounded-b-[2px] shadow-xs overflow-hidden flex flex-col">
          {/* Header Row */}
          <div className="pl-0 pr-4 pt-3 pb-2 flex flex-wrap items-center justify-between gap-2.5 bg-white shrink-0">
            <h3 className="text-base font-bold text-slate-900 tracking-tight whitespace-nowrap flex items-center gap-2">
              <BranchesOutlined className="text-[#0096C7]" />
              <span>Area &amp; Main Store Hierarchy Setup</span>
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              <AppButton variant="outlined" size="small" onClick={exportCsv}>
                <DownloadOutlined /> Export Data
              </AppButton>
              {activeTab !== 'so_mapping' && (
                <AppButton size="small" onClick={handleAddClick}>
                  <PlusOutlined />{' '}
                  {activeTab === 'districts'
                    ? 'Add District'
                    : activeTab === 'areas'
                      ? 'Add Area'
                      : activeTab === 'main_stores'
                        ? 'Add Main Store'
                        : 'Assign Seller Area'}
                </AppButton>
              )}
              <AppButton variant="outlined" size="small" onClick={loadHierarchy}>
                <SyncOutlined spin={loading} /> Refresh
              </AppButton>
            </div>
          </div>

          {/* Cascading Filters Bar (Status, District, Area, Main Store, SO + Search) */}
          <div className="px-4 pb-3 flex flex-wrap items-center gap-2 bg-white shrink-0">
            <div className="w-[125px] shrink-0">
              <AppSelect
                value={statusFilter}
                onChange={(val) => {
                  setStatusFilter(String(val || 'all'));
                  setCurrentPage(1);
                }}
                options={[
                  { label: 'Status: All', value: 'all' },
                  { label: 'Active', value: 'active' },
                  { label: 'Inactive', value: 'inactive' },
                  ...(activeTab === 'sellers' ? [{ label: 'Unassigned', value: 'unassigned' }] : []),
                ]}
              />
            </div>

            <div className="w-[155px] shrink-0">
              <AppSelect
                value={districtFilter}
                onChange={(val) => {
                  setDistrictFilter(String(val || 'all'));
                  setAreaFilter('all');
                  setMainStoreFilter('all');
                  setCurrentPage(1);
                }}
                options={[
                  { label: 'District: All', value: 'all' },
                  ...districts.map((d) => ({
                    label: d.areasCount > 0 ? `${d.name} (${d.areasCount})` : d.name,
                    value: d.id,
                  })),
                ]}
              />
            </div>

            <div className="w-[175px] shrink-0">
              <AppSelect
                value={areaFilter}
                onChange={(val) => {
                  setAreaFilter(String(val || 'all'));
                  setMainStoreFilter('all');
                  setCurrentPage(1);
                }}
                options={[
                  { label: 'Area: All', value: 'all' },
                  ...filteredAreaOptions.map((a) => ({ label: a.name, value: a.id })),
                ]}
              />
            </div>

            <div className="w-[175px] shrink-0">
              <AppSelect
                value={mainStoreFilter}
                onChange={(val) => {
                  setMainStoreFilter(String(val || 'all'));
                  setCurrentPage(1);
                }}
                options={[
                  { label: 'Main Store: All', value: 'all' },
                  ...filteredHubOptions.map((h) => ({ label: h.name, value: h.id })),
                ]}
              />
            </div>

            <div className="w-[155px] shrink-0">
              <AppSelect
                value={soFilter}
                onChange={(val) => {
                  setSoFilter(String(val || 'all'));
                  setCurrentPage(1);
                }}
                options={[
                  { label: 'SO: All', value: 'all' },
                  ...salesOfficers.map((so) => ({ label: so, value: so })),
                ]}
              />
            </div>

            <div className="w-full sm:w-[210px] ml-auto">
              <AppInput
                prefix={<SearchOutlined className="text-slate-400" />}
                placeholder="Search code, name, location..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                allowClear
              />
            </div>
          </div>

          {/* Hierarchy AppTable */}
          <div className="flex-1 min-h-0 overflow-y-auto brand-table-scroll">
            <AppTable>
              <thead>
                {activeTab === 'sellers' && (
                  <tr>
                    <th className="py-2.5 px-3 w-12">SN</th>
                    <th className="py-2.5 px-3">Seller Code</th>
                    <th className="py-2.5 px-3">Seller Name</th>
                    <th className="py-2.5 px-3">Seller Location</th>
                    <th className="py-2.5 px-3">District</th>
                    <th className="py-2.5 px-3">Area</th>
                    <th className="py-2.5 px-3">Main Store</th>
                    <th className="py-2.5 px-3">SO</th>
                    <th className="py-2.5 px-3">Pickup Rider</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-4 !text-right">Action</th>
                  </tr>
                )}
                {activeTab === 'districts' && (
                  <tr>
                    <th className="py-2.5 px-3 w-12">SN</th>
                    <th className="py-2.5 px-3">Code</th>
                    <th className="py-2.5 px-3">District Name</th>
                    <th className="py-2.5 px-3">Zone</th>
                    <th className="py-2.5 px-3">Province</th>
                    <th className="py-2.5 px-3">Areas</th>
                    <th className="py-2.5 px-3">Main Stores</th>
                    <th className="py-2.5 px-4 !text-right">Action</th>
                  </tr>
                )}
                {activeTab === 'areas' && (
                  <tr>
                    <th className="py-2.5 px-3 w-12">SN</th>
                    <th className="py-2.5 px-3">Area Code</th>
                    <th className="py-2.5 px-3">Area Name</th>
                    <th className="py-2.5 px-3">District</th>
                    <th className="py-2.5 px-3">Covered Wards / Map Zone</th>
                    <th className="py-2.5 px-3">Dedicated Main Store</th>
                    <th className="py-2.5 px-3">SO</th>
                    <th className="py-2.5 px-3">Sellers</th>
                    <th className="py-2.5 px-4 !text-right">Action</th>
                  </tr>
                )}
                {activeTab === 'main_stores' && (
                  <tr>
                    <th className="py-2.5 px-3 w-12">SN</th>
                    <th className="py-2.5 px-3">Store Code</th>
                    <th className="py-2.5 px-3">Main Store Name</th>
                    <th className="py-2.5 px-3">Area</th>
                    <th className="py-2.5 px-3">District</th>
                    <th className="py-2.5 px-3">Address / GPS</th>
                    <th className="py-2.5 px-3">Manager / SO</th>
                    <th className="py-2.5 px-4 !text-right">Action</th>
                  </tr>
                )}
                {(activeTab === 'so_mapping' || activeTab === 'riders') && (
                  <tr>
                    <th className="py-2.5 px-3 w-12">SN</th>
                    <th className="py-2.5 px-3">Area</th>
                    <th className="py-2.5 px-3">District</th>
                    <th className="py-2.5 px-3">Main Store</th>
                    <th className="py-2.5 px-3">SO Name</th>
                    <th className="py-2.5 px-3">SO Phone</th>
                    <th className="py-2.5 px-3">Pickup Rider</th>
                    <th className="py-2.5 px-4 !text-right">Action</th>
                  </tr>
                )}
              </thead>

              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <TableSkeleton columns={colCount} rows={8} hasAvatar={false} />
                ) : paginatedRows.length === 0 ? (
                  <tr>
                    <td colSpan={colCount} className="py-12 text-center text-slate-400 text-sm">
                      No records match the current filters.
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((row: any, idx: number) => {
                    const sn = (safePage - 1) * pageSize + idx + 1;

                    if (activeTab === 'sellers') {
                      return (
                        <tr
                          key={row.id}
                          className={`transition-colors ${!row.isAssigned ? '!bg-rose-50/70 hover:!bg-rose-100/70' : 'hover:bg-sky-50/70'}`}
                        >
                          <td className="py-3 px-3 text-slate-500 font-medium">{sn}</td>
                          <td className="py-3 px-3 font-mono font-semibold text-[#0096C7]">{row.sellerCode}</td>
                          <td className="py-3 px-3 font-semibold text-slate-900">{row.sellerName}</td>
                          <td className="py-3 px-3 text-slate-600">{row.businessLocation || '—'}</td>
                          <td className="py-3 px-3 font-medium text-slate-700">{row.districtName}</td>
                          <td className="py-3 px-3">
                            <Tag color={row.isAssigned ? 'blue' : 'red'} className="m-0 font-semibold text-[11px]">
                              {row.areaName}
                            </Tag>
                          </td>
                          <td className="py-3 px-3 font-medium text-slate-800">{row.mainStoreName}</td>
                          <td className="py-3 px-3 text-slate-700">{row.salesOfficer}</td>
                          <td className="py-3 px-3 text-slate-600">{row.pickupRiderName}</td>
                          <td className="py-3 px-3">
                            <Tag color={row.status === 'Active' ? 'green' : 'default'} className="m-0 text-[10px] font-bold">
                              {row.status}
                            </Tag>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <AppButton size="small" onClick={() => openAssignSeller(row)}>
                              <EditOutlined /> {row.isAssigned ? 'Reassign' : 'Assign Area'}
                            </AppButton>
                          </td>
                        </tr>
                      );
                    }

                    if (activeTab === 'districts') {
                      return (
                        <tr key={row.id} className="hover:bg-sky-50/70 transition-colors">
                          <td className="py-3 px-3 text-slate-500">{sn}</td>
                          <td className="py-3 px-3 font-mono text-[#0096C7] font-semibold">
                            {row.code || `DST-${row.name.slice(0, 3).toUpperCase()}`}
                          </td>
                          <td className="py-3 px-3 font-bold text-slate-900">{row.name}</td>
                          <td className="py-3 px-3 text-slate-600">{row.zoneName}</td>
                          <td className="py-3 px-3 text-slate-600">{row.province}</td>
                          <td className="py-3 px-3">
                            <Tag color="blue" className="m-0 font-bold">{row.areasCount} Area(s)</Tag>
                          </td>
                          <td className="py-3 px-3">
                            <Tag color="geekblue" className="m-0 font-bold">{row.hubsCount} Store(s)</Tag>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setDistrictModal(row);
                                  setDistrictForm({
                                    name: row.name,
                                    code: row.code || '',
                                    zoneName: row.zoneName || '',
                                    province: row.province || '',
                                  });
                                }}
                                className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-sky-50 text-[#0096C7] inline-flex items-center justify-center cursor-pointer"
                              >
                                <EditOutlined className="text-xs" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    }

                    if (activeTab === 'areas') {
                      const wards: string[] = Array.isArray(row.coveredWards) ? row.coveredWards : [];
                      return (
                        <tr key={row.id} className="hover:bg-sky-50/70 transition-colors">
                          <td className="py-3 px-3 text-slate-500">{sn}</td>
                          <td className="py-3 px-3 font-mono font-semibold text-[#0096C7]">{row.code}</td>
                          <td className="py-3 px-3 font-bold text-slate-900">
                            <div>{row.name}</div>
                            {row.municipality && (
                              <div className="text-[10px] font-medium text-slate-400">{row.municipality}</div>
                            )}
                          </td>
                          <td className="py-3 px-3 font-medium text-slate-700">{row.districtName}</td>
                          <td className="py-3 px-3">
                            <div className="flex flex-wrap items-center gap-1">
                              {wards.slice(0, 3).map((w) => (
                                <Tag key={w} color="cyan" className="m-0 text-[10px] font-semibold">
                                  {w}
                                </Tag>
                              ))}
                              {wards.length > 3 && (
                                <Tag className="m-0 text-[10px] bg-slate-100 text-slate-600 border-0">
                                  +{wards.length - 3} more
                                </Tag>
                              )}
                              {wards.length === 0 && (
                                <span className="text-[10px] text-slate-400 inline-flex items-center gap-1">
                                  <EnvironmentOutlined />
                                  {Number(row.radiusKm || 2.5).toFixed(1)} km map zone
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <Tag color={row.mainStoreId ? 'green' : 'orange'} className="m-0 font-semibold">
                              {row.mainStoreName}
                            </Tag>
                          </td>
                          <td className="py-3 px-3 text-slate-700">{row.salesOfficer || 'Unassigned'}</td>
                          <td className="py-3 px-3 font-bold text-slate-800">{row.sellersCount}</td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setAreaModal(row);
                                  setCustomWardInput('');
                                  setAreaForm({
                                    districtId: row.districtId,
                                    code: row.code,
                                    name: row.name,
                                    municipality: row.municipality || '',
                                    coveredWards: wards,
                                    centerLat: Number(row.centerLat) || 27.7172,
                                    centerLng: Number(row.centerLng) || 85.324,
                                    radiusKm: Number(row.radiusKm) || 2.5,
                                    salesOfficer: row.salesOfficer || '',
                                    salesOfficerPhone: row.salesOfficerPhone || '',
                                    mainStoreName: '',
                                    mainStoreAddress: '',
                                    latitude: String(Number(row.centerLat) || 27.7172),
                                    longitude: String(Number(row.centerLng) || 85.324),
                                  });
                                }}
                                className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-sky-50 text-[#0096C7] inline-flex items-center justify-center cursor-pointer"
                              >
                                <EditOutlined className="text-xs" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await ecommerceService.deleteArea(row.id);
                                  if (res.success) {
                                    showToast('Area removed', 'success');
                                    loadHierarchy();
                                  } else {
                                    showToast(res.messages?.[0] || 'Cannot delete area', 'error');
                                  }
                                }}
                                className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-rose-50 text-rose-500 inline-flex items-center justify-center cursor-pointer"
                              >
                                <DeleteOutlined className="text-xs" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    }

                    if (activeTab === 'main_stores') {
                      return (
                        <tr key={row.id} className="hover:bg-sky-50/70 transition-colors">
                          <td className="py-3 px-3 text-slate-500">{sn}</td>
                          <td className="py-3 px-3 font-mono font-semibold text-[#0096C7]">{row.code}</td>
                          <td className="py-3 px-3 font-bold text-slate-900">{row.name}</td>
                          <td className="py-3 px-3">
                            <Tag color="blue" className="m-0 font-semibold">{row.areaName}</Tag>
                          </td>
                          <td className="py-3 px-3 text-slate-700">{row.districtName}</td>
                          <td className="py-3 px-3 text-slate-600">
                            <div>{row.address || '—'}</div>
                            <div className="text-[10px] font-mono text-slate-400">
                              {row.latitude}, {row.longitude}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-slate-700">{row.managerName || row.salesOfficer || '—'}</td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setHubModal(row);
                                  setHubForm({
                                    areaId: row.areaId,
                                    code: row.code,
                                    name: row.name,
                                    address: row.address || '',
                                    latitude: String(row.latitude ?? 27.7172),
                                    longitude: String(row.longitude ?? 85.324),
                                    managerName: row.managerName || '',
                                    phone: row.phone || '',
                                  });
                                }}
                                className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-sky-50 text-[#0096C7] inline-flex items-center justify-center cursor-pointer"
                              >
                                <EditOutlined className="text-xs" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await ecommerceService.deleteMainStore(row.id);
                                  if (res.success) {
                                    showToast('Main Store removed', 'success');
                                    loadHierarchy();
                                  }
                                }}
                                className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-rose-50 text-rose-500 inline-flex items-center justify-center cursor-pointer"
                              >
                                <DeleteOutlined className="text-xs" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    }

                    // so_mapping
                    const pRider = row.assignedPickupRider;
                    const pRiderName = pRider
                      ? `${pRider.firstName || ''} ${pRider.lastName || ''}`.trim()
                      : 'Auto (Area)';
                    return (
                      <tr key={row.id} className="hover:bg-sky-50/70 transition-colors">
                        <td className="py-3 px-3 text-slate-500">{sn}</td>
                        <td className="py-3 px-3 font-bold text-slate-900">{row.name}</td>
                        <td className="py-3 px-3 text-slate-700">{row.districtName}</td>
                        <td className="py-3 px-3 font-medium text-[#0096C7]">{row.mainStoreName}</td>
                        <td className="py-3 px-3 font-semibold text-slate-800">{row.salesOfficer || 'Vacant SO'}</td>
                        <td className="py-3 px-3 text-slate-600">{row.salesOfficerPhone || '—'}</td>
                        <td className="py-3 px-3 text-slate-700">{pRiderName}</td>
                        <td className="py-3 px-4 text-right">
                          <AppButton
                            size="small"
                            onClick={() => {
                              setSoModal(row);
                              setSoForm({
                                salesOfficer: row.salesOfficer || '',
                                salesOfficerPhone: row.salesOfficerPhone || '',
                                assignedPickupRider: row.assignedPickupRider?._id || '',
                                assignedDeliveryRider: row.assignedDeliveryRider?._id || '',
                              });
                            }}
                          >
                            <EditOutlined /> Assign SO / Rider
                          </AppButton>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </AppTable>
          </div>

          {/* Cyan Footer Pagination */}
          <div className="px-6 h-[30px] min-h-[30px] bg-[#0096C7] text-white rounded-b-[2px] flex items-center justify-between text-[11px] shadow-inner select-none shrink-0">
            <div className="flex items-center gap-1.5 leading-none">
              <span className="font-medium text-white/90">Total Records:</span>
              <span className="font-bold text-white">{visibleRows.length} Items</span>
            </div>

            {visibleRows.length > 0 && (
              <div className="flex items-center gap-2.5 leading-none">
                <Dropdown
                  menu={{
                    items: [
                      { key: '10', label: <span className="font-semibold text-xs text-slate-800">10 / page</span> },
                      { key: '20', label: <span className="font-semibold text-xs text-slate-800">20 / page</span> },
                      { key: '50', label: <span className="font-semibold text-xs text-slate-800">50 / page</span> },
                    ],
                    selectedKeys: [String(pageSize)],
                    onClick: ({ key }) => {
                      setPageSize(Number(key));
                      setCurrentPage(1);
                    },
                  }}
                  trigger={['click']}
                  placement="topRight"
                >
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 bg-white/20 hover:bg-white/30 border border-white/35 text-white font-bold text-[10px] rounded px-1.5 h-[20px] cursor-pointer"
                  >
                    <span>{pageSize}</span>
                    <DownOutlined className="text-[7px] text-white/85" />
                  </button>
                </Dropdown>

                <span className="text-[10px] text-white/95 font-medium whitespace-nowrap">
                  {(safePage - 1) * pageSize + 1}-{Math.min(safePage * pageSize, visibleRows.length)} of{' '}
                  {visibleRows.length}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="!w-5 !h-5 p-0 flex items-center justify-center rounded bg-white/15 hover:bg-white/25 disabled:opacity-30 text-white border border-white/20 cursor-pointer"
                  >
                    <LeftOutlined className="text-[8px]" />
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="!w-5 !h-5 p-0 flex items-center justify-center rounded bg-white/15 hover:bg-white/25 disabled:opacity-30 text-white border border-white/20 cursor-pointer"
                  >
                    <RightOutlined className="text-[8px]" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Setup Navigation Rail (Matches Distributor Hierarchy Screenshot) */}
        <aside className="w-full lg:w-[225px] shrink-0 bg-white rounded-2xl shadow-xs p-2.5 flex flex-col gap-1.5 overflow-y-auto">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1.5">
            {RIGHT_SETUP_MENUS.map((m) => {
              const isActive = activeTab === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => {
                    setActiveTab(m.key);
                    setCurrentPage(1);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl border-0 text-xs font-semibold transition-all cursor-pointer text-left ${
                    isActive
                      ? 'bg-gradient-to-r from-[#0284c7] to-[#0369a1] text-white shadow-xs'
                      : 'bg-transparent text-slate-700 hover:text-[#0096C7] hover:bg-sky-50/70'
                  }`}
                >
                  <span className={`text-sm shrink-0 ${isActive ? 'text-white' : 'text-[#0284c7]'}`}>
                    {m.icon}
                  </span>
                  <span className="truncate">{m.label}</span>
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      {/* Modal 1: Assign Seller to Dedicated Area (District -> Area -> Auto Main Store) */}
      {assignSellerModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 w-screen h-screen z-[7000] flex items-center justify-center bg-black/70 backdrop-blur-sm p-3">
            <form
              onSubmit={handleAssignSellerSubmit}
              className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-slate-900">Assign Seller to Dedicated Area</div>
                  <div className="text-[11px] text-slate-500">
                    {assignSellerModal.sellerName} ({assignSellerModal.businessLocation || 'No location'})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAssignSellerModal(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer"
                >
                  <CloseOutlined className="text-xs" />
                </button>
              </div>

              <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="space-y-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">1. Filter District</label>
                    <AppSelect
                      value={assignDistrictId}
                      onChange={(val) => {
                        const dId = String(val || '');
                        setAssignDistrictId(dId);
                        const firstArea = areas.find((a) => String(a.districtId) === dId);
                        setAssignAreaId(firstArea ? firstArea.id : '');
                      }}
                      options={[
                        { label: 'All Districts', value: '' },
                        ...districts.filter((d) => d.areasCount > 0).map((d) => ({ label: d.name, value: d.id })),
                      ]}
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">2. Select Area (Dropdown or Map)</label>
                    <AppSelect
                      value={assignAreaId}
                      onChange={(val) => {
                        const aId = String(val || '');
                        setAssignAreaId(aId);
                        const matched = areas.find((a) => a.id === aId);
                        if (matched?.salesOfficer && !assignSoName) setAssignSoName(matched.salesOfficer);
                      }}
                      options={areas
                        .filter((a) => !assignDistrictId || String(a.districtId) === String(assignDistrictId))
                        .map((a) => ({
                          label: `${a.name}${Array.isArray(a.coveredWards) && a.coveredWards.length > 0 ? ` [${a.coveredWards.slice(0, 2).join(', ')}]` : ''} → ${a.mainStoreName}`,
                          value: a.id,
                        }))}
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">3. Sales Officer (SO)</label>
                    <AppInput
                      value={assignSoName}
                      onChange={(e) => setAssignSoName(e.target.value)}
                      placeholder="Optional override (defaults to Area SO)"
                    />
                  </div>

                  {assignAreaId && (
                    <div className="p-3 rounded-xl bg-sky-50 text-[11px] text-[#0369a1] space-y-1">
                      <div>
                        Linked Main Store:{' '}
                        <strong>{areas.find((a) => a.id === assignAreaId)?.mainStoreName || 'Not created yet'}</strong>
                      </div>
                      {Array.isArray(areas.find((a) => a.id === assignAreaId)?.coveredWards) &&
                        areas.find((a) => a.id === assignAreaId)?.coveredWards.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {areas
                              .find((a) => a.id === assignAreaId)
                              ?.coveredWards.map((w: string) => (
                                <span
                                  key={w}
                                  className="px-1.5 py-0.5 rounded bg-white text-[#0096C7] font-semibold text-[10px]"
                                >
                                  {w}
                                </span>
                              ))}
                          </div>
                        )}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block font-semibold text-slate-700">
                    Click an Area Zone on Map
                  </label>
                  <AreaMapPicker
                    centerLat={
                      Number(areas.find((a) => a.id === assignAreaId)?.centerLat) ||
                      Number(assignSellerModal.latitude) ||
                      27.7172
                    }
                    centerLng={
                      Number(areas.find((a) => a.id === assignAreaId)?.centerLng) ||
                      Number(assignSellerModal.longitude) ||
                      85.324
                    }
                    radiusKm={Number(areas.find((a) => a.id === assignAreaId)?.radiusKm) || 2}
                    zones={areaMapZones}
                    selectedZoneId={assignAreaId}
                    onSelectZone={(zone) => {
                      setAssignAreaId(zone.id);
                      const matched = areas.find((a) => a.id === zone.id);
                      if (matched) {
                        setAssignDistrictId(matched.districtId);
                        if (matched.salesOfficer && !assignSoName) setAssignSoName(matched.salesOfficer);
                      }
                    }}
                    height="200px"
                  />
                </div>
              </div>

              <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-2">
                <AppButton variant="outlined" onClick={() => setAssignSellerModal(null)}>
                  Cancel
                </AppButton>
                <AppButton htmlType="submit" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Assignment'}
                </AppButton>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Modal 2: District Setup */}
      {districtModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 w-screen h-screen z-[7000] flex items-center justify-center bg-black/70 backdrop-blur-sm p-3">
            <form onSubmit={handleSaveDistrict} className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900">
                  {districtModal.id ? 'Edit District' : 'Add District'}
                </span>
                <button
                  type="button"
                  onClick={() => setDistrictModal(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
                >
                  <CloseOutlined className="text-xs" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">District Name *</label>
                  <AppInput value={districtForm.name} onChange={(e) => setDistrictForm((p) => ({ ...p, name: e.target.value }))} />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Code</label>
                  <AppInput value={districtForm.code} onChange={(e) => setDistrictForm((p) => ({ ...p, code: e.target.value }))} placeholder="e.g. DST-KTM" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Zone</label>
                  <AppInput value={districtForm.zoneName} onChange={(e) => setDistrictForm((p) => ({ ...p, zoneName: e.target.value }))} />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Province</label>
                  <AppInput value={districtForm.province} onChange={(e) => setDistrictForm((p) => ({ ...p, province: e.target.value }))} />
                </div>
              </div>
              <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex justify-end gap-2">
                <AppButton variant="outlined" onClick={() => setDistrictModal(null)}>Cancel</AppButton>
                <AppButton htmlType="submit" disabled={saving}>{saving ? 'Saving...' : 'Save District'}</AppButton>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Modal 3: Area Setup (Municipality/Wards + Interactive Map Zone) */}
      {areaModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 w-screen h-screen z-[7000] flex items-center justify-center bg-black/70 backdrop-blur-sm p-3">
            <form onSubmit={handleSaveArea} className="w-full max-w-3xl rounded-2xl bg-white shadow-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <span className="text-sm font-bold text-slate-900">
                    {areaModal.id ? 'Edit Area & Target Wards / Map Zone' : 'Create Area (Wards or Map Zone)'}
                  </span>
                  <div className="text-[11px] text-slate-500">
                    Select municipalities &amp; wards (e.g. Nagarjun-1, Nagarjun-2) or click directly on the map
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAreaModal(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
                >
                  <CloseOutlined className="text-xs" />
                </button>
              </div>
              <div className="p-5 flex flex-col gap-4 text-xs max-h-[78vh] overflow-y-auto">
                <div className="space-y-3">
                  {/* Commented out District, Municipality / Local Level, and Target Wards per user request
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">District *</label>
                    <AppSelect
                      value={areaForm.districtId}
                      onChange={(val) =>
                        setAreaForm((p) => ({
                          ...p,
                          districtId: String(val || ''),
                          municipality: '',
                          coveredWards: [],
                        }))
                      }
                      options={districts.map((d) => ({ label: d.name, value: d.id }))}
                    />
                  </div>
                  */}

                  {/* Commented out Municipality / Local Level & Target Wards
                  {districtMunicipalities.length > 0 && (
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Municipality / Local Level ({selectedAreaDistrictName})
                      </label>
                      <AppSelect
                        value={areaForm.municipality}
                        onChange={(val) => {
                          const muniName = String(val || '');
                          const matched = districtMunicipalities.find((m) => m.name === muniName);
                          setAreaForm((p) => ({
                            ...p,
                            municipality: muniName,
                            coveredWards: [],
                            centerLat: matched ? matched.lat : p.centerLat,
                            centerLng: matched ? matched.lng : p.centerLng,
                            latitude: matched ? String(matched.lat) : p.latitude,
                            longitude: matched ? String(matched.lng) : p.longitude,
                            name: !p.name.trim() && muniName ? muniName : p.name,
                          }));
                        }}
                        options={[
                          { label: 'Select Municipality (or draw on map)...', value: '' },
                          ...districtMunicipalities.map((m) => ({
                            label: `${m.name} (${m.wards} wards)`,
                            value: m.name,
                          })),
                        ]}
                      />
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-semibold text-slate-700">
                        Target Wards ({areaForm.coveredWards.length} selected)
                      </label>
                      {areaForm.municipality && (
                        <div className="flex items-center gap-2 text-[10px]">
                          <button
                            type="button"
                            onClick={() => {
                              const matched = districtMunicipalities.find((m) => m.name === areaForm.municipality);
                              if (!matched) return;
                              const all = Array.from({ length: matched.wards }, (_, i) => `${matched.name}-${i + 1}`);
                              setAreaForm((p) => ({ ...p, coveredWards: all }));
                            }}
                            className="text-[#0096C7] font-semibold hover:underline cursor-pointer"
                          >
                            Select All
                          </button>
                          <button
                            type="button"
                            onClick={() => setAreaForm((p) => ({ ...p, coveredWards: [] }))}
                            className="text-slate-400 hover:text-slate-600 cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      )}
                    </div>

                    {(() => {
                      const matchedMuni = districtMunicipalities.find((m) => m.name === areaForm.municipality);
                      if (!matchedMuni) return null;
                      return (
                        <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 rounded-xl bg-slate-50 mb-2">
                          {Array.from({ length: matchedMuni.wards }, (_, i) => `${matchedMuni.name}-${i + 1}`).map(
                            (wardLabel) => {
                              const active = areaForm.coveredWards.includes(wardLabel);
                              return (
                                <button
                                  key={wardLabel}
                                  type="button"
                                  onClick={() => toggleWard(wardLabel)}
                                  className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition-all cursor-pointer ${
                                    active
                                      ? 'bg-[#0096C7] text-white shadow-xs'
                                      : 'bg-white text-slate-600 hover:bg-sky-50 border border-slate-200'
                                  }`}
                                >
                                  {wardLabel}
                                </button>
                              );
                            }
                          )}
                        </div>
                      );
                    })()}

                    <div className="flex items-center gap-1.5">
                      <AppInput
                        value={customWardInput}
                        onChange={(e) => setCustomWardInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddCustomWard();
                          }
                        }}
                        placeholder="Add custom ward/locality (e.g. Nagarjun-1)"
                      />
                      <AppButton variant="outlined" onClick={handleAddCustomWard}>
                        Add
                      </AppButton>
                    </div>
                  </div>
                  */}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Area Name *</label>
                      <AppInput
                        value={areaForm.name}
                        onChange={(e) => {
                          const nextName = e.target.value;
                          setAreaForm((p) => ({
                            ...p,
                            name: nextName,
                            code: !p.code || p.code.startsWith('AREA-') ? generateAreaCode(nextName) : p.code,
                          }));
                        }}
                        placeholder="Click map or enter area name"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Area Code (Auto)</label>
                      <AppInput
                        value={areaForm.code}
                        onChange={(e) => setAreaForm((p) => ({ ...p, code: e.target.value }))}
                        placeholder="Auto-generated"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Sales Officer (SO)</label>
                      <AppSelect
                        value={areaForm.salesOfficer}
                        getPopupContainer={(trigger) => trigger.parentElement || document.body}
                        onChange={(val) => {
                          const selectedSo = String(val || '');
                          const matchedArea = areas.find((a) => a.salesOfficer === selectedSo && a.salesOfficerPhone);
                          setAreaForm((p) => ({
                            ...p,
                            salesOfficer: selectedSo,
                            salesOfficerPhone: matchedArea?.salesOfficerPhone || p.salesOfficerPhone || '',
                          }));
                        }}
                        options={[
                          { label: 'Select Sales Officer...', value: '' },
                          ...Array.from(new Set([...salesOfficers, ...areas.map((a) => a.salesOfficer).filter(Boolean)])).map(
                            (so) => ({ label: so, value: so })
                          ),
                        ]}
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">SO Phone (Auto-filled)</label>
                      <AppInput
                        value={areaForm.salesOfficerPhone}
                        onChange={(e) => setAreaForm((p) => ({ ...p, salesOfficerPhone: e.target.value }))}
                        placeholder="Auto-filled from SO"
                      />
                    </div>
                  </div>

                  {!areaModal.id && (
                    <div className="p-3.5 rounded-xl bg-sky-50/70 space-y-2.5">
                      <div className="font-bold text-[#0096C7]">Dedicated Main Store for this Area (Optional)</div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <AppInput
                          value={areaForm.mainStoreName}
                          onChange={(e) => setAreaForm((p) => ({ ...p, mainStoreName: e.target.value }))}
                          placeholder="Main Store Name"
                        />
                        <AppInput
                          value={areaForm.mainStoreAddress}
                          onChange={(e) => setAreaForm((p) => ({ ...p, mainStoreAddress: e.target.value }))}
                          placeholder="Store Address"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <AppInput
                          value={areaForm.latitude}
                          onChange={(e) => setAreaForm((p) => ({ ...p, latitude: e.target.value }))}
                          placeholder="Store Lat (27.7172)"
                        />
                        <AppInput
                          value={areaForm.longitude}
                          onChange={(e) => setAreaForm((p) => ({ ...p, longitude: e.target.value }))}
                          placeholder="Store Lng (85.3240)"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Column: Interactive Map Zone Selection */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-slate-700">
                      Or Select Zone Directly on Map
                    </label>
                    <span className="px-2 py-0.5 rounded-full bg-sky-50 text-[#0096C7] font-bold text-[10px]">
                      Radius: {Number(areaForm.radiusKm).toFixed(1)} km
                    </span>
                  </div>

                  <AreaMapPicker
                    centerLat={areaForm.centerLat}
                    centerLng={areaForm.centerLng}
                    radiusKm={areaForm.radiusKm}
                    zones={areas
                      .filter((a) => !areaModal.id || a.id !== areaModal.id)
                      .map((a) => ({
                        id: a.id,
                        name: a.name,
                        districtName: a.districtName,
                        mainStoreName: a.mainStoreName,
                        centerLat: Number(a.centerLat) || 27.7172,
                        centerLng: Number(a.centerLng) || 85.324,
                        radiusKm: Number(a.radiusKm) || 2.5,
                        coveredWards: Array.isArray(a.coveredWards) ? a.coveredWards : [],
                      }))}
                    shops={sellerAssignments
                      .filter((s) => (s.latitude ?? s.lat) && (s.longitude ?? s.lng))
                      .map((s) => ({
                        id: s.id || s.sellerId || s.storeName,
                        name: s.storeName || s.sellerName || 'Shop',
                        lat: Number(s.latitude ?? s.lat),
                        lng: Number(s.longitude ?? s.lng),
                      }))}
                    onSelectPoint={(lat, lng, suggestedLabel) => {
                      setAreaForm((p) => ({
                        ...p,
                        centerLat: lat,
                        centerLng: lng,
                        latitude: String(lat),
                        longitude: String(lng),
                        name: !p.name.trim() && suggestedLabel ? suggestedLabel : p.name,
                      }));
                    }}
                    height="295px"
                  />

                  <div className="p-3 rounded-xl bg-slate-50 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                      <span>Coverage Radius</span>
                      <span className="font-mono text-[#0096C7]">{Number(areaForm.radiusKm).toFixed(1)} km</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={10}
                      step={0.5}
                      value={areaForm.radiusKm}
                      onChange={(e) => setAreaForm((p) => ({ ...p, radiusKm: Number(e.target.value) }))}
                      className="w-full accent-[#0096C7] cursor-pointer"
                    />
                    <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                      <span>Lat: {Number(areaForm.centerLat).toFixed(5)}</span>
                      <span>Lng: {Number(areaForm.centerLng).toFixed(5)}</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex justify-end gap-2">
                <AppButton variant="outlined" onClick={() => setAreaModal(null)}>Cancel</AppButton>
                <AppButton htmlType="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Area'}</AppButton>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Modal 4: Dedicated Main Store Hub Setup */}
      {hubModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 w-screen h-screen z-[7000] flex items-center justify-center bg-black/70 backdrop-blur-sm p-3">
            <form onSubmit={handleSaveMainStore} className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900">
                  {hubModal.id ? 'Edit Main Store Hub' : 'Add Area Main Store Hub'}
                </span>
                <button
                  type="button"
                  onClick={() => setHubModal(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
                >
                  <CloseOutlined className="text-xs" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Assigned Area *</label>
                  <AppSelect
                    value={hubForm.areaId}
                    onChange={(val) => setHubForm((p) => ({ ...p, areaId: String(val || '') }))}
                    options={areas.map((a) => ({ label: `${a.name} (${a.districtName})`, value: a.id }))}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Main Store Name *</label>
                    <AppInput value={hubForm.name} onChange={(e) => setHubForm((p) => ({ ...p, name: e.target.value }))} placeholder="e.g. Baneshwor Main Store" />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Store Code</label>
                    <AppInput value={hubForm.code} onChange={(e) => setHubForm((p) => ({ ...p, code: e.target.value }))} placeholder="Auto if blank" />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Address</label>
                  <AppInput value={hubForm.address} onChange={(e) => setHubForm((p) => ({ ...p, address: e.target.value }))} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Latitude (Map Pin)</label>
                    <AppInput value={hubForm.latitude} onChange={(e) => setHubForm((p) => ({ ...p, latitude: e.target.value }))} />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Longitude (Map Pin)</label>
                    <AppInput value={hubForm.longitude} onChange={(e) => setHubForm((p) => ({ ...p, longitude: e.target.value }))} />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Pick Main Store Location on Area Map</label>
                  <AreaMapPicker
                    centerLat={Number(hubForm.latitude) || 27.7172}
                    centerLng={Number(hubForm.longitude) || 85.324}
                    radiusKm={0.5}
                    selectedZoneId={hubForm.areaId}
                    zones={areas.map((a) => ({
                      id: a.id,
                      name: a.name,
                      districtName: a.districtName,
                      mainStoreName: a.mainStoreName,
                      centerLat: Number(a.centerLat) || 27.7172,
                      centerLng: Number(a.centerLng) || 85.324,
                      radiusKm: Number(a.radiusKm) || 2.5,
                      coveredWards: Array.isArray(a.coveredWards) ? a.coveredWards : [],
                    }))}
                    onSelectPoint={(lat, lng) => {
                      setHubForm((p) => ({
                        ...p,
                        latitude: String(lat),
                        longitude: String(lng),
                      }));
                    }}
                    height="200px"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Hub Manager / SO</label>
                    <AppInput value={hubForm.managerName} onChange={(e) => setHubForm((p) => ({ ...p, managerName: e.target.value }))} />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Contact Phone</label>
                    <AppInput value={hubForm.phone} onChange={(e) => setHubForm((p) => ({ ...p, phone: e.target.value }))} />
                  </div>
                </div>
              </div>
              <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex justify-end gap-2">
                <AppButton variant="outlined" onClick={() => setHubModal(null)}>Cancel</AppButton>
                <AppButton htmlType="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Main Store'}</AppButton>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Modal 5: SO & Rider Coverage Modal */}
      {soModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 w-screen h-screen z-[7000] flex items-center justify-center bg-black/70 backdrop-blur-sm p-3">
            <form onSubmit={handleSaveSoMapping} className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-slate-900">SO &amp; Rider Assignment</div>
                  <div className="text-[11px] text-slate-500">
                    {soModal.name} ({soModal.districtName}) → {soModal.mainStoreName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSoModal(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
                >
                  <CloseOutlined className="text-xs" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Sales Officer (SO) Name</label>
                  <AppSelect
                    value={soForm.salesOfficer}
                    onChange={(val) => {
                      const selectedSo = String(val || '');
                      const matchedArea = areas.find((a) => a.salesOfficer === selectedSo && a.salesOfficerPhone);
                      setSoForm((p) => ({
                        ...p,
                        salesOfficer: selectedSo,
                        salesOfficerPhone: matchedArea?.salesOfficerPhone || p.salesOfficerPhone || '',
                      }));
                    }}
                    options={[
                      { label: 'Select Sales Officer...', value: '' },
                      ...Array.from(new Set([...salesOfficers, ...areas.map((a) => a.salesOfficer).filter(Boolean)])).map(
                        (so) => ({ label: so, value: so })
                      ),
                    ]}
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">SO Phone</label>
                  <AppInput value={soForm.salesOfficerPhone} onChange={(e) => setSoForm((p) => ({ ...p, salesOfficerPhone: e.target.value }))} />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Dedicated Pickup Rider</label>
                  <AppSelect
                    value={soForm.assignedPickupRider}
                    onChange={(val) => setSoForm((p) => ({ ...p, assignedPickupRider: String(val || '') }))}
                    options={[
                      { label: 'Auto-assign by Area', value: '' },
                      ...riders
                        .filter((r) => (r.role || '').toLowerCase() === 'pickup_rider')
                        .map((r) => ({ label: `${r.firstName} ${r.lastName}`, value: r._id })),
                    ]}
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Dedicated Delivery Rider</label>
                  <AppSelect
                    value={soForm.assignedDeliveryRider}
                    onChange={(val) => setSoForm((p) => ({ ...p, assignedDeliveryRider: String(val || '') }))}
                    options={[
                      { label: 'Auto-assign by Area', value: '' },
                      ...riders
                        .filter((r) => (r.role || '').toLowerCase() === 'delivery_rider')
                        .map((r) => ({ label: `${r.firstName} ${r.lastName}`, value: r._id })),
                    ]}
                  />
                </div>
              </div>
              <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex justify-end gap-2">
                <AppButton variant="outlined" onClick={() => setSoModal(null)}>Cancel</AppButton>
                <AppButton htmlType="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Mapping'}</AppButton>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
};

export default TerritoryHierarchyPage;
