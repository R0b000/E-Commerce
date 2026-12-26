import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShopOutlined,
  PhoneOutlined,
  SettingOutlined,
  CheckOutlined,
  ArrowRightOutlined,
  ArrowLeftOutlined,
  SaveOutlined,
  EnvironmentOutlined,
  DeploymentUnitOutlined,
  InboxOutlined,
  BranchesOutlined,
  CheckCircleFilled,
  DollarOutlined,
  SafetyCertificateOutlined,
  MailOutlined,
  GlobalOutlined,
  HomeOutlined,
  TagOutlined,
  PictureOutlined,
  MobileOutlined,
  WhatsAppOutlined,
  CompassOutlined,
  FlagOutlined,
  CarOutlined,
  PercentageOutlined,
  NotificationOutlined,
  CopyrightOutlined,
  FacebookOutlined,
  InstagramOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import { Breadcrumb, Spin, Modal } from 'antd';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { useToast } from '../../../context/ToastContext';
import { AppInput, AppSelect, AppButton, AppImageUpload, AppSkeleton } from 'shared-components';
import { LocationPickerMap } from '../../store/LocationPickerMap';

interface SystemSetupForm {
  companyName: string;
  tagline: string;
  logoUrl: string;
  faviconUrl: string;
  supportEmail: string;
  supportPhone: string;
  alternatePhone: string;
  whatsappNumber: string;
  address: string;
  city: string;
  country: string;
  latitude: number | null;
  longitude: number | null;
  websiteUrl: string;
  fulfillmentMode: 'hub_consolidation' | 'seller_sub_orders';
  currency: string;
  freeShippingThreshold: number;
  taxRate: number;
  panVatNumber: string;
  announcementBanner: string;
  footerCopyright: string;
  facebookUrl: string;
  instagramUrl: string;
  twitterUrl: string;
}

const DEFAULT_FORM: SystemSetupForm = {
  companyName: 'Himalaya Online Shop',
  tagline: 'Authentic Himalayan Crafts & Modern Essentials',
  logoUrl: '/images/logo.png',
  faviconUrl: '/images/logo.png',
  supportEmail: 'support@himalayaonlineshop.com',
  supportPhone: '+977-9800000000',
  alternatePhone: '',
  whatsappNumber: '',
  address: 'Thamel, Kathmandu',
  city: 'Kathmandu',
  country: 'Nepal',
  latitude: null,
  longitude: null,
  websiteUrl: 'https://himalayaonlineshop.com',
  fulfillmentMode: 'hub_consolidation',
  currency: 'USD',
  freeShippingThreshold: 150,
  taxRate: 0,
  panVatNumber: '',
  announcementBanner: 'Himalaya Online Shop: Free Nationwide Delivery on orders over $150',
  footerCopyright: 'Himalaya Online Shop. All rights reserved.',
  facebookUrl: '',
  instagramUrl: '',
  twitterUrl: '',
};

export const SystemSetupPage: React.FC = () => {
  const { showToast } = useToast();
  const [currentStep, setCurrentStep] = useState(0);
  const [form, setForm] = useState<SystemSetupForm>(DEFAULT_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoPublicId, setLogoPublicId] = useState<string>('');

  useEffect(() => {
    const loadSettings = async () => {
      setLoading(true);
      try {
        const res = await ecommerceService.getSystemSetup();
        if (res.success && res.data) {
          setForm((prev) => ({ ...prev, ...res.data }));
        }
      } catch {
        showToast('Failed to load system setup settings', 'error');
      } finally {
        setLoading(false);
      }
    };
    loadSettings();
  }, []);

  const handleLogoUpload = async (file: File): Promise<string | void> => {
    setUploadingLogo(true);
    try {
      const res = await ecommerceService.uploadImage(file, 'HimalayaOnlineShop/Temporary');
      if (res.success && res.data?.url) {
        setForm((prev) => ({ ...prev, logoUrl: res.data.url }));
        setLogoPublicId(res.data.public_id || '');
        showToast('Logo uploaded to Cloudinary staging', 'success');
        return res.data.url;
      }
      showToast('Logo upload failed', 'error');
    } catch {
      showToast('Logo upload failed', 'error');
    } finally {
      setUploadingLogo(false);
    }
  };

  const getStepPayload = (step: number): Partial<SystemSetupForm> => {
    if (step === 0) {
      return {
        companyName: form.companyName.trim(),
        tagline: form.tagline.trim(),
        logoUrl: form.logoUrl.trim(),
        faviconUrl: form.faviconUrl.trim(),
      };
    }
    if (step === 1) {
      return {
        supportEmail: form.supportEmail.trim(),
        supportPhone: form.supportPhone.trim(),
        alternatePhone: form.alternatePhone.trim(),
        whatsappNumber: form.whatsappNumber.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        country: form.country.trim(),
        latitude: form.latitude,
        longitude: form.longitude,
        websiteUrl: form.websiteUrl.trim(),
      };
    }
    return {
      fulfillmentMode: form.fulfillmentMode,
      currency: form.currency,
      freeShippingThreshold: Number(form.freeShippingThreshold) || 0,
      taxRate: Number(form.taxRate) || 0,
      panVatNumber: form.panVatNumber.trim(),
      announcementBanner: form.announcementBanner.trim(),
      footerCopyright: form.footerCopyright.trim(),
      facebookUrl: form.facebookUrl.trim(),
      instagramUrl: form.instagramUrl.trim(),
      twitterUrl: form.twitterUrl.trim(),
    };
  };

  const handleSaveAndNext = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentStep === 0 && !form.companyName.trim()) {
      showToast('Company Name is required', 'error');
      return;
    }
    if (currentStep === 1 && (!form.supportEmail.trim() || !form.supportPhone.trim())) {
      showToast('Support Email and Phone Number are required', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = getStepPayload(currentStep);
      if (
        currentStep === 0 &&
        logoPublicId &&
        (logoPublicId.includes('/Temporary/') || logoPublicId.startsWith('HimalayaOnlineShop/Temporary'))
      ) {
        try {
          const commitRes = await ecommerceService.commitImage(logoPublicId, 'Admin/Branding');
          if (commitRes.success && commitRes.data?.url) {
            payload.logoUrl = commitRes.data.url;
            setForm((prev) => ({ ...prev, logoUrl: commitRes.data.url }));
            setLogoPublicId('');
          }
        } catch {
          // keep staged URL if commit fails
        }
      }
      const res = await ecommerceService.updateSystemSetup(payload);
      if (res.success) {
        if (currentStep < 2) {
          showToast(`Step ${currentStep + 1} saved! Moving to next step.`, 'success');
          setCurrentStep((s) => s + 1);
        } else {
          showToast('All system setup settings saved successfully!', 'success');
        }
      } else {
        showToast('Failed to save settings', 'error');
      }
    } catch (err: any) {
      showToast(err.response?.data?.messages?.[0] || 'Error saving settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSelectFulfillmentMode = (nextMode: 'hub_consolidation' | 'seller_sub_orders') => {
    if (nextMode === form.fulfillmentMode) return;
    const isHub = nextMode === 'hub_consolidation';
    Modal.confirm({
      title: 'Switch Multi-Seller Fulfillment Mode?',
      icon: <ExclamationCircleOutlined className="text-amber-500" />,
      centered: true,
      content: (
        <div className="text-xs text-slate-600 space-y-1.5 pt-1">
          <p>
            You are switching the active fulfillment workflow to{' '}
            <strong className="text-slate-900">
              {isHub ? 'Hub & Nearest-Seller Consolidation' : 'Seller Sub-Orders (Split Shipments)'}
            </strong>
            .
          </p>
          <p>
            {isHub
              ? 'Multi-seller orders will be routed through the consolidation hub using seller-to-buyer distance and delivered as one combined package.'
              : 'Multi-seller carts will automatically split into independent seller sub-orders under one parent order so each seller ships directly.'}
          </p>
        </div>
      ),
      okText: 'Yes, Switch Mode',
      cancelText: 'Cancel',
      onOk: () => {
        setForm((prev) => ({ ...prev, fulfillmentMode: nextMode }));
        showToast('Fulfillment mode switched — click Save Settings to apply.', 'info');
      },
    });
  };

  const steps = [
    {
      title: 'Company & Branding',
      description: 'Name, tagline & logo',
      icon: <ShopOutlined />,
    },
    {
      title: 'Contact & Location',
      description: 'Email, phone & address',
      icon: <PhoneOutlined />,
    },
    {
      title: 'Storefront & Policies',
      description: 'Currency, tax & socials',
      icon: <SettingOutlined />,
    },
  ];

  return (
    <div className="w-full h-full flex flex-col min-h-0 overflow-y-auto font-['Poppins','Inter',sans-serif] space-y-3 pr-1">
      {/* Breadcrumb */}
      <div className="px-2 flex items-center justify-between gap-1.5 text-[11px] leading-none text-slate-500 font-semibold shrink-0">
        <Breadcrumb
          className="text-[11px] leading-none text-slate-500 [&_*]:border-0 font-semibold"
          items={[
            {
              title: (
                <Link to="/portal" className="text-slate-500 hover:text-[#0096C7] transition-colors font-semibold">
                  Admin
                </Link>
              ),
            },
            {
              title: <span className="text-slate-500 font-semibold">Setup</span>,
            },
            {
              title: <span className="text-slate-700 font-semibold">System Setup</span>,
            },
          ]}
        />
      </div>

      {/* Main Step-Wise Card */}
      <div className="flex-1 min-h-0 bg-white rounded-2xl shadow-xs overflow-hidden flex flex-col">
        {/* Header & Stepper */}
        <div className="px-6 py-4 border-b border-slate-100 space-y-4 shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 tracking-tight">System Setup</h2>
            </div>
            <span className="text-[11px] font-bold text-[#0096C7] bg-sky-50 px-3 py-1 rounded-full self-start sm:self-auto">
              Step {currentStep + 1} of {steps.length}
            </span>
          </div>

          <div className="w-full rounded-xl border border-slate-200 px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {steps.map((step, idx) => {
              const isActive = idx === currentStep;
              const isDone = idx < currentStep;
              return (
                <React.Fragment key={step.title}>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(idx)}
                    className="flex items-center gap-3 text-left cursor-pointer shrink-0 group"
                  >
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center text-base transition-colors shrink-0 ${
                        isActive
                          ? 'bg-[#0096C7] text-white shadow-2xs'
                          : isDone
                          ? 'bg-sky-50 text-[#0096C7] border border-sky-200'
                          : 'bg-slate-100 text-slate-400 group-hover:text-slate-600'
                      }`}
                    >
                      {isDone ? <CheckOutlined /> : step.icon}
                    </span>
                    <div className="leading-tight">
                      <div
                        className={`text-xs font-bold transition-colors ${
                          isActive || isDone ? 'text-slate-900' : 'text-slate-500 group-hover:text-slate-700'
                        }`}
                      >
                        {step.title}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{step.description}</div>
                    </div>
                  </button>

                  {idx < steps.length - 1 && (
                    <div
                      className={`hidden sm:block flex-1 h-[1.5px] rounded-full transition-colors ${
                        idx < currentStep ? 'bg-[#0096C7]' : 'bg-slate-200'
                      }`}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Step Form Body */}
        {loading ? (
          <div className="flex-1 p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="space-y-2">
                  <AppSkeleton height="11px" className="w-28" />
                  <AppSkeleton height="38px" className="w-full" rounded="lg" />
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <AppSkeleton height="36px" className="w-28" rounded="lg" />
              <AppSkeleton height="36px" className="w-32 bg-[#0096C7]/20" rounded="lg" />
            </div>
          </div>
        ) : (
          <form onSubmit={handleSaveAndNext} className="flex-1 flex flex-col justify-between p-6 space-y-6">
            {/* Step 1: Company & Branding */}
            {currentStep === 0 && (
              <div className="space-y-5 w-[90vw] max-w-full mx-auto">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase mb-1">
                      <ShopOutlined className="text-[#0096C7] text-base" />
                      Company Name <span className="text-rose-500">*</span>
                    </label>
                    <AppInput
                      placeholder="e.g. Himalaya Online Shop"
                      value={form.companyName}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setForm({ ...form, companyName: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase mb-1">
                      <TagOutlined className="text-[#0096C7] text-base" />
                      Tagline / Slogan
                    </label>
                    <AppInput
                      placeholder="e.g. Authentic Himalayan Crafts"
                      value={form.tagline}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setForm({ ...form, tagline: e.target.value })
                      }
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase mb-1">
                      <PictureOutlined className="text-[#0096C7] text-base" />
                      Favicon URL
                    </label>
                    <AppInput
                      placeholder="/images/logo.png"
                      value={form.faviconUrl}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setForm({ ...form, faviconUrl: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div>
                  <AppImageUpload
                    label="Company Logo (Cloudinary)"
                    value={form.logoUrl}
                    onChange={(url) => setForm((prev) => ({ ...prev, logoUrl: url }))}
                    onUpload={handleLogoUpload}
                    loading={uploadingLogo}
                    fallbackInitial={form.companyName ? form.companyName.charAt(0) : 'H'}
                  />
                </div>
              </div>
            )}

            {/* Step 2: Contact & Location */}
            {currentStep === 1 && (
              <div className="space-y-4 w-[90vw] max-w-full mx-auto">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase mb-1">
                      <MailOutlined className="text-[#0096C7] text-base" />
                      Company Support Email <span className="text-rose-500">*</span>
                    </label>
                    <AppInput
                      type="email"
                      placeholder="support@himalayaonlineshop.com"
                      value={form.supportEmail}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setForm({ ...form, supportEmail: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase mb-1">
                      <PhoneOutlined className="text-[#0096C7] text-base" />
                      Primary Phone Number <span className="text-rose-500">*</span>
                    </label>
                    <AppInput
                      placeholder="+977-9800000000"
                      value={form.supportPhone}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setForm({ ...form, supportPhone: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase mb-1">
                      <MobileOutlined className="text-[#0096C7] text-base" />
                      Alternate Phone
                    </label>
                    <AppInput
                      placeholder="+977-01-4000000"
                      value={form.alternatePhone}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setForm({ ...form, alternatePhone: e.target.value })
                      }
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase mb-1">
                      <WhatsAppOutlined className="text-emerald-600 text-base" />
                      WhatsApp / Viber Number
                    </label>
                    <AppInput
                      placeholder="+977-9800000000"
                      value={form.whatsappNumber}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setForm({ ...form, whatsappNumber: e.target.value })
                      }
                    />
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3 rounded-xl border border-sky-100 bg-sky-50/50 p-3.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase">
                          <EnvironmentOutlined className="text-[#0284c7] text-base" />
                          Shop Location (Map Pin)
                        </label>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Pin your shop on the map or use GPS to auto-fill address, city &amp; country instead of typing manually.
                        </p>
                      </div>
                      {form.latitude != null && form.longitude != null && (
                        <a
                          href={`https://www.google.com/maps?q=${form.latitude},${form.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-semibold text-[#0284c7] hover:underline shrink-0"
                        >
                          View on Google Maps
                        </a>
                      )}
                    </div>

                    <LocationPickerMap
                      lat={form.latitude ?? undefined}
                      lng={form.longitude ?? undefined}
                      cityHint={form.city}
                      title="Click map or drag pin to set exact shop location"
                      pinLabel="Shop Pin (Drag or Click)"
                      buttonLabel={
                        form.latitude != null && form.longitude != null
                          ? 'Change Shop Map Pin'
                          : 'Pin Shop Location on Map'
                      }
                      onSelectLocation={(loc) => {
                        setForm((prev) => ({
                          ...prev,
                          latitude: loc.lat,
                          longitude: loc.lng,
                          address: loc.street || prev.address,
                          city: loc.city || loc.district || prev.city,
                          country: loc.country || prev.country,
                        }));
                        showToast('Shop location pinned & address updated!', 'success');
                      }}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase mb-1">
                      <HomeOutlined className="text-[#0096C7] text-base" />
                      Office / Store Address
                    </label>
                    <AppInput
                      placeholder="e.g. Thamel Marg, Ward 26"
                      value={form.address}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setForm({ ...form, address: e.target.value })
                      }
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase mb-1">
                      <CompassOutlined className="text-[#0096C7] text-base" />
                      City
                    </label>
                    <AppInput
                      placeholder="Kathmandu"
                      value={form.city}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setForm({ ...form, city: e.target.value })
                      }
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase mb-1">
                      <FlagOutlined className="text-[#0096C7] text-base" />
                      Country
                    </label>
                    <AppInput
                      placeholder="Nepal"
                      value={form.country}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setForm({ ...form, country: e.target.value })
                      }
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase mb-1">
                      <GlobalOutlined className="text-[#0096C7] text-base" />
                      Website URL
                    </label>
                    <AppInput
                      placeholder="https://himalayaonlineshop.com"
                      value={form.websiteUrl}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setForm({ ...form, websiteUrl: e.target.value })
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Step 3: Storefront & Policies */}
            {currentStep === 2 && (
              <div className="space-y-5 w-[90vw] max-w-full mx-auto">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase mb-1">
                      <DollarOutlined className="text-[#0096C7] text-base" />
                      Default Currency
                    </label>
                    <AppSelect
                      value={form.currency}
                      onChange={(val) => setForm({ ...form, currency: val || 'USD' })}
                      theme="cyan"
                      options={[
                        { value: 'USD', label: 'USD ($)' },
                        { value: 'NPR', label: 'NPR (Rs.)' },
                        { value: 'EUR', label: 'EUR (€)' },
                      ]}
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase mb-1">
                      <SafetyCertificateOutlined className="text-[#0096C7] text-base" />
                      Company PAN / VAT Number
                    </label>
                    <AppInput
                      placeholder="e.g. PAN-609182734"
                      value={form.panVatNumber}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setForm({ ...form, panVatNumber: e.target.value })
                      }
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase mb-1">
                      <CarOutlined className="text-[#0096C7] text-base" />
                      Free Shipping Threshold
                    </label>
                    <AppInput
                      type="number"
                      value={form.freeShippingThreshold}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setForm({ ...form, freeShippingThreshold: Number(e.target.value) })
                      }
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase mb-1">
                      <PercentageOutlined className="text-[#0096C7] text-base" />
                      Default Tax Rate (%)
                    </label>
                    <AppInput
                      type="number"
                      value={form.taxRate}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setForm({ ...form, taxRate: Number(e.target.value) })
                      }
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase mb-1">
                      <FacebookOutlined className="text-blue-600 text-base" />
                      Facebook URL
                    </label>
                    <AppInput
                      placeholder="https://facebook.com/..."
                      value={form.facebookUrl}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setForm({ ...form, facebookUrl: e.target.value })
                      }
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase mb-1">
                      <InstagramOutlined className="text-pink-600 text-base" />
                      Instagram URL
                    </label>
                    <AppInput
                      placeholder="https://instagram.com/..."
                      value={form.instagramUrl}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setForm({ ...form, instagramUrl: e.target.value })
                      }
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase mb-1">
                      <NotificationOutlined className="text-[#0096C7] text-base" />
                      Top Announcement Banner Text
                    </label>
                    <AppInput
                      placeholder="Himalaya Online Shop: Free Nationwide Delivery on orders over $150"
                      value={form.announcementBanner}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setForm({ ...form, announcementBanner: e.target.value })
                      }
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase mb-1">
                      <CopyrightOutlined className="text-[#0096C7] text-base" />
                      Footer Copyright Text
                    </label>
                    <AppInput
                      placeholder="Himalaya Online Shop. All rights reserved."
                      value={form.footerCopyright}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setForm({ ...form, footerCopyright: e.target.value })
                      }
                    />
                  </div>
                </div>

                {/* Multi-Seller Fulfillment Mode (Only 1 Active at a Time) */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-800 uppercase">
                        <DeploymentUnitOutlined className="text-[#0096C7] text-lg" />
                        Multi-Seller Order Fulfillment Mode
                      </label>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0096C7] bg-sky-50 border border-sky-200/70 px-2.5 py-0.5 rounded-full shrink-0">
                      <CheckCircleFilled className="text-xs" />
                      1 Active Mode
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => handleSelectFulfillmentMode('hub_consolidation')}
                      className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                            form.fulfillmentMode === 'hub_consolidation'
                              ? 'bg-sky-50 text-[#0096C7] border border-sky-200'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          1
                        </span>
                        <span
                          className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 ${
                            form.fulfillmentMode === 'hub_consolidation'
                              ? 'bg-[#0096C7] text-white'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          <InboxOutlined />
                        </span>
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-slate-900">
                              Hub &amp; Nearest-Seller Consolidation
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border border-slate-200 text-slate-600">
                              1 Package
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border border-slate-200 text-slate-600">
                              Distance Routing
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] pt-0.5">
                            <span className="font-semibold text-slate-700">1. Sellers Pack Items</span>
                            <ArrowRightOutlined className="text-[10px] text-slate-400" />
                            <span className="font-semibold text-slate-700">2. Route to Consolidation Hub</span>
                            <ArrowRightOutlined className="text-[10px] text-slate-400" />
                            <span className="font-bold text-[#0096C7]">3. 1 Combined Package to Buyer</span>
                          </div>
                        </div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full shrink-0 transition-all ${
                          form.fulfillmentMode === 'hub_consolidation'
                            ? 'border-[5px] border-[#0096C7] bg-white'
                            : 'border-2 border-slate-300 bg-white'
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectFulfillmentMode('seller_sub_orders')}
                      className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                            form.fulfillmentMode === 'seller_sub_orders'
                              ? 'bg-sky-50 text-[#0096C7] border border-sky-200'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          2
                        </span>
                        <span
                          className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 ${
                            form.fulfillmentMode === 'seller_sub_orders'
                              ? 'bg-[#0096C7] text-white'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          <BranchesOutlined />
                        </span>
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-slate-900">
                              Seller Sub-Orders (Split Shipments)
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border border-slate-200 text-slate-600">
                              Split Orders
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border border-slate-200 text-slate-600">
                              Direct Ship
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] pt-0.5">
                            <span className="font-semibold text-slate-700">1. Single Checkout Cart</span>
                            <ArrowRightOutlined className="text-[10px] text-slate-400" />
                            <span className="font-semibold text-slate-700">2. Split into Sub-Orders (S1, S2)</span>
                            <ArrowRightOutlined className="text-[10px] text-slate-400" />
                            <span className="font-bold text-[#0096C7]">3. Each Seller Ships Directly</span>
                          </div>
                        </div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full shrink-0 transition-all ${
                          form.fulfillmentMode === 'seller_sub_orders'
                            ? 'border-[5px] border-[#0096C7] bg-white'
                            : 'border-2 border-slate-300 bg-white'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Step Footer Controls */}
            <div className={`pt-4 border-t border-slate-100 w-full flex items-center ${currentStep > 0 ? 'justify-between' : 'justify-end'}`}>
              {currentStep > 0 && (
                <AppButton
                  icon={<ArrowLeftOutlined />}
                  onClick={() => setCurrentStep((s) => Math.max(0, s - 1))}
                  disabled={saving}
                >
                  Previous
                </AppButton>
              )}

              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-[#0096C7] hover:bg-[#0083ae] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-xs disabled:opacity-50 transition-colors"
              >
                {saving ? (
                  <span>Saving...</span>
                ) : currentStep < 2 ? (
                  <>
                    <SaveOutlined />
                    <span>Save &amp; Next</span>
                    <ArrowRightOutlined className="text-[11px]" />
                  </>
                ) : (
                  <>
                    <CheckOutlined />
                    <span>Save &amp; Finish</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default SystemSetupPage;
