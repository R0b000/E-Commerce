import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CreditCardOutlined,
  LockOutlined,
  SaveOutlined,
  SyncOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { Breadcrumb, Switch, Tag, Spin } from 'antd';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { useToast } from '../../../context/ToastContext';
import { AppInput, AppSelect, AppButton } from 'shared-components';

interface PaymentGatewayConfig {
  id: string;
  gateway: string;
  displayName: string;
  enabled: boolean;
  mode: 'sandbox' | 'live';
  hasClientId: boolean;
  hasSecretKey: boolean;
  clientIdMasked: string;
  secretKeyMasked: string;
}

export const PaymentSetupPage: React.FC = () => {
  const { showToast } = useToast();
  const [gateways, setGateways] = useState<PaymentGatewayConfig[]>([]);
  const [draftSecrets, setDraftSecrets] = useState<Record<string, { clientId: string; secretKey: string }>>({});
  const [loading, setLoading] = useState(true);
  const [savingGateway, setSavingGateway] = useState<string | null>(null);

  const loadGateways = async (manual = false) => {
    if (!manual) setLoading(true);
    try {
      const res = await ecommerceService.getPaymentSetup();
      if (res.success && Array.isArray(res.data)) {
        setGateways(res.data);
      }
      if (manual) showToast('Payment setup refreshed', 'success');
    } catch {
      showToast('Failed to load payment configurations', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGateways();
  }, []);

  const updateLocal = (gateway: string, patch: Partial<PaymentGatewayConfig>) => {
    setGateways((prev) => prev.map((g) => (g.gateway === gateway ? { ...g, ...patch } : g)));
  };

  const updateDraftSecret = (gateway: string, field: 'clientId' | 'secretKey', value: string) => {
    setDraftSecrets((prev) => ({
      ...prev,
      [gateway]: {
        clientId: prev[gateway]?.clientId || '',
        secretKey: prev[gateway]?.secretKey || '',
        [field]: value,
      },
    }));
  };

  const handleSave = async (gw: PaymentGatewayConfig) => {
    setSavingGateway(gw.gateway);
    try {
      const secrets = draftSecrets[gw.gateway] || { clientId: '', secretKey: '' };
      const res = await ecommerceService.updatePaymentSetup(gw.gateway, {
        displayName: gw.displayName,
        enabled: gw.enabled,
        mode: gw.mode,
        ...(secrets.clientId.trim() ? { clientId: secrets.clientId.trim() } : {}),
        ...(secrets.secretKey.trim() ? { secretKey: secrets.secretKey.trim() } : {}),
      });

      if (res.success && res.data) {
        setGateways((prev) => prev.map((g) => (g.gateway === gw.gateway ? res.data : g)));
        setDraftSecrets((prev) => ({ ...prev, [gw.gateway]: { clientId: '', secretKey: '' } }));
        showToast(`${gw.displayName} saved (keys encrypted in DB)`, 'success');
      } else {
        showToast('Failed to save payment gateway', 'error');
      }
    } catch (err: any) {
      showToast(err.response?.data?.messages?.[0] || 'Error saving payment gateway', 'error');
    } finally {
      setSavingGateway(null);
    }
  };

  return (
    <div className="w-full h-full flex flex-col min-h-0 overflow-y-auto font-['Poppins','Inter',sans-serif] space-y-3 pr-1">
      <div className="px-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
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
              title: <span className="text-slate-700 font-semibold">Payment Setup</span>,
            },
          ]}
        />

        <AppButton size="small" icon={<SyncOutlined />} onClick={() => loadGateways(true)}>
          Refresh
        </AppButton>
      </div>

      {/* Security Notice */}
      <div className="bg-sky-50/70 border border-sky-200/80 rounded-2xl px-4 py-3 flex items-center gap-3 shrink-0">
        <SafetyCertificateOutlined className="text-[#0096C7] text-lg shrink-0" />
        <div className="text-xs text-slate-700">
          <span className="font-bold text-slate-900">AES-256-GCM Encrypted Storage:</span> All Client IDs and Secret
          Tokens are encrypted on the server before being saved to MongoDB and are never returned in plaintext.
        </div>
      </div>

      {loading ? (
        <div className="flex-1 flex items-center justify-center p-12 bg-white rounded-2xl shadow-xs">
          <Spin size="large" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pb-2">
          {gateways.map((gw) => {
            const isCod = gw.gateway === 'cash_on_delivery';
            const secrets = draftSecrets[gw.gateway] || { clientId: '', secretKey: '' };
            const isSaving = savingGateway === gw.gateway;

            return (
              <div
                key={gw.gateway}
                className="bg-white rounded-2xl shadow-xs p-5 flex flex-col justify-between space-y-4 border border-slate-100"
              >
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-sky-50 text-[#0096C7] flex items-center justify-center text-base shrink-0">
                      <CreditCardOutlined />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 truncate">{gw.displayName}</div>
                      <div className="text-[10px] font-mono uppercase text-slate-400">{gw.gateway}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Tag color={gw.enabled ? 'green' : 'default'} className="m-0 text-[10px] font-bold uppercase rounded-full">
                      {gw.enabled ? 'Enabled' : 'Disabled'}
                    </Tag>
                    <Switch
                      size="small"
                      checked={gw.enabled}
                      onChange={(checked) => updateLocal(gw.gateway, { enabled: checked })}
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                        Display Name
                      </label>
                      <AppInput
                        value={gw.displayName}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          updateLocal(gw.gateway, { displayName: e.target.value })
                        }
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                        Environment Mode
                      </label>
                      <AppSelect
                        value={gw.mode}
                        onChange={(val) => updateLocal(gw.gateway, { mode: (val || 'sandbox') as 'sandbox' | 'live' })}
                        theme="cyan"
                        options={[
                          { value: 'sandbox', label: 'Sandbox / Test' },
                          { value: 'live', label: 'Live / Production' },
                        ]}
                      />
                    </div>
                  </div>

                  {!isCod && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                          Client ID / Merchant Code
                        </label>
                        <AppInput
                          prefix={<LockOutlined className="text-slate-400" />}
                          placeholder={
                            gw.hasClientId ? `Encrypted: ${gw.clientIdMasked}` : 'Enter Client ID / Merchant Code'
                          }
                          value={secrets.clientId}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                            updateDraftSecret(gw.gateway, 'clientId', e.target.value)
                          }
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                          Secret Key / Token
                        </label>
                        <AppInput
                          type="password"
                          prefix={<LockOutlined className="text-slate-400" />}
                          placeholder={
                            gw.hasSecretKey ? `Encrypted: ${gw.secretKeyMasked}` : 'Enter Secret Key / Token'
                          }
                          value={secrets.secretKey}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                            updateDraftSecret(gw.gateway, 'secretKey', e.target.value)
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                  <span className="text-[10px] text-slate-400">
                    {!isCod && (gw.hasClientId || gw.hasSecretKey)
                      ? 'Leave key fields blank to keep existing encrypted credentials.'
                      : isCod
                      ? 'No API keys required for Cash on Delivery.'
                      : 'Enter API credentials to enable gateway payments.'}
                  </span>

                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleSave(gw)}
                    className="px-4 py-1.5 rounded-lg bg-[#0096C7] hover:bg-[#0083ae] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50 transition-colors shrink-0"
                  >
                    <SaveOutlined />
                    <span>{isSaving ? 'Saving...' : 'Save'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default PaymentSetupPage;
