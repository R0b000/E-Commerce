import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Breadcrumb, Tag, Checkbox, Dropdown } from 'antd';
import {
  SyncOutlined,
  CheckCircleOutlined,
  SendOutlined,
  ShopOutlined,
  InboxOutlined,
  CarOutlined,
  SearchOutlined,
  ClockCircleOutlined,
  LeftOutlined,
  RightOutlined,
  DownOutlined,
  CloseOutlined,
  EnvironmentOutlined,
  WarningOutlined,
  HeartFilled,
  EyeOutlined,
} from '@ant-design/icons';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { useToast } from '../../../context/ToastContext';
import { AppTable, AppButton, AppSelect, AppInput, TableSkeleton } from 'shared-components';

const ITEM_HUB_META: Record<string, { label: string; color: string }> = {
  pending: { label: 'Awaiting Seller Approval', color: 'default' },
  confirmed_by_seller: { label: 'Seller Approved', color: 'gold' },
  packed_by_seller: { label: 'Ready for Rider Pickup', color: 'orange' },
  sent_to_hub: { label: 'Rider Moving to Main Store', color: 'blue' },
  received_at_hub: { label: 'At Main Store', color: 'green' },
  final_packed: { label: 'Dispatched', color: 'purple' },
};

const getInitials = (name: string) => {
  const parts = String(name || 'OR')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0] || 'OR').slice(0, 2).toUpperCase();
};

const formatRelativeAge = (dateVal?: string) => {
  if (!dateVal) return 'Just now';
  const diffMs = Math.max(0, Date.now() - new Date(dateVal).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
};

const analyzeOrderProgress = (order: any) => {
  const items = order.items || [];
  const total = items.length || 1;
  const counts = order.counts || {};
  const atHubCount = counts.atHubCount || 0;
  const allItemsReady = Boolean(counts.allItemsReady);
  const hubStage = order.hubStage || 'collecting';

  const pendingItems = items.filter((i: any) => !i.hubStatus || i.hubStatus === 'pending');
  const confirmedOnly = items.filter((i: any) => i.hubStatus === 'confirmed_by_seller');
  const packedNotPicked = items.filter((i: any) => i.hubStatus === 'packed_by_seller');
  const sentToHub = items.filter((i: any) => i.hubStatus === 'sent_to_hub');

  const stageWeights: Record<string, number> = {
    pending: 0,
    confirmed_by_seller: 25,
    packed_by_seller: 50,
    sent_to_hub: 75,
    received_at_hub: 90,
    final_packed: 100,
  };

  let progressPct =
    hubStage === 'delivered' || hubStage === 'dispatched'
      ? 100
      : Math.round(
          items.reduce((sum: number, i: any) => sum + (stageWeights[i.hubStatus || 'pending'] || 0), 0) / total
        );
  if (allItemsReady && hubStage === 'ready_at_hub') progressPct = Math.max(progressPct, 90);

  const arrivalPct = Math.round((atHubCount / total) * 100);
  const ageHrs = (Date.now() - new Date(order.createdAt).getTime()) / (60 * 60 * 1000);
  const hubWaitHrs = order.hubConfirmedAt
    ? (Date.now() - new Date(order.hubConfirmedAt).getTime()) / (60 * 60 * 1000)
    : 0;

  if (hubStage === 'delivered') {
    return {
      progressPct: 100,
      arrivalPct: 100,
      progressCaption: 'Delivered to customer',
      statusLabel: 'Delivered',
      statusPill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      statusIcon: <CheckCircleOutlined />,
      barColor: 'bg-emerald-500',
      riskPct: 0,
      riskBarColor: 'bg-emerald-500',
      problemBadge: 'None',
      problemBadgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      problemDetail: 'Order completed',
      needsAttention: false,
      severityScore: 0,
    };
  }

  if (hubStage === 'dispatched') {
    return {
      progressPct: 100,
      arrivalPct: 100,
      progressCaption: order.deliveryBatch?.batchNumber
        ? `Batch #${order.deliveryBatch.batchNumber}`
        : 'Out for delivery',
      statusLabel: 'Dispatched',
      statusPill: 'bg-purple-50 text-purple-700 border-purple-200',
      statusIcon: <CarOutlined />,
      barColor: 'bg-purple-600',
      riskPct: 5,
      riskBarColor: 'bg-emerald-500',
      problemBadge: 'None',
      problemBadgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      problemDetail: order.deliveryBatch?.assignedRiderName
        ? `Rider: ${order.deliveryBatch.assignedRiderName}`
        : 'Dispatched from Hub',
      needsAttention: false,
      severityScore: 5,
    };
  }

  if (allItemsReady && hubStage === 'ready_at_hub') {
    const delayedDispatch = hubWaitHrs > 2;
    return {
      progressPct: 90,
      arrivalPct: 100,
      progressCaption: `All ${total} item(s) at Main Store`,
      statusLabel: delayedDispatch ? 'Dispatch Delayed' : 'Ready to Dispatch',
      statusPill: delayedDispatch
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200',
      statusIcon: delayedDispatch ? <ClockCircleOutlined /> : <HeartFilled className="text-emerald-600" />,
      barColor: delayedDispatch ? 'bg-amber-500' : 'bg-emerald-500',
      riskPct: delayedDispatch ? 55 : 5,
      riskBarColor: delayedDispatch ? 'bg-amber-500' : 'bg-emerald-500',
      problemBadge: delayedDispatch ? 'Warning' : 'None',
      problemBadgeClass: delayedDispatch
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200',
      problemDetail: delayedDispatch ? 'Waiting dispatch > 2h' : 'Ready for final dispatch',
      needsAttention: delayedDispatch,
      severityScore: delayedDispatch ? 55 : 5,
    };
  }

  if (pendingItems.length > 0) {
    return {
      progressPct,
      arrivalPct,
      progressCaption: `${atHubCount}/${total} at Hub · ${pendingItems.length} unapproved`,
      statusLabel: 'At-Risk',
      statusPill: 'bg-rose-50 text-rose-700 border-rose-200',
      statusIcon: <WarningOutlined />,
      barColor: 'bg-rose-500',
      riskPct: 88,
      riskBarColor: 'bg-rose-600',
      problemBadge: 'Critical',
      problemBadgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
      problemDetail: `${pendingItems.length} item(s) seller not approved`,
      needsAttention: true,
      severityScore: 88,
    };
  }

  if (packedNotPicked.length > 0 && ageHrs > 2) {
    return {
      progressPct,
      arrivalPct,
      progressCaption: `${packedNotPicked.length} waiting rider pickup`,
      statusLabel: 'Needs Attention',
      statusPill: 'bg-amber-50 text-amber-700 border-amber-200',
      statusIcon: <WarningOutlined />,
      barColor: 'bg-amber-500',
      riskPct: 68,
      riskBarColor: 'bg-amber-500',
      problemBadge: 'Warning',
      problemBadgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
      problemDetail: 'Rider pickup delayed > 2h',
      needsAttention: true,
      severityScore: 68,
    };
  }

  if (sentToHub.length > 0) {
    return {
      progressPct,
      arrivalPct,
      progressCaption: `${sentToHub.length} item(s) moving to Hub`,
      statusLabel: 'Rider to Hub',
      statusPill: 'bg-sky-50 text-[#0096C7] border-sky-200',
      statusIcon: <CarOutlined />,
      barColor: 'bg-[#0096C7]',
      riskPct: 20,
      riskBarColor: 'bg-[#0096C7]',
      problemBadge: 'In Transit',
      problemBadgeClass: 'bg-sky-50 text-[#0096C7] border-sky-200',
      problemDetail: `Rider transporting ${sentToHub.length} item(s)`,
      needsAttention: false,
      severityScore: 20,
    };
  }

  return {
    progressPct,
    arrivalPct,
    progressCaption:
      packedNotPicked.length > 0
        ? `${packedNotPicked.length} ready for rider`
        : `${confirmedOnly.length} seller packing`,
    statusLabel: 'Needs Attention',
    statusPill: 'bg-amber-50 text-amber-700 border-amber-200',
    statusIcon: <ClockCircleOutlined />,
    barColor: 'bg-[#0096C7]',
    riskPct: 45,
    riskBarColor: 'bg-amber-500',
    problemBadge: 'Waiting',
    problemBadgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    problemDetail:
      packedNotPicked.length > 0
        ? `${packedNotPicked.length} item(s) awaiting rider`
        : `${confirmedOnly.length} item(s) packing at seller`,
    needsAttention: true,
    severityScore: 45,
  };
};

export const MainStoreHubPage: React.FC = () => {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'risk' | 'progress'>('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [orders, setOrders] = useState<any[]>([]);
  const [deliveryRiders, setDeliveryRiders] = useState<any[]>([]);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [selectedRiderId, setSelectedRiderId] = useState<string>('');
  const [dispatchNotes, setDispatchNotes] = useState('');
  const [dispatching, setDispatching] = useState(false);
  const [inspectingOrder, setInspectingOrder] = useState<any | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await ecommerceService.getMainStoreOverview({
        hubStage: 'all',
        search: searchQuery.trim() || undefined,
      });
      if (res.success && res.data) {
        const nextOrders = res.data.orders || [];
        setOrders(nextOrders);
        setDeliveryRiders(res.data.deliveryRiders || []);
        if (inspectingOrder) {
          const updated = nextOrders.find(
            (o: any) => String(o._id || o.id) === String(inspectingOrder._id || inspectingOrder.id)
          );
          if (updated) setInspectingOrder(updated);
        }
      }
    } catch {
      showToast('Failed to load Main Store overview', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const analyzedOrders = useMemo(() => {
    return orders.map((o) => ({
      ...o,
      _analysis: analyzeOrderProgress(o),
    }));
  }, [orders]);

  const tabCounts = useMemo(() => {
    return {
      all: analyzedOrders.length,
      attention: analyzedOrders.filter((o) => o._analysis.needsAttention).length,
      collecting: analyzedOrders.filter((o) => o.hubStage === 'collecting').length,
      ready: analyzedOrders.filter((o) => o.hubStage === 'ready_at_hub').length,
      dispatched: analyzedOrders.filter((o) => o.hubStage === 'dispatched').length,
      delivered: analyzedOrders.filter((o) => o.hubStage === 'delivered').length,
    };
  }, [analyzedOrders]);

  const filteredOrders = useMemo(() => {
    let list = analyzedOrders;
    if (activeTab === 'attention') {
      list = list.filter((o) => o._analysis.needsAttention);
    } else if (activeTab === 'collecting') {
      list = list.filter((o) => o.hubStage === 'collecting');
    } else if (activeTab === 'ready') {
      list = list.filter((o) => o.hubStage === 'ready_at_hub');
    } else if (activeTab === 'dispatched') {
      list = list.filter((o) => o.hubStage === 'dispatched');
    } else if (activeTab === 'delivered') {
      list = list.filter((o) => o.hubStage === 'delivered');
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (o) =>
          (o.orderNumber || '').toLowerCase().includes(q) ||
          (o.customer?.name || '').toLowerCase().includes(q) ||
          (o.customer?.email || '').toLowerCase().includes(q) ||
          (o._analysis.problemDetail || '').toLowerCase().includes(q)
      );
    }

    if (sortBy === 'risk') {
      list = [...list].sort((a, b) => b._analysis.severityScore - a._analysis.severityScore);
    } else if (sortBy === 'progress') {
      list = [...list].sort((a, b) => a._analysis.progressPct - b._analysis.progressPct);
    }

    return list;
  }, [analyzedOrders, activeTab, searchQuery, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedOrders = filteredOrders.slice((safePage - 1) * pageSize, safePage * pageSize);

  const readyOrders = filteredOrders.filter((o) => o.counts?.allItemsReady && o.hubStage === 'ready_at_hub');

  const toggleOrderSelection = (orderId: string) => {
    setSelectedOrderIds((prev) =>
      prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]
    );
  };

  const handleMarkItemHubStatus = async (orderId: string, productId: string, hubStatus: string) => {
    try {
      const res = await ecommerceService.updateOrderItemHubStatus(orderId, { productId, hubStatus });
      if (res.success) {
        showToast(`Item marked as ${hubStatus.replace(/_/g, ' ')}`, 'success');
        await loadData();
      } else {
        showToast(res.messages?.[0] || 'Failed to update item status', 'error');
      }
    } catch {
      showToast('Error updating item status', 'error');
    }
  };

  const handleDispatchOrders = async (orderIds: string[]) => {
    if (orderIds.length === 0) {
      showToast('Select at least one Ready order to dispatch', 'error');
      return;
    }
    setDispatching(true);
    try {
      const res = await ecommerceService.dispatchBulkOrders({
        orderIds,
        deliveryRiderId: selectedRiderId || undefined,
        notes: dispatchNotes,
      });
      if (res.success) {
        showToast(res.messages?.[0] || 'Dispatched from Main Store!', 'success');
        setSelectedOrderIds((prev) => prev.filter((id) => !orderIds.includes(id)));
        setDispatchNotes('');
        await loadData();
      } else {
        showToast(res.messages?.[0] || 'Failed to dispatch order(s)', 'error');
      }
    } catch (err: any) {
      showToast(err?.response?.data?.messages?.[0] || 'Error dispatching orders', 'error');
    } finally {
      setDispatching(false);
    }
  };

  return (
    <div className="w-full h-full flex flex-col min-h-0 overflow-hidden font-['Poppins','Inter',sans-serif] bg-white space-y-2.5">
      {/* Top Breadcrumb */}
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
            { title: <span className="text-slate-500 font-semibold">Order</span> },
            { title: <span className="text-slate-800 font-bold">Main Store</span> },
          ]}
        />
      </div>

      {/* Two-Column Workflow Layout (Matches /portal/order-workflow) */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row items-stretch gap-3 sm:gap-4 overflow-hidden">
        {/* Left Column: Main Store Table */}
        <div className="flex-1 min-w-0 h-full bg-white rounded-t-2xl rounded-b-[2px] shadow-xs overflow-hidden flex flex-col">
          {/* Toolbar */}
          <div className="pl-0 pr-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-white shrink-0">
            <div className="shrink-0">
              <h3 className="text-base font-bold text-slate-900 tracking-tight whitespace-nowrap flex items-center gap-2">
                <InboxOutlined className="text-[#0096C7]" />
                <span>Main Store Orders</span>
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="w-full sm:w-[200px]">
                <AppInput
                  prefix={<SearchOutlined className="text-slate-400" />}
                  placeholder="Search order #, customer..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  allowClear
                />
              </div>

              <div className="w-[165px] shrink-0">
                <AppSelect
                  value={activeTab}
                  onChange={(val) => {
                    setActiveTab(String(val || 'all'));
                    setCurrentPage(1);
                  }}
                  options={[
                    { value: 'all', label: `All Stages (${tabCounts.all})` },
                    { value: 'attention', label: `Needs Attention (${tabCounts.attention})` },
                    { value: 'collecting', label: `Rider to Hub (${tabCounts.collecting})` },
                    { value: 'ready', label: `Ready to Dispatch (${tabCounts.ready})` },
                    { value: 'dispatched', label: `Dispatched (${tabCounts.dispatched})` },
                    { value: 'delivered', label: `Delivered (${tabCounts.delivered})` },
                  ]}
                />
              </div>

              <div className="w-[145px] shrink-0">
                <AppSelect
                  value={sortBy}
                  onChange={(val) => setSortBy(val as any)}
                  options={[
                    { value: 'newest', label: 'Newest First' },
                    { value: 'risk', label: 'Problem / Risk' },
                    { value: 'progress', label: 'Progress %' },
                  ]}
                />
              </div>

              <div className="w-[180px] shrink-0">
                <AppSelect
                  value={selectedRiderId}
                  onChange={(val) => setSelectedRiderId(String(val || ''))}
                  options={[
                    { value: '', label: 'Rider: Auto (area)' },
                    ...deliveryRiders.map((r) => ({
                      value: String(r._id),
                      label: `${r.firstName || ''} ${r.lastName || ''}`.trim() + (r.serviceArea ? ` (${r.serviceArea})` : ''),
                    })),
                  ]}
                />
              </div>
            </div>
          </div>

          {/* Main Store AppTable */}
          <div className="flex-1 min-h-0 overflow-y-auto brand-table-scroll">
            <AppTable>
              <thead>
                <tr>
                  <th className="py-2.5 px-4 w-10 !text-center">
                    {readyOrders.length > 0 && (
                      <Checkbox
                        checked={
                          readyOrders.length > 0 &&
                          readyOrders.every((o) => selectedOrderIds.includes(String(o._id || o.id)))
                        }
                        onChange={() => {
                          if (readyOrders.every((o) => selectedOrderIds.includes(String(o._id || o.id)))) {
                            setSelectedOrderIds([]);
                          } else {
                            setSelectedOrderIds(readyOrders.map((o) => String(o._id || o.id)));
                          }
                        }}
                      />
                    )}
                  </th>
                  <th className="py-2.5 px-4">Order &amp; Customer</th>
                  <th className="py-2.5 px-4">Sellers &amp; Items</th>
                  <th className="py-2.5 px-4">Progress</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Hub Risk / Arrival</th>
                  <th className="py-2.5 px-4">Blocker / Problem</th>
                  <th className="py-2.5 px-5 !text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <TableSkeleton columns={8} rows={8} hasAvatar={true} />
                ) : paginatedOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400 text-sm">
                    No seller-approved orders in this stage yet. Sellers must approve orders on Seller Orders first.
                  </td>
                </tr>
              ) : (
                paginatedOrders.map((order) => {
                  const oid = String(order._id || order.id);
                  const counts = order.counts || { totalItemsCount: 0, atHubCount: 0, allItemsReady: false };
                  const canDispatch = counts.allItemsReady && order.hubStage === 'ready_at_hub';
                  const a = order._analysis;

                  const sellerNames = Array.from(
                    new Set(
                      (order.items || []).map((it: any) => {
                        const s = typeof it.seller === 'object' ? it.seller : null;
                        return (
                          s?.vendorProfile?.vendorName ||
                          (s?.firstName ? `${s.firstName} ${s.lastName || ''}`.trim() : 'Platform')
                        );
                      })
                    )
                  );

                  return (
                    <tr
                      key={oid}
                      onClick={() => setInspectingOrder(order)}
                      className="hover:bg-sky-50/60 transition-colors cursor-pointer"
                    >
                      {/* Checkbox */}
                      <td className="py-3.5 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        {canDispatch ? (
                          <Checkbox
                            checked={selectedOrderIds.includes(oid)}
                            onChange={() => toggleOrderSelection(oid)}
                          />
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>

                      {/* Order & Customer */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-full bg-sky-50 text-[#0096C7] border border-sky-100 flex items-center justify-center font-bold text-[11px] shrink-0">
                            {getInitials(order.customer?.name || order.orderNumber)}
                          </span>
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 truncate">
                              #{order.orderNumber} · {order.customer?.name}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              Placed {formatRelativeAge(order.createdAt)} · {order.shippingAddress?.city || ''}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Sellers & Items */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800 truncate max-w-[200px]">
                          {sellerNames.join(', ')}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {counts.totalItemsCount} item(s) · ${Number(order.totalAmount || 0).toFixed(2)} ({order.paymentStatus})
                        </div>
                      </td>

                      {/* Progressive Progress Bar */}
                      <td className="py-3.5 px-4 min-w-[165px]">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${a.barColor}`}
                              style={{ width: `${a.progressPct}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-bold text-slate-700 w-8 text-right">
                            {a.progressPct}%
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1 truncate max-w-[180px]">
                          {a.progressCaption}
                        </div>
                      </td>

                      {/* Status Pill */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${a.statusPill}`}
                        >
                          {a.statusIcon}
                          <span>{a.statusLabel}</span>
                        </span>
                      </td>

                      {/* Risk / Arrival Bar */}
                      <td className="py-3.5 px-4 min-w-[130px]">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${a.riskBarColor}`}
                              style={{ width: `${Math.max(6, a.riskPct)}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-bold text-slate-700 w-8 text-right">
                            {a.arrivalPct}%
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-1">
                          {counts.atHubCount}/{counts.totalItemsCount} at Hub
                        </div>
                      </td>

                      {/* Primary Blocker / Problem */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${a.problemBadgeClass}`}
                        >
                          {a.problemBadge}
                        </span>
                        <div className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[190px]">
                          {a.problemDetail}
                        </div>
                      </td>

                      {/* Action */}
                      <td className="py-3.5 px-5 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1.5">
                          {canDispatch && (
                            <AppButton
                              size="small"
                              disabled={dispatching}
                              onClick={() => handleDispatchOrders([oid])}
                            >
                              <SendOutlined /> Dispatch
                            </AppButton>
                          )}
                          <button
                            type="button"
                            onClick={() => setInspectingOrder(order)}
                            title="Inspect Hub Items & Dispatch"
                            className="w-8 h-8 rounded-lg bg-[#0096c7] hover:bg-[#007ba3] text-white inline-flex items-center justify-center transition cursor-pointer shadow-xs"
                          >
                            <EyeOutlined className="text-sm" />
                          </button>
                        </div>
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
              <span className="font-medium text-white/90">Total Orders:</span>
              <span className="font-bold text-white">{filteredOrders.length} Items</span>
            </div>

            {filteredOrders.length > 0 && (
              <div className="flex items-center gap-2.5 leading-none">
                <div className="flex items-center gap-1.5 text-[10px] text-white/95 font-medium">
                  <span>Items:</span>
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
                </div>

                <span className="text-[10px] text-white/95 font-medium whitespace-nowrap">
                  {(safePage - 1) * pageSize + 1}-{Math.min(safePage * pageSize, filteredOrders.length)} of{' '}
                  {filteredOrders.length}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="!w-5 !h-5 p-0 flex items-center justify-center rounded bg-white/15 hover:bg-white/25 disabled:opacity-30 disabled:cursor-not-allowed text-white border border-white/20 cursor-pointer"
                  >
                    <LeftOutlined className="text-[8px]" />
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="!w-5 !h-5 p-0 flex items-center justify-center rounded bg-white/15 hover:bg-white/25 disabled:opacity-30 disabled:cursor-not-allowed text-white border border-white/20 cursor-pointer"
                  >
                    <RightOutlined className="text-[8px]" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Sidebar: Refresh / Dispatch Actions + 5-Stage Main Store Breakdown */}
        <div className="w-full lg:w-[280px] xl:w-[320px] shrink-0 h-full overflow-y-auto brand-sidebar-scroll space-y-3.5 pr-1">
          <div className="bg-white rounded-2xl shadow-xs px-4 py-3 space-y-2">
            {selectedOrderIds.length > 0 && (
              <button
                type="button"
                disabled={dispatching}
                onClick={() => handleDispatchOrders(selectedOrderIds)}
                className="w-full h-[32px] flex items-center justify-center gap-1.5 bg-[#f97316] hover:bg-[#ea580c] disabled:opacity-60 text-white font-semibold text-xs rounded-md shadow-xs transition-colors cursor-pointer"
              >
                <SendOutlined className="text-xs" />
                <span>Dispatch Selected ({selectedOrderIds.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={loadData}
              className="w-full h-[32px] flex items-center justify-center gap-1.5 bg-[#0096C7] hover:bg-[#0083ae] text-white font-semibold text-xs rounded-md shadow-xs transition-colors cursor-pointer"
            >
              <SyncOutlined className={`text-xs ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Main Store</span>
            </button>
            <Link
              to="/portal/seller-orders"
              className="w-full h-[30px] flex items-center justify-center gap-1.5 bg-sky-50 hover:bg-sky-100 text-[#0096C7] font-semibold text-xs rounded-md transition-colors"
            >
              <ShopOutlined className="text-xs" />
              <span>Open Seller Orders</span>
            </Link>
          </div>

          <div className="bg-white rounded-2xl shadow-xs p-4 space-y-2.5">
            <div className="flex items-center justify-between pb-1">
              <h4 className="text-xs font-bold text-slate-900">Main Store Flow</h4>
              <span className="text-[10px] font-bold text-[#0096C7] bg-sky-50 px-2.5 py-0.5 rounded-full">
                Seller Approved
              </span>
            </div>

            {[
              { key: 'attention', step: 1, label: 'Needs Attention', count: tabCounts.attention, icon: <WarningOutlined /> },
              { key: 'collecting', step: 2, label: 'Rider to Hub', count: tabCounts.collecting, icon: <CarOutlined /> },
              { key: 'ready', step: 3, label: 'Ready to Dispatch', count: tabCounts.ready, icon: <CheckCircleOutlined /> },
              { key: 'dispatched', step: 4, label: 'Dispatched', count: tabCounts.dispatched, icon: <SendOutlined /> },
              { key: 'delivered', step: 5, label: 'Delivered', count: tabCounts.delivered, icon: <HeartFilled /> },
            ].map((st) => (
              <div
                key={st.key}
                onClick={() => {
                  setActiveTab(activeTab === st.key ? 'all' : st.key);
                  setCurrentPage(1);
                }}
                className={`py-2 px-2 rounded-xl flex items-center justify-between cursor-pointer transition-colors ${
                  activeTab === st.key ? 'bg-sky-50' : 'hover:bg-slate-50'
                }`}
              >
                <div>
                  <span className="block text-[11px] font-bold text-slate-800">
                    {st.step}. {st.label}
                  </span>
                  <span className="text-xl font-black text-slate-900 leading-tight block">
                    {st.count}
                  </span>
                </div>
                <div className="w-9 h-9 rounded-xl bg-sky-50 text-[#0096C7] flex items-center justify-center text-base">
                  {st.icon}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Main Store Inspection & Dispatch Modal */}
      {inspectingOrder &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 w-screen h-screen z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-3">
            <div className="w-full max-w-3xl max-h-[86vh] rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-sky-50 text-[#0096C7] flex items-center justify-center">
                    <InboxOutlined />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <span>Main Store Inspection · #{inspectingOrder.orderNumber}</span>
                      <Tag color={inspectingOrder.counts?.allItemsReady ? 'green' : 'blue'} className="m-0">
                        {inspectingOrder.counts?.atHubCount || 0} / {inspectingOrder.counts?.totalItemsCount || 0} at Hub
                      </Tag>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {inspectingOrder.customer?.name} · {inspectingOrder.shippingAddress?.street},{' '}
                      {inspectingOrder.shippingAddress?.city}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setInspectingOrder(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer"
                >
                  <CloseOutlined className="text-xs" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <EnvironmentOutlined className="text-emerald-600 mr-1" />
                    <strong>Ship To:</strong> {inspectingOrder.shippingAddress?.street},{' '}
                    {inspectingOrder.shippingAddress?.city} (
                    {inspectingOrder.customer?.phone || inspectingOrder.customer?.email})
                  </div>
                  <div className="font-bold text-slate-900">
                    Total: <span className="text-[#0096C7]">${Number(inspectingOrder.totalAmount || 0).toFixed(2)}</span>
                  </div>
                </div>

                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white overflow-hidden">
                  {(inspectingOrder.items || []).map((item: any, idx: number) => {
                    const oid = String(inspectingOrder._id || inspectingOrder.id);
                    const pid = String(item.product?._id || item.product);
                    const sellerObj = item.seller && typeof item.seller === 'object' ? item.seller : null;
                    const sellerLabel =
                      sellerObj?.vendorProfile?.vendorName ||
                      `${sellerObj?.firstName || ''} ${sellerObj?.lastName || ''}`.trim() ||
                      'Platform';
                    const itemMeta = ITEM_HUB_META[item.hubStatus || 'pending'] || ITEM_HUB_META.pending;

                    return (
                      <div key={`${pid}-${idx}`} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          {item.image && (
                            <img
                              src={item.image}
                              alt={item.name}
                              className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                          )}
                          <div>
                            <div className="text-xs font-semibold text-slate-800">
                              {item.quantity}x {item.name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Seller: <strong className="text-[#0096C7]">{sellerLabel}</strong>
                              {sellerObj?.vendorProfile?.businessLocation
                                ? ` (${sellerObj.vendorProfile.businessLocation})`
                                : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Tag color={itemMeta.color} className="m-0 text-[10px] font-bold">
                            {itemMeta.label}
                          </Tag>
                          {!['pending', 'received_at_hub', 'final_packed'].includes(item.hubStatus || 'pending') && (
                            <AppButton
                              size="small"
                              variant="outlined"
                              onClick={() => handleMarkItemHubStatus(oid, pid, 'received_at_hub')}
                            >
                              <CheckCircleOutlined /> Confirm at Hub
                            </AppButton>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
                <div className="text-xs text-slate-500">
                  {inspectingOrder.counts?.allItemsReady && inspectingOrder.hubStage === 'ready_at_hub'
                    ? 'All items received at Main Store. Ready for final dispatch.'
                    : inspectingOrder.hubStage === 'dispatched'
                      ? `Dispatched in Batch #${inspectingOrder.deliveryBatch?.batchNumber || ''}`
                      : 'Dispatch button activates once all items arrive at Main Store.'}
                </div>
                <div className="flex items-center gap-2">
                  {inspectingOrder.counts?.allItemsReady && inspectingOrder.hubStage === 'ready_at_hub' && (
                    <AppButton
                      disabled={dispatching}
                      onClick={() => handleDispatchOrders([String(inspectingOrder._id || inspectingOrder.id)])}
                    >
                      <SendOutlined /> Dispatch Order
                    </AppButton>
                  )}
                  <AppButton variant="outlined" onClick={() => setInspectingOrder(null)}>
                    Close
                  </AppButton>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default MainStoreHubPage;
