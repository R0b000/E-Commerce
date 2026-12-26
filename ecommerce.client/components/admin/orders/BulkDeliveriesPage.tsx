import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Breadcrumb, Tag } from 'antd';
import { SyncOutlined, CheckCircleOutlined, RocketOutlined, EnvironmentOutlined } from '@ant-design/icons';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { useToast } from '../../../context/ToastContext';
import { AppButton } from 'shared-components';

const BATCH_STATUS_META: Record<string, { label: string; color: string }> = {
  dispatched: { label: 'Dispatched from Hub', color: 'purple' },
  out_for_delivery: { label: 'Out for Delivery', color: 'blue' },
  completed: { label: 'Completed', color: 'green' },
  cancelled: { label: 'Cancelled', color: 'red' },
};

export const BulkDeliveriesPage: React.FC = () => {
  const { showToast } = useToast();
  const [batches, setBatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');

  const loadBatches = async () => {
    setLoading(true);
    try {
      const res = await ecommerceService.getDeliveryBatches({ status: statusFilter });
      if (res.success && res.data) {
        setBatches(res.data.batches || []);
      }
    } catch {
      showToast('Failed to load bulk delivery batches', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBatches();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleBatchUpdate = async (batchId: string, status: string, orderId?: string) => {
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
    }
  };

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { title: <Link to="/portal">Dashboard</Link> },
          { title: 'Order' },
          { title: 'Bulk Deliveries' },
        ]}
      />

      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <RocketOutlined className="text-indigo-600" /> Bulk Delivery Batches (Hub to Customer)
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Deliver dispatched order batches from the Main Store Hub to customers in bulk.
          </p>
        </div>
        <AppButton onClick={loadBatches} variant="outlined">
          <SyncOutlined spin={loading} /> Refresh Batches
        </AppButton>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { key: 'all', label: 'All Batches' },
          { key: 'dispatched', label: 'Dispatched' },
          { key: 'out_for_delivery', label: 'Out for Delivery' },
          { key: 'completed', label: 'Completed' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition ${
              statusFilter === tab.key
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
            Loading bulk delivery batches...
          </div>
        ) : batches.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
            No bulk delivery batches found.
          </div>
        ) : (
          batches.map((batch) => {
            const meta = BATCH_STATUS_META[batch.status] || { label: batch.status, color: 'default' };
            return (
              <div key={batch._id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <div className="font-bold text-slate-900 flex items-center gap-2">
                      Batch #{batch.batchNumber}
                      <Tag color={meta.color}>{meta.label}</Tag>
                      <Tag color="geekblue"><EnvironmentOutlined /> {batch.area}</Tag>
                      <Tag>{(batch.orders || []).length} Order(s)</Tag>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      Assigned Rider: {batch.assignedRiderName || 'Unassigned'}
                      {batch.notes ? ` · Notes: ${batch.notes}` : ''}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {batch.status === 'dispatched' && (
                      <AppButton size="small" onClick={() => handleBatchUpdate(batch._id, 'out_for_delivery')}>
                        Start Bulk Delivery
                      </AppButton>
                    )}
                    {batch.status !== 'completed' && batch.status !== 'cancelled' && (
                      <AppButton size="small" variant="outlined" onClick={() => handleBatchUpdate(batch._id, 'completed')}>
                        <CheckCircleOutlined /> Mark Entire Batch Delivered
                      </AppButton>
                    )}
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {(batch.orders || []).map((ord: any) => (
                    <div key={ord._id} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-slate-800">
                          #{ord.orderNumber} — {ord.customer?.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {ord.shippingAddress?.street}, {ord.shippingAddress?.city} · Phone: {ord.customer?.phone || 'N/A'} · Total: ${Number(ord.totalAmount || 0).toFixed(2)} ({ord.paymentMethod})
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Tag color={ord.orderStatus === 'delivered' ? 'green' : 'blue'}>{ord.orderStatus}</Tag>
                        {ord.orderStatus !== 'delivered' && (
                          <AppButton
                            size="small"
                            variant="outlined"
                            onClick={() => handleBatchUpdate(batch._id, 'deliver_order', ord._id)}
                          >
                            <CheckCircleOutlined /> Mark Delivered
                          </AppButton>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default BulkDeliveriesPage;
