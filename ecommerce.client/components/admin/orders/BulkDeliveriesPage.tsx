import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Breadcrumb, Tag, Dropdown } from 'antd';
import {
  SyncOutlined,
  CheckCircleOutlined,
  RocketOutlined,
  EnvironmentOutlined,
  SearchOutlined,
  EyeOutlined,
  LeftOutlined,
  RightOutlined,
  DownOutlined,
  CloseOutlined,
  CarOutlined,
  InboxOutlined,
} from '@ant-design/icons';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { useToast } from '../../../context/ToastContext';
import { AppTable, AppButton, AppInput, AppSelect, TableSkeleton } from 'shared-components';

const BATCH_STATUS_META: Record<string, { label: string; color: string }> = {
  dispatched: { label: 'Dispatched from Main Store', color: 'purple' },
  out_for_delivery: { label: 'Out for Delivery', color: 'blue' },
  completed: { label: 'Completed', color: 'green' },
  cancelled: { label: 'Cancelled', color: 'red' },
};

export const BulkDeliveriesPage: React.FC = () => {
  const { showToast } = useToast();
  const [batches, setBatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBatch, setSelectedBatch] = useState<any | null>(null);

  // Pagination (default 50 rows)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const loadBatches = async () => {
    setLoading(true);
    try {
      const res = await ecommerceService.getDeliveryBatches({ status: statusFilter });
      if (res.success && res.data) {
        const nextBatches = res.data.batches || [];
        setBatches(nextBatches);
        if (selectedBatch) {
          const updated = nextBatches.find((b: any) => b._id === selectedBatch._id);
          if (updated) setSelectedBatch(updated);
        }
      }
    } catch {
      showToast('Failed to load MainStore Final Pick batches', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBatches();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleBatchUpdate = async (batchId: string, status: string, orderId?: string) => {
    setUpdatingId(batchId);
    try {
      const res = await ecommerceService.updateDeliveryBatchStatus(batchId, { status, orderId });
      if (res.success) {
        showToast(res.messages?.[0] || 'Delivery batch updated', 'success');
        await loadBatches();
      } else {
        showToast(res.messages?.[0] || 'Update failed', 'error');
      }
    } catch {
      showToast('Error updating delivery batch', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredBatches = batches.filter((b) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (b.batchNumber || '').toLowerCase().includes(q) ||
      (b.area || '').toLowerCase().includes(q) ||
      (b.assignedRiderName || '').toLowerCase().includes(q) ||
      (b.orders || []).some((o: any) => (o.orderNumber || '').toLowerCase().includes(q))
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredBatches.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedBatches = filteredBatches.slice((safePage - 1) * pageSize, safePage * pageSize);

  const dispatchedCount = filteredBatches.filter((b) => b.status === 'dispatched').length;
  const outForDeliveryCount = filteredBatches.filter((b) => b.status === 'out_for_delivery').length;
  const completedCount = filteredBatches.filter((b) => b.status === 'completed').length;

  return (
    <div className="w-full h-full flex flex-col min-h-0 overflow-hidden font-['Poppins','Inter',sans-serif] space-y-2.5">
      {/* Breadcrumb */}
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
            { title: <span className="text-slate-500 font-semibold">Task</span> },
            { title: <span className="text-slate-800 font-bold">MainStore Final Pick</span> },
          ]}
        />
      </div>

      {/* Two-Column Brand Layout */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row items-stretch gap-3 sm:gap-4 overflow-hidden">
        {/* Left Column: MainStore Final Pick Table */}
        <div className="flex-1 min-w-0 h-full bg-white rounded-t-2xl rounded-b-[2px] shadow-xs overflow-hidden flex flex-col">
          {/* Toolbar */}
          <div className="pl-0 pr-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-white shrink-0">
            <div className="shrink-0">
              <h3 className="text-base font-bold text-slate-900 tracking-tight whitespace-nowrap flex items-center gap-2">
                <RocketOutlined className="text-[#0096C7]" />
                <span>MainStore Final Pick (Hub → Customer)</span>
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
                  placeholder="Search batch, order, area..."
                  allowClear
                />
              </div>

              <div className="w-[170px] shrink-0">
                <AppSelect
                  value={statusFilter}
                  onChange={(val) => {
                    setStatusFilter(String(val || 'all'));
                    setCurrentPage(1);
                  }}
                  options={[
                    { label: 'All Batches', value: 'all' },
                    { label: 'Dispatched', value: 'dispatched' },
                    { label: 'Out for Delivery', value: 'out_for_delivery' },
                    { label: 'Completed', value: 'completed' },
                  ]}
                />
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="flex-1 min-h-0 overflow-y-auto brand-table-scroll">
            <AppTable>
              <thead>
                <tr>
                  <th className="py-2.5 px-6 font-medium text-[12px]">Batch #</th>
                  <th className="py-2.5 px-4 font-medium text-[12px]">Area</th>
                  <th className="py-2.5 px-4 font-medium text-[12px]">Orders</th>
                  <th className="py-2.5 px-4 font-medium text-[12px]">Delivery Rider</th>
                  <th className="py-2.5 px-4 font-medium text-[12px]">Dispatched</th>
                  <th className="py-2.5 px-4 font-medium text-[12px]">Status</th>
                  <th className="py-2.5 px-6 !text-center font-medium text-[12px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <TableSkeleton columns={7} rows={6} hasAvatar={false} />
                ) : paginatedBatches.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400 text-sm">
                      No MainStore Final Pick batches found.
                    </td>
                  </tr>
                ) : (
                  paginatedBatches.map((batch) => {
                    const meta = BATCH_STATUS_META[batch.status] || { label: batch.status, color: 'default' };
                    const isBusy = updatingId === batch._id;
                    const dateStr = batch.dispatchedAt
                      ? new Date(batch.dispatchedAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : '—';

                    return (
                      <tr
                        key={batch._id}
                        onClick={() => setSelectedBatch(batch)}
                        className="hover:bg-sky-50/80 transition-colors cursor-pointer group"
                      >
                        <td className="py-3.5 px-6 font-mono text-xs font-semibold text-[#0096C7] group-hover:underline">
                          <div className="flex items-center gap-1.5">
                            <EyeOutlined className="text-slate-400 group-hover:text-[#0096c7]" />
                            <span>{batch.batchNumber}</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <Tag color="geekblue" className="m-0 text-[11px] font-semibold">
                            <EnvironmentOutlined /> {batch.area || 'General'}
                          </Tag>
                        </td>

                        <td className="py-3.5 px-4 text-xs text-slate-700">
                          <span className="font-semibold">{(batch.orders || []).length} Order(s)</span>
                          <div className="text-[11px] text-slate-400 truncate max-w-[180px]">
                            {(batch.orders || []).map((o: any) => `#${o.orderNumber}`).join(', ')}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-xs font-medium text-slate-700">
                          {batch.assignedRiderName || 'Unassigned'}
                        </td>

                        <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">{dateStr}</td>

                        <td className="py-3.5 px-4">
                          <Tag color={meta.color} className="m-0 font-semibold text-[11px]">
                            {meta.label}
                          </Tag>
                        </td>

                        <td className="py-3.5 px-6 text-center" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-1.5">
                            {batch.status === 'dispatched' && (
                              <AppButton
                                size="small"
                                disabled={isBusy}
                                onClick={() => handleBatchUpdate(batch._id, 'out_for_delivery')}
                              >
                                <CarOutlined /> Pick &amp; Start
                              </AppButton>
                            )}
                            {batch.status !== 'completed' && batch.status !== 'cancelled' && (
                              <AppButton
                                size="small"
                                variant="outlined"
                                disabled={isBusy}
                                onClick={() => handleBatchUpdate(batch._id, 'completed')}
                              >
                                <CheckCircleOutlined /> Delivered
                              </AppButton>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedBatch(batch)}
                              title="View Batch Orders"
                              className="w-8 h-8 rounded-lg bg-[#0096c7] hover:bg-[#007ba3] text-white inline-flex items-center justify-center transition cursor-pointer shadow-xs"
                            >
                              <EyeOutlined className="text-sm" />
                            </button>
                          </div>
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
              <span className="font-medium text-white/90">Total Batches:</span>
              <span className="font-bold text-white">{filteredBatches.length} Items</span>
            </div>

            {filteredBatches.length > 0 && (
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
                  {(safePage - 1) * pageSize + 1}-{Math.min(safePage * pageSize, filteredBatches.length)} of{' '}
                  {filteredBatches.length}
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

        {/* Right Sidebar */}
        <div className="w-full lg:w-[280px] xl:w-[320px] shrink-0 h-full overflow-y-auto brand-sidebar-scroll space-y-3.5 pr-1">
          <div className="bg-white rounded-2xl shadow-xs px-4 py-3">
            <button
              type="button"
              onClick={loadBatches}
              className="w-full h-[32px] flex items-center justify-center gap-1.5 bg-[#0096C7] hover:bg-[#0083ae] text-white font-semibold text-xs rounded-md shadow-xs transition-colors cursor-pointer"
            >
              <SyncOutlined className={`text-xs ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Final Pickups</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl shadow-xs p-4 space-y-3">
            <div className="flex items-center justify-between pb-1">
              <h4 className="text-xs font-bold text-slate-900">Final Pick Summary</h4>
              <span className="text-[10px] font-bold text-[#0096C7] bg-sky-50 px-2.5 py-0.5 rounded-full">
                Live Metrics
              </span>
            </div>

            <div className="space-y-1">
              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] font-bold text-slate-800">Ready at Main Store</span>
                  <span className="text-2xl font-black text-purple-600 leading-tight block">{dispatchedCount}</span>
                  <span className="text-xs text-slate-500 font-medium">Dispatched batches to pick</span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center text-lg">
                  <InboxOutlined />
                </div>
              </div>

              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] font-bold text-slate-800">Out for Delivery</span>
                  <span className="text-2xl font-black text-[#0096C7] leading-tight block">{outForDeliveryCount}</span>
                  <span className="text-xs text-slate-500 font-medium">En route to customers</span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0096C7] flex items-center justify-center text-lg">
                  <CarOutlined />
                </div>
              </div>

              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] font-bold text-slate-800">Completed</span>
                  <span className="text-2xl font-black text-emerald-600 leading-tight block">{completedCount}</span>
                  <span className="text-xs text-slate-500 font-medium">Delivered batches</span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-lg">
                  <CheckCircleOutlined />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Batch Detail Modal */}
      {selectedBatch &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 w-screen h-screen z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-3">
            <div className="w-full max-w-2xl max-h-[85vh] rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <span>Batch #{selectedBatch.batchNumber}</span>
                    <Tag color={(BATCH_STATUS_META[selectedBatch.status] || { color: 'default' }).color} className="m-0">
                      {(BATCH_STATUS_META[selectedBatch.status] || { label: selectedBatch.status }).label}
                    </Tag>
                    <Tag color="geekblue" className="m-0">{selectedBatch.area}</Tag>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Rider: {selectedBatch.assignedRiderName || 'Unassigned'}
                    {selectedBatch.notes ? ` · Notes: ${selectedBatch.notes}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedBatch(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer"
                >
                  <CloseOutlined className="text-xs" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-3">
                {(selectedBatch.orders || []).map((ord: any) => (
                  <div key={ord._id} className="p-3.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        #{ord.orderNumber} — {ord.customer?.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {ord.shippingAddress?.street}, {ord.shippingAddress?.city} · Phone: {ord.customer?.phone || 'N/A'} · Total: $
                        {Number(ord.totalAmount || 0).toFixed(2)} ({ord.paymentMethod})
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Tag color={ord.orderStatus === 'delivered' ? 'green' : 'blue'} className="m-0">
                        {ord.orderStatus}
                      </Tag>
                      {ord.orderStatus !== 'delivered' && (
                        <AppButton
                          size="small"
                          variant="outlined"
                          disabled={updatingId === selectedBatch._id}
                          onClick={() => handleBatchUpdate(selectedBatch._id, 'deliver_order', ord._id)}
                        >
                          <CheckCircleOutlined /> Mark Delivered
                        </AppButton>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
                {selectedBatch.status === 'dispatched' && (
                  <AppButton
                    disabled={updatingId === selectedBatch._id}
                    onClick={() => handleBatchUpdate(selectedBatch._id, 'out_for_delivery')}
                  >
                    <CarOutlined /> Pick &amp; Start Delivery
                  </AppButton>
                )}
                {selectedBatch.status !== 'completed' && selectedBatch.status !== 'cancelled' && (
                  <AppButton
                    variant="outlined"
                    disabled={updatingId === selectedBatch._id}
                    onClick={() => handleBatchUpdate(selectedBatch._id, 'completed')}
                  >
                    <CheckCircleOutlined /> Mark Entire Batch Delivered
                  </AppButton>
                )}
                <AppButton variant="outlined" onClick={() => setSelectedBatch(null)}>
                  Close
                </AppButton>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default BulkDeliveriesPage;
