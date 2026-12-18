import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircleOutlined,
  LoadingOutlined,
  LockOutlined,
  MailOutlined,
  SaveOutlined,
  StopOutlined,
  SyncOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { Breadcrumb, Tag } from 'antd';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { useToast } from '../../../context/ToastContext';
import { AppInput, AppSelect, AppButton } from 'shared-components';

interface MailSetupConfig {
  id: string;
  host: string;
  port: number;
  secure: boolean;
  from: string;
  enabled: boolean;
  hasUser: boolean;
  hasPass: boolean;
  userMasked: string;
  passMasked: string;
  updatedAt?: string;
}

interface MailFormState {
  host: string;
  port: string;
  secure: '587' | '465';
  from: string;
  user: string;
  pass: string;
}

const EMPTY_FORM: MailFormState = {
  host: '',
  port: '587',
  secure: '587',
  from: '',
  user: '',
  pass: '',
};

export const MailSetupPage: React.FC = () => {
  const { showToast } = useToast();
  const [config, setConfig] = useState<MailSetupConfig | null>(null);
  const [form, setForm] = useState<MailFormState>(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);

  const loadConfig = async (manual = false) => {
    if (!manual) setLoading(true);
    try {
      const res = await ecommerceService.getMailSetup();
      if (res.success && res.data) {
        setConfig(res.data);
        setForm({
          host: res.data.host || '',
          port: String(res.data.port || 587),
          secure: res.data.secure ? '465' : '587',
          from: res.data.from || '',
          user: '',
          pass: '',
        });
      }
      if (manual) showToast('Mail setup refreshed', 'success');
    } catch {
      showToast('Failed to load mail configuration', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const updateForm = (patch: Partial<MailFormState>) => {
    setForm((prev) => ({ ...prev, ...patch }));
  };

  // Manual SMTP upload — server encrypts user / pass with AES-256-GCM before storing
  const handleSave = async () => {
    if (!form.host.trim()) {
      showToast('SMTP host is required', 'error');
      return;
    }
    const parsedPort = parseInt(form.port, 10);
    if (Number.isNaN(parsedPort) || parsedPort <= 0 || parsedPort > 65535) {
      showToast('SMTP port must be a number between 1 and 65535', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, any> = {
        host: form.host.trim(),
        port: parsedPort,
        secure: form.secure === '465',
        from: form.from.trim(),
      };
      // Only send credentials when a new value is typed (existing encrypted values are kept)
      if (form.user.trim()) payload.user = form.user.trim();
      if (form.pass.trim()) payload.pass = form.pass.trim();

      const res = await ecommerceService.updateMailSetup(payload);
      if (res.success && res.data) {
        setConfig(res.data);
        setForm((prev) => ({ ...prev, user: '', pass: '' }));
        showToast(res.messages?.[0] || 'Mail settings saved (credentials encrypted in DB)', 'success');
      } else {
        showToast(res.messages?.[0] || 'Failed to save mail settings', 'error');
      }
    } catch (err: any) {
      showToast(err.response?.data?.messages?.[0] || 'Error saving mail settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Active / Inactive buttons
  const handleToggleStatus = async (enabled: boolean) => {
    if (!config || config.enabled === enabled) return;
    setStatusUpdating(true);
    try {
      const res = await ecommerceService.setMailSetupStatus(enabled);
      if (res.success && res.data) {
        setConfig(res.data);
        showToast(res.messages?.[0] || (enabled ? 'Mail service activated' : 'Mail service deactivated'), 'success');
      } else {
        showToast(res.messages?.[0] || 'Failed to update mail status', 'error');
      }
    } catch (err: any) {
      showToast(err.response?.data?.messages?.[0] || 'Error updating mail status', 'error');
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleVerify = async () => {
    setVerifying(true);
    try {
      const res = await ecommerceService.verifyMailSetup();
      if (res.success) {
        showToast(res.messages?.[0] || 'SMTP connection verified successfully', 'success');
      } else {
        showToast(res.messages?.[0] || 'SMTP connection failed', 'error');
      }
    } catch (err: any) {
      showToast(err.response?.data?.messages?.[0] || 'Error verifying SMTP connection', 'error');
    } finally {
      setVerifying(false);
    }
  };

  if (loading) {
    return (
      <div className="w-full h-full flex items-center justify-center min-h-0">
        <LoadingOutlined className="text-2xl text-[#0096C7]" spin />
      </div>
    );
  }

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
              title: <span className="text-slate-700 font-semibold">Mail Setup</span>,
            },
          ]}
        />

        <AppButton size="small" icon={<SyncOutlined />} onClick={() => loadConfig(true)}>
          Refresh
        </AppButton>
      </div>

      <div className="mx-2 bg-white border border-slate-200 rounded-xl shadow-xs p-4 sm:p-5 space-y-4">
        {/* Header + Active / Inactive status */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0096C7] inline-flex items-center justify-center text-lg">
              <MailOutlined />
            </div>
            <div>
              <div className="font-bold text-sm text-slate-900">SMTP Mail Setup</div>
              <div className="text-[11px] text-slate-400">
                Manually upload SMTP credentials — stored encrypted (AES-256-GCM) in the database
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={statusUpdating || config?.enabled === true}
              onClick={() => handleToggleStatus(true)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                config?.enabled
                  ? 'bg-emerald-500 text-white shadow-xs'
                  : 'border border-slate-200 text-slate-500 hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200'
              } disabled:cursor-not-allowed disabled:opacity-60`}
            >
              <CheckCircleOutlined />
              <span>Active</span>
            </button>
            <button
              type="button"
              disabled={statusUpdating || config?.enabled === false}
              onClick={() => handleToggleStatus(false)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                !config?.enabled
                  ? 'bg-rose-500 text-white shadow-xs'
                  : 'border border-slate-200 text-slate-500 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200'
              } disabled:cursor-not-allowed disabled:opacity-60`}
            >
              <StopOutlined />
              <span>Inactive</span>
            </button>
            <Tag
              color={config?.enabled ? 'green' : 'default'}
              className="m-0 text-[10px] font-bold uppercase rounded-full"
            >
              {config?.enabled ? 'Active' : 'Inactive'}
            </Tag>
          </div>
        </div>

        {/* SMTP form */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
              SMTP Host / Server
            </label>
            <AppInput
              placeholder="e.g. smtp.gmail.com"
              value={form.host}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => updateForm({ host: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
              SMTP Port
            </label>
            <AppInput
              placeholder="e.g. 587"
              value={form.port}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => updateForm({ port: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
              Security (Encryption)
            </label>
            <AppSelect
              value={form.secure}
              onChange={(val) => updateForm({ secure: (val === '465' ? '465' : '587') as '587' | '465' })}
              theme="cyan"
              options={[
                { value: '587', label: '587 — STARTTLS (recommended)' },
                { value: '465', label: '465 — SSL / TLS' },
              ]}
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
              From Address / Sender Name
            </label>
            <AppInput
              placeholder="e.g. Himalaya Online Shop <no-reply@himalayaonlineshop.com>"
              value={form.from}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => updateForm({ from: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
              SMTP User / Client Key
            </label>
            <AppInput
              prefix={<LockOutlined className="text-slate-400" />}
              placeholder={
                config?.hasUser ? `Encrypted: ${config.userMasked || 'XXXXX'}` : 'Enter SMTP username / client key'
              }
              value={form.user}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => updateForm({ user: e.target.value })}
            />
            {config?.hasUser && (
              <div className="text-[10px] text-slate-400 mt-1 font-mono">
                Stored (encrypted): {config.userMasked || 'XXXXX'}
              </div>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
              SMTP Password / Client Secret
            </label>
            <AppInput
              type="password"
              prefix={<LockOutlined className="text-slate-400" />}
              placeholder={
                config?.hasPass ? `Encrypted: ${config.passMasked || 'XXXXX'}` : 'Enter SMTP password / client secret'
              }
              value={form.pass}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => updateForm({ pass: e.target.value })}
            />
            {config?.hasPass && (
              <div className="text-[10px] text-slate-400 mt-1 font-mono">
                Stored (encrypted): {config.passMasked || 'XXXXX'}
              </div>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-slate-100">
          <div className="text-[10px] text-slate-400">
            Credentials are never exposed in plain text — only the first characters are shown,
            the rest is masked as XXXXX.
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={verifying}
              onClick={handleVerify}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
            >
              {verifying ? <LoadingOutlined spin /> : <ThunderboltOutlined />}
              <span>{verifying ? 'Verifying...' : 'Verify Connection'}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="px-4 py-1.5 rounded-lg bg-[#0096C7] hover:bg-[#0083ae] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50 transition-colors"
            >
              {saving ? <LoadingOutlined spin /> : <SaveOutlined />}
              <span>{saving ? 'Saving...' : 'Save Mail Setup'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MailSetupPage;