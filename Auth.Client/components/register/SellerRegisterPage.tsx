import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShopOutlined,
  AuditOutlined,
  CloseOutlined,
  CheckCircleOutlined,
  ArrowRightOutlined,
  ArrowLeftOutlined,
  EyeOutlined,
  EyeInvisibleOutlined,
} from '@ant-design/icons';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../../ecommerce.client/context/ToastContext';
import { AppSelect } from 'shared-components';
import { LocationPickerMap } from '../../../ecommerce.client/components/store/LocationPickerMap';

const DRAFT_COOKIE_NAME = 'seller_reg_draft';
const DRAFT_PWD_SESSION_KEY = 'seller_reg_pwd_tmp';

interface SellerDraft {
  step?: number;
  firstName?: string;
  lastName?: string;
  email?: string;
  vendorName?: string;
  businessLocation?: string;
  businessCoords?: { lat?: number; lng?: number };
  phone?: string;
  taxId?: string;
  businessCategory?: string;
  agreementAccepted?: boolean;
}

function getDraftCookie(): SellerDraft {
  try {
    const match = document.cookie
      .split('; ')
      .find((row) => row.startsWith(`${DRAFT_COOKIE_NAME}=`));
    if (!match) return {};
    const raw = decodeURIComponent(match.split('=').slice(1).join('='));
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}

function saveDraftCookie(draft: SellerDraft) {
  try {
    const encoded = encodeURIComponent(JSON.stringify(draft));
    document.cookie = `${DRAFT_COOKIE_NAME}=${encoded}; path=/; max-age=${7 * 86400}; SameSite=Lax`;
  } catch {
    // Ignore cookie write errors
  }
}

function clearDraftCookie() {
  document.cookie = `${DRAFT_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
  try {
    sessionStorage.removeItem(DRAFT_PWD_SESSION_KEY);
  } catch {
    // ignore
  }
}

export const SellerRegisterPage = () => {
  const { register, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [initialDraft] = useState<SellerDraft>(() => getDraftCookie());

  const [step, setStep] = useState<number>(() =>
    initialDraft.step && initialDraft.step >= 1 && initialDraft.step <= 4 ? initialDraft.step : 1
  );

  const [firstName, setFirstName] = useState(initialDraft.firstName || '');
  const [lastName, setLastName] = useState(initialDraft.lastName || '');
  const [email, setEmail] = useState(initialDraft.email || '');
  const [password, setPassword] = useState(() => {
    try {
      return sessionStorage.getItem(DRAFT_PWD_SESSION_KEY) || '';
    } catch {
      return '';
    }
  });
  const [showPassword, setShowPassword] = useState(false);

  // Seller / Vendor fields
  const [vendorName, setVendorName] = useState(initialDraft.vendorName || '');
  const [businessLocation, setBusinessLocation] = useState(initialDraft.businessLocation || '');
  const [businessCoords, setBusinessCoords] = useState<{ lat?: number; lng?: number }>(
    initialDraft.businessCoords || {}
  );
  const [phone, setPhone] = useState(initialDraft.phone || '');
  const [taxId, setTaxId] = useState(initialDraft.taxId || '');
  const [businessCategory, setBusinessCategory] = useState(
    initialDraft.businessCategory || 'Handicrafts & Woolens'
  );

  // Agreement state
  const [agreementAccepted, setAgreementAccepted] = useState(Boolean(initialDraft.agreementAccepted));
  const [isAgreementModalOpen, setIsAgreementModalOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/portal');
    }
  }, [isAuthenticated, navigate]);

  // Persist step & form draft into cookie until final submission succeeds
  useEffect(() => {
    saveDraftCookie({
      step,
      firstName,
      lastName,
      email,
      vendorName,
      businessLocation,
      businessCoords,
      phone,
      taxId,
      businessCategory,
      agreementAccepted,
    });
  }, [
    step,
    firstName,
    lastName,
    email,
    vendorName,
    businessLocation,
    businessCoords,
    phone,
    taxId,
    businessCategory,
    agreementAccepted,
  ]);

  useEffect(() => {
    try {
      if (password) {
        sessionStorage.setItem(DRAFT_PWD_SESSION_KEY, password);
      } else {
        sessionStorage.removeItem(DRAFT_PWD_SESSION_KEY);
      }
    } catch {
      // ignore
    }
  }, [password]);

  const handleNextStep1 = () => {
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !password.trim()) {
      showToast('Please fill in all required account fields.', 'error');
      return;
    }
    if (password.length < 6) {
      showToast('Password must be at least 6 characters.', 'error');
      return;
    }
    setStep(2);
  };

  const handleNextStep2 = () => {
    if (!vendorName.trim() || !phone.trim() || !taxId.trim()) {
      showToast('Please complete all required store fields.', 'error');
      return;
    }
    setStep(3);
  };

  const handleNextStep3 = () => {
    if (!businessLocation.trim() && !(businessCoords.lat && businessCoords.lng)) {
      showToast('Please pin your business location on the map.', 'error');
      return;
    }
    setStep(4);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!password.trim()) {
      showToast('Please enter your password in Step 1 to complete registration.', 'error');
      setStep(1);
      return;
    }

    if (!agreementAccepted) {
      showToast('You must read and accept the Vendor Marketplace Agreement to continue.', 'error');
      return;
    }

    setIsPending(true);
    try {
      await register({
        email,
        password,
        firstName,
        lastName,
        role: 'seller',
        agreementAccepted: true,
        vendorProfile: {
          vendorName: vendorName || `${firstName} ${lastName} Store`,
          businessLocation,
          phone,
          taxId,
          businessCategory,
        },
      });
      clearDraftCookie();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Seller registration failed', 'error');
    } finally {
      setIsPending(false);
    }
  };

  const steps = [
    { num: 1, label: 'Account Info' },
    { num: 2, label: 'Store Details' },
    { num: 3, label: 'Location' },
    { num: 4, label: 'Confirm' },
  ];

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden w-full bg-white grid grid-cols-1 lg:grid-cols-12 select-none font-sans">
      {/* Left Side: Fixed Full-Height Hero Visual Panel */}
      <div className="hidden lg:flex lg:col-span-6 lg:order-1 lg:h-screen lg:sticky lg:top-0 bg-white border-r border-slate-100 relative">
        <div className="absolute top-6 left-8 z-10">
          <Link to="/" title="Navigate to Storefront Home" className="inline-flex items-center">
            <img
              src="/images/logo.png"
              alt="Himalaya Online Shop Logo"
              className="h-14 w-auto object-contain"
            />
          </Link>
        </div>
        <div className="relative w-full h-full overflow-hidden flex items-center justify-center bg-white p-6">
          <img
            src="/images/seller-shop.png"
            alt="Himalaya Online Shop Storefront"
            className="w-full h-full object-contain"
          />
        </div>
      </div>

      {/* Right Side: Step-Wise Seller Registration Form */}
      <div className="col-span-1 lg:col-span-6 lg:order-2 lg:h-screen lg:overflow-y-auto flex flex-col justify-start lg:justify-center px-6 py-5 sm:px-10 lg:px-16 lg:py-6 bg-white relative">
        <div className="flex items-center justify-between mb-3 lg:mb-0">
          <Link to="/" title="Navigate to Storefront Home" className="inline-flex items-center lg:hidden">
            <img
              src="/images/logo.png"
              alt="Himalaya Online Shop Logo"
              className="h-12 w-auto object-contain"
            />
          </Link>
          <div className="lg:absolute lg:top-6 lg:right-8 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-orange-50 border border-orange-200/80 text-orange-700 text-xs font-semibold">
            <ShopOutlined className="text-orange-600" />
            <span>Seller</span>
          </div>
        </div>

        <div className="w-full space-y-4">
          <div className="text-center space-y-1">
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">
              Seller Sign Up
            </h2>
            <p className="text-[11px] text-slate-500">
              Progress is saved automatically until you confirm the final step
            </p>
          </div>

          {/* Stepper Header */}
          <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2">
            {steps.map((s) => {
              const isActive = step === s.num;
              const isDone = step > s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => {
                    if (s.num < step) setStep(s.num);
                  }}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-semibold transition ${
                    isActive
                      ? 'bg-white text-[#0284c7] border border-sky-200 shadow-xs'
                      : isDone
                      ? 'bg-emerald-50 text-emerald-700 cursor-pointer hover:bg-emerald-100'
                      : 'text-slate-400 cursor-default'
                  }`}
                >
                  {isDone ? (
                    <CheckCircleOutlined className="text-emerald-600" />
                  ) : (
                    <span
                      className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center font-bold ${
                        isActive ? 'bg-[#0284c7] text-white' : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {s.num}
                    </span>
                  )}
                  <span className="truncate">{s.label}</span>
                </button>
              );
            })}
          </div>

          <form className="space-y-4 w-full" onSubmit={handleSubmit}>
            {/* STEP 1: Account Information */}
            {step === 1 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="header-font-size font-bold text-black flex items-center gap-2">
                    <span className="text-[#0284c7] font-bold">1.</span>
                    <span>Account Information</span>
                  </h3>
                  <span className="text-xs text-slate-500 font-medium">Owner login credentials</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="seller-firstName" className="block text-[11px] font-medium uppercase tracking-wider text-black mb-1">
                      First Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="seller-firstName"
                      type="text"
                      placeholder="Karma"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      disabled={isPending}
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white hover:border-slate-400 focus:border-sky-600 focus:ring-1 focus:ring-sky-600 text-xs font-medium text-black placeholder:text-slate-400 placeholder:font-normal transition-all shadow-2xs disabled:opacity-60"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="seller-lastName" className="block text-[11px] font-medium uppercase tracking-wider text-black mb-1">
                      Last Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="seller-lastName"
                      type="text"
                      placeholder="Sherpa"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      disabled={isPending}
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white hover:border-slate-400 focus:border-sky-600 focus:ring-1 focus:ring-sky-600 text-xs font-medium text-black placeholder:text-slate-400 placeholder:font-normal transition-all shadow-2xs disabled:opacity-60"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="seller-email" className="block text-[11px] font-medium uppercase tracking-wider text-black mb-1">
                      Business Email <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="seller-email"
                      type="email"
                      placeholder="vendor@himalayashop.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={isPending}
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white hover:border-slate-400 focus:border-sky-600 focus:ring-1 focus:ring-sky-600 text-xs font-medium text-black placeholder:text-slate-400 placeholder:font-normal transition-all shadow-2xs disabled:opacity-60"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="seller-password" className="block text-[11px] font-medium uppercase tracking-wider text-black mb-1">
                      Password <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="seller-password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={isPending}
                        className="w-full h-9 pl-3 pr-12 rounded-lg border border-slate-300 bg-white hover:border-slate-400 focus:border-sky-600 focus:ring-1 focus:ring-sky-600 text-xs font-medium text-black placeholder:text-slate-400 placeholder:font-normal transition-all shadow-2xs disabled:opacity-60"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        disabled={isPending}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-700 focus:outline-none cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeInvisibleOutlined className="text-sm" />
                        ) : (
                          <EyeOutlined className="text-sm" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={handleNextStep1}
                    className="bg-[#0284c7] hover:bg-[#0369a1] text-white font-semibold py-2 px-5 rounded-xl transition-all flex items-center gap-2 cursor-pointer text-xs shadow-sm"
                  >
                    <span>Next: Store Details</span>
                    <ArrowRightOutlined />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: Vendor & Store Information + Map */}
            {step === 2 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="header-font-size font-bold text-black flex items-center gap-2">
                    <span className="text-[#0284c7] font-bold">2.</span>
                    <span>Vendor &amp; Store Information</span>
                  </h3>
                  <span className="text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg">
                    Store Verification
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-black mb-1">
                      Vendor / Store Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Himalaya Pure Herbs & Teas"
                      value={vendorName}
                      onChange={(e) => setVendorName(e.target.value)}
                      required
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white hover:border-slate-400 focus:border-sky-600 focus:ring-1 focus:ring-sky-600 text-xs font-medium text-black placeholder:text-slate-400 placeholder:font-normal transition-all shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-black mb-1">
                      Business Phone / WhatsApp <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="tel"
                      placeholder="+977 98XXXXXXXX"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white hover:border-slate-400 focus:border-sky-600 focus:ring-1 focus:ring-sky-600 text-xs font-medium text-black placeholder:text-slate-400 placeholder:font-normal transition-all shadow-2xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-black mb-1">
                      PAN / Tax ID <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="PAN-012XXXXXX"
                      value={taxId}
                      onChange={(e) => setTaxId(e.target.value)}
                      required
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white hover:border-slate-400 focus:border-sky-600 focus:ring-1 focus:ring-sky-600 text-xs font-medium text-black placeholder:text-slate-400 placeholder:font-normal transition-all shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-black mb-1">
                      Business Category
                    </label>
                    <AppSelect
                      theme="cyan"
                      showSearch
                      value={businessCategory}
                      onChange={(val) => setBusinessCategory(val || 'Handicrafts & Woolens')}
                      placeholder="Search business category..."
                      options={[
                        { value: 'Handicrafts & Woolens', label: 'Handicrafts & Woolens' },
                        { value: 'Organic Teas & Herbs', label: 'Organic Teas & Herbs' },
                        { value: 'Apparel & Mountain Wear', label: 'Apparel & Mountain Wear' },
                        { value: 'Singing Bowls & Meditation', label: 'Singing Bowls & Meditation' },
                        { value: 'Jewelry & Gemstones', label: 'Jewelry & Gemstones' },
                        { value: 'Electronics & Accessories', label: 'Electronics & Accessories' },
                      ]}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-semibold text-xs hover:bg-slate-50 transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeftOutlined />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNextStep2}
                    className="bg-[#0284c7] hover:bg-[#0369a1] text-white font-semibold py-2 px-5 rounded-xl transition-all flex items-center gap-2 cursor-pointer text-xs shadow-sm"
                  >
                    <span>Next: Business Location</span>
                    <ArrowRightOutlined />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: Pin Business Location on Map */}
            {step === 3 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="header-font-size font-bold text-black flex items-center gap-2">
                    <span className="text-[#0284c7] font-bold">3.</span>
                    <span>Pin Business Location</span>
                  </h3>
                  {businessLocation && (
                    <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg truncate max-w-[55%]">
                      {businessLocation}
                    </span>
                  )}
                </div>

                {/* Interactive Business Location Map Picker */}
                <LocationPickerMap
                  lat={businessCoords.lat}
                  lng={businessCoords.lng}
                  onSelectLocation={({ lat, lng, street, district }) => {
                    setBusinessCoords({ lat, lng });
                    const formatted = [street, district].filter(Boolean).join(', ');
                    setBusinessLocation(formatted || `${lat.toFixed(5)}, ${lng.toFixed(5)}`);
                  }}
                />

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-semibold text-xs hover:bg-slate-50 transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeftOutlined />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNextStep3}
                    className="bg-[#0284c7] hover:bg-[#0369a1] text-white font-semibold py-2 px-5 rounded-xl transition-all flex items-center gap-2 cursor-pointer text-xs shadow-sm"
                  >
                    <span>Next: Review &amp; Confirm</span>
                    <ArrowRightOutlined />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: Final Review & Confirm */}
            {step === 4 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="header-font-size font-bold text-black flex items-center gap-2">
                    <span className="text-[#0284c7] font-bold">4.</span>
                    <span>Review &amp; Confirm</span>
                  </h3>
                  <span className="text-[11px] font-medium text-sky-700 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-lg">
                    Final Step
                  </span>
                </div>

                {/* Summary Card */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Owner Name</span>
                      <span className="font-semibold text-slate-900">{firstName} {lastName}</span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Business Email</span>
                      <span className="font-semibold text-slate-900">{email}</span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Store Name</span>
                      <span className="font-semibold text-slate-900">{vendorName}</span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Phone / WhatsApp</span>
                      <span className="font-semibold text-slate-900">{phone}</span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Business Location</span>
                      <span className="font-semibold text-slate-900">{businessLocation}</span>
                      {businessCoords.lat && businessCoords.lng && (
                        <span className="block font-mono text-[10px] text-slate-500">
                          ({businessCoords.lat.toFixed(5)}, {businessCoords.lng.toFixed(5)})
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 block">PAN / Category</span>
                      <span className="font-semibold text-slate-900">{taxId} · {businessCategory}</span>
                    </div>
                  </div>
                </div>

                {/* Vendor Agreement */}
                <div className="py-1">
                  <div className="flex items-start gap-2.5">
                    <input
                      id="seller-agreement"
                      type="checkbox"
                      checked={agreementAccepted}
                      onChange={(e) => {
                        setAgreementAccepted(e.target.checked);
                      }}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-orange-600 focus:ring-orange-500 cursor-pointer shrink-0"
                    />
                    <label htmlFor="seller-agreement" className="text-xs text-slate-600 leading-relaxed cursor-pointer select-none">
                      I have read and agree to the{' '}
                      <button
                        type="button"
                        onClick={() => setIsAgreementModalOpen(true)}
                        className="font-semibold text-orange-600 hover:text-orange-700 underline focus:outline-none cursor-pointer"
                      >
                        Vendor Marketplace Agreement (v1.0)
                      </button>
                      , Merchant Quality Standards, and 8% Marketplace Commission Schedule.
                    </label>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    disabled={isPending}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-xs hover:bg-slate-50 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <ArrowLeftOutlined />
                    <span>Back</span>
                  </button>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="flex-1 bg-[#0284c7] hover:bg-[#0369a1] text-white font-semibold py-2.5 px-4 rounded-xl focus:outline-none disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm text-xs"
                  >
                    {isPending ? 'Creating Seller Account...' : 'Confirm & Create Seller Account'}
                  </button>
                </div>
              </div>
            )}
          </form>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-500 pt-1">
            <span>
              Already have an account?{' '}
              <Link to="/login" className="font-semibold text-orange-600 hover:underline">
                Sign In
              </Link>
            </span>
            <span className="text-slate-300">|</span>
            <span>
              Looking to shop?{' '}
              <Link to="/register" className="font-semibold text-sky-600 hover:underline">
                Customer Sign Up
              </Link>
            </span>
          </div>
        </div>
      </div>

      {/* Centered Page Footer Signature */}
      <div className="text-center text-slate-400 text-[11px] py-3 lg:py-0 lg:fixed lg:bottom-3 lg:left-1/2 lg:-translate-x-1/2 pointer-events-none z-10">
        &copy; {new Date().getFullYear()} Himalaya Online Shop.
      </div>

      {/* Vendor Agreement Modal */}
      {isAgreementModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl mt-10 overflow-hidden flex flex-col max-h-[85vh]">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-xs font-semibold text-slate-900">
                  Himalaya Online Shop — Vendor Marketplace Agreement
                </h3>
                <p className="text-[11px] text-slate-500">Effective Date: November 15, 2026 · Version 1.0</p>
              </div>
              <button
                type="button"
                onClick={() => setIsAgreementModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <CloseOutlined className="text-sm" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-3.5 text-xs text-slate-600 leading-relaxed font-sans">
              <div className="p-3 bg-orange-50 border border-orange-200 rounded-xl text-orange-950 font-normal flex items-start gap-2">
                <AuditOutlined className="text-orange-600 mt-0.5 shrink-0" />
                <div>
                  <span className="font-semibold">Vendor Obligations:</span> As an authorized merchant on the Himalaya Online Shop, you represent that all goods offered are authentic, legally sourced, and accurately described with verifiable origin.
                </div>
              </div>

              <h4 className="font-semibold text-slate-800 text-xs">1. Store Registration & Approval</h4>
              <p>
                Vendors must provide valid tax documentation (PAN/VAT), government identity, and accurate physical location. The platform reserves the right to verify premises and inventory records prior to releasing order payouts.
              </p>

              <h4 className="font-semibold text-slate-800 text-xs">2. Commission & Settlement Terms</h4>
              <p>
                Himalaya Online Shop charges an 8% platform facilitation commission on delivered orders. Payouts are reconciled and disbursed bi-weekly directly to the registered vendor bank account following the expiration of the 7-day buyer return window.
              </p>

              <h4 className="font-semibold text-slate-800 text-xs">3. Order Fulfillment & Shipping SLAs</h4>
              <p>
                Merchants must confirm order dispatch within 48 hours of purchase. In the event of stock unavailability, merchants must update inventory statuses promptly to avoid order cancellations and penalties.
              </p>

              <h4 className="font-semibold text-slate-800 text-xs">4. Customer Disputes & Refunds</h4>
              <p>
                In the event of defective or counterfeit claims, the vendor bears full liability for return shipping costs and complete buyer refunds. Persistent non-compliance will lead to vendor store termination.
              </p>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <span className="text-[11px] text-slate-400">
                By clicking "I Understand & Accept", you agree to be legally bound by these terms.
              </span>
              <button
                type="button"
                onClick={() => {
                  setAgreementAccepted(true);
                  setIsAgreementModalOpen(false);
                }}
                className="bg-slate-900 text-white font-medium text-xs px-4 py-2 rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
              >
                I Understand &amp; Accept
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SellerRegisterPage;
