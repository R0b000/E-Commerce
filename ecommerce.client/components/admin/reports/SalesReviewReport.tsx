import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  DollarOutlined,
  ShoppingOutlined,
  LineChartOutlined,
  CheckCircleOutlined,
  SyncOutlined,
  PrinterOutlined,
} from '@ant-design/icons';
import { Breadcrumb } from 'antd';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { Order } from '../../../types/ecommerce.types';
import { useToast } from '../../../context/ToastContext';
import { AppSelect, AppButton } from 'shared-components';

const STATUS_COLORS: Record<string, string> = {
  delivered: '#10b981',
  shipped: '#06b6d4',
  processing: '#0284c7',
  pending: '#f97316',
  cancelled: '#ef4444',
};

const PAYMENT_COLORS = ['#0096C7', '#f97316', '#10b981', '#8b5cf6', '#eab308'];

export const SalesReviewReport: React.FC = () => {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const loadSales = async (manual = false) => {
    if (!manual) setLoading(true);
    try {
      const res = await ecommerceService.getOrders({ limit: 200 });
      if (res.success && res.data?.orders) {
        setOrders(res.data.orders);
      }
      if (manual) showToast('Sales review charts refreshed', 'success');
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
    return orders.filter(
      (o) => statusFilter === 'all' || (o.orderStatus || '').toLowerCase() === statusFilter
    );
  }, [orders, statusFilter]);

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

  // Daily Revenue & Orders Trend
  const dailyTrendData = useMemo(() => {
    const map = new Map<string, { date: string; revenue: number; orders: number }>();
    filteredOrders.forEach((o) => {
      const dateKey = o.createdAt
        ? new Date(o.createdAt).toLocaleDateString('en-US', { month: 'short', day: '2-digit' })
        : 'Unknown';
      const existing = map.get(dateKey) || { date: dateKey, revenue: 0, orders: 0 };
      if (o.orderStatus !== 'cancelled') {
        existing.revenue += Number(o.totalAmount || 0);
      }
      existing.orders += 1;
      map.set(dateKey, existing);
    });
    return Array.from(map.values()).map((d) => ({
      ...d,
      revenue: Math.round(d.revenue * 100) / 100,
    }));
  }, [filteredOrders]);

  // Order Status Breakdown
  const statusBreakdownData = useMemo(() => {
    const counts: Record<string, { status: string; count: number; revenue: number; color: string }> = {};
    filteredOrders.forEach((o) => {
      const st = (o.orderStatus || 'pending').toLowerCase();
      if (!counts[st]) {
        counts[st] = {
          status: st.charAt(0).toUpperCase() + st.slice(1),
          count: 0,
          revenue: 0,
          color: STATUS_COLORS[st] || '#64748b',
        };
      }
      counts[st].count += 1;
      counts[st].revenue += Number(o.totalAmount || 0);
    });
    return Object.values(counts).map((d) => ({
      ...d,
      revenue: Math.round(d.revenue * 100) / 100,
    }));
  }, [filteredOrders]);

  // Payment Method Breakdown
  const paymentMethodData = useMemo(() => {
    const counts: Record<string, { method: string; revenue: number; orders: number }> = {};
    filteredOrders.forEach((o) => {
      if (o.orderStatus === 'cancelled') return;
      const pm = (o.paymentMethod || 'cod').toUpperCase();
      if (!counts[pm]) {
        counts[pm] = { method: pm, revenue: 0, orders: 0 };
      }
      counts[pm].revenue += Number(o.totalAmount || 0);
      counts[pm].orders += 1;
    });
    return Object.values(counts).map((d) => ({
      ...d,
      revenue: Math.round(d.revenue * 100) / 100,
    }));
  }, [filteredOrders]);

  return (
    <div className="w-full h-full flex flex-col min-h-0 overflow-y-auto font-['Poppins','Inter',sans-serif] space-y-3 pr-1">
      {/* Breadcrumb & Actions */}
      <div className="px-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0 print:hidden">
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
            {
              title: <span className="text-slate-500 font-semibold">Report</span>,
            },
            {
              title: <span className="text-slate-700 font-semibold">Sales Review</span>,
            },
          ]}
        />

        <div className="flex items-center gap-2">
          <div className="w-[150px]">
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

      {/* Charts Grid (Graph-Only View) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pb-2">
        {/* 1. Sales Revenue Trend */}
        <div className="bg-white rounded-2xl shadow-xs p-4 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Sales Revenue Trend</h3>
              <p className="text-[11px] text-slate-400">Daily gross revenue across active orders</p>
            </div>
          </div>
          <div className="h-[280px] w-full">
            {loading ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">Loading chart...</div>
            ) : dailyTrendData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No sales data available to chart yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyTrendData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="salesRevenueFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0096C7" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#0096C7" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => `$${v}`} />
                  <Tooltip formatter={(value: any) => [`$${Number(value).toFixed(2)}`, 'Revenue']} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#0096C7"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#salesRevenueFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* 2. Order Status Breakdown */}
        <div className="bg-white rounded-2xl shadow-xs p-4">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900">Orders by Status</h3>
            <p className="text-[11px] text-slate-400">Distribution across fulfillment stages</p>
          </div>
          <div className="h-[260px] w-full">
            {loading ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">Loading chart...</div>
            ) : statusBreakdownData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">No order data available.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusBreakdownData}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={88}
                    paddingAngle={3}
                  >
                    {statusBreakdownData.map((entry, idx) => (
                      <Cell key={`status-${idx}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* 3. Revenue by Payment Method */}
        <div className="bg-white rounded-2xl shadow-xs p-4">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900">Revenue by Payment Method</h3>
            <p className="text-[11px] text-slate-400">Gross sales grouped by payment channel</p>
          </div>
          <div className="h-[260px] w-full">
            {loading ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">Loading chart...</div>
            ) : paymentMethodData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">No payment data available.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={paymentMethodData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="method" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => `$${v}`} />
                  <Tooltip formatter={(value: any) => [`$${Number(value).toFixed(2)}`, 'Revenue']} />
                  <Bar dataKey="revenue" radius={[6, 6, 0, 0]}>
                    {paymentMethodData.map((_, idx) => (
                      <Cell key={`pm-${idx}`} fill={PAYMENT_COLORS[idx % PAYMENT_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SalesReviewReport;
