import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Breadcrumb, Tag } from 'antd';
import {
  SyncOutlined,
  CheckCircleOutlined,
  ShopOutlined,
  SearchOutlined,
  CarOutlined,
  InboxOutlined,
  ClockCircleOutlined,
  CloseOutlined,
  CheckOutlined,
  LeftOutlined,
  RightOutlined,
  AppstoreOutlined,
} from '@ant-design/icons';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { useToast } from '../../../context/ToastContext';
import { useAuth } from 'auth-client/hooks/useAuth';
import { AppButton, AppInput, AppSelect, OrderTicketGridSkeleton } from 'shared-components';

const TICKET_STAGE_META: Record<
  string,
  {
    pillLabel: string;
    subLabel: string;
    pillClass: string;
    dotColor: string;
    avatarClass: string;
    icon: React.ReactNode;
  }
> = {
  pending: {
    pillLabel: 'In Progress',
    subLabel: 'Waiting Seller Approval',
    pillClass: 'bg-orange-50 text-[#f97316] border border-orange-200',
    dotColor: 'bg-[#f97316]',
    avatarClass: 'bg-[#f97316] text-white',
    icon: <ClockCircleOutlined />,
  },
  confirmed_by_seller: {
    pillLabel: 'In Progress',
    subLabel: 'Packing Order Now',
    pillClass: 'bg-amber-50 text-amber-700 border border-amber-200',
    dotColor: 'bg-amber-500',
    avatarClass: 'bg-amber-500 text-white',
    icon: <ClockCircleOutlined />,
  },
  packed_by_seller: {
    pillLabel: 'Ready',
    subLabel: 'Ready for Rider Pickup',
    pillClass: 'bg-sky-50 text-[#0096C7] border border-sky-200',
    dotColor: 'bg-[#0096C7]',
    avatarClass: 'bg-[#0096C7] text-white',
    icon: <CheckOutlined />,
  },
  sent_to_hub: {
    pillLabel: 'In Transit',
    subLabel: 'Moving to Main Store',
    pillClass: 'bg-sky-50 text-[#0284c7] border border-sky-200',
    dotColor: 'bg-[#0284c7]',
    avatarClass: 'bg-[#0284c7] text-white',
    icon: <CarOutlined />,
  },
  received_at_hub: {
    pillLabel: 'Completed',
    subLabel: 'Received at Main Store',
    pillClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    dotColor: 'bg-emerald-500',
    avatarClass: 'bg-[#0096C7] text-white',
    icon: <CheckCircleOutlined />,
  },
  final_packed: {
    pillLabel: 'Completed',
    subLabel: 'Dispatched from Hub',
    pillClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    dotColor: 'bg-emerald-600',
    avatarClass: 'bg-emerald-600 text-white',
    icon: <CheckCircleOutlined />,
  },
};

const getInitials = (name: string) => {
  const parts = String(name || 'OR')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0] || 'OR').slice(0, 2).toUpperCase();
};

export const SellerOrdersPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isSeller = (user?.role || '').toLowerCase() === 'seller';

  const [loading, setLoading] = useState(true);
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [groups, setGroups] = useState<any[]>([]);
  const [sellers, setSellers] = useState<any[]>([]);
  const [tabFilter, setTabFilter] = useState<'all' | 'on_process' | 'ready' | 'completed'>('all');
  const [sellerFilter, setSellerFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<any | null>(null);

  // Pagination (50 per page)
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 50;

  const formattedToday = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const loadSellerOrders = async () => {
    setLoading(true);
    try {
      const res = await ecommerceService.getSellerWiseOrders({
        sellerId: !isSeller ? sellerFilter : undefined,
        search: searchQuery.trim() || undefined,
      });
      if (res.success && res.data) {
        const nextGroups = res.data.groups || [];
        setGroups(nextGroups);
        setSellers(res.data.sellers || []);
        if (selectedGroup) {
          const updated = nextGroups.find((g: any) => g.groupKey === selectedGroup.groupKey);
          if (updated) setSelectedGroup(updated);
        }
      } else {
        showToast(res.messages?.[0] || 'Failed to load seller orders', 'error');
      }
    } catch {
      showToast('Failed to load seller orders', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSellerOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sellerFilter]);

  const handleUpdateSellerStage = async (
    group: any,
    hubStatus: 'confirmed_by_seller' | 'packed_by_seller'
  ) => {
    setUpdatingKey(group.groupKey);
    try {
      const payload: { sellerId?: string; hubStatus: string } = { hubStatus };
      if (!isSeller && group.sellerId && group.sellerId !== 'platform') {
        payload.sellerId = group.sellerId;
      }
      const res = await ecommerceService.updateOrderItemHubStatus(group.orderId, payload);
      if (res.success) {
        showToast(
          hubStatus === 'confirmed_by_seller'
            ? `Order #${group.orderNumber} confirmed!`
            : `Order #${group.orderNumber} marked ready for Rider pickup!`,
          'success'
        );
        await loadSellerOrders();
      } else {
        showToast(res.messages?.[0] || 'Failed to update order status', 'error');
      }
    } catch (err: any) {
      showToast(err?.response?.data?.messages?.[0] || 'Error updating seller order status', 'error');
    } finally {
      setUpdatingKey(null);
    }
  };

  const filteredGroups = groups.filter((g) => {
    const stage = g.sellerStage || 'pending';
    if (tabFilter === 'on_process' && !['pending', 'confirmed_by_seller'].includes(stage)) {
      return false;
    }
    if (tabFilter === 'ready' && stage !== 'packed_by_seller') {
      return false;
    }
    if (tabFilter === 'completed' && !['sent_to_hub', 'received_at_hub', 'final_packed'].includes(stage)) {
      return false;
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (g.orderNumber || '').toLowerCase().includes(q) ||
      (g.customer?.name || '').toLowerCase().includes(q) ||
      (g.sellerName || '').toLowerCase().includes(q) ||
      (g.items || []).some((it: any) => (it.name || '').toLowerCase().includes(q))
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredGroups.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedGroups = filteredGroups.slice((safePage - 1) * pageSize, safePage * pageSize);

  const countAll = groups.length;
  const countOnProcess = groups.filter((g) => ['pending', 'confirmed_by_seller'].includes(g.sellerStage || 'pending')).length;
  const countReady = groups.filter((g) => g.sellerStage === 'packed_by_seller').length;
  const countCompleted = groups.filter((g) => ['sent_to_hub', 'received_at_hub', 'final_packed'].includes(g.sellerStage)).length;

  return (
    <div className="w-full h-full flex flex-col min-h-0 overflow-hidden font-['Poppins','Inter',sans-serif] space-y-2.5 bg-white">
      {/* Top Breadcrumb + Header Row */}
      <div className="shrink-0 space-y-1.5">
        <Breadcrumb
          className="text-[11px] leading-none text-slate-500 [&_*]:border-0 font-semibold"
          items={[
            {
              title: (
                <Link to="/portal" className="text-slate-500 hover:text-[#0096C7] transition-colors font-semibold">
                  {isSeller ? 'Seller' : 'Admin'}
                </Link>
              ),
            },
            { title: <span className="text-slate-500 font-semibold">Order</span> },
            { title: <span className="text-slate-800 font-bold">Seller Orders</span> },
          ]}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-base font-bold text-slate-900 tracking-tight whitespace-nowrap flex items-center gap-2">
            <ShopOutlined className="text-[#0096C7]" />
            <span>{isSeller ? 'Seller Orders' : 'Seller-Wise Orders'}</span>
          </h1>
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-medium text-slate-500">{formattedToday}</span>
            <button
              type="button"
              onClick={loadSellerOrders}
              title="Refresh Orders"
              className="h-[30px] px-3 rounded-md bg-[#0096C7] hover:bg-[#0083ae] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition shadow-2xs"
            >
              <SyncOutlined spin={loading} className="text-xs" />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Two-Column Borderless Sidebar + Ticket Grid Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row items-stretch gap-3 sm:gap-4 overflow-hidden">
        {/* Left Borderless Sidebar Menu */}
        <aside className="w-full lg:w-[225px] shrink-0 bg-white rounded-2xl shadow-xs p-2.5 flex flex-col gap-1 overflow-y-auto">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1">
            {[
              { key: 'all', label: 'All Orders', count: countAll, icon: <AppstoreOutlined /> },
              { key: 'on_process', label: 'On Process', count: countOnProcess, icon: <ClockCircleOutlined /> },
              { key: 'ready', label: 'Ready for Rider', count: countReady, icon: <InboxOutlined /> },
              { key: 'completed', label: 'Completed', count: countCompleted, icon: <CheckCircleOutlined /> },
            ].map((tab) => {
              const isActive = tabFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setTabFilter(tab.key as any);
                    setCurrentPage(1);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border-0 text-xs font-semibold transition-all cursor-pointer text-left ${
                    isActive
                      ? 'bg-gradient-to-r from-[#0284c7] to-[#0369a1] text-white shadow-xs'
                      : 'bg-transparent text-slate-700 hover:text-[#0096C7] hover:bg-sky-50/70'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0 truncate">
                    <span className={`text-sm shrink-0 ${isActive ? 'text-white' : 'text-[#0284c7]'}`}>
                      {tab.icon}
                    </span>
                    <span className="truncate">{tab.label}</span>
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                      isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Borderless Content Card: Search + Seller Filter + 3-Column Order Ticket Grid + Cyan Footer */}
        <div className="flex-1 min-w-0 h-full bg-white rounded-t-2xl rounded-b-[2px] shadow-xs overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 flex flex-wrap items-center justify-end gap-2.5 shrink-0 bg-white">
            {!isSeller && (
              <div className="w-[200px] shrink-0">
                <AppSelect
                  value={sellerFilter}
                  onChange={(val) => {
                    setSellerFilter(String(val || 'all'));
                    setCurrentPage(1);
                  }}
                  options={[
                    { value: 'all', label: 'All Sellers' },
                    ...sellers.map((s) => ({
                      value: s.id,
                      label: s.location ? `${s.name} (${s.location})` : s.name,
                    })),
                  ]}
                />
              </div>
            )}
            <div className="w-full sm:w-64">
              <AppInput
                prefix={<SearchOutlined className="text-slate-400" />}
                placeholder="Search name, order #, or item..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                allowClear
              />
            </div>
          </div>

          {/* Scrollable 3-Column Order Ticket Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 brand-table-scroll">
        {loading ? (
          <OrderTicketGridSkeleton count={6} includeHeader={false} />
        ) : paginatedGroups.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center text-slate-500 text-sm">
            No seller orders match the selected filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pb-4">
            {paginatedGroups.map((group) => {
              const stage = group.sellerStage || 'pending';
              const meta = TICKET_STAGE_META[stage] || TICKET_STAGE_META.pending;
              const canConfirm = group.items?.some((i: any) => (i.hubStatus || 'pending') === 'pending');
              const canMarkReady = group.items?.some((i: any) => i.hubStatus === 'confirmed_by_seller');
              const isBusy = updatingKey === group.groupKey;

              const createdDate = new Date(group.createdAt);
              const dateLabel = createdDate.toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              });
              const timeLabel = createdDate.toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
              });

              const items = group.items || [];
              const visibleItems = items.slice(0, 3);
              const extraCount = Math.max(0, items.length - 3);
              const customerTitle = group.customer?.name || group.sellerName || 'Customer';

              return (
                <div
                  key={group.groupKey}
                  className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between space-y-3"
                >
                  {/* Top Header */}
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-11 h-11 rounded-xl font-bold text-sm flex items-center justify-center shrink-0 ${meta.avatarClass}`}
                        >
                          {getInitials(customerTitle)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-slate-900 truncate">{customerTitle}</div>
                          <div className="text-[11px] text-slate-400 truncate">
                            Order #{group.orderNumber} / {group.sellerName}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-end shrink-0">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-semibold ${meta.pillClass}`}
                        >
                          {meta.icon}
                          <span>{meta.pillLabel}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] text-slate-500 mt-1 font-medium">
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dotColor}`} />
                          <span>{meta.subLabel}</span>
                        </span>
                      </div>
                    </div>

                    {/* Date & Time Strip */}
                    <div className="flex items-center justify-between text-[11px] text-slate-400 pb-2.5 border-b border-slate-100">
                      <span>{dateLabel}</span>
                      <span>{timeLabel}</span>
                    </div>

                    {group.pickupTask?.pickupPin && stage === 'packed_by_seller' && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-sky-50 border border-sky-200/80 flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#0369a1]">Rider Pickup PIN</span>
                        <span className="font-mono font-extrabold tracking-widest text-[#0096C7] text-sm">
                          {group.pickupTask.pickupPin}
                        </span>
                      </div>
                    )}

                    {/* Items | Qty | Price Table */}
                    <div className="space-y-1.5">
                      <div className="grid grid-cols-12 text-[11px] font-medium text-slate-400 pb-0.5">
                        <span className="col-span-7">Items</span>
                        <span className="col-span-2 text-center">Qty</span>
                        <span className="col-span-3 text-right">Price</span>
                      </div>

                      <div className="space-y-1.5 min-h-[72px]">
                        {visibleItems.map((item: any, idx: number) => (
                          <div key={idx} className="grid grid-cols-12 items-center text-xs text-slate-800">
                            <span className="col-span-7 truncate pr-2 font-medium">{item.name}</span>
                            <span className="col-span-2 text-center text-slate-600">{item.quantity}</span>
                            <span className="col-span-3 text-right font-medium text-slate-900">
                              ${(Number(item.price || 0) * Number(item.quantity || 1)).toFixed(2)}
                            </span>
                          </div>
                        ))}
                        {extraCount > 0 && (
                          <div className="text-center text-[11px] font-semibold text-slate-400 pt-0.5">
                            +{extraCount} more
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Bottom Total + Dual Buttons */}
                  <div className="pt-2.5 border-t border-slate-100 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">Total</span>
                      <span className="text-base font-bold text-slate-900">
                        ${Number(group.sellerSubtotal || 0).toFixed(2)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setSelectedGroup(group)}
                        className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-sky-50 text-slate-700 hover:text-[#0096C7] font-semibold text-xs transition cursor-pointer"
                      >
                        See Details
                      </button>

                      {canConfirm ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleUpdateSellerStage(group, 'confirmed_by_seller')}
                          className="py-2 px-3 rounded-xl bg-[#f97316] hover:bg-[#ea580c] disabled:opacity-60 text-white font-semibold text-xs transition cursor-pointer shadow-2xs"
                        >
                          {isBusy ? 'Updating...' : 'Approve Order'}
                        </button>
                      ) : canMarkReady ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleUpdateSellerStage(group, 'packed_by_seller')}
                          className="py-2 px-3 rounded-xl bg-[#0096C7] hover:bg-[#0083ae] disabled:opacity-60 text-white font-semibold text-xs transition cursor-pointer shadow-2xs"
                        >
                          {isBusy ? 'Updating...' : 'Mark Ready'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSelectedGroup(group)}
                          className="py-2 px-3 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0096C7] border border-sky-200 font-semibold text-xs transition cursor-pointer"
                        >
                          {stage === 'packed_by_seller'
                            ? 'Rider Queued'
                            : stage === 'sent_to_hub'
                              ? 'In Transit'
                              : 'At Main Store'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Brand Cyan Footer Strip */}
      <div className="px-6 h-[30px] min-h-[30px] bg-[#0096C7] text-white rounded-b-[2px] flex items-center justify-between text-[11px] shadow-inner select-none shrink-0">
        <div className="flex items-center gap-1.5 leading-none">
          <span className="font-medium text-white/90">Total Seller Orders:</span>
          <span className="font-bold text-white">{filteredGroups.length} Items</span>
        </div>

        {filteredGroups.length > 0 && (
          <div className="flex items-center gap-2.5 leading-none">
            <span className="text-[10px] text-white/95 font-medium whitespace-nowrap">
              {(safePage - 1) * pageSize + 1}-{Math.min(safePage * pageSize, filteredGroups.length)} of{' '}
              {filteredGroups.length}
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
      </div>

      {/* Step-Wise Seller Order Detail Modal */}
      {selectedGroup &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 w-screen h-screen z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-3">
            <div className="w-full max-w-2xl max-h-[86vh] rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl font-bold text-xs flex items-center justify-center ${(TICKET_STAGE_META[selectedGroup.sellerStage] || TICKET_STAGE_META.pending).avatarClass}`}
                  >
                    {getInitials(selectedGroup.customer?.name || selectedGroup.sellerName)}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900 flex flex-wrap items-center gap-2">
                      <span>Order #{selectedGroup.orderNumber}</span>
                      <Tag color="geekblue" className="m-0">
                        <ShopOutlined /> {selectedGroup.sellerName}
                      </Tag>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Customer: {selectedGroup.customer?.name} ({selectedGroup.shippingAddress?.city}) · Total: $
                      {Number(selectedGroup.sellerSubtotal || 0).toFixed(2)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedGroup(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer"
                >
                  <CloseOutlined className="text-xs" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {/* Seller Fulfillment Stepper */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                    Seller Fulfillment Steps
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    {[
                      {
                        label: '1. Seller Approve',
                        done: selectedGroup.sellerStage !== 'pending',
                      },
                      {
                        label: '2. Marked Ready',
                        done: ['packed_by_seller', 'sent_to_hub', 'received_at_hub', 'final_packed'].includes(
                          selectedGroup.sellerStage
                        ),
                      },
                      {
                        label: '3. Rider Picked Up',
                        done: ['sent_to_hub', 'received_at_hub', 'final_packed'].includes(
                          selectedGroup.sellerStage
                        ),
                      },
                      {
                        label: '4. At Main Store',
                        done: ['received_at_hub', 'final_packed'].includes(selectedGroup.sellerStage),
                      },
                    ].map((step) => (
                      <div
                        key={step.label}
                        className={`p-2 rounded-lg border text-center font-semibold ${
                          step.done
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-white border-slate-200 text-slate-400'
                        }`}
                      >
                        {step.done ? <CheckCircleOutlined className="mr-1" /> : null}
                        {step.label}
                      </div>
                    ))}
                  </div>
                </div>

                {selectedGroup.pickupTask?.pickupPin && (
                  <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-[#0369a1]">
                        4-Digit Seller Pickup Confirmation PIN
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5">
                        Give this 4-digit PIN to the Pickup Rider when handing over packed items.
                      </div>
                    </div>
                    <span className="px-3.5 py-1.5 rounded-xl bg-white border border-sky-200 font-mono text-lg font-black tracking-widest text-[#0096C7] shrink-0">
                      {selectedGroup.pickupTask.pickupPin}
                    </span>
                  </div>
                )}

                {/* Items List */}
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {(selectedGroup.items || []).map((item: any, idx: number) => (
                    <div key={idx} className="p-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {item.image && (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-10 h-10 rounded-lg object-cover border border-slate-200"
                          />
                        )}
                        <div>
                          <div className="text-xs font-semibold text-slate-800">
                            {item.quantity}x {item.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            ${Number(item.price || 0).toFixed(2)} each
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-slate-900">
                        ${(Number(item.price || 0) * Number(item.quantity || 1)).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>

                {selectedGroup.pickupTask && (
                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <CarOutlined className="text-[#0096C7] mr-1" />
                      Pickup Task <strong>#{selectedGroup.pickupTask.taskNumber}</strong> ({selectedGroup.pickupTask.area})
                      · Rider: <strong>{selectedGroup.pickupTask.assignedRiderName || 'Available'}</strong>
                    </span>
                    <span className="text-slate-500">{selectedGroup.pickupTask.estimatedPickupWindow}</span>
                  </div>
                )}
              </div>

              <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
                {selectedGroup.items?.some((i: any) => (i.hubStatus || 'pending') === 'pending') && (
                  <AppButton
                    disabled={updatingKey === selectedGroup.groupKey}
                    onClick={() => handleUpdateSellerStage(selectedGroup, 'confirmed_by_seller')}
                  >
                    <CheckCircleOutlined /> Approve Order
                  </AppButton>
                )}
                {selectedGroup.items?.some((i: any) => i.hubStatus === 'confirmed_by_seller') && (
                  <AppButton
                    disabled={updatingKey === selectedGroup.groupKey}
                    onClick={() => handleUpdateSellerStage(selectedGroup, 'packed_by_seller')}
                  >
                    <InboxOutlined /> Mark Ready for Rider
                  </AppButton>
                )}
                <AppButton variant="outlined" onClick={() => setSelectedGroup(null)}>
                  Close
                </AppButton>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default SellerOrdersPage;
