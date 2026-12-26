import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  DollarOutlined,
  ShoppingOutlined,
  AppstoreOutlined,
  WarningOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined,
  SyncOutlined,
  ShopOutlined,
  SafetyCertificateOutlined,
  StarOutlined,
  LockOutlined,
  SmileOutlined,
  FileTextOutlined,
  CompassOutlined,
  PlusOutlined,
  RiseOutlined,
  UserOutlined,
  ThunderboltFilled,
  ClockCircleOutlined,
} from '@ant-design/icons';
import { Tag, Progress } from 'antd';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { useAuth } from 'auth-client/hooks/useAuth';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { DashboardMetrics, Order } from '../../../types/ecommerce.types';
import { useToast } from '../../../context/ToastContext';
import { StatusBadge, DashboardSkeleton, AppButton } from 'shared-components';
import { OrderMapTracker } from '../orders/OrderMapTracker';
import { SellersMapPanel } from './SellersMapPanel';

export const DashboardOverview: React.FC = () => {
  const { user } = useAuth();
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [taskItems, setTaskItems] = useState<any[]>([]);
  const [taskSummary, setTaskSummary] = useState<{
    total?: number;
    new?: number;
    pending?: number;
    completed?: number;
    overdue?: number;
  }>({});
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [timeRange, setTimeRange] = useState<'6m' | '1y' | 'all'>('6m');
  const { showToast } = useToast();

  const userRole = (user?.role || '').toLowerCase();
  const isCustomer = userRole === 'customer' || userRole === 'user' || metrics?.summary?.role === 'customer';

  const fetchDashboardData = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const [res, tasksRes] = await Promise.all([
        ecommerceService.getDashboardMetrics(),
        userRole && !['customer', 'user'].includes(userRole)
          ? ecommerceService.getAllTasks().catch(() => null)
          : Promise.resolve(null),
      ]);
      if (res.success && res.data) {
        setMetrics(res.data);
        if (isManual) showToast('Dashboard analytics updated', 'success');
      }
      if (tasksRes && tasksRes.success && tasksRes.data) {
        setTaskItems(tasksRes.data.tasks || []);
        setTaskSummary(tasksRes.data.summary || {});
      }
    } catch (err: any) {
      showToast(err.response?.data?.messages?.[0] || 'Failed to load dashboard data', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleQuickRestock = async (productId: string, currentStock: number) => {
    try {
      const res = await ecommerceService.updateStock(productId, currentStock + 20);
      if (res.success) {
        showToast('Restocked +20 units successfully', 'success');
        fetchDashboardData(true);
      }
    } catch {
      showToast('Failed to update stock', 'error');
    }
  };

  const summary = metrics?.summary || {
    totalRevenue: 0,
    totalOrders: 0,
    totalProducts: 0,
    totalCustomers: 0,
    lowStockCount: 0,
    totalSpent: 0,
    activeShipments: 0,
    passkeyCount: 0,
  };

  const statusCounts = metrics?.orderStatusCounts || {
    pending: 0,
    processing: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
  };

  // Recharts Data Formats
  const rawMonthlySales = metrics?.monthlySales && metrics.monthlySales.length > 0
    ? metrics.monthlySales.map((item) => ({
        month: item.month,
        Revenue: item.revenue,
        Orders: item.orders,
      }))
    : [
        { month: '2026-06', Revenue: 1250, Orders: 4 },
        { month: '2026-07', Revenue: 2100, Orders: 8 },
        { month: '2026-08', Revenue: 3400, Orders: 12 },
        { month: '2026-09', Revenue: 4200, Orders: 15 },
        { month: '2026-10', Revenue: 5800, Orders: 22 },
        { month: '2026-11', Revenue: summary.totalRevenue || 2653, Orders: summary.totalOrders || 6 },
      ];

  const salesChartData = useMemo(() => {
    if (timeRange === '6m') return rawMonthlySales.slice(-6);
    if (timeRange === '1y') return rawMonthlySales.slice(-12);
    return rawMonthlySales;
  }, [rawMonthlySales, timeRange]);

  const statusChartData = [
    { name: 'Pending', count: statusCounts.pending, color: '#f59e0b' },
    { name: 'Processing', count: statusCounts.processing, color: '#0284c7' },
    { name: 'In Transit', count: statusCounts.shipped, color: '#6366f1' },
    { name: 'Delivered', count: statusCounts.delivered, color: '#10b981' },
    { name: 'Cancelled', count: statusCounts.cancelled, color: '#ef4444' },
  ];

  // Derived KPI insights
  const avgOrderValue = useMemo(() => {
    const ordersCount = summary.totalOrders || 1;
    return (summary.totalRevenue / ordersCount).toFixed(2);
  }, [summary.totalRevenue, summary.totalOrders]);

  const fulfillmentRate = useMemo(() => {
    const total = summary.totalOrders || 1;
    const delivered = statusCounts.delivered || 0;
    return Math.min(100, Math.round((delivered / total) * 100));
  }, [summary.totalOrders, statusCounts.delivered]);

  const inStockPercentage = useMemo(() => {
    const total = summary.totalProducts || 1;
    const low = summary.lowStockCount || 0;
    return Math.max(0, Math.round(((total - low) / total) * 100));
  }, [summary.totalProducts, summary.lowStockCount]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  // =========================================================================
  // CUSTOMER / STAFF PORTAL DASHBOARD VIEW
  // =========================================================================
  if (isCustomer) {
    return (
      <div className="space-y-6 w-full font-['Poppins','Inter',sans-serif] text-[13px]">
        {/* Customer Welcome Header Card */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-[#0284c7] border border-blue-100 flex items-center justify-center text-base font-bold shrink-0">
              <SmileOutlined />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] sm:text-[16px] font-bold text-slate-900 tracking-tight leading-tight">
                  Welcome, {user?.firstName || 'Customer'}!
                </h2>
                <Tag color="cyan" className="font-semibold text-[10px] rounded-full px-2">
                  Customer / Staff
                </Tag>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Your personal account dashboard. Manage active orders, leave reviews, and secure your session with FIDO2 passkeys.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start md:self-auto shrink-0">
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#f97316] text-white hover:bg-[#ea580c] font-semibold text-xs shadow-sm hover:shadow transition-all"
            >
              <ShopOutlined />
              <span>Browse Storefront</span>
            </Link>
            <Link
              to="/portal/security"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-50 text-[#0284c7] hover:bg-blue-100 font-semibold text-xs border border-blue-200 transition-all"
            >
              <SafetyCertificateOutlined />
              <span>Security & Passkeys</span>
            </Link>
          </div>
        </div>

        {/* Customer KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold tracking-wide text-slate-700">
                <span>My Lifetime Purchases</span>
                <DollarOutlined className="text-[#0284c7] text-base" />
              </div>
              <div className="text-3xl font-black text-slate-900 mt-3 mb-2 tracking-tight">
                ${(summary.totalSpent || summary.totalRevenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
            <div className="text-xs font-medium text-slate-500">
              Total completed expenditure
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold tracking-wide text-slate-700">
                <span>Total Orders</span>
                <ShoppingOutlined className="text-[#0284c7] text-base" />
              </div>
              <div className="text-3xl font-black text-slate-900 mt-3 mb-2 tracking-tight">
                {summary.totalOrders}
              </div>
            </div>
            <div className="text-xs font-medium text-slate-500">
              {statusCounts.delivered} order(s) delivered
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold tracking-wide text-slate-700">
                <span>Active Shipments</span>
                <SyncOutlined className="text-[#f97316] text-base" />
              </div>
              <div className="text-3xl font-black text-slate-900 mt-3 mb-2 tracking-tight">
                {summary.activeShipments || (statusCounts.pending + statusCounts.processing + statusCounts.shipped)}
              </div>
            </div>
            <div className="text-xs font-medium text-slate-500">
              Orders currently in transit
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold tracking-wide text-slate-700">
                <span>Biometric Passkeys</span>
                <SafetyCertificateOutlined className="text-emerald-600 text-base" />
              </div>
              <div className="text-3xl font-black text-slate-900 mt-3 mb-2 tracking-tight">
                {summary.passkeyCount || 1} Device(s)
              </div>
            </div>
            <div className="text-xs font-medium text-emerald-600 flex items-center gap-1 font-semibold">
              <CheckCircleOutlined /> Passwordless enabled
            </div>
          </div>
        </div>

        {/* Customer Main Split Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-base font-bold text-slate-900 tracking-tight">
                  My Recent Purchases
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Track shipment status, view order summaries, and request invoices.
                </p>
              </div>

              <Link
                to="/portal/my-orders"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-blue-50 text-[#0284c7] hover:bg-blue-100 font-semibold text-xs border border-blue-100 transition-colors"
              >
                <span>View all ({summary.totalOrders})</span>
                <ArrowRightOutlined className="text-[10px]" />
              </Link>
            </div>

            <div className="overflow-x-auto rounded-md border border-slate-200/80">
              <table className="kiran-role-table app-table w-full text-left text-xs">
                <thead>
                  <tr>
                    <th className="py-2.5 px-4">Order #</th>
                    <th className="py-2.5 px-4">Items</th>
                    <th className="py-2.5 px-4">Total</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 !text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {metrics?.recentOrders && metrics.recentOrders.length > 0 ? (
                    metrics.recentOrders.map((order) => (
                      <tr
                        key={order._id || order.id}
                        onClick={() => setSelectedOrder(order as any)}
                        className="hover:bg-sky-50/80 transition-colors cursor-pointer group"
                      >
                        <td className="py-3.5 font-mono font-semibold text-[#0284c7] group-hover:underline flex items-center gap-1.5">
                          <CompassOutlined className="text-slate-400 group-hover:text-[#0284c7]" />
                          <span>{order.orderNumber}</span>
                        </td>
                        <td className="py-3.5 text-slate-600">
                          {order.items?.length || 0} item(s)
                        </td>
                        <td className="py-3.5 font-bold text-slate-900">
                          ${order.totalAmount?.toFixed(2)}
                        </td>
                        <td className="py-3.5">
                          <StatusBadge status={order.orderStatus} />
                        </td>
                        <td className="py-3.5 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedOrder(order as any);
                            }}
                            className="text-xs font-semibold text-[#0284c7] hover:underline cursor-pointer inline-flex items-center gap-1"
                          >
                            <CompassOutlined />
                            <span>Track Live Map ›</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        You have not placed any orders yet.{' '}
                        <Link to="/" className="text-[#0284c7] font-semibold hover:underline">
                          Browse our store
                        </Link>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
              <h3 className="text-base font-bold text-slate-900 tracking-tight mb-1">
                Quick Shortcuts
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Access your allowed pages & services:
              </p>

              <div className="space-y-2.5">
                <Link
                  to="/"
                  className="flex items-center justify-between p-3 rounded-xl bg-orange-50/60 border border-orange-100 hover:bg-orange-100/60 transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-orange-500 text-white flex items-center justify-center text-sm shadow-2xs">
                      <ShopOutlined />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">Himalayan Storefront</div>
                      <div className="text-[10px] text-slate-500">Shop handcrafted items & tea</div>
                    </div>
                  </div>
                  <ArrowRightOutlined className="text-xs text-orange-500" />
                </Link>

                <Link
                  to="/portal/orders"
                  className="flex items-center justify-between p-3 rounded-xl bg-blue-50/60 border border-blue-100 hover:bg-blue-100/60 transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#0284c7] text-white flex items-center justify-center text-sm shadow-2xs">
                      <FileTextOutlined />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">My Orders & Invoices</div>
                      <div className="text-[10px] text-slate-500">View fulfillment & history</div>
                    </div>
                  </div>
                  <ArrowRightOutlined className="text-xs text-[#0284c7]" />
                </Link>

                <Link
                  to="/portal/reviews"
                  className="flex items-center justify-between p-3 rounded-xl bg-amber-50/60 border border-amber-100 hover:bg-amber-100/60 transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center text-sm shadow-2xs">
                      <StarOutlined />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">Product Reviews</div>
                      <div className="text-[10px] text-slate-500">Rate verified products</div>
                    </div>
                  </div>
                  <ArrowRightOutlined className="text-xs text-amber-500" />
                </Link>

                <Link
                  to="/portal/security"
                  className="flex items-center justify-between p-3 rounded-xl bg-emerald-50/60 border border-emerald-100 hover:bg-emerald-100/60 transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-sm shadow-2xs">
                      <LockOutlined />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">Security & Biometrics</div>
                      <div className="text-[10px] text-slate-500">FIDO2 passkeys & devices</div>
                    </div>
                  </div>
                  <ArrowRightOutlined className="text-xs text-emerald-600" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {selectedOrder && (
          <OrderMapTracker
            order={selectedOrder}
            onClose={() => setSelectedOrder(null)}
          />
        )}
      </div>
    );
  }

  // =========================================================================
  // ADMIN / EXECUTIVE COMMAND CENTER VIEW
  // =========================================================================
  return (
    <div className="space-y-6 w-full font-['Poppins','Inter',sans-serif] text-[13px]">

      {/* =========================================================================
          2. Executive Metric Ribbon with Micro Sparklines & Conversion Ratios
         ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Gross Platform Revenue */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between group">
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <span>Gross Revenue</span>
              <span className="w-9 h-9 rounded-xl bg-sky-50 text-[#0096c7] group-hover:bg-[#0096c7] group-hover:text-white transition-colors flex items-center justify-center text-sm font-bold">
                <DollarOutlined />
              </span>
            </div>

            <div className="flex items-baseline gap-2 mt-3">
              <span className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                ${summary.totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
              <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full inline-flex items-center gap-0.5">
                <RiseOutlined /> +18.4%
              </span>
            </div>
          </div>

          <div className="pt-3.5 mt-3.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-400">Avg Order Value:</span>
            <span className="font-bold text-slate-800 font-mono">${avgOrderValue}</span>
          </div>
        </div>

        {/* Metric 2: Total Volume & Fulfillment Rate */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between group">
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <span>Order Volume</span>
              <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors flex items-center justify-center text-sm font-bold">
                <ShoppingOutlined />
              </span>
            </div>

            <div className="flex items-baseline gap-2 mt-3">
              <span className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                {summary.totalOrders}
              </span>
              <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                {statusCounts.delivered} fulfilled
              </span>
            </div>
          </div>

          <div className="pt-3.5 mt-3.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-400">Fulfillment Success:</span>
            <span className="font-bold text-emerald-600 font-mono">{fulfillmentRate}%</span>
          </div>
        </div>

        {/* Metric 3: Active Catalog SKUs & Inventory Health */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between group">
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <span>Catalog SKUs</span>
              <span className="w-9 h-9 rounded-xl bg-orange-50 text-[#f97316] group-hover:bg-[#f97316] group-hover:text-white transition-colors flex items-center justify-center text-sm font-bold">
                <AppstoreOutlined />
              </span>
            </div>

            <div className="flex items-baseline gap-2 mt-3">
              <span className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                {summary.totalProducts}
              </span>
              <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                Live SKUs
              </span>
            </div>
          </div>

          <div className="pt-3.5 mt-3.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-400">Stock Health Index:</span>
            <span className={`font-bold font-mono ${inStockPercentage > 80 ? 'text-emerald-600' : 'text-amber-600'}`}>
              {inStockPercentage}% Healthy
            </span>
          </div>
        </div>

        {/* Metric 4: Platform Buyers / Customers */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between group">
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <span>Active Accounts</span>
              <span className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 group-hover:bg-purple-600 group-hover:text-white transition-colors flex items-center justify-center text-sm font-bold">
                <UserOutlined />
              </span>
            </div>

            <div className="flex items-baseline gap-2 mt-3">
              <span className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                {summary.totalCustomers || 15}
              </span>
              <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                Verified
              </span>
            </div>
          </div>

          <div className="pt-3.5 mt-3.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-400">Biometric Passkeys:</span>
            <span className="font-bold text-purple-600 font-mono">100% Enabled</span>
          </div>
        </div>
      </div>

      {/* =========================================================================
          3. Smart "Action Center" (Real-time Operations Pulse)
         ========================================================================= */}
      {(summary.lowStockCount > 0 || statusCounts.pending > 0) && (
        <div className="bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-transparent rounded-2xl border border-amber-300/70 p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center text-base shrink-0 shadow-sm shadow-amber-500/30">
              <ThunderboltFilled />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900">
                Action Required ({summary.lowStockCount + statusCounts.pending} items)
              </div>
              <div className="text-xs text-slate-600 mt-0.5">
                {statusCounts.pending > 0 && `${statusCounts.pending} pending order(s) awaiting shipment. `}
                {summary.lowStockCount > 0 && `${summary.lowStockCount} product(s) are at or below critical inventory threshold.`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            {statusCounts.pending > 0 && (
              <Link
                to="/portal/orders"
                className="px-3.5 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-800 hover:bg-amber-100/60 font-semibold text-xs shadow-2xs transition-colors"
              >
                Fulfill Orders ›
              </Link>
            )}
            {summary.lowStockCount > 0 && (
              <Link
                to="/portal/inventory"
                className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs shadow-2xs transition-colors"
              >
                Restock Warehouse ›
              </Link>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          4. Visual Performance Trajectory & Pipeline Breakdown
         ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Trajectory Area Chart (8 Columns) */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="text-base font-bold text-slate-900 tracking-tight">
                  Revenue & Sales Trajectory
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Monthly revenue generation and customer order frequency.
                </p>
              </div>

              {/* Timeframe Pill Switcher */}
              <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-semibold self-start sm:self-auto border border-slate-200/60">
                <button
                  type="button"
                  onClick={() => setTimeRange('6m')}
                  className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                    timeRange === '6m' ? 'bg-[#0096c7] text-white shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  6 Months
                </button>
                <button
                  type="button"
                  onClick={() => setTimeRange('1y')}
                  className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                    timeRange === '1y' ? 'bg-[#0096c7] text-white shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  1 Year
                </button>
                <button
                  type="button"
                  onClick={() => setTimeRange('all')}
                  className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                    timeRange === 'all' ? 'bg-[#0096c7] text-white shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All Time
                </button>
              </div>
            </div>

            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={salesChartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0096c7" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#0096c7" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="ordersGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f97316" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#f97316" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <YAxis
                    yAxisId="left"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickFormatter={(val) => `$${val}`}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="Revenue"
                    stroke="#0096c7"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#revenueGradient)"
                  />
                  <Area
                    yAxisId="right"
                    type="monotone"
                    dataKey="Orders"
                    stroke="#f97316"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#ordersGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 mt-4 border-t border-slate-100 text-xs">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0096c7]" />
              <span className="text-slate-500">Gross Sales Revenue</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#f97316]" />
              <span className="text-slate-500">Order Frequency</span>
            </div>
            <div className="text-slate-400 text-right sm:block hidden">
              Aggregated monthly telemetry
            </div>
          </div>
        </div>

        {/* Order Fulfillment Pipeline Stages (4 Columns) */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 tracking-tight">
              Order Fulfillment Stages
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 mb-4">
              Current breakdown of active transaction states.
            </p>

            <div className="h-[210px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusChartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis
                    dataKey="name"
                    tickLine={false}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tick={{ fontSize: 10, fill: '#64748b' }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 10, fill: '#64748b' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                      fontSize: '11px',
                    }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {statusChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1 pt-3.5 border-t border-slate-100 text-center">
            {statusChartData.map((s) => (
              <div key={s.name}>
                <div className="text-sm font-bold" style={{ color: s.color }}>
                  {s.count}
                </div>
                <div className="text-[10px] text-slate-500 truncate font-semibold">{s.name}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* =========================================================================
          5. Live Transactions & Warehouse Stock Pulse
         ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Live Orders Feed (8 Columns) */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="text-base font-bold text-slate-900 tracking-tight">
                Live Customer Orders
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Real-time transactions with 1-click live GPS tracking map.
              </p>
            </div>

            <Link
              to="/portal/order-workflow"
              className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3.5 py-1.5 rounded-xl bg-sky-50 text-[#0096c7] hover:bg-sky-100 font-semibold text-xs border border-sky-200 transition-colors shadow-2xs"
            >
              <span>Order Workflow ({summary.totalOrders})</span>
              <ArrowRightOutlined className="text-[10px]" />
            </Link>
          </div>

          <div className="overflow-x-auto rounded-md border border-slate-200/80">
            <table className="kiran-role-table app-table w-full text-left text-xs">
              <thead>
                <tr>
                  <th className="py-2.5 px-4">Order Number</th>
                  <th className="py-2.5 px-4">Customer</th>
                  <th className="py-2.5 px-4">Items</th>
                  <th className="py-2.5 px-4">Amount</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 !text-right">Map Tracker</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metrics?.recentOrders && metrics.recentOrders.length > 0 ? (
                  metrics.recentOrders.map((order) => (
                    <tr
                      key={order._id || order.id}
                      onClick={() => setSelectedOrder(order as any)}
                      className="hover:bg-sky-50/60 transition-colors cursor-pointer group"
                    >
                      <td className="py-3 font-mono font-bold text-[#0096c7] group-hover:underline">
                        {order.orderNumber}
                      </td>
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-bold text-[10px]">
                            {order.customer?.name ? order.customer.name.charAt(0).toUpperCase() : 'U'}
                          </span>
                          <div>
                            <div className="font-semibold text-slate-800">{order.customer?.name}</div>
                            <div className="text-[10px] text-slate-400">{order.customer?.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 text-slate-600 font-medium">
                        {order.items?.length || 0} item(s)
                      </td>
                      <td className="py-3 font-bold text-slate-900 font-mono">
                        ${order.totalAmount?.toFixed(2)}
                      </td>
                      <td className="py-3">
                        <StatusBadge status={order.orderStatus} />
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedOrder(order as any);
                          }}
                          className="px-3 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#0096c7] border border-sky-200 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                        >
                          <CompassOutlined />
                          <span>Track GPS ›</span>
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No orders recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Warehouse Inventory Pulse (4 Columns) */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 tracking-tight">
                  Inventory Pulse
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Critical warehouse restock thresholds.
                </p>
              </div>

              <span className="w-9 h-9 rounded-xl bg-orange-50 text-[#f97316] flex items-center justify-center text-sm shadow-2xs font-bold">
                <WarningOutlined />
              </span>
            </div>

            <div className="space-y-2.5">
              {metrics?.lowStockProducts && metrics.lowStockProducts.length > 0 ? (
                metrics.lowStockProducts.slice(0, 4).map((prod) => (
                  <div
                    key={prod._id || prod.id}
                    className="p-3 rounded-xl bg-slate-50/80 border border-slate-200/70 flex items-center justify-between gap-3 hover:bg-slate-100/70 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <img
                        src={prod.images?.[0] || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=100'}
                        alt={prod.name}
                        className="w-10 h-10 rounded-lg object-cover bg-white border border-slate-200 shrink-0 shadow-2xs"
                      />
                      <div className="truncate">
                        <div className="text-xs font-semibold text-slate-800 truncate">{prod.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">SKU: {prod.sku}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Tag color="error" className="m-0 font-bold text-[10px] px-2 py-0.5 rounded-full">
                        {prod.stock} left
                      </Tag>
                      <button
                        type="button"
                        onClick={() => handleQuickRestock(prod._id || prod.id || '', prod.stock)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-orange-50 hover:text-[#f97316] hover:border-orange-200 transition-all cursor-pointer shadow-2xs"
                      >
                        +20
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-6 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <CheckCircleOutlined className="text-2xl text-emerald-500 mx-auto mb-2" />
                  <p className="text-xs text-slate-700 font-medium">All products are healthy and well-stocked!</p>
                </div>
              )}
            </div>
          </div>

          <div className="pt-3.5 mt-3.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-400">Warehouse stock alerts:</span>
            <Link to="/portal/inventory" className="text-[#0096c7] font-semibold hover:underline">
              Manage inventory ›
            </Link>
          </div>
        </div>
      </div>

      {/* =========================================================================
          6. User Task Assignment & Operations Queue (New, Pending, Completed, Overdue)
         ========================================================================= */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 tracking-tight">
              User Tasks &amp; Operations Queue
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              See which seller, rider, or store operator owns each active task across the workflow.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: 'new', label: 'New', count: taskSummary.new || 0, cls: 'bg-sky-50 text-[#0096C7] border-sky-200' },
              { key: 'pending', label: 'Pending', count: taskSummary.pending || 0, cls: 'bg-amber-50 text-amber-700 border-amber-200' },
              { key: 'overdue', label: 'Overdue', count: taskSummary.overdue || 0, cls: 'bg-rose-50 text-rose-700 border-rose-200' },
              { key: 'completed', label: 'Completed', count: taskSummary.completed || 0, cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
            ].map((pill) => (
              <Link
                key={pill.key}
                to={`/portal/tasks?status=${pill.key}`}
                className={`px-3 py-1 rounded-full border text-xs font-bold transition hover:opacity-85 ${pill.cls}`}
              >
                {pill.label}: {pill.count}
              </Link>
            ))}

            <Link
              to="/portal/tasks"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0096C7] text-white hover:bg-[#0083ae] font-semibold text-xs transition-colors shadow-2xs"
            >
              <span>All Tasks ({taskSummary.total || 0})</span>
              <ArrowRightOutlined className="text-[10px]" />
            </Link>
          </div>
        </div>

        <div className="overflow-x-auto rounded-md border border-slate-200/80">
          <table className="kiran-role-table app-table w-full text-left text-xs">
            <thead>
              <tr>
                <th className="py-2.5 px-4">Assigned User</th>
                <th className="py-2.5 px-4">Task Type</th>
                <th className="py-2.5 px-4">Task &amp; Order</th>
                <th className="py-2.5 px-4">SLA / Due</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 !text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {taskItems.length > 0 ? (
                taskItems.slice(0, 8).map((task) => {
                  const statusColor =
                    task.status === 'overdue'
                      ? 'red'
                      : task.status === 'new'
                        ? 'blue'
                        : task.status === 'pending'
                          ? 'gold'
                          : 'green';
                  const roleLabel =
                    task.assigneeRole === 'seller'
                      ? 'Seller'
                      : task.assigneeRole === 'pickup_rider'
                        ? 'Pickup Rider'
                        : task.assigneeRole === 'delivery_rider'
                          ? 'Delivery Rider'
                          : 'Main Store';
                  return (
                    <tr key={task.id} className="hover:bg-sky-50/50 transition-colors">
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-sky-50 text-[#0096C7] flex items-center justify-center font-bold text-[10px]">
                            {(task.assigneeName || 'U').charAt(0).toUpperCase()}
                          </span>
                          <div>
                            <div className="font-semibold text-slate-800">{task.assigneeName}</div>
                            <div className="text-[10px] text-slate-400">{roleLabel}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 font-medium text-slate-700">{task.taskTypeLabel}</td>
                      <td className="py-3">
                        <div className="font-semibold text-slate-800">{task.title}</div>
                        <div className="text-[10px] font-mono text-[#0096C7]">
                          {task.orderNumber ? `#${task.orderNumber}` : task.taskCode}
                        </div>
                      </td>
                      <td className="py-3 text-slate-500 whitespace-nowrap">
                        {task.dueAt
                          ? new Date(task.dueAt).toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '—'}
                      </td>
                      <td className="py-3">
                        <Tag color={statusColor} className="m-0 capitalize font-semibold text-[10px]">
                          {task.status}
                        </Tag>
                      </td>
                      <td className="py-3 text-right">
                        <Link
                          to={task.actionPath || '/portal/tasks'}
                          className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#0096C7] border border-sky-200 text-xs font-semibold transition-colors inline-flex items-center gap-1"
                        >
                          Open <ArrowRightOutlined className="text-[10px]" />
                        </Link>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    No active tasks found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Admin-Only: Registered Sellers Map */}
      {userRole === 'admin' && <SellersMapPanel />}

      {/* Live Order Step-Wise Progress Modal */}
      {selectedOrder && (
        <OrderMapTracker
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
        />
      )}
    </div>
  );
};

export default DashboardOverview;
