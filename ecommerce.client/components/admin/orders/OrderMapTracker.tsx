import React from 'react';
import { createPortal } from 'react-dom';
import {
  EnvironmentOutlined,
  CarOutlined,
  CloseOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  ShopOutlined,
  InboxOutlined,
  ShoppingOutlined,
  SendOutlined,
} from '@ant-design/icons';
import { Tag } from 'antd';
import { Order } from '../../../types/ecommerce.types';
import { StatusBadge, AppButton } from 'shared-components';

interface OrderMapTrackerProps {
  order: Order & Record<string, any>;
  onClose: () => void;
  onUpdateStatus?: (orderId: string, status: string, paymentStatus: string, trackingNumber: string) => Promise<void>;
  onUpdateItemHubStatus?: (orderId: string, productId: string, hubStatus: string) => Promise<void>;
  updating?: boolean;
  isSeller?: boolean;
  canEdit?: boolean;
  currentUserId?: string;
}

const ITEM_STAGE_META: Record<string, { color: string; label: string }> = {
  pending: { color: 'default', label: 'Awaiting Seller Approval' },
  confirmed_by_seller: { color: 'gold', label: 'Seller Approved' },
  packed_by_seller: { color: 'orange', label: 'Ready for Rider Pickup' },
  sent_to_hub: { color: 'blue', label: 'Rider Moving to Main Store' },
  received_at_hub: { color: 'green', label: 'At Main Store' },
  final_packed: { color: 'purple', label: 'Dispatched' },
};

const formatStamp = (val?: string | Date | null) => {
  if (!val) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const OrderMapTracker: React.FC<OrderMapTrackerProps> = ({
  order,
  onClose,
}) => {
  const items = order.items || [];
  const totalItems = items.length;
  const approvedItems = items.filter((i: any) => i.hubStatus && i.hubStatus !== 'pending');
  const packedItems = items.filter((i: any) =>
    ['packed_by_seller', 'sent_to_hub', 'received_at_hub', 'final_packed'].includes(i.hubStatus)
  );
  const pickedItems = items.filter((i: any) =>
    ['sent_to_hub', 'received_at_hub', 'final_packed'].includes(i.hubStatus)
  );
  const atHubItems = items.filter((i: any) =>
    ['received_at_hub', 'final_packed'].includes(i.hubStatus)
  );

  const isDelivered = order.orderStatus === 'delivered' || order.hubStage === 'delivered';
  const isDispatched =
    isDelivered || order.orderStatus === 'shipped' || order.hubStage === 'dispatched' || Boolean(order.deliveryBatch);
  const allAtHub = totalItems > 0 && atHubItems.length === totalItems;
  const allApproved = totalItems > 0 && approvedItems.length === totalItems;
  const isCancelled = order.orderStatus === 'cancelled';

  const pickupTasks = Array.from(
    new Map(
      items
        .map((i: any) => (i.pickupTask && typeof i.pickupTask === 'object' ? i.pickupTask : null))
        .filter(Boolean)
        .map((t: any) => [String(t._id || t.taskNumber), t])
    ).values()
  );

  const batch: any = order.deliveryBatch && typeof order.deliveryBatch === 'object' ? order.deliveryBatch : null;

  const steps = [
    {
      key: 'placed',
      stepNum: 1,
      title: 'Order Placed',
      subtitle: `${totalItems} item(s) · $${Number(order.totalAmount || 0).toFixed(2)} (${order.paymentStatus})`,
      time: formatStamp(order.createdAt),
      done: true,
      active: !isCancelled && approvedItems.length === 0,
      icon: <ShoppingOutlined />,
    },
    {
      key: 'seller_approved',
      stepNum: 2,
      title: 'Seller Approved & Packed',
      subtitle:
        packedItems.length === totalItems && totalItems > 0
          ? 'All sellers confirmed & marked ready for rider pickup'
          : approvedItems.length > 0
            ? `${approvedItems.length}/${totalItems} approved · ${packedItems.length}/${totalItems} ready for pickup`
            : 'Waiting for seller confirmation',
      time: formatStamp(
        items.map((i: any) => i.packedAt || i.sellerConfirmedAt).find(Boolean)
      ),
      done: isDispatched || allAtHub || (allApproved && packedItems.length === totalItems),
      active: !isCancelled && approvedItems.length > 0 && !(allApproved && packedItems.length === totalItems) && !allAtHub && !isDispatched,
      icon: <ShopOutlined />,
    },
    {
      key: 'rider_pickup',
      stepNum: 3,
      title: 'Rider Pickup (Seller → Main Store)',
      subtitle:
        allAtHub || isDispatched
          ? `All ${totalItems} item(s) dropped at Main Store`
          : pickedItems.length > 0
            ? `${pickedItems.length}/${totalItems} picked up by rider${pickupTasks.length ? ` (${pickupTasks.map((t: any) => t.assignedRiderName || t.taskNumber).join(', ')})` : ''}`
            : pickupTasks.length > 0
              ? `Ready for pickup: ${pickupTasks.map((t: any) => t.assignedRiderName || t.taskNumber).join(', ')}`
              : 'Starts once seller marks items ready',
      time: formatStamp(
        pickupTasks.map((t: any) => t.deliveredToHubAt || t.pickedUpAt).find(Boolean)
      ),
      done: isDispatched || allAtHub,
      active: !isCancelled && !allAtHub && !isDispatched && (packedItems.length > 0 || pickedItems.length > 0),
      icon: <CarOutlined />,
    },
    {
      key: 'dispatched',
      stepNum: 4,
      title: 'Main Store Consolidated & Dispatched',
      subtitle: isDispatched
        ? `Dispatched${batch?.batchNumber ? ` in Batch #${batch.batchNumber}` : ''}${batch?.assignedRiderName ? ` · Rider: ${batch.assignedRiderName}` : ''}`
        : allAtHub
          ? 'All items received at Main Store — ready for Dispatch'
          : `${atHubItems.length}/${totalItems} item(s) at Main Store`,
      time: formatStamp(order.dispatchedAt || batch?.dispatchedAt || order.hubConfirmedAt),
      done: isDispatched,
      active: !isCancelled && allAtHub && !isDispatched,
      icon: <SendOutlined />,
    },
    {
      key: 'delivered',
      stepNum: 5,
      title: 'Delivered to Customer',
      subtitle: isDelivered
        ? `Delivered to ${order.customer?.name || 'Customer'} (${order.shippingAddress?.city || ''})`
        : isDispatched
          ? `Out for delivery to ${order.shippingAddress?.street || ''}, ${order.shippingAddress?.city || ''}`
          : 'Pending Main Store dispatch',
      time: formatStamp(batch?.completedAt),
      done: isDelivered,
      active: !isCancelled && isDispatched && !isDelivered,
      icon: <CheckCircleOutlined />,
    },
  ];

  const completedSteps = steps.filter((s) => s.done).length;

  const modalContent = (
    <div className="fixed inset-0 w-screen h-screen z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-2 sm:p-4 font-['Poppins','Inter',sans-serif]">
      <div className="relative w-full max-w-3xl max-h-[88vh] overflow-hidden rounded-2xl bg-white shadow-2xl flex flex-col border border-slate-200">
        {/* Header */}
        <div className="px-5 py-3.5 bg-white border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-sky-50 text-[#0096C7] border border-sky-100 flex items-center justify-center text-base">
              <InboxOutlined />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  Order Step-Wise Progress · #{order.orderNumber}
                </h2>
                <Tag color="blue" className="m-0 text-[10px] font-bold rounded-full">
                  {completedSteps} / 5 Steps
                </Tag>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {order.customer?.name} · {order.shippingAddress?.street}, {order.shippingAddress?.city}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <StatusBadge status={order.orderStatus} />
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition cursor-pointer"
            >
              <CloseOutlined className="text-xs" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {isCancelled && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              Order Cancelled{order.cancellationRemarks ? `: ${order.cancellationRemarks}` : ''}
            </div>
          )}

          {/* Visual 5-Step Progress Timeline */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3">
              Fulfillment Workflow Steps
            </div>
            <div className="space-y-3">
              {steps.map((st, idx) => (
                <div key={st.key} className="flex items-start gap-3">
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border transition-colors ${
                        st.done
                          ? 'bg-emerald-500 text-white border-emerald-500'
                          : st.active
                            ? 'bg-[#0096C7] text-white border-[#0096C7] ring-4 ring-sky-100'
                            : 'bg-white text-slate-400 border-slate-200'
                      }`}
                    >
                      {st.done ? <CheckCircleOutlined /> : st.active ? st.icon : st.stepNum}
                    </div>
                    {idx < steps.length - 1 && (
                      <div
                        className={`w-0.5 h-6 mt-1 ${
                          st.done ? 'bg-emerald-400' : 'bg-slate-200'
                        }`}
                      />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 pt-0.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`text-xs font-bold ${
                          st.done ? 'text-slate-900' : st.active ? 'text-[#0096C7]' : 'text-slate-500'
                        }`}
                      >
                        Step {st.stepNum}: {st.title}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {st.time && (
                          <span className="text-[10px] text-slate-400 font-medium">{st.time}</span>
                        )}
                        <Tag
                          color={st.done ? 'success' : st.active ? 'processing' : 'default'}
                          className="m-0 text-[10px] font-semibold"
                        >
                          {st.done ? 'Done' : st.active ? 'In Progress' : 'Waiting'}
                        </Tag>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">{st.subtitle}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Item-Level Seller & Hub Breakdown */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
              Order Items &amp; Seller Breakdown ({totalItems})
            </div>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white overflow-hidden">
              {items.map((item: any, idx: number) => {
                const sellerObj = typeof item.seller === 'object' ? item.seller : null;
                const sellerName =
                  sellerObj?.vendorProfile?.vendorName ||
                  (sellerObj?.firstName ? `${sellerObj.firstName} ${sellerObj.lastName || ''}`.trim() : 'Platform Store');
                const meta = ITEM_STAGE_META[item.hubStatus || 'pending'] || ITEM_STAGE_META.pending;

                return (
                  <div key={idx} className="p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                    <div className="flex items-center gap-3 min-w-0">
                      {item.image && (
                        <img
                          src={item.image}
                          alt={item.name}
                          className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800 truncate">{item.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {item.quantity} × ${Number(item.price || 0).toFixed(2)} · Seller:{' '}
                          <span className="text-[#0096C7] font-semibold">{sellerName}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Tag color={meta.color} className="m-0 text-[10px] font-bold">
                        {meta.label}
                      </Tag>
                      <span className="font-bold text-slate-900">
                        ${(Number(item.quantity || 1) * Number(item.price || 0)).toFixed(2)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Delivery Destination & Settlement */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-3">
            <div className="text-slate-600 flex items-center gap-1.5">
              <EnvironmentOutlined className="text-emerald-600" />
              <span>
                <strong>Destination:</strong> {order.shippingAddress?.street}, {order.shippingAddress?.city}{' '}
                {order.customer?.phone ? `(${order.customer.phone})` : ''}
              </span>
            </div>
            <div className="font-bold text-slate-900">
              Total: <span className="text-[#0096C7]">${Number(order.totalAmount || 0).toFixed(2)}</span>{' '}
              <span className="text-[11px] font-medium text-slate-500 uppercase">
                ({order.paymentMethod?.replace(/_/g, ' ')} · {order.paymentStatus})
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <ClockCircleOutlined />
            <span>Placed: {formatStamp(order.createdAt) || '—'}</span>
          </div>
          <AppButton variant="outlined" onClick={onClose}>
            Close
          </AppButton>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};

export default OrderMapTracker;
