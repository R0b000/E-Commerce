import React, { useEffect, useState } from 'react';
import { useSearchParams, useParams, Link } from 'react-router-dom';
import {
  XCircle,
  Loader2,
  ShoppingBag,
  FileText,
  ShieldCheck,
  Copy,
  Check,
  Printer,
  MapPin,
  Mail,
  Phone,
  User,
  CreditCard,
  ArrowLeft,
} from 'lucide-react';
import { ecommerceService } from '../../services/EcommerceAPIService';
import { useToast } from '../../context/ToastContext';

export const PaymentVerificationPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { gateway: paramGateway } = useParams<{ gateway?: string }>();
  const { showToast } = useToast();

  const [verifying, setVerifying] = useState(true);
  const [success, setSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [orderData, setOrderData] = useState<any>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const gateway = (paramGateway || searchParams.get('gateway') || 'khalti').toLowerCase();
  const orderId = searchParams.get('orderId') || '';
  const pidx = searchParams.get('pidx') || '';
  const encodedData = searchParams.get('data') || '';

  useEffect(() => {
    let isMounted = true;

    const performVerification = async () => {
      setVerifying(true);
      try {
        if (gateway === 'khalti') {
          const res = await ecommerceService.verifyKhalti({
            pidx: pidx || undefined,
            orderId: orderId || undefined,
          });

          if (isMounted) {
            if (res.success && res.data) {
              setSuccess(true);
              setOrderData(res.data);
            } else {
              setSuccess(false);
              setErrorMessage(res.messages?.[0] || 'Khalti payment verification was rejected.');
            }
          }
        } else if (gateway === 'esewa') {
          const res = await ecommerceService.verifyEsewa({
            encodedData: encodedData || undefined,
            orderId: orderId || undefined,
          });

          if (isMounted) {
            if (res.success && res.data) {
              setSuccess(true);
              setOrderData(res.data);
            } else {
              setSuccess(false);
              setErrorMessage(res.messages?.[0] || 'eSewa payment verification was rejected.');
            }
          }
        } else {
          if (isMounted) {
            setSuccess(false);
            setErrorMessage('Unknown payment gateway provider.');
          }
        }
      } catch (err: any) {
        if (isMounted) {
          setSuccess(false);
          setErrorMessage(
            err.response?.data?.messages?.[0] || 'An error occurred during payment verification.'
          );
        }
      } finally {
        if (isMounted) {
          setVerifying(false);
        }
      }
    };

    performVerification();

    return () => {
      isMounted = false;
    };
  }, [gateway, orderId, pidx, encodedData]);

  const isKhalti = gateway === 'khalti';
  const gatewayLabel = isKhalti ? 'Khalti' : 'eSewa';
  const brandColor = isKhalti ? '#5c2d91' : '#60bb46';

  const transactionCode =
    orderData?.paymentDetails?.transactionId ||
    orderData?.paymentDetails?.pidx ||
    searchParams.get('transaction_id') ||
    pidx ||
    'Settled';

  const handleCopy = (value: string, label: string) => {
    if (!value) return;
    navigator.clipboard.writeText(value);
    setCopiedField(label);
    showToast(`${label} copied to clipboard`, 'success');
    setTimeout(() => setCopiedField(null), 2000);
  };

  if (verifying) {
    return (
      <div className="min-h-[65vh] bg-slate-50/60 flex items-center justify-center py-12 px-4 font-['Nunito_Sans','Poppins',sans-serif]">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200/80 p-8 text-center space-y-5">
          <div
            className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center"
            style={{ backgroundColor: `${brandColor}14`, color: brandColor }}
          >
            <Loader2 className="w-8 h-8 animate-spin" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-slate-900">
              Verifying {gatewayLabel} Payment
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Please wait while we confirm your transaction settlement with {gatewayLabel}. Do not close or refresh this window.
            </p>
          </div>
          <div className="pt-2 flex items-center justify-center gap-2 text-[11px] font-medium text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Encrypted Gateway Verification</span>
          </div>
        </div>
      </div>
    );
  }

  if (!success) {
    return (
      <div className="min-h-[65vh] bg-slate-50/60 flex items-center justify-center py-12 px-4 font-['Nunito_Sans','Poppins',sans-serif]">
        <div className="w-full max-w-lg bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
          <div className="h-1.5 w-full bg-rose-500" />
          <div className="p-8 text-center space-y-5">
            <div className="w-14 h-14 bg-rose-50 text-rose-500 rounded-2xl flex items-center justify-center mx-auto border border-rose-100">
              <XCircle className="w-7 h-7" />
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-rose-50 text-rose-600 border border-rose-200/80">
                Verification Failed
              </span>
              <h2 className="text-xl font-bold text-slate-900">
                Payment Could Not Be Confirmed
              </h2>
              <p className="text-xs text-slate-600 bg-slate-50 px-4 py-3 rounded-xl border border-slate-200/80 leading-relaxed">
                {errorMessage || 'Unable to verify payment status with the gateway provider.'}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link
                to="/checkout"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-semibold transition-colors shadow-xs"
              >
                <ArrowLeft className="w-4 h-4" />
                Return to Checkout
              </Link>
              <Link
                to="/"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const orderItems = Array.isArray(orderData?.items) ? orderData.items : [];
  const shippingAddress = orderData?.shippingAddress;
  const customer = orderData?.customer;
  const subtotal = Number(orderData?.subtotal ?? orderData?.totalAmount ?? 0);
  const shippingCost = Number(orderData?.shippingCost ?? orderData?.shippingAmount ?? 0);
  const taxAmount = Number(orderData?.taxAmount ?? 0);
  const discountAmount = Number(orderData?.discountAmount ?? 0);
  const totalAmount = Number(orderData?.totalAmount ?? 0);
  const confirmedDate = orderData?.paymentDetails?.verifiedAt || orderData?.updatedAt || new Date();

  return (
    <div className="min-h-[70vh] bg-slate-50/70 py-8 px-2 sm:px-4 font-['Nunito_Sans','Poppins',sans-serif]">
      <div className="w-[80vw] max-w-[80vw] mx-auto space-y-5">
        {/* Top Confirmation Banner */}
        <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-6 sm:p-7 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-11 h-11 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-sm shadow-emerald-500/20">
              <Check className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Payment Verified
                </span>
                <span className="text-[11px] text-slate-400 font-medium">
                  {new Date(confirmedDate).toLocaleString()}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                Thank you for your order!
              </h1>
              <p className="text-xs text-slate-500">
                Your payment via{' '}
                <span className="font-bold" style={{ color: brandColor }}>
                  {gatewayLabel}
                </span>{' '}
                has been confirmed and your order is now being processed.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Receipt
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-semibold transition-colors shadow-xs"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Continue Shopping
            </Link>
          </div>
        </div>

        {/* Main 2-Column Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Unified Order Items & Delivery Info Card */}
          <div className="lg:col-span-7">
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden">
              {/* Card Header */}
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <ShoppingBag className="w-4 h-4 text-[#0284c7]" />
                  <h2 className="text-sm font-bold text-slate-900">
                    Order Items {orderItems.length > 0 ? `(${orderItems.length})` : ''}
                  </h2>
                </div>
                {orderData?.orderStatus && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold capitalize bg-sky-50 text-[#0284c7]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {orderData.orderStatus}
                  </span>
                )}
              </div>

              {/* Ordered Items */}
              {orderItems.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {orderItems.map((item: any, idx: number) => {
                    const itemName = item.name || item.product?.name || 'Product Item';
                    const itemImage =
                      item.image ||
                      item.product?.images?.[0] ||
                      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=120';
                    const qty = Number(item.quantity || 1);
                    const price = Number(item.price || 0);
                    const lineTotal = (price * qty).toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    });
                    return (
                      <div key={item._id || idx} className="px-6 py-5 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-4 min-w-0">
                          <img
                            src={itemImage}
                            alt={itemName}
                            className="w-16 h-12 rounded-xl object-cover bg-slate-100 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                              {itemName}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Qty: <span className="font-semibold text-slate-700">{qty}</span> × ${price.toFixed(2)}
                            </p>
                          </div>
                        </div>
                        <div className="text-sm font-bold text-slate-900 shrink-0">
                          ${lineTotal}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="px-6 py-6 text-xs text-slate-500">
                  Order <span className="font-mono font-semibold text-slate-800">{orderData?.orderNumber}</span> has been recorded and confirmed.
                </div>
              )}

              {/* Customer & Shipping Details inside the same card */}
              {(customer || shippingAddress) && (
                <div className="border-t border-slate-100 px-6 py-5 grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-0 sm:divide-x sm:divide-slate-100">
                  {customer && (
                    <div className="space-y-3 sm:pr-6">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-[#0284c7] shrink-0" />
                        <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                          Customer Details
                        </h3>
                      </div>
                      <div className="space-y-2 text-xs text-slate-700">
                        {customer.name && (
                          <div className="flex items-center gap-2.5 text-slate-800 font-medium">
                            <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{customer.name}</span>
                          </div>
                        )}
                        {customer.email && (
                          <div className="flex items-center gap-2.5">
                            <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{customer.email}</span>
                          </div>
                        )}
                        {customer.phone && (
                          <div className="flex items-center gap-2.5">
                            <Phone className="w-3.5 h-3.5 text-[#0284c7] shrink-0" />
                            <span>{customer.phone}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {shippingAddress && (
                    <div className="space-y-3 sm:pl-6">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-[#0284c7] shrink-0" />
                        <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                          Delivery Address
                        </h3>
                      </div>
                      <div className="text-xs text-slate-600 leading-relaxed">
                        {[
                          shippingAddress.street,
                          shippingAddress.city,
                          shippingAddress.state,
                          shippingAddress.postalCode,
                          shippingAddress.country,
                        ]
                          .map((part) => (typeof part === 'string' ? part.trim() : part))
                          .filter(Boolean)
                          .join(', ') || 'Standard Delivery'}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Payment Receipt & Summary */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden">
              <div
                className="h-1.5 w-full"
                style={{ backgroundColor: brandColor }}
              />
              <div className="p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-slate-500" />
                    <h2 className="text-sm font-bold text-slate-900">Payment Receipt</h2>
                  </div>
                  <span
                    className="px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider text-white"
                    style={{ backgroundColor: brandColor }}
                  >
                    {gatewayLabel}
                  </span>
                </div>

                {/* Transaction Metadata */}
                <div className="bg-slate-50 rounded-xl p-4 space-y-3 text-xs border border-slate-100">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-500">Order Number</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(orderData?.orderNumber || '', 'Order Number')}
                      className="inline-flex items-center gap-1.5 font-mono font-bold text-slate-900 hover:text-[#0284c7] transition-colors cursor-pointer"
                      title="Copy Order Number"
                    >
                      <span>{orderData?.orderNumber || '—'}</span>
                      {copiedField === 'Order Number' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-500">Transaction ID</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(transactionCode, 'Transaction ID')}
                      className="inline-flex items-center gap-1.5 font-mono font-semibold text-slate-800 hover:text-[#0284c7] transition-colors cursor-pointer max-w-[200px]"
                      title="Copy Transaction ID"
                    >
                      <span className="truncate">{transactionCode}</span>
                      {copiedField === 'Transaction ID' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-500">Payment Status</span>
                    <span className="font-bold text-emerald-600 uppercase text-[11px]">
                      {orderData?.paymentStatus || 'Paid'}
                    </span>
                  </div>
                </div>

                {/* Amount Breakdown */}
                <div className="space-y-2 text-xs pt-1">
                  {orderData?.subtotal !== undefined && (
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal</span>
                      <span className="font-semibold text-slate-900">${subtotal.toFixed(2)}</span>
                    </div>
                  )}
                  {shippingCost > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Shipping</span>
                      <span className="font-semibold text-slate-900">${shippingCost.toFixed(2)}</span>
                    </div>
                  )}
                  {taxAmount > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Tax</span>
                      <span className="font-semibold text-slate-900">${taxAmount.toFixed(2)}</span>
                    </div>
                  )}
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-600 font-medium">
                      <span>Discount</span>
                      <span>-${discountAmount.toFixed(2)}</span>
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-100 flex items-baseline justify-between">
                    <span className="text-sm font-bold text-slate-900">Total Settled</span>
                    <span className="text-xl font-bold text-[#0284c7]">
                      ${totalAmount.toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="pt-1 print:hidden">
                  <Link
                    to="/portal/my-orders"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
                  >
                    <FileText className="w-4 h-4 text-slate-500" />
                    View in My Orders
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaymentVerificationPage;
