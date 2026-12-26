import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Breadcrumb, Tag, Dropdown } from 'antd';
import {
  SyncOutlined,
  SearchOutlined,
  EyeOutlined,
  ShoppingOutlined,
  ShopOutlined,
  CarOutlined,
  SendOutlined,
  CheckCircleOutlined,
  BranchesOutlined,
  LeftOutlined,
  RightOutlined,
  DownOutlined,
} from '@ant-design/icons';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { useToast } from '../../../context/ToastContext';
import { AppTable, AppInput, AppSelect, TableSkeleton } from 'shared-components';
import { OrderMapTracker } from './OrderMapTracker';

const WORKFLOW_STAGES = [
  { key: 'placed', step: 1, label: 'Order Placed', color: 'gold', icon: <ShoppingOutlined /> },
  { key: 'seller_approved', step: 2, label: 'Seller Approved', color: 'orange', icon: <ShopOutlined /> },
  { key: 'rider_pickup', step: 3, label: 'Rider Pickup (To Hub)', color: 'blue', icon: <CarOutlined /> },
  { key: 'dispatched', step: 4, label: 'Main Store Dispatched', color: 'purple', icon: <SendOutlined /> },
  { key: 'delivered', step: 5, label: 'Delivered', color: 'green', icon: <CheckCircleOutlined /> },
];

export const OrderWorkflowPage: React.FC = () => {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [stageFilter, setStageFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const loadWorkflow = async () => {
    setLoading(true);
    try {
      const res = await ecommerceService.getOrderWorkflow({
        stage: stageFilter,
        search: searchQuery.trim() || undefined,
      });
      if (res.success && res.data) {
        setOrders(res.data.orders || []);
        setSummary(res.data.summary || {});
      }
    } catch {
      showToast('Failed to load order workflow', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkflow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageFilter]);

  const filteredOrders = orders.filter((o) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (o.orderNumber || '').toLowerCase().includes(q) ||
      (o.customer?.name || '').toLowerCase().includes(q) ||
      (o.workflow?.currentOwner || '').toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedOrders = filteredOrders.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="w-full h-full flex flex-col min-h-0 overflow-hidden font-['Poppins','Inter',sans-serif] space-y-2.5">
      <div className="shrink-0">
        <Breadcrumb
          className="text-[11px] leading-none text-slate-500 [&_*]:border-0 font-semibold"
          items={[
            {
              title: (
                <Link to="/portal" className="text-slate-500 hover:text-[#0096C7] transition-colors font-semibold">
                  Portal
                </Link>
              ),
            },
            { title: <span className="text-slate-500 font-semibold">Order</span> },
            { title: <span className="text-slate-800 font-bold">Order Workflow</span> },
          ]}
        />
      </div>

      {/* Two-Column Brand Layout */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row items-stretch gap-3 sm:gap-4 overflow-hidden">
        {/* Left Column: Workflow Table */}
        <div className="flex-1 min-w-0 h-full bg-white rounded-t-2xl rounded-b-[2px] shadow-xs overflow-hidden flex flex-col">
          <div className="pl-0 pr-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-white shrink-0">
            <div className="shrink-0">
              <h3 className="text-base font-bold text-slate-900 tracking-tight whitespace-nowrap flex items-center gap-2">
                <BranchesOutlined className="text-[#0096C7]" />
                <span>Order Workflow Pipeline</span>
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="w-full sm:w-[220px]">
                <AppInput
                  prefix={<SearchOutlined className="text-slate-400" />}
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search order #, customer, owner..."
                  allowClear
                />
              </div>

              <div className="w-[190px] shrink-0">
                <AppSelect
                  value={stageFilter}
                  onChange={(val) => {
                    setStageFilter(String(val || 'all'));
                    setCurrentPage(1);
                  }}
                  options={[
                    { label: 'All Workflow Stages', value: 'all' },
                    ...WORKFLOW_STAGES.map((st) => ({
                      label: `${st.step}. ${st.label}`,
                      value: st.key,
                    })),
                  ]}
                />
              </div>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto brand-table-scroll">
            <AppTable>
              <thead>
                <tr>
                  <th className="py-2.5 px-6 font-medium text-[12px]">Order ID</th>
                  <th className="py-2.5 px-4 font-medium text-[12px]">Customer</th>
                  <th className="py-2.5 px-4 font-medium text-[12px]">5-Step Progress</th>
                  <th className="py-2.5 px-4 font-medium text-[12px]">Current Stage</th>
                  <th className="py-2.5 px-4 font-medium text-[12px]">Current Owner</th>
                  <th className="py-2.5 px-6 !text-center font-medium text-[12px]">Step View</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <TableSkeleton columns={6} rows={6} hasAvatar={false} />
                ) : paginatedOrders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400 text-sm">
                      No orders in this workflow stage.
                    </td>
                  </tr>
                ) : (
                  paginatedOrders.map((order) => {
                    const wf = order.workflow || { currentStep: 1, currentStageKey: 'placed', currentOwner: '—' };
                    const stageMeta =
                      WORKFLOW_STAGES.find((s) => s.key === wf.currentStageKey) || WORKFLOW_STAGES[0];

                    return (
                      <tr
                        key={order._id || order.id}
                        onClick={() => setSelectedOrder(order)}
                        className="hover:bg-sky-50/80 transition-colors cursor-pointer group"
                      >
                        <td className="py-3.5 px-6 font-mono text-xs font-semibold text-[#0096C7] group-hover:underline">
                          <div className="flex items-center gap-1.5">
                            <EyeOutlined className="text-slate-400 group-hover:text-[#0096c7]" />
                            <span>{order.orderNumber}</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-800 text-xs">{order.customer?.name}</div>
                          <div className="text-[11px] text-slate-400">
                            {order.shippingAddress?.city} · ${Number(order.totalAmount || 0).toFixed(2)}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1">
                            {WORKFLOW_STAGES.map((s) => (
                              <span
                                key={s.key}
                                title={`${s.step}. ${s.label}`}
                                className={`w-6 h-1.5 rounded-full ${
                                  s.step < wf.currentStep
                                    ? 'bg-emerald-500'
                                    : s.step === wf.currentStep
                                      ? 'bg-[#0096C7]'
                                      : 'bg-slate-200'
                                }`}
                              />
                            ))}
                            <span className="text-[11px] font-bold text-slate-600 ml-1.5">
                              {wf.currentStep}/5
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <Tag color={stageMeta.color} className="m-0 font-semibold text-[11px]">
                            {stageMeta.step}. {stageMeta.label}
                          </Tag>
                        </td>

                        <td className="py-3.5 px-4 text-xs font-medium text-slate-700">
                          {wf.currentOwner}
                        </td>

                        <td className="py-3.5 px-6 text-center" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(order)}
                            title="View Step-Wise Order Progress"
                            className="w-8 h-8 rounded-lg bg-[#0096c7] hover:bg-[#007ba3] text-white inline-flex items-center justify-center transition cursor-pointer shadow-xs"
                          >
                            <EyeOutlined className="text-sm" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </AppTable>
          </div>

          {/* Cyan Footer Pagination */}
          <div className="px-6 h-[30px] min-h-[30px] bg-[#0096C7] text-white rounded-b-[2px] flex items-center justify-between text-[11px] shadow-inner select-none shrink-0">
            <div className="flex items-center gap-1.5 leading-none">
              <span className="font-medium text-white/90">Total Orders:</span>
              <span className="font-bold text-white">{filteredOrders.length} Items</span>
            </div>

            {filteredOrders.length > 0 && (
              <div className="flex items-center gap-2.5 leading-none">
                <div className="flex items-center gap-1.5 text-[10px] text-white/95 font-medium">
                  <span>Items:</span>
                  <Dropdown
                    menu={{
                      items: [
                        { key: '10', label: <span className="font-semibold text-xs text-slate-800">10 / page</span> },
                        { key: '20', label: <span className="font-semibold text-xs text-slate-800">20 / page</span> },
                        { key: '50', label: <span className="font-semibold text-xs text-slate-800">50 / page</span> },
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
                      className="inline-flex items-center gap-1 bg-white/20 hover:bg-white/30 border border-white/35 text-white font-bold text-[10px] rounded px-1.5 h-[20px] cursor-pointer"
                    >
                      <span>{pageSize}</span>
                      <DownOutlined className="text-[7px] text-white/85" />
                    </button>
                  </Dropdown>
                </div>

                <span className="text-[10px] text-white/95 font-medium whitespace-nowrap">
                  {(safePage - 1) * pageSize + 1}-{Math.min(safePage * pageSize, filteredOrders.length)} of{' '}
                  {filteredOrders.length}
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

        {/* Right Sidebar: 5-Stage Required Workflow Breakdown */}
        <div className="w-full lg:w-[280px] xl:w-[320px] shrink-0 h-full overflow-y-auto brand-sidebar-scroll space-y-3.5 pr-1">
          <div className="bg-white rounded-2xl shadow-xs px-4 py-3">
            <button
              type="button"
              onClick={loadWorkflow}
              className="w-full h-[32px] flex items-center justify-center gap-1.5 bg-[#0096C7] hover:bg-[#0083ae] text-white font-semibold text-xs rounded-md shadow-xs transition-colors cursor-pointer"
            >
              <SyncOutlined className={`text-xs ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Workflow</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl shadow-xs p-4 space-y-2.5">
            <div className="flex items-center justify-between pb-1">
              <h4 className="text-xs font-bold text-slate-900">5-Stage Workflow</h4>
              <span className="text-[10px] font-bold text-[#0096C7] bg-sky-50 px-2.5 py-0.5 rounded-full">
                Required Flow
              </span>
            </div>

            {WORKFLOW_STAGES.map((st) => (
              <div
                key={st.key}
                onClick={() => setStageFilter(stageFilter === st.key ? 'all' : st.key)}
                className={`py-2 px-2 rounded-xl flex items-center justify-between cursor-pointer transition-colors ${
                  stageFilter === st.key ? 'bg-sky-50 border border-sky-200' : 'hover:bg-slate-50'
                }`}
              >
                <div>
                  <span className="block text-[11px] font-bold text-slate-800">
                    {st.step}. {st.label}
                  </span>
                  <span className="text-xl font-black text-slate-900 leading-tight block">
                    {summary[st.key] || 0}
                  </span>
                </div>
                <div className="w-9 h-9 rounded-xl bg-sky-50 text-[#0096C7] flex items-center justify-center text-base">
                  {st.icon}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Step-Wise Order Viewer Modal */}
      {selectedOrder && (
        <OrderMapTracker
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
        />
      )}
    </div>
  );
};

export default OrderWorkflowPage;
