import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CreditCardOutlined,
  DownOutlined,
  EyeOutlined,
  LeftOutlined,
  RightOutlined,
  SearchOutlined,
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
  TableSkeleton,
} from 'shared-components';

export const MyPaymentsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedTx, setSelectedTx] = useState<Order | null>(null);

  const loadPayments = async () => {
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
      showToast('Failed to load your payment history', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.email]);

  const filteredPayments = useMemo(() => {
    return orders.filter((o) => {
      const matchStatus = paymentFilter === 'all' || o.paymentStatus === paymentFilter;
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        o.orderNumber?.toLowerCase().includes(q) ||
        o.paymentMethod?.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [orders, paymentFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredPayments.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedPayments = filteredPayments.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const totalPaidAmount = orders
    .filter((o) => o.paymentStatus === 'paid')
    .reduce((sum, o) => sum + (o.totalAmount || 0), 0);
  const pendingCount = orders.filter((o) => o.paymentStatus === 'pending').length;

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
              title: <span className="text-slate-800 font-bold">My Payments</span>,
            },
          ]}
        />
      </div>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row items-stretch gap-3 sm:gap-4 overflow-hidden">
        {/* Left Column: Payments Table */}
        <div className="flex-1 min-w-0 h-full bg-white rounded-t-2xl rounded-b-[2px] shadow-xs overflow-hidden flex flex-col">
          <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white shrink-0">
            <h3 className="text-base font-bold text-slate-900 tracking-tight whitespace-nowrap">
              My Payments
            </h3>

            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
              <div className="w-full sm:w-[210px]">
                <AppInput
                  prefix={<SearchOutlined className="text-slate-400" />}
                  placeholder="Search order # or method..."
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
                  value={paymentFilter}
                  onChange={(val) => {
                    setPaymentFilter((val || 'all') as string);
                    setCurrentPage(1);
                  }}
                  options={[
                    { label: 'All Status', value: 'all' },
                    { label: 'Paid', value: 'paid' },
                    { label: 'Pending', value: 'pending' },
                    { label: 'Failed', value: 'failed' },
                    { label: 'Refunded', value: 'refunded' },
                  ]}
                />
              </div>
            </div>
          </div>

          {loading ? (
            <div className="p-6 flex-1 min-h-0 overflow-y-auto">
              <TableSkeleton columns={6} rows={6} hasAvatar={false} />
            </div>
          ) : filteredPayments.length === 0 ? (
            <div className="p-12 text-center flex-1 min-h-0 overflow-y-auto">
              <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3 text-lg">
                <CreditCardOutlined />
              </div>
              <h4 className="text-sm font-bold text-slate-700">No payments found</h4>
              <p className="text-xs text-slate-400 mt-1">
                Your payment transactions will appear here once you place an order.
              </p>
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto brand-table-scroll relative">
              <table className="kiran-role-table app-table w-full border-collapse">
                <thead className="sticky top-0 z-20 shadow-xs">
                  <tr className="bg-[#0096C7]">
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 font-semibold text-[12px] whitespace-nowrap shadow-xs">
                      Order / Ref #
                    </th>
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 font-semibold text-[12px] whitespace-nowrap shadow-xs">
                      Method
                    </th>
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 font-semibold text-[12px] whitespace-nowrap shadow-xs">
                      Date
                    </th>
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 font-semibold text-[12px] whitespace-nowrap shadow-xs">
                      Amount
                    </th>
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 font-semibold text-[12px] whitespace-nowrap shadow-xs">
                      Payment Status
                    </th>
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 font-semibold text-[12px] text-right whitespace-nowrap shadow-xs">
                      Receipt
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedPayments.map((tx) => {
                    const color =
                      tx.paymentStatus === 'paid'
                        ? 'success'
                        : tx.paymentStatus === 'pending'
                        ? 'warning'
                        : tx.paymentStatus === 'failed'
                        ? 'error'
                        : 'default';
                    return (
                      <tr
                        key={tx._id || tx.orderNumber}
                        className="hover:bg-sky-50/40 transition-colors group cursor-default"
                      >
                        <td className="py-3 px-4 whitespace-nowrap font-bold text-xs text-[#0096C7] font-mono">
                          #{tx.orderNumber}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <Tag className="m-0 font-semibold text-[11px] px-2.5 py-0.5 rounded-full bg-slate-100 border-slate-200 text-slate-700 uppercase">
                            {tx.paymentMethod || 'COD'}
                          </Tag>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-500">
                          {tx.createdAt ? new Date(tx.createdAt).toLocaleDateString() : '—'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-xs font-bold text-slate-900">
                          ${(tx.totalAmount || 0).toFixed(2)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <Tag color={color} className="m-0 font-bold text-[10px] uppercase rounded-full px-2.5 py-0.5">
                            {tx.paymentStatus}
                          </Tag>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <AppButton
                            size="small"
                            icon={<EyeOutlined />}
                            onClick={() => setSelectedTx(tx)}
                            title="View Payment Receipt"
                          />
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
              {filteredPayments.length > 0 ? (safePage - 1) * pageSize + 1 : 0}-
              {Math.min(safePage * pageSize, filteredPayments.length)} of {filteredPayments.length}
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

        {/* Right Column: Payments Summary */}
        <div className="w-full lg:w-[280px] xl:w-[320px] shrink-0 h-full overflow-y-auto brand-sidebar-scroll space-y-3.5 pr-1">
          <div className="bg-white rounded-2xl shadow-xs px-4 py-3 flex items-center">
            <Link
              to="/portal/my-orders"
              className="w-full h-[32px] flex items-center justify-center gap-1.5 bg-[#0096C7] hover:bg-[#0083ae] text-white font-semibold text-xs rounded-md shadow-xs transition-colors"
            >
              <span>View My Orders</span>
            </Link>
          </div>

          <div className="bg-white rounded-2xl shadow-xs p-4 space-y-3">
            <div className="flex items-center justify-between pb-1">
              <h4 className="text-xs font-bold text-slate-900">Payments Summary</h4>
              <span className="text-[10px] font-bold text-[#0096C7] bg-sky-50 px-2.5 py-0.5 rounded-full">
                My Account
              </span>
            </div>

            <div className="space-y-1">
              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] font-bold text-slate-800">Total Transactions</span>
                  <span className="text-2xl font-black text-slate-900 leading-tight block">
                    {orders.length}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">Payment records</span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0096C7] flex items-center justify-center text-lg shrink-0">
                  <CreditCardOutlined />
                </div>
              </div>

              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] font-bold text-slate-800">Total Paid</span>
                  <span className="text-2xl font-black text-emerald-600 leading-tight block">
                    ${totalPaidAmount.toFixed(2)}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">Completed payments</span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-lg shrink-0">
                  <CheckCircleOutlined />
                </div>
              </div>

              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] font-bold text-slate-800">Pending</span>
                  <span className="text-2xl font-black text-amber-600 leading-tight block">
                    {pendingCount}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">Awaiting settlement</span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-lg shrink-0">
                  <ClockCircleOutlined />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Payment Receipt Modal */}
      <AppModal
        open={Boolean(selectedTx)}
        title={selectedTx ? `Payment Receipt #${selectedTx.orderNumber}` : 'Payment Receipt'}
        onCancel={() => setSelectedTx(null)}
        footer={null}
        width={460}
      >
        {selectedTx && (
          <div className="space-y-3 pt-2 text-xs">
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Order Reference</span>
              <span className="font-bold text-slate-900 font-mono">#{selectedTx.orderNumber}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Payment Method</span>
              <span className="font-bold text-slate-900 uppercase">{selectedTx.paymentMethod}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Payment Status</span>
              <Tag color={selectedTx.paymentStatus === 'paid' ? 'success' : 'warning'} className="m-0 uppercase font-bold text-[10px]">
                {selectedTx.paymentStatus}
              </Tag>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Date</span>
              <span className="font-semibold text-slate-700">
                {selectedTx.createdAt ? new Date(selectedTx.createdAt).toLocaleString() : '—'}
              </span>
            </div>
            <div className="flex justify-between py-2 text-sm font-bold text-slate-900">
              <span>Amount</span>
              <span>${(selectedTx.totalAmount || 0).toFixed(2)}</span>
            </div>
          </div>
        )}
      </AppModal>
    </div>
  );
};

export default MyPaymentsPage;
