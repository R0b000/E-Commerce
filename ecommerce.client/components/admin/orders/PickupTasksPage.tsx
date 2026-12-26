import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Breadcrumb, Tag } from 'antd';
import {
  SyncOutlined,
  CheckCircleOutlined,
  CarOutlined,
  EnvironmentOutlined,
  SearchOutlined,
  ShopOutlined,
  InboxOutlined,
} from '@ant-design/icons';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { useToast } from '../../../context/ToastContext';
import { AppButton, AppInput } from 'shared-components';

const TASK_STATUS_META: Record<string, { label: string; color: string }> = {
  pending_pickup: { label: 'Ready & Unassigned', color: 'gold' },
  assigned: { label: 'Ready for Pickup', color: 'blue' },
  picked_up: { label: 'Collected (In Transit to Hub)', color: 'orange' },
  delivered_to_hub: { label: 'Dropped at Main Store', color: 'green' },
  cancelled: { label: 'Cancelled', color: 'red' },
};

export const PickupTasksPage: React.FC = () => {
  const { showToast } = useToast();
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('available');
  const [areaFilter, setAreaFilter] = useState('');

  const loadTasks = async () => {
    setLoading(true);
    try {
      const res = await ecommerceService.getPickupTasks({
        status: statusFilter,
        area: areaFilter.trim() || undefined,
      });
      if (res.success && res.data) {
        setTasks(res.data.tasks || []);
      }
    } catch {
      showToast('Failed to load rider pickup tasks', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleAreaSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadTasks();
  };

  const handleStatusUpdate = async (taskId: string, status: string) => {
    setUpdatingId(taskId);
    try {
      const res = await ecommerceService.updatePickupTaskStatus(taskId, { status });
      if (res.success) {
        showToast(
          status === 'picked_up'
            ? 'Items collected from seller! Drop them at Main Store.'
            : 'Items dropped at Main Store! Order readiness updated.',
          'success'
        );
        await loadTasks();
      } else {
        showToast(res.messages?.[0] || 'Failed to update task', 'error');
      }
    } catch {
      showToast('Error updating pickup task', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const availableCount = tasks.filter((t) => ['pending_pickup', 'assigned'].includes(t.status)).length;
  const pickedUpCount = tasks.filter((t) => t.status === 'picked_up').length;
  const deliveredCount = tasks.filter((t) => t.status === 'delivered_to_hub').length;

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { title: <Link to="/portal">Dashboard</Link> },
          { title: 'Order' },
          { title: 'Rider Pickup Tasks' },
        ]}
      />

      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <CarOutlined className="text-indigo-600" /> Rider Collection — Seller Ready Items
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Collect seller items that are packed and ready, then drop them at the Main Store Hub for final dispatch.
          </p>
        </div>
        <AppButton onClick={loadTasks} variant="outlined">
          <SyncOutlined spin={loading} /> Refresh Tasks
        </AppButton>
      </div>

      {/* Quick Counters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-blue-200 bg-blue-50/60 text-blue-900 p-4">
          <div className="text-xs font-semibold uppercase opacity-80">Ready &amp; Available (Shown)</div>
          <div className="text-2xl font-bold mt-1">{availableCount}</div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 text-amber-900 p-4">
          <div className="text-xs font-semibold uppercase opacity-80">Collected / In Transit (Shown)</div>
          <div className="text-2xl font-bold mt-1">{pickedUpCount}</div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 text-emerald-900 p-4">
          <div className="text-xs font-semibold uppercase opacity-80">Dropped at Main Store (Shown)</div>
          <div className="text-2xl font-bold mt-1">{deliveredCount}</div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'available', label: 'Ready & Available' },
            { key: 'picked_up', label: 'Collected (To Drop)' },
            { key: 'delivered_to_hub', label: 'Dropped at Main Store' },
            { key: 'all', label: 'All Tasks' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition cursor-pointer ${
                statusFilter === tab.key
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleAreaSearch} className="flex items-center gap-2">
          <div className="w-56">
            <AppInput
              prefix={<SearchOutlined className="text-slate-400" />}
              placeholder="Filter by pickup area..."
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              allowClear
            />
          </div>
          <AppButton htmlType="submit" variant="outlined" size="small">
            Filter Area
          </AppButton>
        </form>
      </div>

      <div className="space-y-4">
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
            Loading ready seller pickups...
          </div>
        ) : tasks.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
            No seller items found in this pickup stage.
          </div>
        ) : (
          tasks.map((task) => {
            const meta = TASK_STATUS_META[task.status] || { label: task.status, color: 'default' };
            const isBusy = updatingId === task._id;
            const sellerPhone = task.seller?.phone || task.seller?.vendorProfile?.phone;

            return (
              <div key={task._id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-900 flex flex-wrap items-center gap-2">
                      <span>#{task.taskNumber} · Order #{task.orderNumber}</span>
                      <Tag color={meta.color} className="m-0">{meta.label}</Tag>
                      <Tag color="geekblue" className="m-0"><EnvironmentOutlined /> {task.area}</Tag>
                    </div>
                    <div className="text-xs text-slate-600 mt-1 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1">
                        <ShopOutlined /> Pickup From: <strong>{task.sellerName}</strong> ({task.sellerAddress})
                      </span>
                      {sellerPhone && <span>· Tel: {sellerPhone}</span>}
                      <span>· Rider: <strong>{task.assignedRiderName || 'Available'}</strong></span>
                      <span>· Window: {task.estimatedPickupWindow}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {['pending_pickup', 'assigned'].includes(task.status) && (
                      <AppButton
                        size="small"
                        disabled={isBusy}
                        onClick={() => handleStatusUpdate(task._id, 'picked_up')}
                      >
                        <InboxOutlined /> Collect / Mark Picked Up
                      </AppButton>
                    )}
                    {task.status === 'picked_up' && (
                      <AppButton
                        size="small"
                        disabled={isBusy}
                        onClick={() => handleStatusUpdate(task._id, 'delivered_to_hub')}
                      >
                        <CheckCircleOutlined /> Drop at Main Store
                      </AppButton>
                    )}
                  </div>
                </div>

                <div className="bg-slate-50 rounded-lg p-3 text-sm text-slate-700 space-y-2 border border-slate-100">
                  <div className="text-xs font-semibold uppercase text-slate-500">
                    Ready Seller Items to Collect ({(task.items || []).length})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(task.items || []).map((it: any, idx: number) => (
                      <div key={idx} className="flex items-center gap-2.5 bg-white p-2 rounded-md border border-slate-200/80">
                        {it.image && (
                          <img
                            src={it.image}
                            alt={it.name}
                            className="w-9 h-9 rounded object-cover border border-slate-200 shrink-0"
                          />
                        )}
                        <div className="text-xs font-medium text-slate-800">
                          <span className="font-bold text-indigo-700">{it.quantity}x</span> {it.name}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default PickupTasksPage;
