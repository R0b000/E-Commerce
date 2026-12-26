import React from 'react';
import { createPortal } from 'react-dom';
import {
  EnvironmentOutlined,
  CarOutlined,
  PhoneOutlined,
  CloseOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import { Tag } from 'antd';
import { Order } from '../../../types/ecommerce.types';
import { StatusBadge, AppButton } from 'shared-components';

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
  onUpdateItemHubStatus,
  isSeller = false,
  canEdit = true,
  currentUserId = '',
}) => {
  const status = order.orderStatus;
  const orderId = order._id || order.id || '';

  const modalContent = (
    <div className="fixed inset-0 w-screen h-screen z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-md p-2 sm:p-4 animate-in fade-in duration-200 font-['Nunito_Sans','Poppins',sans-serif]">
      <div className="relative w-full max-w-3xl max-h-[85vh] overflow-hidden rounded-2xl bg-white shadow-2xl flex flex-col border border-slate-200">
        {/* Header Bar */}
        <div className="px-5 py-3.5 bg-white border-b border-slate-200 text-slate-900 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <span className="p-2 rounded-xl bg-sky-50 text-[#0096c7] border border-sky-100 flex items-center justify-center text-sm">
              <EyeOutlined />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900 tracking-tight">
                  Order Details &amp; Seller Hub Flow
                </h2>
                <Tag color="blue" className="font-mono text-[10px] px-2 rounded-full m-0 font-bold">
                  {order.orderNumber}
                </Tag>
              </div>
              <p className="text-[11px] text-slate-500">
                Logistics partner, delivery destination, and seller item fulfillment status.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <StatusBadge status={status} />
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition cursor-pointer"
            >
              <CloseOutlined className="text-xs" />
            </button>
          </div>
        </div>

        {/* Modal Body: Detail Grid */}
        <div className="flex-1 overflow-y-auto">

          {/* =========================================================================
              LOGISTICS DETAILS & CONTROLS GRID
             ========================================================================= */}
          <div className="p-5 space-y-5">
            {/* Top Row: Himalayan Express Logistics + Destination Delivery Address */}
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

            {/* Middle Row: Package Contents & Seller Hub Flow */}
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
                        pending: { color: 'default', label: 'Awaiting Seller Confirm' },
                        confirmed_by_seller: { color: 'orange', label: 'Confirmed by Seller' },
                        packed_by_seller: { color: 'blue', label: 'Packed (Pickup Scheduled)' },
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
                                    type="primary"
                                    onClick={() => onUpdateItemHubStatus(orderId, itemProdId, 'confirmed_by_seller')}
                                  >
                                    Confirm Order
                                  </AppButton>
                                )}
                                {isSeller && hubStatus === 'confirmed_by_seller' && (
                                  <AppButton
                                    size="small"
                                    onClick={() => onUpdateItemHubStatus(orderId, itemProdId, 'packed_by_seller')}
                                  >
                                    Mark Packed (Schedule Pickup)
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
                                {!isSeller && (hubStatus === 'pending' || hubStatus === 'confirmed_by_seller' || hubStatus === 'packed_by_seller' || hubStatus === 'sent_to_hub') && (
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
