import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ShopOutlined,
  ShoppingOutlined,
  DollarOutlined,
  AppstoreOutlined,
  SyncOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { Breadcrumb } from 'antd';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { useToast } from '../../../context/ToastContext';
import { AppTable, AppInput, AppButton, TableSkeleton } from 'shared-components';

interface SellerReviewRow {
  sellerId: string;
  sellerName: string;
  storeName: string;
  email: string;
  totalProducts: number;
  productsSold: number;
  ordersCount: number;
  totalRevenue: number;
}

export const SellerReviewReport: React.FC = () => {
  const { showToast } = useToast();
  const [rows, setRows] = useState<SellerReviewRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const loadReport = async (manual = false) => {
    if (!manual) setLoading(true);
    try {
      const res = await ecommerceService.getSellerReviewReport();
      if (res.success && Array.isArray(res.data)) {
        setRows(res.data);
      }
      if (manual) showToast('Seller review refreshed', 'success');
    } catch {
      showToast('Failed to load seller review report', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, []);

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return rows.filter(
      (r) =>
        !q ||
        r.storeName.toLowerCase().includes(q) ||
        r.sellerName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q)
    );
  }, [rows, searchQuery]);

  const totals = useMemo(() => {
    return {
      totalSellers: filtered.length,
      totalSold: filtered.reduce((sum, r) => sum + r.productsSold, 0),
      totalListed: filtered.reduce((sum, r) => sum + r.totalProducts, 0),
      totalRevenue: filtered.reduce((sum, r) => sum + r.totalRevenue, 0),
    };
  }, [filtered]);

  return (
    <div className="w-full h-full flex flex-col min-h-0 overflow-y-auto font-['Poppins','Inter',sans-serif] space-y-3 pr-1">
      <div className="px-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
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
              title: <span className="text-slate-700 font-semibold">Seller Review</span>,
            },
          ]}
        />

        <div className="flex items-center gap-2">
          <div className="w-[220px]">
            <AppInput
              prefix={<SearchOutlined className="text-slate-400" />}
              placeholder="Search seller or store..."
              value={searchQuery}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
              allowClear
            />
          </div>
          <AppButton size="small" icon={<SyncOutlined />} onClick={() => loadReport(true)}>
            Refresh
          </AppButton>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 shrink-0">
        <div className="bg-white rounded-2xl shadow-xs p-3.5 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase">Sellers</span>
            <div className="text-xl font-black text-slate-900 mt-0.5">{totals.totalSellers}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-orange-50 text-[#f97316] flex items-center justify-center text-lg">
            <ShopOutlined />
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-xs p-3.5 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase">Products Sold</span>
            <div className="text-xl font-black text-[#0096C7] mt-0.5">{totals.totalSold}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0096C7] flex items-center justify-center text-lg">
            <ShoppingOutlined />
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-xs p-3.5 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase">Listed Products</span>
            <div className="text-xl font-black text-slate-900 mt-0.5">{totals.totalListed}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center text-lg">
            <AppstoreOutlined />
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-xs p-3.5 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase">Seller Revenue</span>
            <div className="text-xl font-black text-emerald-600 mt-0.5">${totals.totalRevenue.toFixed(2)}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-lg">
            <DollarOutlined />
          </div>
        </div>
      </div>

      {/* Bar Chart: Products Sold by Seller */}
      <div className="bg-white rounded-2xl shadow-xs p-4 shrink-0">
        <div className="mb-3">
          <h3 className="text-sm font-bold text-slate-900">Products Sold per Seller</h3>
          <p className="text-[11px] text-slate-400">Total units sold by each registered store</p>
        </div>
        <div className="h-[240px] w-full">
          {loading ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">Loading chart...</div>
          ) : filtered.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">No sellers found.</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={filtered} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="storeName" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Bar dataKey="productsSold" name="Products Sold" fill="#0096C7" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Seller Review Breakdown Table */}
      <div className="bg-white rounded-t-2xl rounded-b-[2px] shadow-xs overflow-hidden flex flex-col shrink-0">
        <AppTable>
          <thead>
            <tr>
              <th className="py-2.5 px-6 font-medium text-[12px]">Seller / Store</th>
              <th className="py-2.5 px-4 font-medium text-[12px]">Email</th>
              <th className="py-2.5 px-4 text-center font-medium text-[12px]">Listed Products</th>
              <th className="py-2.5 px-4 text-center font-medium text-[12px]">Products Sold</th>
              <th className="py-2.5 px-4 text-center font-medium text-[12px]">Orders</th>
              <th className="py-2.5 px-6 text-right font-medium text-[12px]">Total Revenue</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-[11px] font-normal">
            {loading ? (
              <TableSkeleton columns={6} rows={4} hasAvatar={false} />
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-400 text-xs">
                  No seller records found.
                </td>
              </tr>
            ) : (
              filtered.map((r) => (
                <tr key={r.sellerId} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-6">
                    <div className="font-bold text-slate-900 text-xs">{r.storeName}</div>
                    <div className="text-[10px] text-slate-400">{r.sellerName}</div>
                  </td>
                  <td className="py-3 px-4 text-slate-600">{r.email}</td>
                  <td className="py-3 px-4 text-center font-semibold text-slate-700">{r.totalProducts}</td>
                  <td className="py-3 px-4 text-center font-black text-[#0096C7] text-xs">{r.productsSold}</td>
                  <td className="py-3 px-4 text-center font-semibold text-slate-700">{r.ordersCount}</td>
                  <td className="py-3 px-6 text-right font-bold text-slate-900">${r.totalRevenue.toFixed(2)}</td>
                </tr>
              ))
            )}
          </tbody>
        </AppTable>
        <div className="px-6 h-[30px] min-h-[30px] bg-[#0096C7] text-white rounded-b-md flex items-center justify-between text-[11px]">
          <span>
            Total Sellers: <strong>{filtered.length}</strong>
          </span>
          <span>
            Total Products Sold: <strong>{totals.totalSold}</strong>
          </span>
        </div>
      </div>
    </div>
  );
};

export default SellerReviewReport;
