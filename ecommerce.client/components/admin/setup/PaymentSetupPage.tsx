import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CreditCardOutlined,
  DeleteOutlined,
  EditOutlined,
  LoadingOutlined,
  LockOutlined,
  SaveOutlined,
  SyncOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import { Breadcrumb, Switch, Tag, Modal, Tooltip } from 'antd';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { useToast } from '../../../context/ToastContext';
import { AppInput, AppSelect, AppButton, AppTable, TableSkeleton, AppImageUpload } from 'shared-components';

interface PaymentGatewayConfig {
  id: string;
  gateway: string;
  displayName: string;
  icon?: string;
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
  const [togglingGateway, setTogglingGateway] = useState<string | null>(null);
  const [editingGateway, setEditingGateway] = useState<PaymentGatewayConfig | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const loadGateways = async (manual = false) => {
    if (!manual) setLoading(true);
    try {
      const res = await ecommerceService.getPaymentSetup();
      if (res.success && Array.isArray(res.data)) {
        setGateways(res.data.filter((g: PaymentGatewayConfig) => g.gateway !== 'paypal' && g.gateway !== 'stripe'));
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

  const handleImageUpload = async (gateway: string, file: File) => {
    setUploadingImage(true);
    try {
      const res = await ecommerceService.uploadImage(file, 'HimalayaOnlineShop');
      if (res.success && res.data?.url) {
        updateLocal(gateway, { icon: res.data.url });
        showToast('Gateway image uploaded to Cloudinary successfully', 'success');
      } else {
        showToast(res.messages?.[0] || 'Image upload failed', 'error');
      }
    } catch (err: any) {
      showToast(err.response?.data?.messages?.[0] || 'Failed to upload image to Cloudinary', 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleToggleStatus = async (gw: PaymentGatewayConfig, checked: boolean) => {
    setTogglingGateway(gw.gateway);
    updateLocal(gw.gateway, { enabled: checked });
    try {
      const res = await ecommerceService.updatePaymentSetup(gw.gateway, {
        displayName: gw.displayName,
        enabled: checked,
        mode: gw.mode,
      });
      if (res.success && res.data) {
        setGateways((prev) => prev.map((g) => (g.gateway === gw.gateway ? res.data : g)));
        showToast(`${gw.displayName} ${checked ? 'enabled' : 'disabled'}`, 'success');
      } else {
        updateLocal(gw.gateway, { enabled: !checked });
        showToast('Failed to update status', 'error');
      }
    } catch {
      updateLocal(gw.gateway, { enabled: !checked });
      showToast('Error updating status', 'error');
    } finally {
      setTogglingGateway(null);
    }
  };

  const handleSave = async (gw: PaymentGatewayConfig) => {
    setSavingGateway(gw.gateway);
    try {
      const secrets = draftSecrets[gw.gateway] || { clientId: '', secretKey: '' };
      const res = await ecommerceService.updatePaymentSetup(gw.gateway, {
        displayName: gw.displayName,
        icon: gw.icon,
        enabled: gw.enabled,
        mode: gw.mode,
        ...(secrets.clientId.trim() ? { clientId: secrets.clientId.trim() } : {}),
        ...(secrets.secretKey.trim() ? { secretKey: secrets.secretKey.trim() } : {}),
      });

      if (res.success && res.data) {
        setGateways((prev) => prev.map((g) => (g.gateway === gw.gateway ? res.data : g)));
        setDraftSecrets((prev) => ({ ...prev, [gw.gateway]: { clientId: '', secretKey: '' } }));
        showToast(`${gw.displayName} saved (keys encrypted in DB)`, 'success');
        setEditingGateway(null);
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
                <Link to="/portal" className="text-slate-500 hover:text-[#0096C7] transition-colors font-semibold">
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

      <AppTable>
        <thead>
          <tr>
            <th className="py-2.5 px-4 text-center font-medium text-[12px] w-14">SN</th>
            <th className="py-2.5 px-4 text-center font-medium text-[12px] w-16">Icon</th>
            <th className="py-2.5 px-4 font-medium text-[12px]">Name</th>
            <th className="py-2.5 px-4 font-medium text-[12px]">Client ID</th>
            <th className="py-2.5 px-4 font-medium text-[12px]">Token / Secret</th>
            <th className="py-2.5 px-4 font-medium text-[12px]">Status</th>
            <th className="py-2.5 px-4 text-center font-medium text-[12px] w-20">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 font-sans">
          {loading ? (
            <TableSkeleton columns={7} rows={3} hasAvatar={false} />
          ) : gateways.length === 0 ? (
            <tr>
              <td colSpan={7} className="py-12 text-center text-slate-400 text-sm">
                No payment gateways configured.
              </td>
            </tr>
          ) : (
            gateways.map((gw, index) => (
              <tr key={gw.gateway} className="hover:bg-slate-50/70 transition-colors">
                <td className="py-3 px-4 text-center text-xs font-semibold text-slate-500">
                  {index + 1}
                </td>
                <td className="py-3 px-4 text-center">
                  {gw.icon ? (
                    <img
                      src={gw.icon}
                      alt={gw.displayName}
                      className="w-8 h-8 rounded-lg object-contain bg-slate-50 border border-slate-100 mx-auto"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#0096C7] inline-flex items-center justify-center text-sm">
                      <CreditCardOutlined />
                    </div>
                  )}
                </td>
                <td className="py-3 px-4">
                  <div className="font-bold text-xs text-slate-900">{gw.displayName}</div>
                  <div className="text-[10px] font-mono uppercase text-slate-400">{gw.gateway}</div>
                </td>
                <td className="py-3 px-4 text-xs font-mono text-slate-600">
                  {gw.hasClientId ? gw.clientIdMasked || 'XXXX' : 'null'}
                </td>
                <td className="py-3 px-4 text-xs font-mono text-slate-600">
                  {gw.hasSecretKey ? gw.secretKeyMasked || 'XXXX' : 'null'}
                </td>
                <td className="py-3 px-4">
                  <div className="flex items-center gap-2">
                    <Switch
                      size="small"
                      checked={gw.enabled}
                      loading={togglingGateway === gw.gateway}
                      onChange={(checked) => handleToggleStatus(gw, checked)}
                    />
                    <Tag color={gw.enabled ? 'green' : 'default'} className="m-0 text-[10px] font-bold uppercase rounded-full">
                      {gw.enabled ? 'Enabled' : 'Disabled'}
                    </Tag>
                  </div>
                </td>
                <td className="py-3 px-4 text-center">
                  <Tooltip title="Update">
                    <button
                      type="button"
                      onClick={() => setEditingGateway(gw)}
                      className="w-8 h-8 rounded-lg bg-sky-50 hover:bg-[#0096C7] text-[#0096C7] hover:text-white inline-flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <EditOutlined />
                    </button>
                  </Tooltip>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </AppTable>

      <Modal
        title={
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <CreditCardOutlined className="text-[#0096C7]" />
            <span>Update {editingGateway?.displayName}</span>
          </div>
        }
        open={!!editingGateway}
        onCancel={() => setEditingGateway(null)}
        footer={null}
        destroyOnClose
        centered
      >
        {editingGateway && (() => {
          const currentGw = gateways.find((g) => g.gateway === editingGateway.gateway) || editingGateway;
          const isCod = currentGw.gateway === 'cash_on_delivery';
          const secrets = draftSecrets[currentGw.gateway] || { clientId: '', secretKey: '' };
          const isSaving = savingGateway === currentGw.gateway;

          return (
            <div className="space-y-4 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Display Name
                  </label>
                  <AppInput
                    value={currentGw.displayName}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      updateLocal(currentGw.gateway, { displayName: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Environment Mode
                  </label>
                  <AppSelect
                    value={currentGw.mode}
                    onChange={(val) => updateLocal(currentGw.gateway, { mode: (val || 'sandbox') as 'sandbox' | 'live' })}
                    theme="cyan"
                    options={[
                      { value: 'sandbox', label: 'Sandbox / Test' },
                      { value: 'live', label: 'Live / Production' },
                    ]}
                  />
                </div>
              </div>

              <AppImageUpload
                type="single"
                label="Gateway Image / Icon (Cloudinary)"
                value={currentGw.icon || ''}
                onChange={(url) => updateLocal(currentGw.gateway, { icon: url })}
                onUpload={async (file) => {
                  const res = await ecommerceService.uploadImage(file, 'HimalayaOnlineShop');
                  if (res.success && res.data?.url) {
                    showToast('Gateway image uploaded to Cloudinary successfully', 'success');
                    return res.data.url;
                  }
                  showToast(res.messages?.[0] || 'Image upload failed', 'error');
                }}
              />

              {!isCod && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Client ID / Merchant Code
                    </label>
                    <AppInput
                      prefix={<LockOutlined className="text-slate-400" />}
                      placeholder={
                        currentGw.hasClientId ? `Encrypted: ${currentGw.clientIdMasked}` : 'Enter Client ID / Merchant Code'
                      }
                      value={secrets.clientId}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        updateDraftSecret(currentGw.gateway, 'clientId', e.target.value)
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
                        currentGw.hasSecretKey ? `Encrypted: ${currentGw.secretKeyMasked}` : 'Enter Secret Key / Token'
                      }
                      value={secrets.secretKey}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        updateDraftSecret(currentGw.gateway, 'secretKey', e.target.value)
                      }
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  <Switch
                    size="small"
                    checked={currentGw.enabled}
                    onChange={(checked) => updateLocal(currentGw.gateway, { enabled: checked })}
                  />
                  <span className="text-xs font-semibold text-slate-700">
                    {currentGw.enabled ? 'Enabled' : 'Disabled'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingGateway(null)}
                    className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleSave(currentGw)}
                    className="px-4 py-1.5 rounded-lg bg-[#0096C7] hover:bg-[#0083ae] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50 transition-colors"
                  >
                    <SaveOutlined />
                    <span>{isSaving ? 'Saving...' : 'Save'}</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
};

export default PaymentSetupPage;
