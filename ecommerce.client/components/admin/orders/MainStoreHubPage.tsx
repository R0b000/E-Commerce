import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Breadcrumb, Tag, Checkbox } from 'antd';
import {
  SyncOutlined,
  CheckCircleOutlined,
  SendOutlined,
  ShopOutlined,
  InboxOutlined,
  CarOutlined,
  SearchOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { useToast } from '../../../context/ToastContext';
import { AppButton, AppSelect, AppInput } from 'shared-components';

const HUB_STAGE_META: Record<string, { label: string; color: string }> = {
  awaiting_sellers: { label: 'Awaiting Sellers', color: 'gold' },
  collecting: { label: 'Collecting to Hub', color: 'blue' },
  ready_at_hub: { label: 'All Items Ready — Dispatch Available', color: 'green' },
  dispatched: { label: 'Dispatched', color: 'purple' },
  delivered: { label: 'Delivered', color: 'cyan' },
};

const ITEM_HUB_META: Record<string, { label: string; color: string }> = {
  pending: { label: 'Pending Seller', color: 'default' },
  confirmed_by_seller: { label: 'Confirmed by Seller', color: 'gold' },
  packed_by_seller: { label: 'Ready for Rider Pickup', color: 'orange' },
  sent_to_hub: { label: 'Picked Up (To Hub)', color: 'blue' },
  received_at_hub: { label: 'Received at Main Store', color: 'green' },
  final_packed: { label: 'Dispatched', color: 'purple' },
};

export const MainStoreHubPage: React.FC = () => {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [stageFilter, setStageFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [orders, setOrders] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [deliveryRiders, setDeliveryRiders] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [selectedRiderId, setSelectedRiderId] = useState<string>('');
  const [dispatchNotes, setDispatchNotes] = useState('');
  const [dispatching, setDispatching] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await ecommerceService.getMainStoreOverview({
        hubStage: stageFilter,
        search: searchQuery.trim() || undefined,
      });
      if (res.success && res.data) {
        setOrders(res.data.orders || []);
        setSummary(res.data.summary || {});
        setDeliveryRiders(res.data.deliveryRiders || []);
        setBatches(res.data.batches || []);
      }
    } catch {
      showToast('Failed to load Main Store Hub overview', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadData();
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

  const toggleOrderSelection = (orderId: string) => {
    setSelectedOrderIds((prev) =>
      prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]
    );
  };

  const handleBulkDispatch = async () => {
    if (selectedOrderIds.length === 0) {
      showToast('Select at least one Ready order to dispatch', 'error');
      return;
    }
    setDispatching(true);
    try {
      const res = await ecommerceService.dispatchBulkOrders({
        orderIds: selectedOrderIds,
        deliveryRiderId: selectedRiderId || undefined,
        notes: dispatchNotes,
      });
      if (res.success) {
        showToast(res.messages?.[0] || 'Bulk batch dispatched!', 'success');
        setSelectedOrderIds([]);
        setDispatchNotes('');
        await loadData();
      } else {
        showToast(res.messages?.[0] || 'Failed to dispatch bulk batch', 'error');
      }
    } catch (err: any) {
      showToast(err?.response?.data?.messages?.[0] || 'Error dispatching orders', 'error');
    } finally {
      setDispatching(false);
    }
  };

  const handleSingleDispatch = async (orderId: string) => {
    setDispatching(true);
    try {
      const res = await ecommerceService.dispatchBulkOrders({
        orderIds: [orderId],
        deliveryRiderId: selectedRiderId || undefined,
        notes: dispatchNotes,
      });
      if (res.success) {
        showToast(res.messages?.[0] || 'Order dispatched!', 'success');
        setSelectedOrderIds((prev) => prev.filter((id) => id !== orderId));
        await loadData();
      } else {
        showToast(res.messages?.[0] || 'Failed to dispatch order', 'error');
      }
    } catch (err: any) {
      showToast(err?.response?.data?.messages?.[0] || 'Error dispatching order', 'error');
    } finally {
      setDispatching(false);
    }
  };

  const readyOrders = orders.filter((o) => o.counts?.allItemsReady && o.hubStage === 'ready_at_hub');

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { title: <Link to="/portal">Dashboard</Link> },
          { title: 'Order' },
          { title: 'Main Store Hub' },
        ]}
      />

      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ShopOutlined className="text-indigo-600" /> Main Store Hub &amp; Dispatch Control
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Track seller item arrivals at Main Store. Once all items of an order arrive, the Dispatch button becomes available.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/portal/seller-orders">
            <AppButton variant="outlined">Seller-Wise Status</AppButton>
          </Link>
          <AppButton onClick={loadData} variant="outlined">
            <SyncOutlined spin={loading} /> Refresh Hub
          </AppButton>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: 'Awaiting Sellers', value: summary.awaitingSellers || 0, color: 'border-amber-200 bg-amber-50/50 text-amber-800' },
          { label: 'Collecting to Hub', value: summary.collecting || 0, color: 'border-blue-200 bg-blue-50/50 text-blue-800' },
          { label: 'Ready to Dispatch', value: summary.readyAtHub || 0, color: 'border-emerald-200 bg-emerald-50/50 text-emerald-800' },
          { label: 'Dispatched (Bulk)', value: summary.dispatched || 0, color: 'border-purple-200 bg-purple-50/50 text-purple-800' },
          { label: 'Delivered', value: summary.delivered || 0, color: 'border-cyan-200 bg-cyan-50/50 text-cyan-800' },
        ].map((stat) => (
          <div key={stat.label} className={`rounded-xl border p-4 ${stat.color}`}>
            <div className="text-xs font-semibold uppercase tracking-wide opacity-80">{stat.label}</div>
            <div className="text-2xl font-bold mt-1">{stat.value}</div>
          </div>
        ))}
      </div>

      {/* Bulk Dispatch Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-slate-800">
              Bulk Dispatch ({selectedOrderIds.length} selected)
            </span>
            {readyOrders.length > 0 && (
              <button
                type="button"
                className="text-xs font-medium text-indigo-600 hover:underline"
                onClick={() =>
                  setSelectedOrderIds(
                    selectedOrderIds.length === readyOrders.length
                      ? []
                      : readyOrders.map((o) => String(o._id || o.id))
                  )
                }
              >
                {selectedOrderIds.length === readyOrders.length
                  ? 'Clear ready selection'
                  : `Select all ${readyOrders.length} ready orders`}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-60">
              <AppSelect
                value={selectedRiderId}
                onChange={(val) => setSelectedRiderId(String(val || ''))}
                options={[
                  { value: '', label: 'Auto-assign Delivery Rider (by area)' },
                  ...deliveryRiders.map((r) => ({
                    value: String(r._id),
                    label: `${r.firstName || ''} ${r.lastName || ''}`.trim() + (r.serviceArea ? ` (${r.serviceArea})` : ''),
                  })),
                ]}
              />
            </div>
            <div className="w-56">
              <AppInput
                placeholder="Dispatch notes (optional)"
                value={dispatchNotes}
                onChange={(e) => setDispatchNotes(e.target.value)}
              />
            </div>
            <AppButton
              onClick={handleBulkDispatch}
              disabled={dispatching || selectedOrderIds.length === 0}
            >
              <SendOutlined /> {dispatching ? 'Dispatching...' : 'Confirm & Dispatch Bulk'}
            </AppButton>
          </div>
        </div>
      </div>

      {/* Stage Filter & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'all', label: 'All Orders' },
            { key: 'awaiting_sellers', label: 'Awaiting Sellers' },
            { key: 'collecting', label: 'Collecting' },
            { key: 'ready_at_hub', label: 'Ready at Main Store' },
            { key: 'dispatched', label: 'Dispatched' },
            { key: 'delivered', label: 'Delivered' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStageFilter(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition cursor-pointer ${
                stageFilter === tab.key
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
          <div className="w-60">
            <AppInput
              prefix={<SearchOutlined className="text-slate-400" />}
              placeholder="Search order # or customer..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              allowClear
            />
          </div>
          <AppButton htmlType="submit" variant="outlined" size="small">
            Search
          </AppButton>
        </form>
      </div>

      {/* Orders List with Item-Level Hub Counts */}
      <div className="space-y-4">
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
            Loading Main Store orders...
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
            No orders in this stage.
          </div>
        ) : (
          orders.map((order) => {
            const oid = String(order._id || order.id);
            const stageMeta = HUB_STAGE_META[order.hubStage || 'awaiting_sellers'] || {
              label: order.hubStage || 'Pending',
              color: 'default',
            };
            const counts = order.counts || {
              totalItemsCount: order.items?.length || 0,
              atHubCount: 0,
              allItemsReady: false,
            };
            const canSelectForBulk = counts.allItemsReady && order.hubStage === 'ready_at_hub';
            const remainingItems = Math.max(0, counts.totalItemsCount - counts.atHubCount);

            return (
              <div key={oid} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-3">
                    {canSelectForBulk && (
                      <Checkbox
                        checked={selectedOrderIds.includes(oid)}
                        onChange={() => toggleOrderSelection(oid)}
                      />
                    )}
                    <div>
                      <div className="font-bold text-slate-900 flex flex-wrap items-center gap-2">
                        <span>#{order.orderNumber}</span>
                        <Tag color={stageMeta.color} className="m-0">{stageMeta.label}</Tag>
                        <Tag color={counts.allItemsReady ? 'green' : 'blue'} className="m-0">
                          <InboxOutlined /> {counts.atHubCount} / {counts.totalItemsCount} Items at Hub
                        </Tag>
                        <Tag color={order.paymentStatus === 'paid' ? 'success' : 'warning'} className="m-0 capitalize">
                          {order.paymentStatus} · {order.paymentMethod?.replace(/_/g, ' ')}
                        </Tag>
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        Customer: <strong>{order.customer?.name}</strong> ({order.customer?.phone || order.customer?.email}) · {order.shippingAddress?.street}, {order.shippingAddress?.city} · Total: <strong>${Number(order.totalAmount || 0).toFixed(2)}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {canSelectForBulk ? (
                      <AppButton
                        size="small"
                        disabled={dispatching}
                        onClick={() => handleSingleDispatch(oid)}
                      >
                        <SendOutlined /> Dispatch
                      </AppButton>
                    ) : !order.deliveryBatch && order.hubStage !== 'dispatched' && order.hubStage !== 'delivered' ? (
                      <span className="text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg flex items-center gap-1.5">
                        <ClockCircleOutlined /> Waiting for {remainingItems} item(s) at Main Store
                      </span>
                    ) : null}
                    {order.deliveryBatch && (
                      <div className="text-xs bg-purple-50 text-purple-700 px-3 py-1.5 rounded-lg border border-purple-200">
                        <CarOutlined /> Batch #{order.deliveryBatch.batchNumber} ({order.deliveryBatch.status})
                      </div>
                    )}
                  </div>
                </div>

                {/* Items in Order */}
                <div className="divide-y divide-slate-100">
                  {(order.items || []).map((item: any, idx: number) => {
                    const pid = String(item.product?._id || item.product);
                    const sellerObj = item.seller && typeof item.seller === 'object' ? item.seller : null;
                    const sellerLabel =
                      sellerObj?.vendorProfile?.vendorName ||
                      `${sellerObj?.firstName || ''} ${sellerObj?.lastName || ''}`.trim() ||
                      'Platform';
                    const itemMeta = ITEM_HUB_META[item.hubStatus || 'pending'] || {
                      label: item.hubStatus || 'pending',
                      color: 'default',
                    };

                    return (
                      <div key={`${pid}-${idx}`} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-medium text-slate-800">
                            {item.quantity}x {item.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            Seller: {sellerLabel}
                            {sellerObj?.vendorProfile?.businessLocation ? ` (${sellerObj.vendorProfile.businessLocation})` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Tag color={itemMeta.color}>{itemMeta.label}</Tag>
                          {!['received_at_hub', 'final_packed'].includes(item.hubStatus || '') && (
                            <AppButton
                              size="small"
                              variant="outlined"
                              onClick={() => handleMarkItemHubStatus(oid, pid, 'received_at_hub')}
                            >
                              <CheckCircleOutlined /> Confirm Received at Hub
                            </AppButton>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Recent Bulk Delivery Batches */}
      {batches.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
          <h2 className="text-lg font-bold text-slate-900">Recent Bulk Delivery Batches</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {batches.slice(0, 6).map((b) => (
              <div key={b._id} className="border border-slate-200 rounded-lg p-3 text-sm space-y-1">
                <div className="flex items-center justify-between font-semibold text-slate-800">
                  <span>#{b.batchNumber} ({b.area})</span>
                  <Tag color={b.status === 'completed' ? 'green' : 'purple'}>{b.status}</Tag>
                </div>
                <div className="text-xs text-slate-500">
                  Rider: {b.assignedRiderName || 'Unassigned'} · Orders: {(b.orders || []).length}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default MainStoreHubPage;
