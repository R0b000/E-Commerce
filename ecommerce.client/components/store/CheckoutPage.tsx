import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingOutlined,
  CheckCircleOutlined,
  ArrowLeftOutlined,
  CreditCardOutlined,
  CheckOutlined,
  TagOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import { AlertCircle, User, Mail, Phone, MapPin, ArrowLeft, Trash2 } from 'lucide-react';
import { Radio, Spin, Tag, Divider, Breadcrumb } from 'antd';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { ecommerceService } from '../../services/EcommerceAPIService';
import { useAuth } from 'auth-client/hooks/useAuth';
import { AppCard, AppInput, AppButton, AppSelect } from 'shared-components';
import { LocationPickerMap } from './LocationPickerMap';

export const CheckoutPage: React.FC = () => {
  const { cart, cartTotal, clearCart, updateQuantity, removeFromCart, cartCount, setIsCartOpen } = useCart();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      showToast('Please sign in to proceed to checkout.', 'info');
      navigate('/login', { replace: true, state: { from: '/checkout' } });
    }
  }, [authLoading, isAuthenticated, navigate, showToast]);

  const [customer, setCustomer] = useState({
    name: user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : '',
    email: user ? user.email : '',
    phone: '',
  });

  const [shipping, setShipping] = useState<{
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
    lat?: number;
    lng?: number;
  }>({
    street: '',
    city: '',
    state: '',
    zipCode: '',
    country: 'Nepal',
  });
  const [isMapOpen, setIsMapOpen] = useState(false);

  // Cascading Zone -> District state
  const [zones, setZones] = useState<Array<{ id: string; name: string; code: string }>>([]);
  const [districts, setDistricts] = useState<
    Array<{ id: string; name: string; zoneId: string; zoneName: string; province: string }>
  >([]);
  const [selectedZoneId, setSelectedZoneId] = useState<string>('');
  const [loadingDistricts, setLoadingDistricts] = useState(false);

  useEffect(() => {
    ecommerceService
      .getZones()
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          setZones(res.data);
        }
      })
      .catch(() => {});
  }, []);

  const handleZoneChange = async (zoneId: string) => {
    setSelectedZoneId(zoneId);
    const zoneObj = zones.find((z) => z.id === zoneId);
    setShipping((prev) => ({
      ...prev,
      state: zoneObj ? zoneObj.name : '',
      city: '',
    }));
    setDistricts([]);
    if (!zoneId) return;

    setLoadingDistricts(true);
    try {
      const res = await ecommerceService.getDistricts(zoneId);
      if (res.success && Array.isArray(res.data)) {
        setDistricts(res.data);
      }
    } catch {
      // ignore
    } finally {
      setLoadingDistricts(false);
    }
  };

  const handleDistrictChange = (districtName: string) => {
    const distObj = districts.find((d) => d.name === districtName);
    setShipping((prev) => ({
      ...prev,
      city: districtName,
      state: distObj ? `${distObj.zoneName} (${distObj.province})` : prev.state,
    }));
  };

  const handleMapLocationSelect = async ({
    lat,
    lng,
    street,
    district,
    zone,
  }: {
    lat: number;
    lng: number;
    street?: string;
    district?: string;
    zone?: string;
  }) => {
    setShipping((prev) => ({
      ...prev,
      lat,
      lng,
      street: street || prev.street,
    }));

    // Auto-match Zone and District from reverse-geocoded location
    const clean = (s?: string) => (s || '').toLowerCase().replace(/\b(province|zone|district)\b/g, '').trim();
    const zoneHint = clean(zone);
    const distHint = clean(district);

    if (zones.length > 0 && (zoneHint || distHint)) {
      let matchedZone = zones.find(
        (z) =>
          zoneHint &&
          (z.name.toLowerCase().includes(zoneHint) || zoneHint.includes(z.name.toLowerCase()))
      );

      // Fallback: if Kathmandu/Lalitpur/Bhaktapur is in district, default to Bagmati zone
      if (!matchedZone && distHint) {
        if (['kathmandu', 'lalitpur', 'bhaktapur', 'kavre', 'nuwakot', 'rasuwa', 'sindhupalchok', 'dhading'].some((d) => distHint.includes(d))) {
          matchedZone = zones.find((z) => z.name.toLowerCase().includes('bagmati'));
        } else if (['kaski', 'pokhara', 'syangja', 'tanahun', 'gorkha', 'lamjung', 'manang'].some((d) => distHint.includes(d))) {
          matchedZone = zones.find((z) => z.name.toLowerCase().includes('gandaki'));
        }
      }

      if (matchedZone) {
        setSelectedZoneId(matchedZone.id);
        setLoadingDistricts(true);
        try {
          const res = await ecommerceService.getDistricts(matchedZone.id);
          if (res.success && Array.isArray(res.data)) {
            setDistricts(res.data);
            const matchedDist = res.data.find(
              (d: any) =>
                distHint &&
                (d.name.toLowerCase().includes(distHint) || distHint.includes(d.name.toLowerCase()))
            );
            setShipping((prev) => ({
              ...prev,
              state: matchedDist
                ? `${matchedDist.zoneName} (${matchedDist.province})`
                : matchedZone!.name,
              city: matchedDist ? matchedDist.name : prev.city,
            }));
          }
        } catch {
          // ignore
        } finally {
          setLoadingDistricts(false);
        }
      }
    }
  };

  const [paymentMethod, setPaymentMethod] = useState<
    'credit_card' | 'paypal' | 'stripe' | 'cash_on_delivery' | 'khalti' | 'esewa'
  >('cash_on_delivery');
  const [submitting, setSubmitting] = useState(false);
  const [orderComplete, setOrderComplete] = useState<any>(null);

  // Discount / Coupon State
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
    description?: string;
  } | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  const discountAmount = appliedCoupon ? appliedCoupon.discountAmount : 0;
  const taxableSubtotal = Math.max(0, cartTotal - discountAmount);
  const tax = Math.round(taxableSubtotal * 0.08 * 100) / 100;
  const shippingAmount = cartTotal > 150 ? 0 : 15;
  const grandTotal = Math.round(Math.max(0, taxableSubtotal + tax + shippingAmount) * 100) / 100;

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setValidatingCoupon(true);
    try {
      const res = await ecommerceService.validateCoupon({
        code: couponCode.trim(),
        cartTotal,
      });
      if (res.success && res.data) {
        setAppliedCoupon({
          code: res.data.code,
          discountAmount: res.data.discountAmount,
          description: res.data.description,
        });
        showToast(
          `Promo code "${res.data.code}" applied! You save $${res.data.discountAmount.toFixed(2)}`,
          'success'
        );
      } else {
        showToast(res.messages?.[0] || 'Invalid coupon code', 'error');
      }
    } catch (err: any) {
      showToast(err.response?.data?.messages?.[0] || 'Failed to apply coupon', 'error');
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode('');
    showToast('Promo discount removed', 'info');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer.name || !customer.email || !shipping.street || !shipping.city) {
      showToast('Please fill in all required shipping and contact fields', 'error');
      return;
    }

    if (cart.length === 0) {
      showToast('Your cart is empty', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const items = cart.map((item) => ({
        product: item.product.id || item.product._id,
        name: item.product.name,
        price: item.product.salePrice ?? item.product.price,
        quantity: item.quantity,
        image: item.product.images?.[0] || '',
      }));

      const payload = {
        customer,
        shippingAddress: shipping,
        items,
        paymentMethod,
        paymentStatus: 'pending' as const,
        orderStatus: 'pending' as const,
        subtotal: cartTotal,
        taxAmount: tax,
        shippingAmount,
        totalAmount: grandTotal,
      };

      const res = await ecommerceService.createOrder(payload);
      if (res.success && res.data) {
        const orderId = (res.data._id || res.data.id || '') as string;

        if (paymentMethod === 'khalti') {
          showToast('Redirecting to Khalti ePayment gateway...', 'info');
          const khaltiRes = await ecommerceService.initiateKhalti({
            orderId,
            amount: grandTotal,
            customerInfo: customer,
            returnUrl: `${window.location.origin}/payment/verify/khalti?orderId=${orderId}`,
            websiteUrl: window.location.origin,
          });

          if (khaltiRes.success && khaltiRes.data?.paymentUrl) {
            clearCart();
            setIsCartOpen(false);
            window.location.href = khaltiRes.data.paymentUrl;
            return;
          } else {
            showToast(khaltiRes.messages?.[0] || 'Khalti initiation failed', 'error');
          }
        } else if (paymentMethod === 'esewa') {
          showToast('Redirecting to eSewa payment gateway...', 'info');
          const esewaRes = await ecommerceService.initiateEsewa({
            orderId,
            amount: grandTotal,
            taxAmount: tax,
            returnUrl: `${window.location.origin}/payment/verify/esewa?orderId=${orderId}`,
            failureUrl: `${window.location.origin}/checkout?status=failed&orderId=${orderId}`,
          });

          if (esewaRes.success && esewaRes.data?.formFields) {
            clearCart();
            setIsCartOpen(false);

            // Construct and auto-submit the signed form to eSewa gateway
            const form = document.createElement('form');
            form.method = 'POST';
            form.action = esewaRes.data.gatewayUrl;
            Object.entries(esewaRes.data.formFields).forEach(([key, val]) => {
              const input = document.createElement('input');
              input.type = 'hidden';
              input.name = key;
              input.value = val as string;
              form.appendChild(input);
            });
            document.body.appendChild(form);
            form.submit();
            return;
          } else {
            showToast(esewaRes.messages?.[0] || 'eSewa initiation failed', 'error');
          }
        } else {
          setOrderComplete(res.data);
          clearCart();
          setIsCartOpen(false);
          showToast('Your order has been placed successfully!', 'success');
        }
      }
    } catch (err: any) {
      showToast(err.response?.data?.messages?.[0] || 'Failed to place order', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Order Success Screen
  if (orderComplete) {
    return (
      <div className="max-w-3xl mx-auto py-12 px-4 sm:px-6 font-['Inter','Poppins',system-ui,sans-serif] subpixel-antialiased [text-rendering:optimizeLegibility]">
        <div className="bg-white rounded-lg border border-slate-200/80 p-8 sm:p-12 shadow-sm text-center">
          <div className="w-20 h-20 bg-emerald-50 text-emerald-500 rounded-lg flex items-center justify-center text-4xl mx-auto mb-6 shadow-xs border border-emerald-100">
            <CheckCircleOutlined />
          </div>

          <span className="px-3 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-medium uppercase tracking-wider">
            Order Confirmed
          </span>

          <h1 className="header-font-size font-semibold text-black mt-3 mb-2">
            Thank You for Your Order!
          </h1>
          <p className="text-black text-sm max-w-md mx-auto">
            A confirmation receipt and tracking code have been dispatched to{' '}
            <strong className="text-black">{orderComplete.customer?.email || customer.email}</strong>.
          </p>

          <div className="my-8 p-6 bg-slate-50/80 rounded-lg border border-slate-200/80 text-left max-w-xl mx-auto space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/60">
              <span className="text-xs text-black font-medium">Order Number:</span>
              <span className="font-mono font-medium text-xs text-[#0284c7]">
                {orderComplete.orderNumber || 'ORD-NEW-2026'}
              </span>
            </div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/60">
              <span className="text-xs text-black font-medium">Delivery Recipient:</span>
              <span className="font-medium text-xs text-black">
                {orderComplete.customer?.name || customer.name}
              </span>
            </div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/60">
              <span className="text-xs text-black font-medium">Shipping Destination:</span>
              <span className="font-medium text-xs text-black">
                {shipping.street}, {shipping.city}{shipping.state ? `, ${shipping.state}` : ''}
              </span>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-black font-medium">Total Paid:</span>
              <span className="font-semibold text-sm text-black">
                ${(orderComplete.totalAmount || grandTotal).toFixed(2)}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link to="/">
              <AppButton type="primary" size="large" className="rounded-lg" style={{ backgroundColor: '#0284c7' }}>
                Continue Shopping
              </AppButton>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Empty Cart State
  if (cart.length === 0) {
    return (
      <div className="max-w-2xl mx-auto py-20 px-4 text-center font-['Inter','Poppins',system-ui,sans-serif] subpixel-antialiased [text-rendering:optimizeLegibility]">
        <div className="bg-white rounded-lg border border-slate-200/80 p-12 shadow-sm">
          <div className="w-16 h-16 bg-slate-100 rounded-lg flex items-center justify-center text-black text-2xl mx-auto mb-4">
            <ShoppingOutlined />
          </div>
          <h2 className="header-font-size font-medium text-black mb-2">Your Bag is Empty</h2>
          <p className="text-black text-xs mb-6 max-w-sm mx-auto">
            Explore authentic Himalayan handicrafts, organic teas, and singing bowls before checkout.
          </p>
          <Link to="/">
            <AppButton type="primary" size="large" className="rounded-lg" style={{ backgroundColor: '#f97316' }}>
              Explore Catalog
            </AppButton>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="py-3 font-['Inter','Poppins',system-ui,sans-serif] subpixel-antialiased [text-rendering:optimizeLegibility] space-y-6">
      {/* Top Breadcrumb Navigation & Action */}
      <div className="w-[97vw] max-w-[97vw] mx-auto px-2 sm:px-4 flex items-center justify-between gap-4">
        <Breadcrumb
          items={[
            {
              title: (
                <Link to="/" className="text-black hover:text-sky-600 font-medium text-xs">
                  Home
                </Link>
              ),
            },
            {
              title: (
                <Link to="/products" className="text-black hover:text-sky-600 font-medium text-xs">
                  Catalog
                </Link>
              ),
            },
            {
              title: <span className="text-black font-medium text-xs">Checkout</span>,
            },
          ]}
        />

        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-black hover:text-sky-600 transition-colors bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Continue Shopping</span>
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="w-full lg:w-[90vw] max-w-[1600px] mx-auto px-2 sm:px-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Column: Review Items Table & Checkout Form (8 Columns) */}
          <div className="lg:col-span-8 space-y-3.5">

            {/* Top Review Items Table (App Table Style) */}
            <div className="bg-white rounded-[4px] shadow-sm overflow-hidden">
              <div className="overflow-x-auto brand-table-scroll">
                <table className="kiran-role-table app-table w-full border-collapse">
                  <thead className="sticky top-0 z-20 shadow-xs">
                    <tr className="bg-[#0096C7]">
                      <th className="!bg-[#0096C7] !text-white py-2.5 px-4 !font-bold text-[12px] whitespace-nowrap text-left">
                        Product
                      </th>
                      <th className="!bg-[#0096C7] !text-white py-2.5 px-4 !font-bold text-[12px] whitespace-nowrap text-center">
                        Price
                      </th>
                      <th className="!bg-[#0096C7] !text-white py-2.5 px-4 !font-bold text-[12px] whitespace-nowrap text-center">
                        Quantity
                      </th>
                      <th className="!bg-[#0096C7] !text-white py-2.5 px-4 !font-bold text-[12px] whitespace-nowrap text-right">
                        Subtotal
                      </th>
                      <th className="!bg-[#0096C7] !text-white py-2.5 px-4 !font-bold text-[12px] whitespace-nowrap text-center">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="[&_tr]:!border-0">
                    {cart.map((item) => {
                      const pId = (item.product._id || item.product.id) as string;
                      const unitPrice = item.product.salePrice ?? item.product.price;
                      const categoryName =
                        typeof item.product.category === 'object'
                          ? item.product.category?.name
                          : item.product.category || 'Collection';
                      return (
                        <tr key={pId} className="hover:bg-sky-50/40 transition-colors">
                          <td className="py-2.5 px-4">
                            <div className="flex items-center gap-3 min-w-[200px]">
                              <div className="w-11 h-11 rounded-lg overflow-hidden bg-slate-100 border border-slate-200/80 shrink-0">
                                <img
                                  src={
                                    item.product.images?.[0] ||
                                    'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=160'
                                  }
                                  alt={item.product.name}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <h4 className="font-bold text-black text-xs sm:text-sm truncate max-w-[260px]">
                                  {item.product.name}
                                </h4>
                                <div className="text-[11px] text-black font-medium truncate">
                                  {item.product.brand ? `Brand: ${item.product.brand}` : categoryName}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="py-2.5 px-4 text-center font-medium text-xs sm:text-sm text-black whitespace-nowrap">
                            ${unitPrice.toFixed(2)}
                          </td>

                          <td className="py-2.5 px-4 text-center">
                            <div className="inline-flex items-center border border-slate-200 rounded-lg overflow-hidden bg-white shadow-2xs">
                              <button
                                type="button"
                                onClick={() => updateQuantity(pId, item.quantity - 1)}
                                className="px-2.5 py-1 text-black hover:bg-slate-100 hover:text-black font-medium text-xs transition-colors cursor-pointer"
                              >
                                −
                              </button>
                              <span className="px-2.5 py-1 text-xs font-medium text-black min-w-[26px] text-center">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(pId, item.quantity + 1)}
                                className="px-2.5 py-1 text-black hover:bg-slate-100 hover:text-black font-medium text-xs transition-colors cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          </td>

                          <td className="py-2.5 px-4 text-right font-semibold text-xs sm:text-sm text-black whitespace-nowrap">
                            ${(unitPrice * item.quantity).toFixed(2)}
                          </td>

                          <td className="py-2.5 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => removeFromCart(pId)}
                              className="p-1.5 rounded-lg text-black hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Remove item"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Unified Contact Information & Delivery Address (Single Seamless Borderless Card) */}
            <div className="bg-white rounded-lg p-4 shadow-xs space-y-4">
              {/* Step 1: Contact Information */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="header-font-size font-medium text-black flex items-center gap-2">
                    <span className="text-[#0284c7] font-medium">1.</span>
                    <span>Contact Information</span>
                  </h3>
                  <span className="text-xs text-black font-medium">Order updates sent here</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-black mb-1">
                      Full Name <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        placeholder="e.g. Dorje Tenzing"
                        value={customer.name}
                        onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                        className="w-full h-9 pl-3 pr-8 rounded-lg border border-slate-300 bg-white hover:border-slate-400 focus:border-sky-600 focus:ring-1 focus:ring-sky-600 text-font-size font-medium text-black placeholder:text-neutral-500 placeholder:font-normal transition-all shadow-2xs"
                      />
                      <User className="w-3.5 h-3.5 text-black absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-black mb-1">
                      Email Address <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="email"
                        required
                        placeholder="you@example.com"
                        value={customer.email}
                        onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
                        className="w-full h-9 pl-3 pr-8 rounded-lg border border-slate-300 bg-white hover:border-slate-400 focus:border-sky-600 focus:ring-1 focus:ring-sky-600 text-font-size font-medium text-black placeholder:text-neutral-500 placeholder:font-normal transition-all shadow-2xs"
                      />
                      <Mail className="w-3.5 h-3.5 text-black absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-black mb-1">
                      Phone Number
                    </label>
                    <div className="relative">
                      <input
                        type="tel"
                        placeholder="9XXXXXXXXXX"
                        value={customer.phone}
                        onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                        className="w-full h-9 pl-3 pr-8 rounded-lg border border-slate-300 bg-white hover:border-slate-400 focus:border-sky-600 focus:ring-1 focus:ring-sky-600 text-font-size font-medium text-black placeholder:text-neutral-500 placeholder:font-normal transition-all shadow-2xs"
                      />
                      <Phone className="w-3.5 h-3.5 text-black absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 2: Shipping Destination */}
              <div className="space-y-3 pt-1">
                <h3 className="header-font-size font-medium text-black flex items-center gap-2">
                  <span className="text-[#0284c7] font-medium">2.</span>
                  <span>Delivery Address</span>
                </h3>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsMapOpen(true)}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100/80 hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-slate-700 hover:text-[#0284c7] text-xs font-medium transition cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#0284c7]" />
                    <span>
                      {shipping.lat !== undefined && shipping.lng !== undefined
                        ? 'Change Map Pin'
                        : 'Pin Location on Map'}
                    </span>
                  </button>

                  {shipping.lat !== undefined && shipping.lng !== undefined && (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      {shipping.lat.toFixed(5)}, {shipping.lng.toFixed(5)}
                    </span>
                  )}
                </div>

                <LocationPickerMap
                  lat={shipping.lat}
                  lng={shipping.lng}
                  cityHint={shipping.city}
                  isOpen={isMapOpen}
                  onClose={() => setIsMapOpen(false)}
                  onSelectLocation={handleMapLocationSelect}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-black mb-1">
                      Zone <span className="text-rose-500">*</span>
                    </label>
                    <AppSelect
                      value={selectedZoneId || undefined}
                      onChange={(val) => handleZoneChange(val || '')}
                      placeholder="Select Zone (e.g. Bagmati)"
                      theme="cyan"
                      options={zones.map((z) => ({ value: z.id, label: z.name }))}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-black mb-1">
                      District <span className="text-rose-500">*</span>
                    </label>
                    <AppSelect
                      value={shipping.city || undefined}
                      onChange={(val) => handleDistrictChange(val || '')}
                      disabled={!selectedZoneId || loadingDistricts}
                      placeholder={
                        !selectedZoneId
                          ? 'Select Zone first'
                          : loadingDistricts
                          ? 'Loading districts...'
                          : 'Select District'
                      }
                      theme="cyan"
                      options={districts.map((d) => ({
                        value: d.name,
                        label: `${d.name} (${d.province})`,
                      }))}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-black mb-1">
                      Street Address & Landmark <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        placeholder="e.g. Thamel Marg, Ward 26"
                        value={shipping.street}
                        onChange={(e) => setShipping({ ...shipping, street: e.target.value })}
                        className="w-full h-9 pl-3 pr-8 rounded-lg border border-slate-300 bg-white hover:border-slate-400 focus:border-sky-600 focus:ring-1 focus:ring-sky-600 text-font-size font-medium text-black placeholder:text-neutral-500 placeholder:font-normal transition-all shadow-2xs"
                      />
                      <MapPin className="w-3.5 h-3.5 text-black absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Step 3: Payment Method Options */}
            <div className="bg-white rounded-lg p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="header-font-size font-medium text-black flex items-center gap-2">
                  <span className="text-[#0284c7] font-medium">3.</span>
                  <span>Payment Method</span>
                </h3>
                <span className="text-xs text-black font-medium">All transactions are encrypted</span>
              </div>

              {/* Payment Method Cards Grid */}
              <div className="flex flex-wrap gap-3">
                {/* Card 1: Cash on Delivery */}
                <div
                  onClick={() => setPaymentMethod('cash_on_delivery')}
                  className={`relative w-32 h-32 p-2.5 rounded-xl cursor-pointer transition-all flex flex-col items-center justify-center text-center gap-1.5 ${
                    paymentMethod === 'cash_on_delivery'
                      ? 'bg-sky-50/60 border-2 border-sky-600'
                      : 'bg-slate-50/80 hover:bg-slate-100 border-2 border-transparent'
                  }`}
                >
                  <span
                    className={`absolute top-2 right-2 w-4 h-4 rounded-full flex items-center justify-center text-[9px] transition-colors ${
                      paymentMethod === 'cash_on_delivery'
                        ? 'bg-sky-600 text-white'
                        : 'text-transparent'
                    }`}
                  >
                    <CheckOutlined />
                  </span>
                  <div className="w-10 h-10 flex items-center justify-center">
                    <svg
                      viewBox="0 0 48 48"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      className="w-9 h-9 drop-shadow-sm"
                      aria-hidden="true"
                    >
                      {/* Back stacked banknote */}
                      <rect x="6" y="10" width="32" height="20" rx="3" fill="#15803D" />
                      <rect x="8.5" y="12.5" width="27" height="15" rx="1.5" stroke="#86EFAC" strokeWidth="1" strokeOpacity="0.6" />
                      {/* Front banknote */}
                      <rect x="4" y="15" width="34" height="21" rx="3" fill="#22C55E" stroke="#166534" strokeWidth="1.2" />
                      <rect x="7" y="18" width="28" height="15" rx="1.5" fill="#DCFCE7" stroke="#16A34A" strokeWidth="1" />
                      {/* Currency band */}
                      <rect x="17" y="15" width="8" height="21" fill="#FDE047" fillOpacity="0.85" />
                      <circle cx="21" cy="25.5" r="4.2" fill="#16A34A" />
                      <text
                        x="21"
                        y="27.8"
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="7"
                        fontWeight="800"
                        fontFamily="sans-serif"
                      >
                        $
                      </text>
                      {/* Corner dots */}
                      <circle cx="10.5" cy="21" r="1" fill="#16A34A" />
                      <circle cx="31.5" cy="21" r="1" fill="#16A34A" />
                      <circle cx="10.5" cy="30" r="1" fill="#16A34A" />
                      {/* Overlapping gold coin */}
                      <circle cx="36" cy="33" r="8" fill="#F59E0B" stroke="#B45309" strokeWidth="1.2" />
                      <circle cx="36" cy="33" r="5.5" fill="#FBBF24" stroke="#D97706" strokeWidth="0.9" />
                      <text
                        x="36"
                        y="35.6"
                        textAnchor="middle"
                        fill="#92400E"
                        fontSize="7.5"
                        fontWeight="800"
                        fontFamily="sans-serif"
                      >
                        $
                      </text>
                    </svg>
                  </div>
                  <div>
                    <div className="font-semibold text-black text-xs leading-tight">Cash on Delivery</div>
                    <div className="text-[10px] text-black font-medium leading-tight mt-0.5">Pay at doorstep</div>
                  </div>
                </div>

                {/* Card 2: Khalti Digital Wallet */}
                <div
                  onClick={() => setPaymentMethod('khalti')}
                  className={`relative w-32 h-32 p-2.5 rounded-xl cursor-pointer transition-all flex flex-col items-center justify-center text-center gap-1.5 ${
                    paymentMethod === 'khalti'
                      ? 'bg-purple-50/60 border-2 border-[#5c2d91]'
                      : 'bg-slate-50/80 hover:bg-slate-100 border-2 border-transparent'
                  }`}
                >
                  <span
                    className={`absolute top-2 right-2 w-4 h-4 rounded-full flex items-center justify-center text-[9px] transition-colors ${
                      paymentMethod === 'khalti'
                        ? 'bg-[#5c2d91] text-white'
                        : 'text-transparent'
                    }`}
                  >
                    <CheckOutlined />
                  </span>
                  <div className="h-10 flex items-center justify-center">
                    <img
                      src="/images/khalti-logo.png"
                      alt="Khalti"
                      className="h-7 w-auto object-contain"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = 'https://dao578ztqooau.cloudfront.net/static/img/logo1.png';
                      }}
                    />
                  </div>
                  <div>
                    <div className="font-semibold text-[#5c2d91] text-xs leading-tight">Khalti Wallet</div>
                    <div className="text-[10px] text-black font-medium leading-tight mt-0.5">Instant digital pay</div>
                  </div>
                </div>

                {/* Card 3: eSewa Mobile Wallet */}
                <div
                  onClick={() => setPaymentMethod('esewa')}
                  className={`relative w-32 h-32 p-2.5 rounded-xl cursor-pointer transition-all flex flex-col items-center justify-center text-center gap-1.5 ${
                    paymentMethod === 'esewa'
                      ? 'bg-emerald-50/60 border-2 border-[#60bb46]'
                      : 'bg-slate-50/80 hover:bg-slate-100 border-2 border-transparent'
                  }`}
                >
                  <span
                    className={`absolute top-2 right-2 w-4 h-4 rounded-full flex items-center justify-center text-[9px] transition-colors ${
                      paymentMethod === 'esewa'
                        ? 'bg-[#60bb46] text-white'
                        : 'text-transparent'
                    }`}
                  >
                    <CheckOutlined />
                  </span>
                  <div className="h-10 px-2.5 rounded-lg bg-[#0f2942] flex items-center justify-center">
                    <img
                      src="/images/esewa-logo.png"
                      alt="eSewa"
                      className="h-6 w-auto object-contain"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = 'https://cdn.esewa.com.np/ui/images/logos/esewa_logo.png';
                      }}
                    />
                  </div>
                  <div>
                    <div className="font-semibold text-[#2d6f1a] text-xs leading-tight">eSewa FastPay</div>
                    <div className="text-[10px] text-black font-medium leading-tight mt-0.5">Mobile wallet</div>
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* Right Column: Order Summary (Matching Reference Layout) */}
          <div className="lg:col-span-4 sticky top-20 space-y-3">
            <div className="bg-white border border-slate-200/80 shadow-sm rounded-lg p-4 space-y-3">
              <h3 className="header-font-size font-medium text-black pb-2 border-b border-slate-200/80">
                Order Summary
              </h3>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-black">
                  <span>Items</span>
                  <span className="font-medium text-black">{cartCount}</span>
                </div>

                <div className="flex justify-between text-black">
                  <span>Sub Total</span>
                  <span className="font-medium text-black">${cartTotal.toFixed(2)}</span>
                </div>

                <div className="flex justify-between text-black">
                  <span>Shipping</span>
                  <span className="font-medium text-black">
                    {shippingAmount === 0 ? '$0.00' : `$${shippingAmount.toFixed(2)}`}
                  </span>
                </div>

                <div className="flex justify-between text-black">
                  <span>Taxes</span>
                  <span className="font-medium text-black">${tax.toFixed(2)}</span>
                </div>

                {appliedCoupon && (
                  <div className="flex justify-between text-emerald-600 font-medium">
                    <span>Coupon Discount</span>
                    <span className="text-emerald-700">-${appliedCoupon.discountAmount.toFixed(2)}</span>
                  </div>
                )}

                {/* Coupon Code Input */}
                <div className="pt-2 border-t border-slate-200/80 flex gap-2">
                  <input
                    type="text"
                    placeholder="Coupon Code"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleApplyCoupon();
                      }
                    }}
                    className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:border-slate-400 focus:border-sky-600 focus:ring-1 focus:ring-sky-600 text-xs font-medium text-black placeholder:text-neutral-500 placeholder:font-normal uppercase"
                  />
                  <button
                    type="button"
                    disabled={validatingCoupon || !couponCode.trim()}
                    onClick={handleApplyCoupon}
                    className="px-3 py-1.5 rounded-lg bg-[#2d1b0e] hover:bg-black text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {validatingCoupon ? <Spin size="small" /> : 'Apply Coupon'}
                  </button>
                </div>

                <div className="pt-2 border-t border-slate-200/80 flex items-baseline justify-between text-sm">
                  <span className="font-medium text-black">Total</span>
                  <span className="text-lg font-medium text-black">
                    ${grandTotal.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Action Button: Proceed to Checkout / Confirm Order */}
              <button
                type="submit"
                disabled={submitting}
                className={`w-full py-2.5 px-4 rounded-lg text-white font-medium text-xs uppercase tracking-wider transition-all shadow-md hover:brightness-105 active:scale-[0.99] disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2 ${
                  paymentMethod === 'khalti'
                    ? 'bg-gradient-to-r from-[#5c2d91] to-[#7b3dbd] shadow-purple-900/20'
                    : paymentMethod === 'esewa'
                    ? 'bg-gradient-to-r from-[#60bb46] to-[#4ea835] shadow-emerald-800/20'
                    : 'bg-[#2d1b0e] hover:bg-black'
                }`}
              >
                {submitting ? (
                  <>
                    <Spin size="small" />
                    <span>
                      {paymentMethod === 'khalti'
                        ? 'Connecting Khalti...'
                        : paymentMethod === 'esewa'
                        ? 'Connecting eSewa...'
                        : 'Processing Order...'}
                    </span>
                  </>
                ) : (
                  <span>
                    {paymentMethod === 'khalti'
                      ? 'Pay with Khalti'
                      : paymentMethod === 'esewa'
                      ? 'Pay with eSewa'
                      : 'Proceed to Checkout'}
                  </span>
                )}
              </button>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={clearCart}
                  className="text-xs font-medium text-black hover:text-rose-600 underline transition-colors cursor-pointer"
                >
                  Clear Shopping Cart
                </button>
              </div>
            </div>

            {/* Dynamic Payment Note */}
            <div className="w-full px-3.5 py-2.5 rounded-lg bg-amber-50/80 border border-amber-200/80 border-l-4 border-l-amber-500 text-xs text-amber-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong className="font-medium">Note:</strong>{' '}
                {paymentMethod === 'cash_on_delivery' && 'Inspect items upon arrival and pay cash directly to the courier.'}
                {paymentMethod === 'khalti' && 'You will be redirected securely to Khalti to complete your payment.'}
                {paymentMethod === 'esewa' && 'You will be redirected securely to eSewa to authorize your payment.'}
              </span>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};

export default CheckoutPage;
