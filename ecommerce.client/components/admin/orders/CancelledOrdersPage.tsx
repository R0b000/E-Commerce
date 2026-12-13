import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CloseCircleOutlined,
  DownOutlined,
  EyeOutlined,
  LeftOutlined,
  RightOutlined,
  SearchOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import { Breadcrumb, Dropdown, Tag } from 'antd';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { Order } from '../../../types/ecommerce.types';
import { useToast } from '../../../context/ToastContext';
import {
  AppButton,
  AppInput,
  AppModal,
  TableSkeleton,
} from 'shared-components';

export const CancelledOrdersPage: React.FC = () => {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const loadCancelledOrders = async (manual = false) => {
    if (!manual) setLoading(true);
    try {
      const res = await ecommerceService.getOrders({ status: 'cancelled', limit: 100 });
      if (res.success && res.data?.orders) {
        setOrders(res.data.orders);
      }
      if (manual) showToast('Cancelled orders refreshed', 'success');
    } catch {
      showToast('Failed to load cancelled orders', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCancelledOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.orderNumber?.toLowerCase().includes(q) ||
        o.customer?.name?.toLowerCase().includes(q) ||
        o.customer?.email?.toLowerCase().includes(q) ||
        o.cancellationRemarks?.toLowerCase().includes(q)
    );
  }, [orders, search]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedOrders = filteredOrders.slice((safePage - 1) * pageSize, safePage * pageSize);

  const totalCancelledAmount = orders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);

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
              title: <span className="text-slate-500 font-semibold">Order</span>,
            },
            {
              title: <span className="text-slate-800 font-bold">Cancelled Orders</span>,
            },
          ]}
        />
      </div>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row items-stretch gap-3 sm:gap-4 overflow-hidden">
        {/* Left Column: Cancelled Orders Table */}
        <div className="flex-1 min-w-0 h-full bg-white rounded-t-2xl rounded-b-[2px] shadow-xs overflow-hidden flex flex-col">
          <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white shrink-0">
            <h3 className="text-base font-bold text-slate-900 tracking-tight whitespace-nowrap">
              Cancelled Orders &amp; Remarks
            </h3>

            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
              <div className="w-full sm:w-[240px]">
                <AppInput
                  prefix={<SearchOutlined className="text-slate-400" />}
                  placeholder="Search order #, customer, remarks..."
                  value={search}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  allowClear
                />
              </div>
              <AppButton size="small" icon={<SyncOutlined />} onClick={() => loadCancelledOrders(true)}>
                Refresh
              </AppButton>
            </div>
          </div>

          {loading ? (
            <div className="p-6 flex-1 min-h-0 overflow-y-auto">
              <TableSkeleton columns={6} rows={6} hasAvatar={false} />
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="p-12 text-center flex-1 min-h-0 overflow-y-auto">
              <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-400 flex items-center justify-center mx-auto mb-3 text-lg">
                <CloseCircleOutlined />
              </div>
              <h4 className="text-sm font-bold text-slate-700">No cancelled orders</h4>
              <p className="text-xs text-slate-400 mt-1">
                Cancelled orders and customer remarks will appear here.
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
                      Customer
                    </th>
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 font-semibold text-[12px] whitespace-nowrap shadow-xs">
                      Cancelled Date
                    </th>
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 font-semibold text-[12px] whitespace-nowrap shadow-xs">
                      Amount
                    </th>
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 font-semibold text-[12px] whitespace-nowrap shadow-xs">
                      Cancellation Remarks
                    </th>
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 font-semibold text-[12px] text-right whitespace-nowrap shadow-xs">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedOrders.map((order) => (
                    <tr
                      key={order._id || order.orderNumber}
                      className="hover:bg-sky-50/40 transition-colors group cursor-default"
                    >
                      <td className="py-3 px-4 whitespace-nowrap font-bold text-xs text-[#0096C7] font-mono">
                        #{order.orderNumber}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="text-xs font-bold text-slate-900">{order.customer?.name}</div>
                        <div className="text-[11px] text-slate-400">{order.customer?.email}</div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-500">
                        {order.cancelledAt
                          ? new Date(order.cancelledAt).toLocaleString()
                          : order.updatedAt
                          ? new Date(order.updatedAt).toLocaleDateString()
                          : '—'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs font-bold text-slate-900">
                        ${(order.totalAmount || 0).toFixed(2)}
                      </td>
                      <td className="py-3 px-4 max-w-[300px]">
                        {order.cancellationRemarks ? (
                          <span className="text-xs text-rose-700 bg-rose-50 border border-rose-100 px-2.5 py-1 rounded-lg inline-block">
                            {order.cancellationRemarks}
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">No remarks provided</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <AppButton
                          size="small"
                          icon={<EyeOutlined />}
                          onClick={() => setSelectedOrder(order)}
                          title="View Details"
                        />
                      </td>
                    </tr>
                  ))}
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

        {/* Right Column: Summary */}
        <div className="w-full lg:w-[280px] xl:w-[320px] shrink-0 h-full overflow-y-auto brand-sidebar-scroll space-y-3.5 pr-1">
          <div className="bg-white rounded-2xl shadow-xs p-4 space-y-3">
            <div className="flex items-center justify-between pb-1">
              <h4 className="text-xs font-bold text-slate-900">Cancellation Summary</h4>
              <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2.5 py-0.5 rounded-full">
                Live Metrics
              </span>
            </div>

            <div className="space-y-1">
              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] font-bold text-slate-800">Total Cancelled</span>
                  <span className="text-2xl font-black text-rose-600 leading-tight block">
                    {orders.length}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">Cancelled orders</span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center text-lg shrink-0">
                  <CloseCircleOutlined />
                </div>
              </div>

              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] font-bold text-slate-800">Cancelled Value</span>
                  <span className="text-2xl font-black text-slate-900 leading-tight block">
                    ${totalCancelledAmount.toFixed(2)}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">Total order value</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Cancelled Order Detail Modal */}
      <AppModal
        open={Boolean(selectedOrder)}
        title={selectedOrder ? `Cancelled Order #${selectedOrder.orderNumber}` : 'Order Details'}
        onCancel={() => setSelectedOrder(null)}
        footer={null}
        width={540}
      >
        {selectedOrder && (
          <div className="space-y-4 pt-2">
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs">
              <div className="font-bold text-rose-800 mb-1">Cancellation Remarks</div>
              <div className="text-rose-700">
                {selectedOrder.cancellationRemarks || 'No remarks provided'}
              </div>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto">
              {selectedOrder.items?.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between p-2.5 border border-slate-100 rounded-xl">
                  <div className="min-w-0 pr-2">
                    <div className="text-xs font-bold text-slate-900 truncate">{item.name}</div>
                    <div className="text-[11px] text-slate-500">
                      Qty: {item.quantity} × ${(item.price || 0).toFixed(2)}
                    </div>
                  </div>
                  <Tag color="error" className="m-0 font-bold text-[10px] uppercase">
                    Cancelled
                  </Tag>
                </div>
              ))}
            </div>
          </div>
        )}
      </AppModal>
    </div>
  );
};

export default CancelledOrdersPage;
