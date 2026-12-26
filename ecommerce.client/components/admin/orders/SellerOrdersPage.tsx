import React, { useEffect, useState } from 'react';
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
  SendOutlined,
} from '@ant-design/icons';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { useToast } from '../../../context/ToastContext';
import { useAuth } from 'auth-client/hooks/useAuth';
import { AppButton, AppInput, AppSelect } from 'shared-components';

const SELLER_STAGE_META: Record<string, { label: string; color: string }> = {
  pending: { label: 'Pending Confirm', color: 'gold' },
  confirmed_by_seller: { label: 'Confirmed (Packing)', color: 'orange' },
  packed_by_seller: { label: 'Ready for Rider Pickup', color: 'blue' },
  sent_to_hub: { label: 'Picked Up (To Hub)', color: 'cyan' },
  received_at_hub: { label: 'Received at Main Store', color: 'green' },
  final_packed: { label: 'Dispatched', color: 'purple' },
};

const HUB_STAGE_LABEL: Record<string, string> = {
  awaiting_sellers: 'Awaiting Sellers',
  collecting: 'Collecting to Main Store',
  ready_at_hub: 'All Items at Main Store',
  dispatched: 'Dispatched to Customer',
  delivered: 'Delivered',
};

export const SellerOrdersPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isSeller = (user?.role || '').toLowerCase() === 'seller';

  const [loading, setLoading] = useState(true);
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [groups, setGroups] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [sellers, setSellers] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [sellerFilter, setSellerFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const loadSellerOrders = async () => {
    setLoading(true);
    try {
      const res = await ecommerceService.getSellerWiseOrders({
        status: statusFilter,
        sellerId: !isSeller ? sellerFilter : undefined,
        search: searchQuery.trim() || undefined,
      });
      if (res.success && res.data) {
        setGroups(res.data.groups || []);
        setSummary(res.data.summary || {});
        setSellers(res.data.sellers || []);
      } else {
        showToast(res.messages?.[0] || 'Failed to load seller orders', 'error');
      }
    } catch {
      showToast('Failed to load seller-wise order status', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSellerOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, sellerFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadSellerOrders();
  };

  const handleUpdateSellerStage = async (
    group: any,
    hubStatus: 'confirmed_by_seller' | 'packed_by_seller',
    productId?: string
  ) => {
    const actionKey = `${group.groupKey}_${productId || 'all'}`;
    setUpdatingKey(actionKey);
    try {
      const payload: { productId?: string; sellerId?: string; hubStatus: string } = { hubStatus };
      if (productId) {
        payload.productId = productId;
      } else if (!isSeller && group.sellerId && group.sellerId !== 'platform') {
        payload.sellerId = group.sellerId;
      }

      const res = await ecommerceService.updateOrderItemHubStatus(group.orderId, payload);
      if (res.success) {
        showToast(
          hubStatus === 'confirmed_by_seller'
            ? `Order #${group.orderNumber} confirmed!`
            : `Items marked ready & available for Rider pickup!`,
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

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { title: <Link to="/portal">Dashboard</Link> },
          { title: 'Order' },
          { title: isSeller ? 'My Seller Orders' : 'Seller-Wise Order Status' },
        ]}
      />

      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ShopOutlined className="text-[#0096C7]" />
            {isSeller ? 'Seller Order Fulfillment' : 'Seller-Wise Order Status'}
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            {isSeller
              ? 'Confirm incoming orders and mark items ready so pickup riders can collect and deliver them to the Main Store.'
              : 'Track and control order readiness grouped by each seller before Rider pickup and Main Store dispatch.'}
          </p>
        </div>
        <AppButton onClick={loadSellerOrders} variant="outlined">
          <SyncOutlined spin={loading} /> Refresh
        </AppButton>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Pending Confirm', value: summary.pending || 0, color: 'border-amber-200 bg-amber-50/60 text-amber-800' },
          { label: 'Confirmed', value: summary.confirmed || 0, color: 'border-orange-200 bg-orange-50/60 text-orange-800' },
          { label: 'Ready for Rider', value: summary.readyForPickup || 0, color: 'border-blue-200 bg-blue-50/60 text-blue-800' },
          { label: 'In Transit to Hub', value: summary.inTransit || 0, color: 'border-cyan-200 bg-cyan-50/60 text-cyan-800' },
          { label: 'At Main Store', value: summary.atHub || 0, color: 'border-emerald-200 bg-emerald-50/60 text-emerald-800' },
          { label: 'Dispatched', value: summary.dispatched || 0, color: 'border-purple-200 bg-purple-50/60 text-purple-800' },
        ].map((stat) => (
          <div key={stat.label} className={`rounded-xl border p-3.5 ${stat.color}`}>
            <div className="text-[11px] font-semibold uppercase tracking-wide opacity-80">{stat.label}</div>
            <div className="text-2xl font-bold mt-1">{stat.value}</div>
          </div>
        ))}
      </div>

      {/* Search & Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'all', label: 'All' },
            { key: 'pending', label: 'Pending Confirm' },
            { key: 'confirmed_by_seller', label: 'Confirmed' },
            { key: 'packed_by_seller', label: 'Ready for Rider' },
            { key: 'sent_to_hub', label: 'Picked Up' },
            { key: 'received_at_hub', label: 'At Main Store' },
            { key: 'final_packed', label: 'Dispatched' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                statusFilter === tab.key
                  ? 'bg-[#0096C7] text-white border-[#0096C7]'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2">
          {!isSeller && (
            <div className="w-52">
              <AppSelect
                value={sellerFilter}
                onChange={(val) => setSellerFilter(String(val || 'all'))}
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
          <div className="w-56">
            <AppInput
              prefix={<SearchOutlined className="text-slate-400" />}
              placeholder="Search order # or customer..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              allowClear
            />
          </div>
          <AppButton htmlType="submit" variant="outlined" size="small">
            Filter
          </AppButton>
        </form>
      </div>

      {/* Seller-Wise Order Cards */}
      <div className="space-y-4">
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
            Loading seller-wise order status...
          </div>
        ) : groups.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
            No orders match the current filter.
          </div>
        ) : (
          groups.map((group) => {
            const meta = SELLER_STAGE_META[group.sellerStage] || {
              label: group.sellerStage,
              color: 'default',
            };
            const canConfirm = group.items?.some((i: any) => (i.hubStatus || 'pending') === 'pending');
            const canMarkReady = group.items?.some((i: any) => i.hubStatus === 'confirmed_by_seller');
            const isBusy =
              updatingKey === `${group.groupKey}_all` ||
              updatingKey?.startsWith(`${group.groupKey}_`);

            return (
              <div key={group.groupKey} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <div className="font-bold text-slate-900 flex flex-wrap items-center gap-2">
                      <span>#{group.orderNumber}</span>
                      <Tag color="geekblue" className="m-0">
                        <ShopOutlined /> {group.sellerName}
                        {group.sellerLocation ? ` · ${group.sellerLocation}` : ''}
                      </Tag>
                      <Tag color={meta.color} className="m-0 font-semibold">
                        {meta.label}
                      </Tag>
                      <Tag color={group.paymentStatus === 'paid' ? 'success' : 'warning'} className="m-0 capitalize">
                        {group.paymentStatus} ({group.paymentMethod?.replace(/_/g, ' ')})
                      </Tag>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      Customer: <strong>{group.customer?.name}</strong> ({group.shippingAddress?.city || 'N/A'}) ·
                      Seller Earnings: <strong>${Number(group.sellerSubtotal || 0).toFixed(2)}</strong> ·
                      Overall Order: <span className="font-medium text-slate-700">{HUB_STAGE_LABEL[group.hubStage] || group.hubStage}</span>
                    </div>
                  </div>

                  {/* Primary Seller Workflow Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    {canConfirm && (
                      <AppButton
                        size="small"
                        disabled={Boolean(isBusy)}
                        onClick={() => handleUpdateSellerStage(group, 'confirmed_by_seller')}
                      >
                        <CheckCircleOutlined /> Confirm Order
                      </AppButton>
                    )}
                    {canMarkReady && (
                      <AppButton
                        size="small"
                        disabled={Boolean(isBusy)}
                        onClick={() => handleUpdateSellerStage(group, 'packed_by_seller')}
                      >
                        <InboxOutlined /> Mark Ready for Rider
                      </AppButton>
                    )}
                    {group.sellerStage === 'packed_by_seller' && (
                      <span className="text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-3 py-1 rounded-lg flex items-center gap-1.5">
                        <ClockCircleOutlined /> Ready &amp; Available for Rider Pickup
                      </span>
                    )}
                    {group.sellerStage === 'received_at_hub' && (
                      <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-lg flex items-center gap-1.5">
                        <CheckCircleOutlined /> At Main Store
                      </span>
                    )}
                    {group.sellerStage === 'final_packed' && (
                      <span className="text-xs font-semibold text-purple-700 bg-purple-50 border border-purple-200 px-3 py-1 rounded-lg flex items-center gap-1.5">
                        <SendOutlined /> Dispatched
                      </span>
                    )}
                  </div>
                </div>

                {/* Items List */}
                <div className="divide-y divide-slate-100">
                  {(group.items || []).map((item: any, idx: number) => {
                    const pid = String(item.product?._id || item.product || idx);
                    const itemStage = SELLER_STAGE_META[item.hubStatus || 'pending'] || SELLER_STAGE_META.pending;
                    return (
                      <div key={`${pid}-${idx}`} className="py-2 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          {item.image && (
                            <img
                              src={item.image}
                              alt={item.name}
                              className="w-10 h-10 rounded-lg object-cover border border-slate-200"
                            />
                          )}
                          <div>
                            <div className="text-sm font-semibold text-slate-800">
                              {item.quantity}x {item.name}
                            </div>
                            <div className="text-xs text-slate-500">
                              ${Number(item.price || 0).toFixed(2)} each · Subtotal: $
                              {(Number(item.price || 0) * Number(item.quantity || 1)).toFixed(2)}
                            </div>
                          </div>
                        </div>

                        <Tag color={itemStage.color} className="m-0">
                          {itemStage.label}
                        </Tag>
                      </div>
                    );
                  })}
                </div>

                {/* Pickup Task Status Banner */}
                {group.pickupTask && (
                  <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CarOutlined className="text-indigo-600" />
                      <span>
                        Pickup Task <strong>#{group.pickupTask.taskNumber}</strong> ({group.pickupTask.area}) · Rider:{' '}
                        <strong>{group.pickupTask.assignedRiderName || 'Available for Riders'}</strong>
                      </span>
                    </div>
                    <span className="text-slate-500">
                      Window: {group.pickupTask.estimatedPickupWindow || 'Within 2 hours'}
                    </span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default SellerOrdersPage;
