import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  EnvironmentOutlined,
  CompassOutlined,
  CarOutlined,
  PhoneOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  SaveOutlined,
  CloseOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { Tag } from 'antd';
import { Order } from '../../../types/ecommerce.types';
import { StatusBadge, AppSelect, AppInput, AppButton } from 'shared-components';
import { LiveDeliveryMap } from './LiveDeliveryMap';

interface OrderMapTrackerProps {
  order: Order;
  onClose: () => void;
  onUpdateStatus?: (orderId: string, status: string, paymentStatus: string, trackingNumber: string) => Promise<void>;
  onUpdateItemHubStatus?: (orderId: string, productId: string, hubStatus: string) => Promise<void>;
  updating?: boolean;
  isSeller?: boolean;
  canEdit?: boolean;
  currentUserId?: string;
}

export const OrderMapTracker: React.FC<OrderMapTrackerProps> = ({
  order,
  onClose,
  onUpdateStatus,
  onUpdateItemHubStatus,
  updating = false,
  isSeller = false,
  canEdit = true,
  currentUserId = '',
}) => {
  // Status editing
  const [status, setStatus] = useState(order.orderStatus);
  const [paymentStatus, setPaymentStatus] = useState(order.paymentStatus);
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber || `TRK-NP-${order.orderNumber.replace(/\D/g, '') || '892147'}`);

  // Determine stage percentage along route based on status
  const getProgressPercent = () => {
    switch (status) {
      case 'delivered':
        return 1.0;
      case 'shipped':
        return 0.68;
      case 'processing':
        return 0.32;
      case 'pending':
        return 0.08;
      case 'cancelled':
        return 0.0;
      default:
        return 0.5;
    }
  };

  const progress = getProgressPercent();
  const orderId = order._id || order.id || '';

  const handleSave = async () => {
    if (onUpdateStatus) {
      await onUpdateStatus(orderId, status, paymentStatus, trackingNumber);
    }
  };

  const modalContent = (
    <div className="fixed inset-0 w-screen h-screen z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-md p-2 sm:p-4 animate-in fade-in duration-200 font-['Nunito_Sans','Poppins',sans-serif]">
      <div className="relative w-[90vw] h-[90vh] overflow-hidden rounded-2xl bg-white shadow-2xl flex flex-col border border-slate-200">
        {/* Header Bar */}
        <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <span className="p-2 rounded-xl bg-[#0096c7] text-white flex items-center justify-center text-sm shadow-sm">
              <CompassOutlined />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-white tracking-tight">
                  Live Dispatch & GPS Tracker
                </h2>
                <Tag color="cyan" className="font-mono text-[10px] px-2 rounded-full m-0 font-bold">
                  {order.orderNumber}
                </Tag>
              </div>
              <p className="text-[11px] text-slate-300">
                Real-time route mapping from Artisan Hub to recipient delivery address.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <StatusBadge status={status} />
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer"
            >
              <CloseOutlined className="text-xs" />
            </button>
          </div>
        </div>

        {/* Modal Body: Map + Detail Grid */}
        <div className="flex-1 overflow-y-auto">
          {/* =========================================================================
              INTERACTIVE LIVE MAP SECTION (Leaflet + CARTO / OSM + OSRM + GPS)
             ========================================================================= */}
          <LiveDeliveryMap order={order} status={status} progress={progress} />

          {/* =========================================================================
              DELIVERY TIMELINE PIPELINE
             ========================================================================= */}
          <div className="p-5 border-b border-slate-200 bg-slate-50/80">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3 flex items-center justify-between">
              <span>Fulfillment & Dispatch Milestones</span>
              <span className="text-[11px] font-normal text-slate-500">
                Tracking ID: <b className="font-mono text-[#0096c7]">{trackingNumber}</b>
              </span>
            </div>

            {/* 5-Step Visual Timeline */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {/* Step 1: Placed */}
              <div className={`p-3 rounded-xl border transition ${progress >= 0.08 ? 'bg-white border-emerald-300 shadow-2xs' : 'bg-slate-100 border-slate-200 opacity-60'}`}>
                <div className="flex items-center gap-2 mb-1">
                  <CheckCircleOutlined className={progress >= 0.08 ? 'text-emerald-500 text-sm' : 'text-slate-400 text-sm'} />
                  <span className="text-xs font-bold text-slate-800">1. Order Placed</span>
                </div>
                <div className="text-[10px] text-slate-500">
                  {new Date(order.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>

              {/* Step 2: Processing */}
              <div className={`p-3 rounded-xl border transition ${progress >= 0.32 ? 'bg-white border-emerald-300 shadow-2xs' : 'bg-slate-100 border-slate-200 opacity-60'}`}>
                <div className="flex items-center gap-2 mb-1">
                  <CheckCircleOutlined className={progress >= 0.32 ? 'text-emerald-500 text-sm' : 'text-slate-400 text-sm'} />
                  <span className="text-xs font-bold text-slate-800">2. Artisan Packaged</span>
                </div>
                <div className="text-[10px] text-slate-500">Quality Verified & Boxed</div>
              </div>

              {/* Step 3: Courier Pickup */}
              <div className={`p-3 rounded-xl border transition ${progress >= 0.68 ? 'bg-white border-emerald-300 shadow-2xs' : 'bg-slate-100 border-slate-200 opacity-60'}`}>
                <div className="flex items-center gap-2 mb-1">
                  <CarOutlined className={progress >= 0.68 ? 'text-[#0096c7] text-sm' : 'text-slate-400 text-sm'} />
                  <span className="text-xs font-bold text-slate-800">3. In Transit</span>
                </div>
                <div className="text-[10px] text-slate-500">Dispatched via Courier</div>
              </div>

              {/* Step 4: Out for Delivery */}
              <div className={`p-3 rounded-xl border transition ${progress >= 0.85 ? 'bg-white border-emerald-300 shadow-2xs' : 'bg-slate-100 border-slate-200 opacity-60'}`}>
                <div className="flex items-center gap-2 mb-1">
                  <ClockCircleOutlined className={progress >= 0.85 ? 'text-[#0096c7] text-sm' : 'text-slate-400 text-sm'} />
                  <span className="text-xs font-bold text-slate-800">4. Out for Delivery</span>
                </div>
                <div className="text-[10px] text-slate-500">Courier near location</div>
              </div>

              {/* Step 5: Delivered */}
              <div className={`p-3 rounded-xl border transition ${progress >= 1.0 ? 'bg-white border-emerald-500 shadow-2xs' : 'bg-slate-100 border-slate-200 opacity-60'}`}>
                <div className="flex items-center gap-2 mb-1">
                  <CheckCircleOutlined className={progress >= 1.0 ? 'text-emerald-600 text-sm' : 'text-slate-400 text-sm'} />
                  <span className="text-xs font-bold text-slate-800">5. Delivered</span>
                </div>
                <div className="text-[10px] text-slate-500">{progress >= 1.0 ? 'Signed & Completed' : 'Pending drop-off'}</div>
              </div>
            </div>
          </div>

          {/* =========================================================================
              LOGISTICS DETAILS & CONTROLS GRID
             ========================================================================= */}
          <div className="p-5 space-y-5">
            {/* Courier Rider Card + Destination Card */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Courier Partner Card */}
              <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-lg bg-blue-50 text-[#0096c7] flex items-center justify-center text-sm">
                      <CarOutlined />
                    </span>
                    <div>
                      <div className="text-xs font-bold text-slate-900">Himalayan Express Logistics</div>
                      <div className="text-[10px] text-slate-400">Assigned Delivery Partner</div>
                    </div>
                  </div>
                  <Tag color="blue" className="text-[10px] font-bold rounded-full">
                    COURIER ASSIGNED
                  </Tag>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-400 text-[10px]">Courier Driver</span>
                    <div className="font-semibold text-slate-800">Bikash Shrestha</div>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px]">Vehicle Registration</span>
                    <div className="font-semibold text-slate-800 font-mono">BA 2 CHA 4821</div>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px]">Direct Phone</span>
                    <div className="font-semibold text-[#0096c7] flex items-center gap-1">
                      <PhoneOutlined /> +977 9841-234567
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px]">Fulfillment Route</span>
                    <div className="font-semibold text-slate-800">Lalitpur → Kathmandu</div>
                  </div>
                </div>
              </div>

              {/* Destination Address Card */}
              <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center text-sm">
                      <EnvironmentOutlined />
                    </span>
                    <div>
                      <div className="text-xs font-bold text-slate-900">Destination Delivery Address</div>
                      <div className="text-[10px] text-slate-400">Customer Location Details</div>
                    </div>
                  </div>
                  <Tag color="green" className="text-[10px] font-bold rounded-full">
                    VERIFIED GPS
                  </Tag>
                </div>

                <div className="text-xs space-y-1 text-slate-700">
                  <div className="font-bold text-slate-900">{order.customer?.name}</div>
                  <div>{order.shippingAddress?.street}</div>
                  <div>
                    {order.shippingAddress?.city}, {order.shippingAddress?.state} {order.shippingAddress?.zipCode}
                  </div>
                  <div className="text-slate-500">{order.shippingAddress?.country}</div>
                  <div className="text-[11px] text-slate-500 pt-1">
                    Contact: {order.customer?.email} {order.customer?.phone && `· ${order.customer?.phone}`}
                  </div>
                </div>
              </div>
            </div>

            {/* Admin / Seller Order Status Update Panel */}
            {canEdit && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                  <SafetyCertificateOutlined className="text-[#0096c7]" />
                  <span>
                    {isSeller
                      ? 'Seller Packaging Status'
                      : 'Main Store Hub & Final Dispatch Controls'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <AppSelect
                    label="Order Fulfillment Status"
                    value={status}
                    onChange={(val) => setStatus(val as any)}
                    options={
                      isSeller
                        ? [
                            { label: 'Pending (At Seller)', value: 'pending' },
                            { label: 'Processing (Packing for Hub)', value: 'processing' },
                          ]
                        : [
                            { label: 'Pending (At Workshop)', value: 'pending' },
                            { label: 'Processing (Hub Consolidation)', value: 'processing' },
                            { label: 'In Transit (Dispatched)', value: 'shipped' },
                            { label: 'Delivered (Completed)', value: 'delivered' },
                            { label: 'Cancelled', value: 'cancelled' },
                          ]
                    }
                  />

                  <AppSelect
                    label="Payment Status"
                    value={paymentStatus}
                    onChange={(val) => setPaymentStatus(val as any)}
                    disabled={isSeller}
                    options={[
                      { label: 'Pending', value: 'pending' },
                      { label: 'Paid', value: 'paid' },
                      { label: 'Refunded', value: 'refunded' },
                    ]}
                  />

                  <AppInput
                    label="Courier Tracking Number"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="TRK-NP-..."
                  />
                </div>

                <div className="flex justify-end pt-1">
                  <AppButton
                    type="primary"
                    loading={updating}
                    onClick={handleSave}
                    style={{ backgroundColor: '#0096c7' }}
                    icon={<SaveOutlined />}
                  >
                    {updating ? 'Updating Dispatch...' : 'Save Dispatch & Sync Map'}
                  </AppButton>
                </div>
              </div>
            )}

            {/* Purchased Items List with Seller & Hub Fulfillment Stage */}
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                Package Contents &amp; Seller Hub Flow ({order.items?.length || 0} Items)
              </div>
              <div className="divide-y divide-slate-100 rounded-xl bg-white border border-slate-200 overflow-hidden">
                {order.items?.map((item: any, idx) => {
                  const sellerObj = typeof item.seller === 'object' ? item.seller : null;
                  const sellerId = sellerObj?._id || sellerObj?.id || (typeof item.seller === 'string' ? item.seller : '');
                  const sellerName =
                    sellerObj?.vendorProfile?.vendorName ||
                    (sellerObj?.firstName ? `${sellerObj.firstName} ${sellerObj.lastName || ''}`.trim() : 'Main Store');
                  const itemProdId =
                    typeof item.product === 'object' ? item.product?._id || item.product?.id : String(item.product || '');
                  const hubStatus = item.hubStatus || 'pending';
                  const isOwnSellerItem = !isSeller || (currentUserId && String(sellerId) === String(currentUserId));

                  const hubBadgeMap: Record<string, { color: string; label: string }> = {
                    pending: { color: 'default', label: 'Pending Seller Pack' },
                    packed_by_seller: { color: 'blue', label: 'Packed by Seller' },
                    sent_to_hub: { color: 'cyan', label: 'Sent to Main Store' },
                    received_at_hub: { color: 'gold', label: 'Received at Main Store' },
                    final_packed: { color: 'green', label: 'Final Packed (Ready)' },
                  };
                  const badge = hubBadgeMap[hubStatus] || hubBadgeMap.pending;

                  return (
                    <div key={idx} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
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
                          <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span>Qty: {item.quantity} × ${item.price?.toFixed(2)}</span>
                            <span>·</span>
                            <span className="text-[#0096C7] font-semibold">Seller: {sellerName}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Tag color={badge.color} className="m-0 text-[10px] font-bold rounded-full px-2 py-0.5">
                          {badge.label}
                        </Tag>

                        {canEdit && onUpdateItemHubStatus && isOwnSellerItem && (
                          <>
                            {isSeller && hubStatus === 'pending' && (
                              <AppButton
                                size="small"
                                onClick={() => onUpdateItemHubStatus(orderId, itemProdId, 'packed_by_seller')}
                              >
                                Mark Packed
                              </AppButton>
                            )}
                            {isSeller && hubStatus === 'packed_by_seller' && (
                              <AppButton
                                size="small"
                                type="primary"
                                style={{ backgroundColor: '#0096c7' }}
                                onClick={() => onUpdateItemHubStatus(orderId, itemProdId, 'sent_to_hub')}
                              >
                                Send to Main Store
                              </AppButton>
                            )}
                            {!isSeller && (hubStatus === 'pending' || hubStatus === 'packed_by_seller' || hubStatus === 'sent_to_hub') && (
                              <AppButton
                                size="small"
                                onClick={() => onUpdateItemHubStatus(orderId, itemProdId, 'received_at_hub')}
                              >
                                Receive at Hub
                              </AppButton>
                            )}
                            {!isSeller && hubStatus === 'received_at_hub' && (
                              <AppButton
                                size="small"
                                type="primary"
                                style={{ backgroundColor: '#059669' }}
                                onClick={() => onUpdateItemHubStatus(orderId, itemProdId, 'final_packed')}
                              >
                                Final Pack Ready
                              </AppButton>
                            )}
                          </>
                        )}

                        <span className="font-bold text-slate-900 ml-1">
                          ${(item.quantity * item.price)?.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Financial Summary */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-3">
              <div className="text-slate-600">
                Payment Method: <b className="text-slate-800 uppercase">{order.paymentMethod || 'Credit Card / Escrow'}</b>
              </div>
              <div className="text-base font-bold text-slate-900">
                Total Settlement: <span className="text-[#0096c7]">${order.totalAmount?.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};

export default OrderMapTracker;
