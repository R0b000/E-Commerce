import React, { useState } from 'react';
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
import { Banknote, Lock, User, Mail, Phone, MapPin, ArrowLeft } from 'lucide-react';
import { Radio, Spin, Tag, Divider, Breadcrumb } from 'antd';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { ecommerceService } from '../../services/EcommerceAPIService';
import { useAuth } from 'auth-client/hooks/useAuth';
import { AppCard, AppInput, AppButton } from 'shared-components';

export const CheckoutPage: React.FC = () => {
  const { cart, cartTotal, clearCart, updateQuantity, removeFromCart, cartCount, setIsCartOpen } = useCart();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [customer, setCustomer] = useState({
    name: user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : '',
    email: user ? user.email : '',
    phone: '',
  });

  const [shipping, setShipping] = useState({
    street: '',
    city: '',
    state: '',
    zipCode: '',
    country: 'Nepal',
  });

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
    if (!customer.name || !customer.email || !shipping.street || !shipping.city || !shipping.zipCode) {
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
      <div className="max-w-3xl mx-auto py-12 px-4 sm:px-6 font-['Nunito_Sans','Poppins',sans-serif]">
        <div className="bg-white rounded-lg border border-slate-200/80 p-8 sm:p-12 shadow-sm text-center">
          <div className="w-20 h-20 bg-emerald-50 text-emerald-500 rounded-lg flex items-center justify-center text-4xl mx-auto mb-6 shadow-xs border border-emerald-100">
            <CheckCircleOutlined />
          </div>

          <span className="px-3 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-bold uppercase tracking-wider">
            Order Confirmed
          </span>

          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mt-3 mb-2">
            Thank You for Your Order!
          </h1>
          <p className="text-slate-500 text-sm max-w-md mx-auto">
            A confirmation receipt and tracking code have been dispatched to{' '}
            <strong className="text-slate-700">{orderComplete.customer?.email || customer.email}</strong>.
          </p>

          <div className="my-8 p-6 bg-slate-50/80 rounded-lg border border-slate-200/80 text-left max-w-xl mx-auto space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/60">
              <span className="text-xs text-slate-500 font-medium">Order Number:</span>
              <span className="font-mono font-bold text-xs text-[#0284c7]">
                {orderComplete.orderNumber || 'ORD-NEW-2026'}
              </span>
            </div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/60">
              <span className="text-xs text-slate-500 font-medium">Delivery Recipient:</span>
              <span className="font-semibold text-xs text-slate-800">
                {orderComplete.customer?.name || customer.name}
              </span>
            </div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/60">
              <span className="text-xs text-slate-500 font-medium">Shipping Destination:</span>
              <span className="font-semibold text-xs text-slate-800">
                {shipping.street}, {shipping.city}, {shipping.zipCode}
              </span>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-slate-500 font-medium">Total Paid:</span>
              <span className="font-black text-sm text-slate-900">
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
      <div className="max-w-2xl mx-auto py-20 px-4 text-center font-['Nunito_Sans','Poppins',sans-serif]">
        <div className="bg-white rounded-lg border border-slate-200/80 p-12 shadow-sm">
          <div className="w-16 h-16 bg-slate-100 rounded-lg flex items-center justify-center text-slate-400 text-2xl mx-auto mb-4">
            <ShoppingOutlined />
          </div>
          <h2 className="text-xl font-bold text-slate-800 mb-2">Your Bag is Empty</h2>
          <p className="text-slate-500 text-xs mb-6 max-w-sm mx-auto">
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
    <div className="w-[95vw] max-w-[95vw] mx-auto py-4 sm:py-6 px-2 sm:px-4 font-['Nunito_Sans','Poppins',sans-serif] space-y-5">
      {/* Top Breadcrumb Navigation & Action */}
      <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200/80">
        <Breadcrumb
          items={[
            {
              title: (
                <Link to="/" className="text-slate-500 hover:text-sky-600 font-medium text-xs">
                  Home
                </Link>
              ),
            },
            {
              title: (
                <Link to="/products" className="text-slate-500 hover:text-sky-600 font-medium text-xs">
                  Catalog
                </Link>
              ),
            },
            {
              title: <span className="text-slate-900 font-bold text-xs">Checkout</span>,
            },
          ]}
        />

        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-sky-600 transition-colors bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Continue Shopping</span>
        </Link>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Review Items Table & Checkout Form (8 Columns) */}
          <div className="lg:col-span-8 space-y-6">

            {/* Top Review Items Table (Matching Reference Layout) */}
            <div className="bg-white rounded-lg shadow-xs overflow-hidden border border-slate-100">
              {/* Golden-amber Table Header */}
              <div className="bg-[#e6a953] text-slate-900 font-bold text-xs uppercase tracking-wider px-4 sm:px-6 py-3.5 grid grid-cols-12 gap-2 items-center">
                <div className="col-span-6">Product</div>
                <div className="col-span-2 text-center">Price</div>
                <div className="col-span-2 text-center">Quantity</div>
                <div className="col-span-2 text-right">Subtotal</div>
              </div>

              {/* Items List */}
              <div className="divide-y divide-slate-100">
                {cart.map((item) => {
                  const pId = (item.product._id || item.product.id) as string;
                  const unitPrice = item.product.salePrice ?? item.product.price;
                  const categoryName = typeof item.product.category === 'object' ? item.product.category?.name : (item.product.category || 'Collection');
                  return (
                    <div
                      key={pId}
                      className="p-4 sm:px-6 grid grid-cols-12 gap-2 items-center hover:bg-slate-50/50 transition-colors"
                    >
                      {/* Product Column: Remove Button, Image, Name & Subtitle */}
                      <div className="col-span-6 flex items-center gap-2.5 sm:gap-3.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => removeFromCart(pId)}
                          className="text-slate-400 hover:text-rose-500 text-lg font-bold transition-colors cursor-pointer p-1 shrink-0"
                          title="Remove item"
                        >
                          ✕
                        </button>
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg overflow-hidden bg-slate-100 border border-slate-200/80 shrink-0">
                          <img
                            src={item.product.images?.[0] || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=160'}
                            alt={item.product.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                            {item.product.name}
                          </h4>
                          <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                            {item.product.brand ? `Brand: ${item.product.brand}` : categoryName}
                          </p>
                        </div>
                      </div>

                      {/* Unit Price */}
                      <div className="col-span-2 text-center font-bold text-xs sm:text-sm text-slate-700">
                        ${unitPrice.toFixed(2)}
                      </div>

                      {/* Quantity Stepper */}
                      <div className="col-span-2 flex justify-center">
                        <div className="inline-flex items-center border border-slate-200 rounded-lg overflow-hidden bg-white shadow-2xs">
                          <button
                            type="button"
                            onClick={() => updateQuantity(pId, item.quantity - 1)}
                            className="px-2 sm:px-2.5 py-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 font-bold text-xs transition-colors cursor-pointer"
                          >
                            −
                          </button>
                          <span className="px-2 sm:px-2.5 py-1 text-xs font-bold text-slate-800 min-w-[24px] text-center">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(pId, item.quantity + 1)}
                            className="px-2 sm:px-2.5 py-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 font-bold text-xs transition-colors cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      {/* Subtotal */}
                      <div className="col-span-2 text-right font-black text-xs sm:text-sm text-slate-900">
                        ${(unitPrice * item.quantity).toFixed(2)}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Actions Bar: Coupon Input & Clear Cart */}
              <div className="p-4 sm:px-6 bg-slate-50/70 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex gap-2 w-full sm:w-auto">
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
                    className="flex-1 sm:w-44 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:border-slate-400 focus:border-sky-600 focus:ring-1 focus:ring-sky-600 text-xs font-semibold text-slate-900 placeholder:text-slate-400 uppercase"
                  />
                  <button
                    type="button"
                    disabled={validatingCoupon || !couponCode.trim()}
                    onClick={handleApplyCoupon}
                    className="px-4 py-2 rounded-lg bg-[#2d1b0e] hover:bg-black text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {validatingCoupon ? <Spin size="small" /> : 'Apply Coupon'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={clearCart}
                  className="text-xs font-bold text-slate-500 hover:text-rose-600 underline transition-colors cursor-pointer self-end sm:self-auto"
                >
                  Clear Shopping Cart
                </button>
              </div>
            </div>

            {/* Unified Contact Information & Delivery Address (Single Seamless Borderless Card) */}
            <div className="bg-white rounded-lg p-5 sm:p-7 shadow-xs space-y-6">
              {/* Step 1: Contact Information */}
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-1">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-sky-600 text-white text-xs font-bold flex items-center justify-center">1</span>
                    <span>Contact Information</span>
                  </h3>
                  <span className="text-xs text-slate-400 font-medium">Order updates sent here</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                      Full Name <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        placeholder="e.g. Dorje Tenzing"
                        value={customer.name}
                        onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white hover:border-slate-400 focus:border-sky-600 focus:ring-1 focus:ring-sky-600 text-sm font-semibold text-slate-900 placeholder:text-slate-500 placeholder:font-normal transition-all shadow-2xs"
                      />
                      <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-3 pointer-events-none" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                      Email Address <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="email"
                        required
                        placeholder="you@example.com"
                        value={customer.email}
                        onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white hover:border-slate-400 focus:border-sky-600 focus:ring-1 focus:ring-sky-600 text-sm font-semibold text-slate-900 placeholder:text-slate-500 placeholder:font-normal transition-all shadow-2xs"
                      />
                      <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-3 pointer-events-none" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                      Phone Number
                    </label>
                    <div className="relative">
                      <input
                        type="tel"
                        placeholder="+977 984-1234567"
                        value={customer.phone}
                        onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white hover:border-slate-400 focus:border-sky-600 focus:ring-1 focus:ring-sky-600 text-sm font-semibold text-slate-900 placeholder:text-slate-500 placeholder:font-normal transition-all shadow-2xs"
                      />
                      <Phone className="w-4 h-4 text-slate-400 absolute right-3.5 top-3 pointer-events-none" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 2: Shipping Destination (Clean Flow, No Underlines or Borders) */}
              <div className="space-y-4 pt-3">
                <div className="flex items-center justify-between pb-1">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-sky-600 text-white text-xs font-bold flex items-center justify-center">2</span>
                    <span>Delivery Address</span>
                  </h3>
                  <span className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg">
                    {cartTotal > 150 ? 'Free Nationwide Delivery' : 'Standard Delivery'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                      Street Address & Landmark <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        placeholder="e.g. Thamel Marg, Ward 26, near Garden of Dreams"
                        value={shipping.street}
                        onChange={(e) => setShipping({ ...shipping, street: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white hover:border-slate-400 focus:border-sky-600 focus:ring-1 focus:ring-sky-600 text-sm font-semibold text-slate-900 placeholder:text-slate-500 placeholder:font-normal transition-all shadow-2xs"
                      />
                      <MapPin className="w-4 h-4 text-slate-400 absolute right-3.5 top-3 pointer-events-none" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                      City <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Kathmandu"
                      value={shipping.city}
                      onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white hover:border-slate-400 focus:border-sky-600 focus:ring-1 focus:ring-sky-600 text-sm font-semibold text-slate-900 placeholder:text-slate-500 placeholder:font-normal transition-all shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                      Province / State
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Bagmati Province"
                      value={shipping.state}
                      onChange={(e) => setShipping({ ...shipping, state: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white hover:border-slate-400 focus:border-sky-600 focus:ring-1 focus:ring-sky-600 text-sm font-semibold text-slate-900 placeholder:text-slate-500 placeholder:font-normal transition-all shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                      Postal Code <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 44600"
                      value={shipping.zipCode}
                      onChange={(e) => setShipping({ ...shipping, zipCode: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white hover:border-slate-400 focus:border-sky-600 focus:ring-1 focus:ring-sky-600 text-sm font-semibold text-slate-900 placeholder:text-slate-500 placeholder:font-normal transition-all shadow-2xs"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Step 3: Payment Method Options (Borderless Card) */}
            <div className="bg-white rounded-lg p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-1">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-sky-600 text-white text-xs font-bold flex items-center justify-center">3</span>
                  <span>Payment Method</span>
                </h3>
                <span className="text-xs text-slate-500 font-medium">All transactions are encrypted</span>
              </div>

              {/* Payment Method Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {/* Card 1: Cash on Delivery */}
                <div
                  onClick={() => setPaymentMethod('cash_on_delivery')}
                  className={`p-4 rounded-lg border-2 cursor-pointer transition-all flex flex-col justify-between min-h-[115px] ${
                    paymentMethod === 'cash_on_delivery'
                      ? 'border-sky-600 bg-sky-50/50 shadow-xs ring-1 ring-sky-600/30'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                      <Banknote className="w-5 h-5 text-emerald-600" />
                    </div>
                    <Radio checked={paymentMethod === 'cash_on_delivery'} />
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 text-sm">Cash on Delivery</div>
                    <div className="text-[11px] text-slate-500 font-medium mt-0.5">Pay at your doorstep</div>
                  </div>
                </div>

                {/* Card 2: Khalti Digital Wallet */}
                <div
                  onClick={() => setPaymentMethod('khalti')}
                  className={`p-4 rounded-lg border-2 cursor-pointer transition-all flex flex-col justify-between min-h-[115px] ${
                    paymentMethod === 'khalti'
                      ? 'border-[#5c2d91] bg-purple-50/50 shadow-xs ring-1 ring-[#5c2d91]/30'
                      : 'border-slate-200 hover:border-purple-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="h-10 px-2.5 rounded-lg bg-purple-50/70 flex items-center justify-center border border-purple-100">
                      <img
                        src="/images/khalti-logo.png"
                        alt="Khalti"
                        className="h-6 w-auto object-contain"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = 'https://dao578ztqooau.cloudfront.net/static/img/logo1.png';
                        }}
                      />
                    </div>
                    <Radio checked={paymentMethod === 'khalti'} />
                  </div>
                  <div>
                    <div className="font-bold text-[#5c2d91] text-sm">Khalti Wallet</div>
                    <div className="text-[11px] text-slate-500 font-medium mt-0.5">Instant digital pay</div>
                  </div>
                </div>

                {/* Card 3: eSewa Mobile Wallet */}
                <div
                  onClick={() => setPaymentMethod('esewa')}
                  className={`p-4 rounded-lg border-2 cursor-pointer transition-all flex flex-col justify-between min-h-[115px] ${
                    paymentMethod === 'esewa'
                      ? 'border-[#60bb46] bg-emerald-50/50 shadow-xs ring-1 ring-[#60bb46]/30'
                      : 'border-slate-200 hover:border-emerald-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="h-10 px-2.5 rounded-lg bg-emerald-50/70 flex items-center justify-center border border-emerald-100">
                      <img
                        src="/images/esewa-logo.png"
                        alt="eSewa"
                        className="h-5 w-auto object-contain"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = 'https://cdn.esewa.com.np/ui/images/logos/esewa_logo.png';
                        }}
                      />
                    </div>
                    <Radio checked={paymentMethod === 'esewa'} />
                  </div>
                  <div>
                    <div className="font-bold text-[#2d6f1a] text-sm">eSewa FastPay</div>
                    <div className="text-[11px] text-slate-500 font-medium mt-0.5">Mobile wallet & MPIN</div>
                  </div>
                </div>
              </div>

              {/* Dynamic Note Based on Selection */}
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs text-slate-600 flex items-center gap-2">
                <span className="w-1.5 h-1.5 bg-sky-500 shrink-0"></span>
                <span>
                  {paymentMethod === 'cash_on_delivery' && 'Inspect items upon arrival and pay cash directly to the courier.'}
                  {paymentMethod === 'khalti' && 'You will be redirected securely to Khalti to complete your payment.'}
                  {paymentMethod === 'esewa' && 'You will be redirected securely to eSewa to authorize your payment.'}
                </span>
              </div>
            </div>

          </div>

          {/* Right Column: Order Summary (Matching Reference Layout) */}
          <div className="lg:col-span-4 sticky top-20 space-y-4">
            <div className="bg-white rounded-lg p-6 shadow-xs border border-slate-100 space-y-4">
              <h3 className="text-base font-bold text-slate-900 pb-3 border-b border-slate-100">
                Order Summary
              </h3>

              <div className="space-y-3 text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>Items</span>
                  <span className="font-bold text-slate-800">{cartCount}</span>
                </div>

                <div className="flex justify-between text-slate-500">
                  <span>Sub Total</span>
                  <span className="font-bold text-slate-900">${cartTotal.toFixed(2)}</span>
                </div>

                <div className="flex justify-between text-slate-500">
                  <span>Shipping</span>
                  <span className="font-bold text-slate-900">
                    {shippingAmount === 0 ? '$0.00' : `$${shippingAmount.toFixed(2)}`}
                  </span>
                </div>

                <div className="flex justify-between text-slate-500">
                  <span>Taxes</span>
                  <span className="font-bold text-slate-900">${tax.toFixed(2)}</span>
                </div>

                {appliedCoupon && (
                  <div className="flex justify-between text-emerald-600 font-bold">
                    <span>Coupon Discount</span>
                    <span className="text-emerald-700">-${appliedCoupon.discountAmount.toFixed(2)}</span>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 flex items-baseline justify-between text-sm">
                  <span className="font-bold text-slate-900">Total</span>
                  <span className="text-xl sm:text-2xl font-black text-slate-950">
                    ${grandTotal.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Action Button: Proceed to Checkout / Confirm Order */}
              <button
                type="submit"
                disabled={submitting}
                className={`w-full py-3.5 px-4 rounded-lg text-white font-bold text-xs sm:text-sm uppercase tracking-wider transition-all shadow-md hover:brightness-105 active:scale-[0.99] disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2 ${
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
                  <>
                    <Lock className="w-4 h-4" />
                    <span>
                      {paymentMethod === 'khalti'
                        ? `Pay with Khalti ($${grandTotal.toFixed(2)})`
                        : paymentMethod === 'esewa'
                        ? `Pay with eSewa ($${grandTotal.toFixed(2)})`
                        : 'Proceed to Checkout'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};

export default CheckoutPage;
