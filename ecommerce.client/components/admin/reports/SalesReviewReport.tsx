import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  DollarOutlined,
  ShoppingOutlined,
  LineChartOutlined,
  CheckCircleOutlined,
  SearchOutlined,
  SyncOutlined,
  PrinterOutlined,
} from '@ant-design/icons';
import { Breadcrumb, Tag } from 'antd';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { Order } from '../../../types/ecommerce.types';
import { useToast } from '../../../context/ToastContext';
import { AppTable, AppInput, AppSelect, AppButton, TableSkeleton } from 'shared-components';

export const SalesReviewReport: React.FC = () => {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const loadSales = async (manual = false) => {
    if (!manual) setLoading(true);
    try {
      const res = await ecommerceService.getOrders({ limit: 100 });
      if (res.success && res.data?.orders) {
        setOrders(res.data.orders);
      }
      if (manual) showToast('Sales review data refreshed', 'success');
    } catch {
      showToast('Failed to load sales review data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSales();
  }, []);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return orders.filter((o) => {
      const matchesStatus = statusFilter === 'all' || (o.orderStatus || '').toLowerCase() === statusFilter;
      const matchesQuery =
        !q ||
        (o.orderNumber || '').toLowerCase().includes(q) ||
        (o.customer?.name || '').toLowerCase().includes(q) ||
        (o.customer?.email || '').toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [orders, searchQuery, statusFilter]);

  const metrics = useMemo(() => {
    const activeOrders = filteredOrders.filter((o) => o.orderStatus !== 'cancelled');
    const totalRevenue = activeOrders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
    const deliveredCount = filteredOrders.filter((o) => o.orderStatus === 'delivered').length;
    const avgOrderValue = activeOrders.length > 0 ? totalRevenue / activeOrders.length : 0;
    return {
      totalRevenue,
      totalOrders: filteredOrders.length,
      deliveredCount,
      avgOrderValue,
    };
  }, [filteredOrders]);

  const getStatusColor = (status?: string) => {
    switch ((status || '').toLowerCase()) {
      case 'delivered':
        return 'green';
      case 'shipped':
        return 'cyan';
      case 'processing':
        return 'blue';
      case 'cancelled':
        return 'red';
      default:
        return 'orange';
    }
  };

  return (
    <div className="w-full h-full flex flex-col min-h-0 overflow-hidden font-['Poppins','Inter',sans-serif] space-y-2.5">
      <div className="px-2 flex items-center justify-between gap-1.5 text-[11px] leading-none text-slate-500 font-semibold shrink-0 print:hidden">
        <Breadcrumb
          className="text-[11px] leading-none text-slate-500 [&_*]:border-0 font-semibold"
          items={[
            {
              title: (
                <Link to="/admin" className="text-slate-500 hover:text-[#0096C7] transition-colors font-semibold">
                  Admin
                </Link>
              ),
            },
            {
              title: <span className="text-slate-500 font-semibold">Report</span>,
            },
            {
              title: <span className="text-slate-700 font-semibold">Sales Review</span>,
            },
          ]}
        />
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 shrink-0">
        <div className="bg-white rounded-2xl shadow-xs p-3.5 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase">Gross Sales</span>
            <div className="text-xl font-black text-slate-900 mt-0.5">${metrics.totalRevenue.toFixed(2)}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0096C7] flex items-center justify-center text-lg">
            <DollarOutlined />
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-xs p-3.5 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase">Total Orders</span>
            <div className="text-xl font-black text-slate-900 mt-0.5">{metrics.totalOrders}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-orange-50 text-[#f97316] flex items-center justify-center text-lg">
            <ShoppingOutlined />
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-xs p-3.5 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase">Avg. Order Value</span>
            <div className="text-xl font-black text-slate-900 mt-0.5">${metrics.avgOrderValue.toFixed(2)}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center text-lg">
            <LineChartOutlined />
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-xs p-3.5 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase">Delivered</span>
            <div className="text-xl font-black text-emerald-600 mt-0.5">{metrics.deliveredCount}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-lg">
            <CheckCircleOutlined />
          </div>
        </div>
      </div>

      {/* Main Sales Table */}
      <div className="flex-1 min-h-0 bg-white rounded-t-2xl rounded-b-[2px] shadow-xs overflow-hidden flex flex-col">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white shrink-0">
          <h3 className="text-base font-bold text-slate-900 tracking-tight">Sales Review</h3>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <div className="w-full sm:w-[220px]">
              <AppInput
                prefix={<SearchOutlined className="text-slate-400" />}
                placeholder="Search order or customer..."
                value={searchQuery}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
                allowClear
              />
            </div>

            <div className="w-full sm:w-[150px]">
              <AppSelect
                value={statusFilter}
                onChange={(val) => setStatusFilter(val || 'all')}
                theme="cyan"
                options={[
                  { value: 'all', label: 'All Status' },
                  { value: 'pending', label: 'Pending' },
                  { value: 'processing', label: 'Processing' },
                  { value: 'shipped', label: 'Shipped' },
                  { value: 'delivered', label: 'Delivered' },
                  { value: 'cancelled', label: 'Cancelled' },
                ]}
              />
            </div>

            <AppButton size="small" icon={<PrinterOutlined />} onClick={() => window.print()}>
              Print
            </AppButton>

            <AppButton size="small" icon={<SyncOutlined />} onClick={() => loadSales(true)}>
              Refresh
            </AppButton>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto brand-table-scroll">
          <AppTable>
            <thead>
              <tr>
                <th className="py-2.5 px-6 font-medium text-[12px]">Order #</th>
                <th className="py-2.5 px-4 font-medium text-[12px]">Customer</th>
                <th className="py-2.5 px-4 font-medium text-[12px]">Items</th>
                <th className="py-2.5 px-4 font-medium text-[12px]">Payment</th>
                <th className="py-2.5 px-4 font-medium text-[12px]">Total</th>
                <th className="py-2.5 px-4 text-center font-medium text-[12px]">Status</th>
                <th className="py-2.5 px-6 text-right font-medium text-[12px]">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[11px] font-normal">
              {loading ? (
                <TableSkeleton columns={7} rows={6} hasAvatar={false} />
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 text-xs">
                    No sales records found.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr key={order._id || order.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-6 font-mono font-bold text-slate-900">{order.orderNumber}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">{order.customer?.name || 'Customer'}</div>
                      <div className="text-[10px] text-slate-400">{order.customer?.email || ''}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{order.items?.length || 0} item(s)</td>
                    <td className="py-3 px-4 uppercase font-mono text-[10px] text-slate-600">
                      {order.paymentMethod || 'cod'} ({order.paymentStatus || 'pending'})
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900">
                      ${Number(order.totalAmount || 0).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <Tag color={getStatusColor(order.orderStatus)} className="m-0 uppercase font-bold text-[10px] rounded-full px-2.5">
                        {order.orderStatus || 'pending'}
                      </Tag>
                    </td>
                    <td className="py-3 px-6 text-right text-slate-400">
                      {order.createdAt ? new Date(order.createdAt).toLocaleDateString() : '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </AppTable>
        </div>

        <div className="px-6 h-[30px] min-h-[30px] bg-[#0096C7] text-white rounded-b-md flex items-center justify-between text-[11px] shrink-0">
          <span>
            Total Sales Records: <strong>{filteredOrders.length}</strong>
          </span>
          <span>
            Total Revenue: <strong>${metrics.totalRevenue.toFixed(2)}</strong>
          </span>
        </div>
      </div>
    </div>
  );
};

export default SalesReviewReport;
