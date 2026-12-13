import React, { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BellOutlined,
  CheckOutlined,
  InfoCircleOutlined,
  SearchOutlined,
  ShoppingOutlined,
  SyncOutlined,
  TeamOutlined,
  WarningOutlined,
  LockOutlined,
  LeftOutlined,
  RightOutlined,
  DownOutlined,
} from '@ant-design/icons';
import { Breadcrumb, Tag, Dropdown } from 'antd';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { useToast } from '../../../context/ToastContext';
import { AppTable, AppInput, AppSelect, AppButton, TableSkeleton } from 'shared-components';

interface NotificationRow {
  id: string;
  _id?: string;
  title: string;
  message: string;
  type: 'order' | 'stock' | 'user' | 'security' | 'system';
  link?: string;
  read: boolean;
  time: string;
  createdAt?: string;
}

export const NotificationManagement: React.FC = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const loadNotifications = async (manual = false) => {
    if (!manual) setLoading(true);
    try {
      const res = await ecommerceService.getNotifications();
      if (res.success && Array.isArray(res.data)) {
        setNotifications(res.data);
      }
      if (manual) showToast('Notifications refreshed', 'success');
    } catch {
      showToast('Failed to load notifications', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const handleMarkAllRead = async () => {
    try {
      const res = await ecommerceService.markAllNotificationsRead();
      if (res.success) {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        showToast('All notifications marked as read', 'success');
      }
    } catch {
      showToast('Failed to mark notifications as read', 'error');
    }
  };

  const handleRowClick = async (notif: NotificationRow) => {
    if (!notif.read) {
      setNotifications((prev) => prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n)));
      ecommerceService.markNotificationRead(notif.id).catch(() => {});
    }
    if (notif.link) {
      navigate(notif.link);
    } else if (notif.type === 'order') {
      navigate('/portal/orders');
    } else if (notif.type === 'stock') {
      navigate('/portal/inventory');
    } else if (notif.type === 'user') {
      navigate('/portal/accounts/clients');
    }
  };

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return notifications.filter((n) => {
      const matchesType = typeFilter === 'all' || n.type === typeFilter;
      const matchesQuery =
        !q || n.title.toLowerCase().includes(q) || n.message.toLowerCase().includes(q);
      return matchesType && matchesQuery;
    });
  }, [notifications, searchQuery, typeFilter]);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'order':
        return <ShoppingOutlined className="text-[#f97316]" />;
      case 'stock':
        return <WarningOutlined className="text-amber-500" />;
      case 'user':
        return <TeamOutlined className="text-[#0284c7]" />;
      case 'security':
        return <LockOutlined className="text-purple-600" />;
      default:
        return <InfoCircleOutlined className="text-blue-500" />;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'order':
        return 'orange';
      case 'stock':
        return 'gold';
      case 'user':
        return 'blue';
      case 'security':
        return 'purple';
      default:
        return 'cyan';
    }
  };

  return (
    <div className="w-full h-full flex flex-col min-h-0 overflow-hidden font-['Poppins','Inter',sans-serif] space-y-2.5">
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
              title: <span className="text-slate-700 font-semibold">Notifications</span>,
            },
          ]}
        />
      </div>

      <div className="flex-1 min-h-0 bg-white rounded-t-2xl rounded-b-[2px] shadow-xs overflow-hidden flex flex-col">
        {/* Header & Controls */}
        <div className="px-4 py-3 border-b border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white shrink-0">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-bold text-slate-900 tracking-tight">Notifications</h3>
            {unreadCount > 0 && (
              <Tag color="orange" className="m-0 font-bold text-[10px] rounded-full px-2">
                {unreadCount} Unread
              </Tag>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-full sm:w-[220px]">
              <AppInput
                prefix={<SearchOutlined className="text-slate-400" />}
                placeholder="Search notifications..."
                value={searchQuery}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                allowClear
              />
            </div>

            <div className="w-full sm:w-[150px]">
              <AppSelect
                value={typeFilter}
                onChange={(val) => {
                  setTypeFilter(val || 'all');
                  setCurrentPage(1);
                }}
                theme="cyan"
                options={[
                  { value: 'all', label: 'All Types' },
                  { value: 'order', label: 'Orders' },
                  { value: 'stock', label: 'Low Stock' },
                  { value: 'user', label: 'Accounts' },
                  { value: 'security', label: 'Security' },
                  { value: 'system', label: 'System' },
                ]}
              />
            </div>

            {unreadCount > 0 && (
              <AppButton size="small" icon={<CheckOutlined />} onClick={handleMarkAllRead}>
                Mark all read
              </AppButton>
            )}

            <AppButton size="small" icon={<SyncOutlined />} onClick={() => loadNotifications(true)}>
              Refresh
            </AppButton>
          </div>
        </div>

        {/* Table */}
        <div className="flex-1 min-h-0 overflow-y-auto brand-table-scroll">
          <AppTable>
            <thead>
              <tr>
                <th className="py-2.5 px-6 font-medium text-[12px]">Notification</th>
                <th className="py-2.5 px-4 font-medium text-[12px]">Type</th>
                <th className="py-2.5 px-4 font-medium text-[12px]">Message</th>
                <th className="py-2.5 px-4 font-medium text-[12px]">Time</th>
                <th className="py-2.5 px-6 text-center font-medium text-[12px]">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[11px] font-normal">
              {loading ? (
                <TableSkeleton columns={5} rows={6} hasAvatar={true} />
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400 text-xs">
                    <BellOutlined className="text-2xl text-slate-300 block mx-auto mb-2" />
                    No notifications found for your account.
                  </td>
                </tr>
              ) : (
                paginated.map((n) => (
                  <tr
                    key={n.id}
                    onClick={() => handleRowClick(n)}
                    className={`hover:bg-slate-50/70 transition-colors cursor-pointer ${
                      n.read ? 'bg-white' : 'bg-orange-50/30 font-medium'
                    }`}
                  >
                    <td className="py-3 px-6 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-sm shrink-0">
                          {getTypeIcon(n.type)}
                        </div>
                        <span className="font-bold text-slate-900 text-xs">{n.title}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <Tag color={getTypeColor(n.type)} className="m-0 uppercase font-mono text-[10px]">
                        {n.type}
                      </Tag>
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-[380px] truncate">{n.message}</td>
                    <td className="py-3 px-4 text-slate-400 whitespace-nowrap">{n.time}</td>
                    <td className="py-3 px-6 text-center whitespace-nowrap">
                      <Tag color={n.read ? 'default' : 'orange'} className="m-0 text-[10px] font-bold uppercase rounded-full px-2.5">
                        {n.read ? 'Read' : 'Unread'}
                      </Tag>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </AppTable>
        </div>

        {/* Cyan Footer */}
        <div className="px-6 h-[30px] min-h-[30px] bg-[#0096C7] text-white rounded-b-md flex items-center justify-between text-[11px] shadow-inner select-none shrink-0">
          <div className="flex items-center gap-1.5 leading-none">
            <span className="font-medium text-white/90">Total Notifications:</span>
            <span className="font-bold text-white">{filtered.length} Items</span>
          </div>

          {filtered.length > 0 && (
            <div className="flex items-center gap-2.5 leading-none">
              <div className="flex items-center gap-1.5 text-[10px] text-white/95 font-medium">
                <span>Items:</span>
                <Dropdown
                  menu={{
                    items: [
                      { key: '10', label: <span className="font-semibold text-xs text-slate-800">10 / page</span> },
                      { key: '20', label: <span className="font-semibold text-xs text-slate-800">20 / page</span> },
                      { key: '50', label: <span className="font-semibold text-xs text-slate-800">50 / page</span> },
                    ],
                    selectedKeys: [String(pageSize)],
                    onClick: ({ key }) => {
                      setPageSize(Number(key));
                      setCurrentPage(1);
                    },
                  }}
                  trigger={['click']}
                  placement="topRight"
                >
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 bg-white/20 hover:bg-white/30 border border-white/35 text-white font-bold text-[10px] rounded px-1.5 h-[20px] cursor-pointer"
                  >
                    <span>{pageSize}</span>
                    <DownOutlined className="text-[7px]" />
                  </button>
                </Dropdown>
              </div>
              <span className="text-[10px] text-white/95 font-medium whitespace-nowrap">
                {(currentPage - 1) * pageSize + 1}-{Math.min(currentPage * pageSize, filtered.length)} of {filtered.length}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="!w-5 !h-5 p-0 flex items-center justify-center rounded bg-white/15 hover:bg-white/25 disabled:opacity-30 text-white border border-white/20 cursor-pointer"
                >
                  <LeftOutlined className="text-[8px]" />
                </button>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="!w-5 !h-5 p-0 flex items-center justify-center rounded bg-white/15 hover:bg-white/25 disabled:opacity-30 text-white border border-white/20 cursor-pointer"
                >
                  <RightOutlined className="text-[8px]" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default NotificationManagement;
