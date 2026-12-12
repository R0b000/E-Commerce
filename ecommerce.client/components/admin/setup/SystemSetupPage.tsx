import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShopOutlined,
  PhoneOutlined,
  SettingOutlined,
  CheckOutlined,
  ArrowRightOutlined,
  ArrowLeftOutlined,
  UploadOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import { Breadcrumb, Steps, Spin } from 'antd';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { useToast } from '../../../context/ToastContext';
import { AppInput, AppSelect, AppButton } from 'shared-components';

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
  websiteUrl: string;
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
  websiteUrl: 'https://himalayaonlineshop.com',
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

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const res = await ecommerceService.uploadImage(file, 'HimalayaOnlineShop/Branding');
      if (res.success && res.data?.url) {
        setForm((prev) => ({ ...prev, logoUrl: res.data.url }));
        showToast('Company logo uploaded', 'success');
      } else {
        showToast('Logo upload failed', 'error');
      }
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
        websiteUrl: form.websiteUrl.trim(),
      };
    }
    return {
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
                <Link to="/admin" className="text-slate-500 hover:text-[#0096C7] transition-colors font-semibold">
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
              <p className="text-xs text-slate-500 mt-0.5">
                Configure company branding, contact details, and storefront policies step by step.
              </p>
            </div>
            <span className="text-[11px] font-bold text-[#0096C7] bg-sky-50 px-3 py-1 rounded-full self-start sm:self-auto">
              Step {currentStep + 1} of {steps.length}
            </span>
          </div>

          <div className="max-w-3xl mx-auto w-full">
            <Steps
              current={currentStep}
              onChange={(step) => setCurrentStep(step)}
              size="small"
              items={steps}
            />
          </div>
        </div>

        {/* Step Form Body */}
        {loading ? (
          <div className="flex-1 flex items-center justify-center p-12">
            <Spin size="large" />
          </div>
        ) : (
          <form onSubmit={handleSaveAndNext} className="flex-1 flex flex-col justify-between p-6 space-y-6">
            {/* Step 1: Company & Branding */}
            {currentStep === 0 && (
              <div className="space-y-5 max-w-3xl mx-auto w-full">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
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
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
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
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                  <div className="space-y-2">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase">
                      Company Logo URL
                    </label>
                    <AppInput
                      placeholder="/images/logo.png or https://..."
                      value={form.logoUrl}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setForm({ ...form, logoUrl: e.target.value })
                      }
                    />
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer transition-colors">
                      <UploadOutlined />
                      <span>{uploadingLogo ? 'Uploading...' : 'Upload Logo Image'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        disabled={uploadingLogo}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center gap-4">
                    <div className="w-16 h-16 rounded-xl bg-white border border-slate-200 flex items-center justify-center overflow-hidden p-1.5 shrink-0">
                      <img
                        src={form.logoUrl || '/images/logo.png'}
                        alt="Company Logo Preview"
                        className="max-w-full max-h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {form.companyName || 'Company Name'}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        {form.tagline || 'Live logo & branding preview'}
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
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
            )}

            {/* Step 2: Contact & Location */}
            {currentStep === 1 && (
              <div className="space-y-4 max-w-3xl mx-auto w-full">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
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
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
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
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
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
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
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

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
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
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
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
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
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

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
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
              <div className="space-y-4 max-w-3xl mx-auto w-full">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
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
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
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
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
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
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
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

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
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

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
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

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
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
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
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
                </div>
              </div>
            )}

            {/* Step Footer Controls */}
            <div className="pt-4 border-t border-slate-100 max-w-3xl mx-auto w-full flex items-center justify-between">
              <div>
                {currentStep > 0 && (
                  <AppButton
                    icon={<ArrowLeftOutlined />}
                    onClick={() => setCurrentStep((s) => Math.max(0, s - 1))}
                    disabled={saving}
                  >
                    Previous
                  </AppButton>
                )}
              </div>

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
