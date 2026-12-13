import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  DownOutlined,
  EditOutlined,
  EyeOutlined,
  LeftOutlined,
  RightOutlined,
  SearchOutlined,
  ShoppingOutlined,
} from '@ant-design/icons';
import { Breadcrumb, Dropdown, Tag } from 'antd';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { Order } from '../../../types/ecommerce.types';
import { useAuth } from 'auth-client/hooks/useAuth';
import { useToast } from '../../../context/ToastContext';
import {
  AppButton,
  AppInput,
  AppModal,
  AppSelect,
  StatusBadge,
  TableSkeleton,
} from 'shared-components';

export const MyOrdersPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Edit Order State (only allowed when paymentStatus !== 'paid' and orderStatus is pending/processing)
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    phone: '',
    street: '',
    city: '',
    state: '',
    items: [] as { product: string; name: string; price: number; quantity: number; image?: string }[],
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [cancellingOrder, setCancellingOrder] = useState<Order | null>(null);
  const [cancelRemarks, setCancelRemarks] = useState('');
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await ecommerceService.getOrders({ limit: 100 });
      if (res.success && res.data?.orders) {
        const userId = user?.id || (user as any)?._id;
        const userEmail = user?.email?.toLowerCase();
        const ownOrders = res.data.orders.filter((o: any) => {
          const orderUserId = typeof o.user === 'object' ? o.user?._id || o.user?.id : o.user;
          const orderEmail = o.customer?.email?.toLowerCase();
          if (userId && orderUserId && String(orderUserId) === String(userId)) return true;
          if (userEmail && orderEmail && orderEmail === userEmail) return true;
          return user?.role === 'customer' || user?.role === 'user';
        });
        setOrders(ownOrders);
      }
    } catch {
      showToast('Failed to load your orders', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.email]);

  const canCancelOrder = (order: Order) =>
    order.paymentStatus !== 'paid' &&
    (order.orderStatus === 'pending' || order.orderStatus === 'processing');

  const canEditOrder = (order: Order) => canCancelOrder(order);

  const openEditOrderModal = (order: Order) => {
    if (!canEditOrder(order)) {
      showToast('Only unpaid pending or processing orders can be edited', 'error');
      return;
    }
    setEditingOrder(order);
    setEditForm({
      name: order.customer?.name || '',
      phone: order.customer?.phone || '',
      street: order.shippingAddress?.street || '',
      city: order.shippingAddress?.city || '',
      state: order.shippingAddress?.state || '',
      items: (order.items || []).map((item: any) => ({
        product: typeof item.product === 'object' ? item.product?._id || item.product?.id : String(item.product),
        name: item.name,
        price: Number(item.price || 0),
        quantity: Number(item.quantity || 1),
        image: item.image,
      })),
    });
  };

  const handleSaveOrderEdit = async () => {
    if (!editingOrder) return;
    if (!editForm.name.trim() || !editForm.street.trim() || !editForm.city.trim()) {
      showToast('Name, street, and city are required', 'error');
      return;
    }
    setSavingEdit(true);
    try {
      const orderId = editingOrder._id || (editingOrder as any).id;
      const res = await ecommerceService.updateMyOrder(orderId, {
        customer: { name: editForm.name.trim(), phone: editForm.phone.trim() },
        shippingAddress: {
          street: editForm.street.trim(),
          city: editForm.city.trim(),
          state: editForm.state.trim(),
        },
        items: editForm.items.map((i) => ({ product: i.product, quantity: i.quantity })),
      });
      if (res.success && res.data) {
        setOrders((prev) =>
          prev.map((o) => ((o._id || (o as any).id) === orderId ? res.data : o))
        );
        setEditingOrder(null);
        showToast('Order updated successfully', 'success');
      } else {
        showToast(res.messages?.[0] || 'Failed to update order', 'error');
      }
    } catch (err: any) {
      showToast(err.response?.data?.messages?.[0] || 'Failed to update order', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const openCancelModal = (order: Order) => {
    if (!canCancelOrder(order)) {
      showToast('Only unpaid pending or processing orders can be cancelled', 'error');
      return;
    }
    setCancellingOrder(order);
    setCancelRemarks('');
  };

  const handleConfirmCancelOrder = async () => {
    if (!cancellingOrder) return;
    const trimmed = cancelRemarks.trim();
    if (!trimmed) {
      showToast('Please enter cancellation remarks', 'error');
      return;
    }
    const orderId = cancellingOrder._id || (cancellingOrder as any).id;
    setCancellingId(orderId);
    try {
      const res = await ecommerceService.cancelMyOrder(orderId, trimmed);
      if (res.success && res.data) {
        setOrders((prev) =>
          prev.map((o) => ((o._id || (o as any).id) === orderId ? res.data : o))
        );
        if (selectedOrder && (selectedOrder._id || (selectedOrder as any).id) === orderId) {
          setSelectedOrder(res.data);
        }
        showToast(`Order #${cancellingOrder.orderNumber} cancelled`, 'success');
        setCancellingOrder(null);
        setCancelRemarks('');
      } else {
        showToast(res.messages?.[0] || 'Failed to cancel order', 'error');
      }
    } catch (err: any) {
      showToast(err.response?.data?.messages?.[0] || 'Failed to cancel order', 'error');
    } finally {
      setCancellingId(null);
    }
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const matchStatus = statusFilter === 'all' || o.orderStatus === statusFilter;
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        o.orderNumber?.toLowerCase().includes(q) ||
        o.items?.some((item) => item.name?.toLowerCase().includes(q));
      return matchStatus && matchSearch;
    });
  }, [orders, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedOrders = filteredOrders.slice((safePage - 1) * pageSize, safePage * pageSize);

  const deliveredCount = orders.filter((o) => o.orderStatus === 'delivered').length;
  const activeCount = orders.filter((o) =>
    ['pending', 'processing', 'shipped'].includes(o.orderStatus)
  ).length;

  return (
    <div className="w-full h-full flex flex-col min-h-0 overflow-hidden font-['Poppins','Inter',sans-serif] space-y-2.5">
      <div className="shrink-0">
        <Breadcrumb
          className="text-[11px] leading-none text-slate-500 [&_*]:border-0 font-semibold"
          items={[
            {
              title: (
                <Link to="/portal" className="text-slate-500 hover:text-[#0096C7] transition-colors font-semibold">
                  Dashboard
                </Link>
              ),
            },
            {
              title: <span className="text-slate-800 font-bold">My Orders</span>,
            },
          ]}
        />
      </div>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row items-stretch gap-3 sm:gap-4 overflow-hidden">
        {/* Left Column: Orders Table */}
        <div className="flex-1 min-w-0 h-full bg-white rounded-t-2xl rounded-b-[2px] shadow-xs overflow-hidden flex flex-col">
          <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white shrink-0">
            <h3 className="text-base font-bold text-slate-900 tracking-tight whitespace-nowrap">
              My Orders
            </h3>

            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
              <div className="w-full sm:w-[210px]">
                <AppInput
                  prefix={<SearchOutlined className="text-slate-400" />}
                  placeholder="Search order # or item..."
                  value={search}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  allowClear
                />
              </div>

              <div className="w-full sm:w-[135px] shrink-0">
                <AppSelect
                  value={statusFilter}
                  onChange={(val) => {
                    setStatusFilter((val || 'all') as string);
                    setCurrentPage(1);
                  }}
                  options={[
                    { label: 'All Status', value: 'all' },
                    { label: 'Pending', value: 'pending' },
                    { label: 'Processing', value: 'processing' },
                    { label: 'Shipped', value: 'shipped' },
                    { label: 'Delivered', value: 'delivered' },
                    { label: 'Cancelled', value: 'cancelled' },
                  ]}
                />
              </div>
            </div>
          </div>

          {loading ? (
            <div className="p-6 flex-1 min-h-0 overflow-y-auto">
              <TableSkeleton columns={7} rows={6} hasAvatar={false} />
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="p-12 text-center flex-1 min-h-0 overflow-y-auto">
              <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3 text-lg">
                <ShoppingOutlined />
              </div>
              <h4 className="text-sm font-bold text-slate-700">No orders found</h4>
              <p className="text-xs text-slate-400 mt-1">
                Orders you place in the storefront will appear here.
              </p>
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto brand-table-scroll relative">
              <table className="kiran-role-table app-table w-full border-collapse">
                <thead className="sticky top-0 z-20 shadow-xs">
                  <tr className="bg-[#0096C7]">
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 font-semibold text-[12px] whitespace-nowrap shadow-xs">
                      Order #
                    </th>
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 font-semibold text-[12px] whitespace-nowrap shadow-xs">
                      Items
                    </th>
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 font-semibold text-[12px] whitespace-nowrap shadow-xs">
                      Date
                    </th>
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 font-semibold text-[12px] whitespace-nowrap shadow-xs">
                      Total
                    </th>
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 font-semibold text-[12px] whitespace-nowrap shadow-xs">
                      Payment Status
                    </th>
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 font-semibold text-[12px] whitespace-nowrap shadow-xs">
                      Order Status
                    </th>
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 font-semibold text-[12px] text-right whitespace-nowrap shadow-xs">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedOrders.map((order) => {
                    const orderId = order._id || (order as any).id || order.orderNumber;
                    const editable = canEditOrder(order);
                    const cancellable = canCancelOrder(order);
                    return (
                      <tr
                        key={orderId}
                        className="hover:bg-sky-50/40 transition-colors group cursor-default"
                      >
                        <td className="py-3 px-4 whitespace-nowrap font-bold text-xs text-[#0096C7] font-mono">
                          #{order.orderNumber}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="text-xs font-semibold text-slate-800 max-w-[220px] truncate">
                            {order.items?.[0]?.name || 'Order Item'}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {order.items?.length || 0} item{(order.items?.length || 0) === 1 ? '' : 's'} ·{' '}
                            <span className={order.paymentStatus === 'paid' ? 'text-emerald-600 font-semibold' : 'text-amber-600 font-semibold'}>
                              {order.paymentStatus?.toUpperCase()}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-500">
                          {order.createdAt ? new Date(order.createdAt).toLocaleDateString() : '—'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-xs font-bold text-slate-900">
                          ${(order.totalAmount || 0).toFixed(2)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <Tag
                              color={
                                order.paymentStatus === 'paid'
                                  ? 'success'
                                  : order.paymentStatus === 'failed'
                                  ? 'error'
                                  : order.paymentStatus === 'refunded'
                                  ? 'default'
                                  : 'warning'
                              }
                              className="m-0 font-bold text-[10px] uppercase rounded-full px-2.5 py-0.5"
                            >
                              {order.paymentStatus || 'pending'}
                            </Tag>
                            <span className="text-[10px] text-slate-400 uppercase font-medium">
                              {order.paymentMethod || 'cod'}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <StatusBadge status={order.orderStatus} />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <AppButton
                              size="small"
                              icon={<EyeOutlined />}
                              onClick={() => setSelectedOrder(order)}
                              title="View Order Details"
                            />
                            {editable && (
                              <AppButton
                                size="small"
                                icon={<EditOutlined />}
                                onClick={() => openEditOrderModal(order)}
                                title="Edit Unpaid Order"
                              />
                            )}
                            {cancellable && (
                              <AppButton
                                size="small"
                                danger
                                icon={<CloseCircleOutlined />}
                                loading={cancellingId === orderId}
                                onClick={() => openCancelModal(order)}
                                title="Cancel Order"
                              />
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          <div className="bg-[#0096C7] px-4 py-1.5 flex items-center justify-between shrink-0 shadow-inner rounded-b-[2px] select-none h-[32px]">
            <div className="flex items-center gap-1.5 text-[10px] text-white/90 font-medium">
              <span>Showing</span>
              <Dropdown
                menu={{
                  items: [
                    { key: '10', label: '10 / page' },
                    { key: '20', label: '20 / page' },
                    { key: '50', label: '50 / page' },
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
                  className="inline-flex items-center gap-1 bg-white/20 hover:bg-white/30 border border-white/35 text-white font-bold text-[10px] rounded px-1.5 h-[20px] outline-none cursor-pointer transition-all leading-none"
                >
                  <span>{pageSize}</span>
                  <DownOutlined className="text-[7px] text-white/85" />
                </button>
              </Dropdown>
            </div>

            <span className="text-[10px] text-white/95 font-medium whitespace-nowrap leading-none">
              {filteredOrders.length > 0 ? (safePage - 1) * pageSize + 1 : 0}-
              {Math.min(safePage * pageSize, filteredOrders.length)} of {filteredOrders.length}
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="!w-5 !h-5 !min-w-0 !min-h-0 p-0 flex items-center justify-center rounded bg-white/15 hover:bg-white/25 disabled:opacity-30 text-white transition-all cursor-pointer border border-white/20 leading-none"
              >
                <LeftOutlined className="text-[8px]" />
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="!w-5 !h-5 !min-w-0 !min-h-0 p-0 flex items-center justify-center rounded bg-white/15 hover:bg-white/25 disabled:opacity-30 text-white transition-all cursor-pointer border border-white/20 leading-none"
              >
                <RightOutlined className="text-[8px]" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Storefront CTA + Summary */}
        <div className="w-full lg:w-[280px] xl:w-[320px] shrink-0 h-full overflow-y-auto brand-sidebar-scroll space-y-3.5 pr-1">
          <div className="bg-white rounded-2xl shadow-xs px-4 py-3 flex items-center">
            <Link
              to="/"
              className="w-full h-[32px] flex items-center justify-center gap-1.5 bg-[#0096C7] hover:bg-[#0083ae] text-white font-semibold text-xs rounded-md shadow-xs transition-colors"
            >
              <ShoppingOutlined className="text-xs" />
              <span>Continue Shopping</span>
            </Link>
          </div>

          <div className="bg-white rounded-2xl shadow-xs p-4 space-y-3">
            <div className="flex items-center justify-between pb-1">
              <h4 className="text-xs font-bold text-slate-900">Orders Summary</h4>
              <span className="text-[10px] font-bold text-[#0096C7] bg-sky-50 px-2.5 py-0.5 rounded-full">
                My Account
              </span>
            </div>

            <div className="space-y-1">
              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] font-bold text-slate-800">Total Orders</span>
                  <span className="text-2xl font-black text-slate-900 leading-tight block">
                    {orders.length}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">All placed orders</span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0096C7] flex items-center justify-center text-lg shrink-0">
                  <ShoppingOutlined />
                </div>
              </div>

              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] font-bold text-slate-800">In Progress</span>
                  <span className="text-2xl font-black text-amber-600 leading-tight block">
                    {activeCount}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">Pending / shipping</span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-lg shrink-0">
                  <ClockCircleOutlined />
                </div>
              </div>

              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] font-bold text-slate-800">Delivered</span>
                  <span className="text-2xl font-black text-emerald-600 leading-tight block">
                    {deliveredCount}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">Completed deliveries</span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-lg shrink-0">
                  <CheckCircleOutlined />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Order Details Modal */}
      <AppModal
        open={Boolean(selectedOrder)}
        title={selectedOrder ? `Order #${selectedOrder.orderNumber}` : 'Order Details'}
        onCancel={() => setSelectedOrder(null)}
        footer={null}
        width={560}
      >
        {selectedOrder && (
          <div className="space-y-4 pt-2">
            <div className="flex items-center justify-between text-xs bg-slate-50 p-3 rounded-xl">
              <div>
                <div className="text-slate-500">Order Status</div>
                <div className="mt-1">
                  <StatusBadge status={selectedOrder.orderStatus} />
                </div>
              </div>
              <div className="text-right">
                <div className="text-slate-500">Payment</div>
                <Tag color={selectedOrder.paymentStatus === 'paid' ? 'success' : 'warning'} className="mt-1 m-0 uppercase font-bold text-[10px]">
                  {selectedOrder.paymentStatus} ({selectedOrder.paymentMethod})
                </Tag>
              </div>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {selectedOrder.items?.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between p-2.5 border border-slate-100 rounded-xl">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={item.image || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=100'}
                      alt={item.name}
                      className="w-10 h-10 rounded-lg object-cover bg-slate-100 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">{item.name}</div>
                      <div className="text-[11px] text-slate-500">
                        Qty: {item.quantity} × ${(item.price || 0).toFixed(2)}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs font-bold text-slate-900 shrink-0">
                    ${((item.price || 0) * (item.quantity || 1)).toFixed(2)}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-sm font-bold text-slate-900">
              <span>Total</span>
              <span>${(selectedOrder.totalAmount || 0).toFixed(2)}</span>
            </div>
          </div>
        )}
      </AppModal>

      {/* Edit Unpaid Order Modal */}
      <AppModal
        open={Boolean(editingOrder)}
        title={editingOrder ? `Edit Order #${editingOrder.orderNumber}` : 'Edit Order'}
        onCancel={() => setEditingOrder(null)}
        onOk={handleSaveOrderEdit}
        confirmLoading={savingEdit}
        okText="Save Order Changes"
        width={580}
      >
        <div className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <AppInput
              label="Full Name *"
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
            />
            <AppInput
              label="Phone Number"
              value={editForm.phone}
              onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
            />
            <div className="sm:col-span-2">
              <AppInput
                label="Street Address & Landmark *"
                value={editForm.street}
                onChange={(e) => setEditForm({ ...editForm, street: e.target.value })}
              />
            </div>
            <AppInput
              label="District / City *"
              value={editForm.city}
              onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
            />
            <AppInput
              label="Zone / State"
              value={editForm.state}
              onChange={(e) => setEditForm({ ...editForm, state: e.target.value })}
            />
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="text-xs font-bold text-slate-800">Order Items &amp; Quantities</div>
            {editForm.items.map((item, idx) => (
              <div
                key={`${item.product}-${idx}`}
                className="flex items-center justify-between p-2.5 border border-slate-100 rounded-xl bg-slate-50/50"
              >
                <div className="min-w-0 pr-3">
                  <div className="text-xs font-bold text-slate-900 truncate">{item.name}</div>
                  <div className="text-[11px] text-slate-500">${item.price.toFixed(2)} each</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setEditForm((prev) => ({
                        ...prev,
                        items: prev.items.map((it, i) =>
                          i === idx ? { ...it, quantity: Math.max(1, it.quantity - 1) } : it
                        ),
                      }))
                    }
                    className="w-6 h-6 rounded bg-white border border-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                  >
                    -
                  </button>
                  <span className="text-xs font-bold text-slate-900 w-5 text-center">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditForm((prev) => ({
                        ...prev,
                        items: prev.items.map((it, i) =>
                          i === idx ? { ...it, quantity: it.quantity + 1 } : it
                        ),
                      }))
                    }
                    className="w-6 h-6 rounded bg-white border border-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </AppModal>
      {/* Cancel Order Remarks Modal */}
      <AppModal
        open={Boolean(cancellingOrder)}
        title={cancellingOrder ? `Cancel Order #${cancellingOrder.orderNumber}` : 'Cancel Order'}
        onCancel={() => {
          setCancellingOrder(null);
          setCancelRemarks('');
        }}
        onOk={handleConfirmCancelOrder}
        confirmLoading={Boolean(cancellingId)}
        okText="Confirm Cancellation"
        width={460}
      >
        <div className="space-y-3 pt-2">
          <p className="text-xs text-slate-600">
            Please let us know why you are cancelling this order. Your remarks will be recorded for our team.
          </p>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Cancellation Remarks *
            </label>
            <textarea
              rows={3}
              value={cancelRemarks}
              onChange={(e) => setCancelRemarks(e.target.value)}
              placeholder="e.g. Ordered wrong item, found a better price, changed delivery address..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-[#0096C7]"
            />
          </div>
        </div>
      </AppModal>
    </div>
  );
};

export default MyOrdersPage;
