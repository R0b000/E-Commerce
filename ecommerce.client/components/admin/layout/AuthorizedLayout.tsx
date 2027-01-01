import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import {
  DashboardOutlined,
  ShoppingOutlined,
  AppstoreOutlined,
  FileTextOutlined,
  TeamOutlined,
  ShopOutlined,
  LogoutOutlined,
  MenuOutlined,
  CloseOutlined,
  UserOutlined,
  FullscreenOutlined,
  FullscreenExitOutlined,
  SafetyCertificateOutlined,
  KeyOutlined,
  SettingOutlined,
  LineChartOutlined,
  RocketOutlined,
  BellOutlined,
  TagOutlined,
  SearchOutlined,
  CheckCircleOutlined,
  InfoCircleOutlined,
  WarningOutlined,
  StarOutlined,
  HistoryOutlined,
  CustomerServiceOutlined,
  LockOutlined,
  ClockCircleOutlined,
  PictureOutlined,
  FolderOutlined,
  BranchesOutlined,
  InboxOutlined,
  CompassOutlined,
  DollarOutlined,
  CalendarOutlined,
  SoundOutlined,
  MailOutlined,
  CarOutlined,
} from '@ant-design/icons';
import { Avatar, Dropdown, MenuProps, Tooltip, Result, Spin, Popover, Switch } from 'antd';
import { io, Socket } from 'socket.io-client';
import { useAuth } from 'auth-client/hooks/useAuth';
import { Role } from 'auth-client/config/appConfig';
import { useToast } from '../../../context/ToastContext';
import { usePermissions } from '../../../context/PermissionContext';
import {
  AppButton,
  DashboardSkeleton,
  DirectoryPageSkeleton,
  MatrixPageSkeleton,
  FormSetupSkeleton,
  ReportPageSkeleton,
  ReviewGridSkeleton,
  OrderTicketGridSkeleton,
  ProgressiveTableSkeleton,
  CalendarPageSkeleton,
} from 'shared-components';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { MenuItem } from '../../../types/ecommerce.types';
import { RoleSwitcherSelect } from './RoleSwitcherSelect';
import { ttsService } from '../../../services/TtsService';

// Helper to map icon names (Ant Design + Material icon names) to Ant Design icons
const renderMenuIcon = (iconName: string) => {
  const normalized = (iconName || '').toLowerCase().replace(/outlined$/, '');
  switch (normalized) {
    case 'dashboard':
    case 'dashboardoutlined':
      return <DashboardOutlined />;
    case 'shopping':
    case 'shoppingoutlined':
    case 'shopping_cart':
    case 'shopping_cart_checkout':
    case 'add_shopping_cart':
      return <ShoppingOutlined />;
    case 'appstore':
    case 'appstoreoutlined':
    case 'table_restaurant':
    case 'grid_view':
    case 'category':
      return <AppstoreOutlined />;
    case 'filetext':
    case 'filetextoutlined':
    case 'menu_book':
    case 'list_alt':
    case 'receipt_long':
    case 'receipt':
    case 'note_add':
    case 'list':
      return <FileTextOutlined />;
    case 'team':
    case 'teamoutlined':
    case 'person':
    case 'group':
    case 'groups':
    case 'badge':
    case 'person_search':
    case 'person_add':
      return <TeamOutlined />;
    case 'safetycertificate':
    case 'safetycertificateoutlined':
    case 'admin_panel_settings':
    case 'shield':
      return <SafetyCertificateOutlined />;
    case 'key':
    case 'keyoutlined':
      return <KeyOutlined />;
    case 'menu':
    case 'menuoutlined':
      return <MenuOutlined />;
    case 'linechart':
    case 'linechartoutlined':
    case 'assessment':
    case 'analytics':
      return <LineChartOutlined />;
    case 'rocket':
    case 'rocketoutlined':
    case 'local_shipping':
      return <RocketOutlined />;
    case 'setting':
    case 'settingoutlined':
    case 'settings':
    case 'tune':
      return <SettingOutlined />;
    case 'store':
    case 'storefront':
    case 'shop':
    case 'shopoutlined':
    case 'restaurant':
    case 'restaurant_menu':
    case 'local_bar':
    case 'business':
    case 'business_center':
    case 'corporate_fare':
      return <ShopOutlined />;
    case 'bell':
    case 'belloutlined':
      return <BellOutlined />;
    case 'tag':
    case 'tagoutlined':
      return <TagOutlined />;
    case 'star':
    case 'staroutlined':
      return <StarOutlined />;
    case 'history':
    case 'historyoutlined':
      return <HistoryOutlined />;
    case 'lock':
    case 'lockoutlined':
      return <LockOutlined />;
    case 'picture':
    case 'pictureoutlined':
    case 'photo_camera':
      return <PictureOutlined />;
    case 'folder':
    case 'folderoutlined':
    case 'inventory_2':
      return <FolderOutlined />;
    case 'branches':
    case 'branchesoutlined':
    case 'account_tree':
      return <BranchesOutlined />;
    case 'inbox':
    case 'inboxoutlined':
    case 'move_to_inbox':
      return <InboxOutlined />;
    case 'compass':
    case 'compassoutlined':
    case 'map':
      return <CompassOutlined />;
    case 'dollar':
    case 'dollaroutlined':
    case 'request_quote':
    case 'account_balance_wallet':
    case 'invoicing':
      return <DollarOutlined />;
    case 'calendar':
    case 'calendaroutlined':
    case 'calendar_month':
    case 'beach_access':
    case 'schedule':
    case 'event_available':
    case 'event_busy':
    case 'edit_calendar':
      return <CalendarOutlined />;
    case 'checkcircle':
    case 'checkcircleoutlined':
    case 'approval':
    case 'fact_check':
    case 'verified':
    case 'task_alt':
      return <CheckCircleOutlined />;
    case 'clockcircle':
    case 'clockcircleoutlined':
    case 'pending_actions':
      return <ClockCircleOutlined />;
    case 'mail':
    case 'mailoutlined':
    case 'email':
    case 'send':
    case 'contact_mail':
    case 'mark_email_read':
      return <MailOutlined />;
    default:
      return <AppstoreOutlined />;
  }
};

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
  type: 'order' | 'stock' | 'user' | 'system';
  read: boolean;
}

export const AuthorizedLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [dynamicMenus, setDynamicMenus] = useState<MenuItem[]>([]);
  const [loadingMenus, setLoadingMenus] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>({});
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [isVoiceMuted, setIsVoiceMuted] = useState(ttsService.muted);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, switchRole, originalRole, formattedExpiry } = useAuth();
  const { showToast } = useToast();
  const { canAccessPage, refreshPermissions, isLoading: permissionsLoading } = usePermissions();
  const lastDeniedPathRef = useRef<string>('');

  // Authentication Middleware Guard:
  // If no auth token in localStorage or context, immediately redirect to /login
  const token = localStorage.getItem('authToken');

  useEffect(() => {
    const currentToken = localStorage.getItem('authToken');
    if (!currentToken) {
      navigate('/login', { replace: true, state: null });
    }
  }, [location.pathname, navigate]);

  // Real-time Socket.IO Notification Listener
  useEffect(() => {
    const socketUrl = window.location.hostname === 'localhost' ? 'http://localhost:5001' : window.location.origin;
    let socket: Socket | null = null;
    try {
      socket = io(socketUrl, {
        transports: ['websocket', 'polling'],
        reconnectionAttempts: 3,
      });

      socket.on('notification:new', (notif: NotificationItem) => {
        setNotifications((prev) => [notif, ...prev]);
        ttsService.speakNotification(notif.title, notif.message);
      });
    } catch {
      // Socket fallback
    }

    return () => {
      if (socket) socket.disconnect();
    };
  }, []);

  // Load user-scoped notifications from database
  useEffect(() => {
    const loadNotifications = async () => {
      try {
        const res = await ecommerceService.getNotifications({ limit: 20 });
        if (!res.success || !Array.isArray(res.data)) return;
        setNotifications(res.data);
      } catch {
        // Ignore if unauthenticated
      }
    };
    loadNotifications();
  }, [user?.id, user?.role]);

  const userRole = (user?.role || '').toLowerCase();
  const isSeller = userRole === 'seller';
  const isCustomer = userRole === 'customer' || userRole === 'user';
  const isSupport = userRole === 'support';
  const isManager = userRole === 'manager';
  const isAdmin = userRole === 'admin';

  // Format today's date like "15 Nov 2026"
  const formattedDate = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  // Fetch dynamic navigation menus from the database (Role & Permission filtered)
  const fetchMenus = async (roleToFetch = userRole) => {
    setLoadingMenus(true);
    try {
      const res = await ecommerceService.getUserMenus(roleToFetch);
      if (res.success && res.data && res.data.menus) {
        const cleanedMenus: MenuItem[] = res.data.menus.map((m: MenuItem) => ({
          ...m,
          subItems: m.subItems?.filter((s) => s.path !== '/portal/territory-hierarchy'),
        }));
        const hasTopHierarchy = cleanedMenus.some(
          (m) => m.path === '/portal/territory-hierarchy' && (!m.subItems || m.subItems.length === 0)
        );
        if (!hasTopHierarchy) {
          cleanedMenus.push({
            _id: 'hierarchy-menu',
            name: 'Hierarchy',
            path: '/portal/territory-hierarchy',
            icon: 'account_tree',
            order: 8,
            roles: ['admin', 'manager'],
            isActive: true,
          });
        }
        setDynamicMenus(cleanedMenus);
      }
    } catch {
      // Fallback
    } finally {
      setLoadingMenus(false);
    }
  };

  useEffect(() => {
    if (token && userRole) {
      fetchMenus(userRole);
    }
  }, [userRole, token]);

  // Auto-expand active parent menu on route change (accordion: collapse others)
  useEffect(() => {
    if (dynamicMenus.length > 0) {
      setExpandedMenus(() => {
        const next: Record<string, boolean> = {};
        dynamicMenus.forEach((m) => {
          const hasActiveSub =
            m.subItems &&
            m.subItems.some(
              (s) => location.pathname === s.path || (s.path !== '/portal' && location.pathname.startsWith(s.path))
            );
          next[m.name] = Boolean(hasActiveSub);
        });
        return next;
      });
    }
  }, [location.pathname, dynamicMenus]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }
  };

  const isActive = (itemPath: string) => {
    if (!itemPath || itemPath === '#') return false;
    if (itemPath === '/portal' || itemPath === '/dashboard') {
      return location.pathname === '/portal' || location.pathname === '/dashboard';
    }
    return location.pathname === itemPath || (itemPath !== '/' && location.pathname.startsWith(itemPath));
  };

  const handleLogout = () => {
    logout();
    localStorage.removeItem('authToken');
    navigate('/login', { replace: true, state: null });
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    ecommerceService.markAllNotificationsRead().catch(() => {});
  };

  const handleNotificationClick = (notif: NotificationItem) => {
    setNotifications((prev) => prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n)));
    if (notif.id && !notif.id.startsWith('notif_')) {
      ecommerceService.markNotificationRead(notif.id).catch(() => {});
    }
    setNotificationsOpen(false);
    if (notif.type === 'order') navigate('/portal/orders');
    else if (notif.type === 'stock') navigate('/portal/inventory');
    else if (notif.type === 'user') navigate('/portal/accounts/clients');
    else navigate('/portal/notifications');
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  // User initials for circle avatar
  const userInitials = user?.firstName
    ? `${user.firstName[0]}${user.lastName ? user.lastName[0] : ''}`.toUpperCase()
    : 'AD';

  const handleRoleSelect = (role: Role, defaultPage: string) => {
    switchRole(role);
    fetchMenus(role);
    refreshPermissions(role);
    navigate(defaultPage);
    showToast(`Switched to ${role.toUpperCase()} perspective. Navigated to: ${defaultPage}`, 'info');
  };

  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(false);

  const handleToggleVoice = () => {
    const next = ttsService.toggleMuted();
    setIsVoiceMuted(next);
    if (!next) {
      ttsService.speakNotification('Voice notifications enabled', 'Amy and Nepali Google voice are active');
    }
  };

  const settingsMenuContent = (
    <div className="w-[270px] p-2 font-['Poppins','Inter',sans-serif]">
      <div className="px-2 py-1.5 border-b border-slate-100 flex items-center gap-2">
        <SettingOutlined className="text-[#0096C7] text-sm" />
        <span className="font-bold text-slate-900 text-xs">Settings</span>
      </div>

      <div className="py-1.5 space-y-1">
        {/* Offline TTS Voice Announcer Toggle (Amy + Nepali Google 2) */}
        <div
          onClick={handleToggleVoice}
          className="flex items-center justify-between gap-3 px-2 py-2 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm shrink-0 transition-colors ${
                isVoiceMuted ? 'bg-slate-100 text-slate-400' : 'bg-sky-50 text-[#0096C7]'
              }`}
            >
              <SoundOutlined />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-800 leading-tight">
                Voice Notifications
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                {isVoiceMuted ? 'Muted' : 'Active: Amy (EN) & Google 2 (NE)'}
              </div>
            </div>
          </div>
          <Switch
            size="small"
            checked={!isVoiceMuted}
            onChange={() => handleToggleVoice()}
            onClick={(_, e) => e.stopPropagation()}
          />
        </div>
      </div>
    </div>
  );

  const accountMenuContent = (
    <div className="w-[260px] p-2 font-['Poppins','Inter',sans-serif]">
      {/* Account Profile Summary */}
      <div className="p-2 border-b border-slate-100 flex items-center gap-2.5">
        <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#0284c7] to-[#f97316] text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0">
          {userInitials}
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-bold text-slate-900 text-xs truncate">
            {user ? `${user.firstName} ${user.lastName}` : 'Super Admin'}
          </div>
          <div className="text-[11px] text-slate-400 font-mono truncate">
            {user?.email || 'admin@store.com'}
          </div>
        </div>
      </div>

      {/* Role Switcher Section INSIDE Account Dropdown */}
      <div className="px-2 py-2 border-b border-slate-100">
        <span className="block text-[11px] font-bold text-[#64748b] leading-tight mb-1 select-none">
          Current role
        </span>
        <RoleSwitcherSelect
          currentRole={userRole}
          allowedRoles={
            user?.roles && user.roles.length > 0
              ? user.roles
              : [originalRole || userRole]
          }
          onRoleSelect={(role, defaultPage) => {
            handleRoleSelect(role, defaultPage);
            setAccountMenuOpen(false);
          }}
          showLabel={false}
        />
      </div>

      {/* Account Navigation Links */}
      <div className="space-y-0.5 py-1 text-xs font-semibold text-slate-700">
        <Link
          to="/portal/profile"
          onClick={() => setAccountMenuOpen(false)}
          className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-slate-50 hover:text-[#0284c7] transition-colors"
        >
          <UserOutlined className="text-slate-400 text-sm" />
          <span>Profile</span>
        </Link>
        <Link
          to="/"
          onClick={() => setAccountMenuOpen(false)}
          className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-slate-50 hover:text-[#0284c7] transition-colors"
        >
          <ShopOutlined className="text-slate-400 text-sm" />
          <span>Public Portal</span>
        </Link>
        <button
          type="button"
          onClick={() => {
            toggleFullscreen();
            setAccountMenuOpen(false);
          }}
          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-slate-50 transition-colors text-left cursor-pointer"
        >
          {isFullscreen ? (
            <FullscreenExitOutlined className="text-slate-400 text-sm" />
          ) : (
            <FullscreenOutlined className="text-slate-400 text-sm" />
          )}
          <span>{isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}</span>
        </button>
      </div>

      {/* Sign Out */}
      <div className="pt-1.5 mt-1 border-t border-slate-100">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-rose-600 hover:bg-rose-50 transition-colors text-xs font-bold cursor-pointer text-left"
        >
          <LogoutOutlined className="text-sm" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  const availableRoles: Array<{
    key: Role;
    label: string;
    description: string;
    badgeColor: string;
    icon: React.ReactNode;
    defaultPage: string;
  }> = [
    {
      key: 'admin',
      label: 'Super Admin',
      description: 'Full database, Main Store & system control',
      badgeColor: '#0284c7',
      icon: <SafetyCertificateOutlined className="text-[#0284c7]" />,
      defaultPage: '/portal/main-store',
    },
    {
      key: 'manager',
      label: 'Store Operations Manager',
      description: 'Main Store Hub, dispatch & inventory',
      badgeColor: '#a855f7',
      icon: <AppstoreOutlined className="text-[#a855f7]" />,
      defaultPage: '/portal/main-store',
    },
    {
      key: 'seller',
      label: 'Marketplace Seller',
      description: 'Seller-wise order status, stock & products',
      badgeColor: '#f97316',
      icon: <ShopOutlined className="text-[#f97316]" />,
      defaultPage: '/portal/seller-orders',
    },
    {
      key: 'pickup_rider',
      label: 'Pickup Rider',
      description: 'Collect ready seller items & drop at Main Store',
      badgeColor: '#06b6d4',
      icon: <CarOutlined className="text-[#06b6d4]" />,
      defaultPage: '/portal/pickup-tasks',
    },
    {
      key: 'delivery_rider',
      label: 'Delivery Rider',
      description: 'Deliver dispatched batches to customers',
      badgeColor: '#6366f1',
      icon: <RocketOutlined className="text-[#6366f1]" />,
      defaultPage: '/portal/bulk-deliveries',
    },
    {
      key: 'support',
      label: 'Support Desk',
      description: 'Order fulfillment & customer care inquiries',
      badgeColor: '#10b981',
      icon: <CustomerServiceOutlined className="text-[#10b981]" />,
      defaultPage: '/portal/main-store',
    },
    {
      key: 'customer',
      label: 'Customer / Buyer',
      description: 'Public catalog, cart & personal purchases',
      badgeColor: '#3b82f6',
      icon: <UserOutlined className="text-[#3b82f6]" />,
      defaultPage: '/portal/my-orders',
    },
  ];

  const handleRoleSwitch = async (newRole: Role) => {
    switchRole(newRole);
    const targetPage = availableRoles.find((r) => r.key === newRole)?.defaultPage || '/portal';
    await fetchMenus(newRole);
    navigate(targetPage);
    showToast(`Switched to ${newRole.toUpperCase()} perspective. Navigated to: ${targetPage}`, 'info');
  };

  const roleSwitcherPopoverContent = (
    <div className="w-[300px] p-1 font-['Poppins','Inter',sans-serif]">
      <div className="pb-2.5 mb-2 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h4 className="text-xs font-bold text-slate-900">Switch Role Perspective</h4>
          <p className="text-[10px] text-slate-400 mt-0.5">
            Navigates to default page & adapts menu permissions
          </p>
        </div>
        {sessionStorage.getItem('testRoleOverride') && (
          <button
            onClick={() => handleRoleSwitch('admin')}
            className="text-[10px] font-bold text-[#0284c7] hover:underline cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>

      <div className="space-y-1.5">
        {availableRoles.map((r) => {
          const isCurrent = userRole === r.key;
          return (
            <div
              key={r.key}
              onClick={() => handleRoleSwitch(r.key)}
              className={`p-2.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between gap-2.5 ${
                isCurrent
                  ? 'bg-blue-50/70 border-[#0284c7] shadow-2xs'
                  : 'bg-white border-slate-100 hover:bg-slate-50 hover:border-slate-200'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-sm shrink-0 border"
                  style={{
                    backgroundColor: `${r.badgeColor}15`,
                    borderColor: `${r.badgeColor}30`,
                    color: r.badgeColor,
                  }}
                >
                  {r.icon}
                </div>
                <div className="truncate">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-xs text-slate-900">{r.label}</span>
                    {isCurrent && (
                      <span className="px-1.5 py-0.2 rounded bg-blue-100 text-[#0284c7] text-[9px] font-extrabold uppercase">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate mt-0.5">
                    Default: <span className="font-mono text-slate-600">{r.defaultPage}</span>
                  </div>
                </div>
              </div>

              {isCurrent ? (
                <CheckCircleOutlined className="text-[#0284c7] text-xs shrink-0" />
              ) : (
                <span className="text-slate-300 text-xs shrink-0">›</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderPageSkeleton = () => {
    const p = location.pathname.toLowerCase();

    if (p === '/portal' || p === '/portal/' || p.startsWith('/portal/dashboard')) {
      return <DashboardSkeleton />;
    }
    if (p.startsWith('/portal/permissions')) {
      return <MatrixPageSkeleton />;
    }
    if (p.startsWith('/portal/main-store')) {
      return <ProgressiveTableSkeleton rows={7} includeHeader={true} />;
    }
    if (p.startsWith('/portal/seller-orders')) {
      return <OrderTicketGridSkeleton count={6} includeHeader={true} />;
    }
    if (p.startsWith('/portal/order-workflow')) {
      return <DirectoryPageSkeleton columns={6} rows={6} hasAvatar={false} hasFilter={true} hasAddButton={false} metricCount={5} />;
    }
    if (p.startsWith('/portal/tasks')) {
      return <CalendarPageSkeleton includeHeader={true} />;
    }
    if (p.startsWith('/portal/pickup-tasks')) {
      return <DirectoryPageSkeleton columns={8} rows={6} hasAvatar={false} hasFilter={true} hasAddButton={false} metricCount={3} />;
    }
    if (p.startsWith('/portal/bulk-deliveries')) {
      return <DirectoryPageSkeleton columns={7} rows={6} hasAvatar={false} hasFilter={true} hasAddButton={false} metricCount={3} />;
    }
    if (p.startsWith('/portal/system-setup')) {
      return <FormSetupSkeleton hasStepper={true} />;
    }
    if (p.startsWith('/portal/profile') || p.startsWith('/portal/seller-profile')) {
      return <FormSetupSkeleton twoColumn={true} />;
    }
    if (p.startsWith('/portal/mail-setup')) {
      return <FormSetupSkeleton />;
    }
    if (p.startsWith('/portal/payment-setup') || p.startsWith('/portal/territory-hierarchy')) {
      return <DirectoryPageSkeleton columns={8} rows={6} hasAvatar={false} hasFilter={true} hasSummaryPanel={true} />;
    }
    if (p.startsWith('/portal/reviews')) {
      return <ReviewGridSkeleton />;
    }
    if (p.startsWith('/portal/reports')) {
      return <ReportPageSkeleton />;
    }
    if (p.startsWith('/portal/menus')) {
      return <DirectoryPageSkeleton columns={8} rows={8} hasAvatar={false} hasFilter={true} hasAddButton={true} metricCount={3} />;
    }
    if (p.startsWith('/portal/products') || p.startsWith('/portal/categories')) {
      return <DirectoryPageSkeleton columns={6} rows={6} hasAvatar={true} hasFilter={true} hasAddButton={true} metricCount={4} />;
    }
    if (
      p.startsWith('/portal/customers') ||
      p.startsWith('/portal/accounts') ||
      p.startsWith('/portal/employees') ||
      p.startsWith('/portal/clients') ||
      p.startsWith('/portal/billing')
    ) {
      return <DirectoryPageSkeleton columns={7} rows={6} hasAvatar={true} hasFilter={true} hasAddButton={false} metricCount={4} />;
    }
    if (p.startsWith('/portal/security')) {
      return <DirectoryPageSkeleton columns={5} rows={5} hasAvatar={false} hasFilter={false} hasAddButton={true} hasTabs={true} metricCount={3} />;
    }
    if (
      p.startsWith('/portal/audit-logs') ||
      p.startsWith('/portal/notifications') ||
      p.startsWith('/portal/my-orders') ||
      p.startsWith('/portal/my-payments') ||
      p.startsWith('/portal/cancelled-orders')
    ) {
      return <DirectoryPageSkeleton columns={6} rows={6} hasAvatar={false} hasFilter={true} hasAddButton={false} metricCount={3} />;
    }
    return <DirectoryPageSkeleton columns={6} rows={6} hasAvatar={false} hasFilter={true} hasAddButton={true} metricCount={4} />;
  };

  // Auth Middleware check: if not logged in, block rendering and show verification skeleton
  if (!token) {
    return (
      <div className="min-h-screen bg-white flex flex-col font-['Poppins','Inter',sans-serif]">
        <div className="h-14 bg-white border-b border-slate-200/80 px-6 flex items-center justify-between">
          <div className="w-32 h-6 bg-slate-200 animate-pulse rounded-lg" />
          <div className="w-48 h-8 bg-slate-200 animate-pulse rounded-full" />
        </div>
        <div className="flex-1 flex">
          <div className="w-64 bg-white border-r border-slate-200/80 p-4 space-y-3 hidden md:block">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-9 bg-slate-100 animate-pulse rounded-xl" />
            ))}
          </div>
          <div className="flex-1 p-6">
            {renderPageSkeleton()}
          </div>
        </div>
      </div>
    );
  }

  // Filter and sort menus by display order & permission
  const filteredMenus = [...dynamicMenus]
    .filter((m) => {
      const q = searchQuery.toLowerCase().trim();
      if (q) {
        const matchName = m.name.toLowerCase().includes(q);
        const matchNepali = (m.menuNameNepali || '').toLowerCase().includes(q);
        const matchPath = (m.path || '').toLowerCase().includes(q);
        const matchSub =
          Array.isArray(m.subItems) &&
          m.subItems.some(
            (s) =>
              s.label.toLowerCase().includes(q) ||
              (s.nameNepali || '').toLowerCase().includes(q) ||
              (s.path || '').toLowerCase().includes(q)
          );
        if (!matchName && !matchNepali && !matchPath && !matchSub) return false;
      }
      // Strictly filter to legitimate E-Commerce platform pages only
      if (m.path && !m.path.startsWith('/portal') && m.path !== '#') {
        return false;
      }

      // Filter subItems to only valid E-Commerce platform paths
      if (Array.isArray(m.subItems)) {
        m.subItems = m.subItems.filter(
          (s) => s.path && (s.path.startsWith('/portal') || s.path === '#')
        );
      }

      // Direct path check if no subItems
      const hasSub = Array.isArray(m.subItems) && m.subItems.length > 0;
      if (!hasSub && m.path && !canAccessPage(m.path)) return false;
      if (hasSub) {
        // If all subItems are inaccessible, hide the parent
        const accessibleSubs = m.subItems!.filter((sub) => canAccessPage(sub.path));
        if (accessibleSubs.length === 0) return false;
      }
      return true;
    })
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  if (isCustomer) {
    if (!filteredMenus.some((m) => m.path === '/portal/my-orders')) {
      filteredMenus.push({
        menuId: 901,
        name: 'My Orders',
        path: '/portal/my-orders',
        icon: 'shopping_bag',
        order: 2,
        isSinglePage: true,
        subItems: [],
      } as any);
    }
    if (!filteredMenus.some((m) => m.path === '/portal/my-payments')) {
      filteredMenus.push({
        menuId: 902,
        name: 'My Payments',
        path: '/portal/my-payments',
        icon: 'payments',
        order: 3,
        isSinglePage: true,
        subItems: [],
      } as any);
    }
    filteredMenus.sort((a, b) => (a.order || 0) - (b.order || 0));
  }

  const firstAllowedRoute = filteredMenus
    .flatMap((m) =>
      Array.isArray(m.subItems) && m.subItems.length > 0
        ? m.subItems.map((s) => s.path)
        : [m.path]
    )
    .find((p) => p && p !== '#' && canAccessPage(p));

  useEffect(() => {
    if (!token || !userRole || permissionsLoading || loadingMenus) return;
    if (canAccessPage(location.pathname)) {
      lastDeniedPathRef.current = '';
      return;
    }
    if (firstAllowedRoute && firstAllowedRoute !== location.pathname) {
      if (lastDeniedPathRef.current !== location.pathname) {
        lastDeniedPathRef.current = location.pathname;
        showToast("You don't have permission to access this page", 'error');
      }
      navigate(firstAllowedRoute, { replace: true });
    }
  }, [
    token,
    userRole,
    permissionsLoading,
    loadingMenus,
    location.pathname,
    firstAllowedRoute,
    canAccessPage,
    navigate,
    showToast,
  ]);

  // Notification Popover Content (Live Socket Stream)
  const notificationContent = (
    <div className="w-[85vw] sm:w-[360px] p-2 font-['Poppins','Inter',sans-serif]">
      <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-900 text-sm">Notifications</span>
          {unreadCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-orange-100 text-[#f97316] font-bold text-[10px]">
              {unreadCount} new
            </span>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="text-[11px] font-semibold text-[#0284c7] hover:underline cursor-pointer"
          >
            Mark all read
          </button>
        )}
      </div>

      <div className="space-y-2 max-h-[320px] overflow-y-auto">
        {notifications.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            No notifications right now
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              onClick={() => handleNotificationClick(n)}
              className={`p-2.5 rounded-xl border transition-colors flex items-start gap-2.5 cursor-pointer hover:border-[#0284c7]/40 ${
                n.read
                  ? 'bg-white border-slate-100 text-slate-600'
                  : 'bg-orange-50/40 border-orange-100 text-slate-900'
              }`}
            >
              <div className="mt-0.5">
                {n.type === 'order' && <ShoppingOutlined className="text-[#f97316] text-sm" />}
                {n.type === 'stock' && <WarningOutlined className="text-amber-500 text-sm" />}
                {n.type === 'user' && <TeamOutlined className="text-[#0284c7] text-sm" />}
                {n.type === 'system' && <InfoCircleOutlined className="text-blue-500 text-sm" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-xs truncate">{n.title}</span>
                  <span className="text-[10px] text-slate-400 shrink-0 ml-1">{n.time}</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{n.message}</p>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="pt-2.5 mt-2 border-t border-slate-100 text-center">
        <Link
          to="/portal/notifications"
          onClick={() => setNotificationsOpen(false)}
          className="text-xs font-semibold text-[#0284c7] hover:underline"
        >
          View all notifications
        </Link>
      </div>
    </div>
  );

  const isFullHeightPage =
    location.pathname.startsWith('/portal/notifications') ||
    location.pathname.startsWith('/portal/profile') ||
    location.pathname.startsWith('/portal/brands') ||
    location.pathname.startsWith('/portal/products') ||
    location.pathname.startsWith('/portal/categories') ||
    location.pathname.startsWith('/portal/inventory') ||
    location.pathname.startsWith('/portal/orders') ||
    location.pathname.startsWith('/portal/main-store') ||
    location.pathname.startsWith('/portal/seller-orders') ||
    location.pathname.startsWith('/portal/order-workflow') ||
    location.pathname.startsWith('/portal/tasks') ||
    location.pathname.startsWith('/portal/pickup-tasks') ||
    location.pathname.startsWith('/portal/bulk-deliveries') ||
    location.pathname.startsWith('/portal/billing') ||
    location.pathname.startsWith('/portal/reviews') ||
    location.pathname.startsWith('/portal/discounts') ||
    location.pathname.startsWith('/portal/banners') ||
    location.pathname.startsWith('/portal/customers') ||
    location.pathname.startsWith('/portal/accounts') ||
    location.pathname.startsWith('/portal/employees') ||
    location.pathname.startsWith('/portal/clients') ||
    location.pathname.startsWith('/portal/audit-logs') ||
    location.pathname.startsWith('/portal/security') ||
    location.pathname.startsWith('/portal/roles') ||
    location.pathname.startsWith('/portal/permissions') ||
    location.pathname.startsWith('/portal/user-roles') ||
    location.pathname.startsWith('/portal/menus') ||
    location.pathname.startsWith('/portal/tag-setup') ||
    location.pathname.startsWith('/portal/territory-hierarchy') ||
    location.pathname.startsWith('/portal/my-orders') ||
    location.pathname.startsWith('/portal/cancelled-orders') ||
    location.pathname.startsWith('/portal/my-payments');

  return (
    <div className="h-screen w-full bg-white text-[#1e293b] flex flex-col font-['Poppins','Inter',sans-serif] antialiased overflow-hidden">
      {/* =========================================================================
          Top Reference Header Bar
          - REMOVED Horizontal nav tabs
          - REMOVED Plus button
          - Clean Left: Hamburger + Logo Brand
          - Right: Search + Date + Socket Notification Bell + User Avatar
         ========================================================================= */}
      <header className="sticky top-0 z-30 shrink-0 bg-white border-b border-slate-200/80 shadow-[0_1px_3px_rgba(0,0,0,0.04)] px-4 h-16 flex items-center justify-between gap-3">
        {/* Left Side: Hamburger Button + Company Logo & Title */}
        <div className="flex items-center gap-3 min-w-0">
          {/* Hamburger / Navigation Menu Button (Borderless) */}
          <button
            onClick={() => setSidebarOpen(true)}
            className="w-10 h-10 shrink-0 rounded-lg hover:bg-slate-100 text-slate-700 flex items-center justify-center text-lg transition-colors cursor-pointer border-0"
            title="Open Sidebar Navigation"
          >
            <MenuOutlined />
          </button>

          {/* Company Brand Logo & Name */}
          <Link
            to="/portal"
            className="flex items-center gap-2.5 text-decoration-none group outline-none border-0 focus:outline-none ring-0"
            title="Himalaya Online Shop"
          >
            <img
              src="/images/logo.png"
              alt="Himalaya Online Shop"
              className="h-9 w-auto max-w-[160px] object-contain group-hover:scale-105 transition-transform"
            />
          </Link>
        </div>

        {/* Center / Right Tools: Search Pill, Date, Socket.IO Notifications, User Avatar */}
        <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
          {/* Search Pill Input */}
          <div className="relative hidden lg:block w-[20vw]">
            <SearchOutlined className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
            <input
              type="text"
              placeholder="Search admin pages..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3.5 py-1.5 rounded-full border border-slate-200 bg-slate-50/60 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:border-[#0284c7] focus:bg-white transition-all"
            />
          </div>

          {/* Today's Date */}
          <span className="hidden sm:inline-block text-xs font-medium text-slate-600 whitespace-nowrap px-1">
            {formattedDate}
          </span>

          {/* Real-time Socket.IO Notification Bell */}
          <Popover
            content={notificationContent}
            trigger="click"
            open={notificationsOpen}
            onOpenChange={setNotificationsOpen}
            placement="bottomRight"
            overlayInnerStyle={{ padding: 0 }}
          >
            <button className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-600 flex items-center justify-center text-sm transition-colors cursor-pointer relative border-0">
              <BellOutlined />
              {unreadCount > 0 && (
                <span className="w-2.5 h-2.5 rounded-full bg-[#f97316] absolute top-1 right-1 ring-2 ring-white animate-pulse" />
              )}
            </button>
          </Popover>

          {/* Settings Menu Popover (includes Offline TTS Voice Announcer Toggle) */}
          <Popover
            content={settingsMenuContent}
            trigger="click"
            open={settingsMenuOpen}
            onOpenChange={setSettingsMenuOpen}
            placement="bottomRight"
            overlayInnerStyle={{ padding: 0 }}
            arrow
          >
            <Tooltip title="Settings">
              <button
                type="button"
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm transition-colors cursor-pointer border-0 ${
                  settingsMenuOpen ? 'text-[#0096C7] bg-sky-50' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <SettingOutlined />
              </button>
            </Tooltip>
          </Popover>

          {/* Circular User Avatar Dropdown Button (Role Switcher inside Account Dropdown) */}
          <Popover
            content={accountMenuContent}
            trigger="click"
            open={accountMenuOpen}
            onOpenChange={setAccountMenuOpen}
            placement="bottomRight"
            overlayInnerStyle={{ padding: 0 }}
            arrow
          >
            <button
              type="button"
              className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#0284c7] to-[#f97316] hover:opacity-90 text-white font-bold text-xs flex items-center justify-center transition-opacity cursor-pointer border-0 shadow-xs"
            >
              {userInitials}
            </button>
          </Popover>
        </div>
      </header>

      {/* =========================================================================
          Slide-out Drawer Sidebar (Orange & Blue Theme Matching Logo)
         ========================================================================= */}
      {/* Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 z-[9990] backdrop-blur-[2px] transition-opacity"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Drawer Container */}
      <aside
        data-drawer="true"
        className={`fixed top-0 bottom-0 left-0 w-[40vw] md:w-[30vw] lg:w-[20vw] min-w-[280px] bg-white z-[10000] shadow-2xl flex flex-col transition-transform duration-300 ease-in-out ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Top Pinned Logo Section */}
        <div className="h-24 px-4 flex items-center justify-between border-b border-slate-100 bg-white relative">
          <Link
            to="/portal"
            className="flex items-center gap-2 group"
            onClick={() => setSidebarOpen(false)}
          >
            <img
              src="/images/logo.png"
              alt="Himalaya Online Shop"
              className="h-10 w-auto object-contain group-hover:scale-105 transition-transform"
            />
          </Link>

          <button
            onClick={() => setSidebarOpen(false)}
            className="w-7 h-7 rounded-full text-slate-400 hover:text-slate-800 hover:bg-slate-100 flex items-center justify-center text-xs transition-colors cursor-pointer"
            title="Close Sidebar"
          >
            <CloseOutlined />
          </button>
        </div>

        {/* Sidebar Nav Items */}
        <nav
          className="flex-1 px-4 py-3 space-y-2 overflow-y-auto no-scrollbar"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {loadingMenus ? (
            <div className="p-3 space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-10 bg-slate-100 animate-pulse rounded-xl" />
              ))}
            </div>
          ) : (
            filteredMenus.map((item) => {
              const hasSub = Array.isArray(item.subItems) && item.subItems.length > 0;
              const isChildActive =
                hasSub &&
                item.subItems!.some(
                  (sub) =>
                    location.pathname === sub.path ||
                    (sub.path !== '/portal' && location.pathname.startsWith(sub.path))
                );
              const active = isActive(item.path) || isChildActive;
              const isOpen = expandedMenus[item.name] ?? isChildActive;

              const handleItemClick = (e: React.MouseEvent) => {
                if (hasSub) {
                  e.preventDefault();
                  setExpandedMenus(() => {
                    const next: Record<string, boolean> = {};
                    dynamicMenus.forEach((m) => {
                      next[m.name] = false;
                    });
                    next[item.name] = !isOpen;
                    return next;
                  });
                } else {
                  setSidebarOpen(false);
                }
              };

              return (
                <div key={item.path || item.name} className="relative group/menuitem">
                  {hasSub ? (
                    <button
                      type="button"
                      onClick={handleItemClick}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border transition-all text-xs font-semibold cursor-pointer text-left group ${
                        isOpen
                          ? 'bg-white text-slate-800 border-amber-400 shadow-xs ring-1 ring-amber-400/20'
                          : active
                          ? 'bg-gradient-to-r from-[#0284c7] to-[#0369a1] text-white border-[#0284c7] shadow-sm'
                          : 'bg-white text-slate-700 border-slate-100/90 hover:border-amber-300 hover:text-amber-600 hover:bg-slate-50 shadow-2xs'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <span
                          className={`text-base shrink-0 ${
                            active && !isOpen
                              ? 'text-white'
                              : 'text-[#0284c7]'
                          }`}
                        >
                          {renderMenuIcon(item.icon)}
                        </span>
                        <span className={`truncate ${active && !isOpen ? 'text-white' : 'text-slate-800'}`}>
                          {item.name}
                        </span>
                      </div>

                      {/* Modern Chevron down/up indicator */}
                      <svg
                        className={`w-3.5 h-3.5 transition-transform duration-200 shrink-0 ml-1.5 ${
                          isOpen
                            ? 'text-[#0284c7] rotate-180'
                            : active
                            ? 'text-white'
                            : 'text-[#ea580c] group-hover:text-[#0284c7]'
                        }`}
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={2.2}
                        stroke="currentColor"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                      </svg>
                    </button>
                  ) : (
                    <Link
                      to={item.path}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border transition-all text-xs font-semibold cursor-pointer shadow-2xs ${
                        active
                          ? 'bg-gradient-to-r from-[#0284c7] to-[#0369a1] text-white border-[#0284c7] shadow-sm border-l-4 border-l-[#f97316]'
                          : 'bg-white text-slate-700 border-slate-100/90 hover:border-amber-300 hover:text-amber-600 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <span
                          className={`text-base shrink-0 ${
                            active
                              ? 'text-white'
                              : 'text-[#0284c7] group-hover/menuitem:text-[#ea580c]'
                          }`}
                        >
                          {renderMenuIcon(item.icon)}
                        </span>
                        <span className={`truncate ${active ? 'text-white' : 'text-slate-800'}`}>
                          {item.name}
                        </span>
                      </div>
                    </Link>
                  )}

                  {/* Inline Collapsible Submenu Accordion */}
                  {hasSub && isOpen && (
                    <div className="mt-1.5 ml-4 pl-4 border-l-2 border-amber-400 space-y-1.5 py-1.5">
                      {/* Direct access to parent route if defined and marked as Single Page */}
                      {item.path &&
                        item.path !== '#' &&
                        item.isSinglePage &&
                        !item.subItems!.some((s) => s.path === item.path) && (
                          <Link
                            to={item.path}
                            onClick={() => setSidebarOpen(false)}
                            className={`flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                              location.pathname === item.path
                                ? 'bg-sky-50 text-[#0284c7] border-l-2 border-l-[#f97316] shadow-2xs font-bold'
                                : 'text-slate-600 hover:text-amber-600 hover:bg-slate-50'
                            }`}
                          >
                            <span className="text-xs text-slate-400 shrink-0">
                              {renderMenuIcon(item.icon)}
                            </span>
                            <span className="truncate">{item.name} Overview</span>
                          </Link>
                        )}
                      {item.subItems!
                        .filter((sub) => isAdmin || userRole === 'admin' || canAccessPage(sub.path))
                        .map((sub) => {
                          const subActive =
                            location.pathname === sub.path ||
                            (sub.path !== '/portal' &&
                              sub.path !== '/dashboard' &&
                              location.pathname.startsWith(sub.path));
                          return (
                            <Link
                              key={sub.path || sub.label}
                              to={sub.path}
                              onClick={() => setSidebarOpen(false)}
                              className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                                subActive
                                  ? 'bg-sky-50 text-[#0284c7] border-l-2 border-l-[#f97316] shadow-2xs font-bold'
                                  : 'text-slate-600 hover:text-amber-600 hover:bg-slate-50'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0 truncate">
                                <span
                                  className={`text-xs shrink-0 ${
                                    subActive ? 'text-[#0284c7]' : 'text-slate-400'
                                  }`}
                                >
                                  {renderMenuIcon(sub.icon || 'FileTextOutlined')}
                                </span>
                                <span className="truncate">{sub.label}</span>
                              </div>
                            </Link>
                          );
                        })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </nav>
      </aside>

      {/* =========================================================================
          Main Content Canvas (Fluid Window Ratio Sizing)
         ========================================================================= */}
      <main
        className={`flex-1 w-full relative bg-white ${
          isFullHeightPage
            ? 'overflow-hidden flex flex-col h-[calc(100vh-4rem)]'
            : 'overflow-y-auto'
        }`}
      >
        <div
          className={`w-full ${
            isFullHeightPage
              ? 'h-full p-2 sm:p-3 flex flex-col overflow-hidden min-h-0'
              : 'p-4'
          }`}
        >
          {permissionsLoading || loadingMenus || !userRole ? (
            <div className="p-2">
              {renderPageSkeleton()}
            </div>
          ) : canAccessPage(location.pathname) ? (
            <Outlet />
          ) : firstAllowedRoute && firstAllowedRoute !== location.pathname ? (
            <div className="p-2">
              {renderPageSkeleton()}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center max-w-lg mx-auto my-12 shadow-xs">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center mx-auto mb-4 text-2xl border border-amber-100">
                <LockOutlined />
              </div>
              <h3 className="text-base sm:text-lg font-bold text-slate-800 mb-2">
                Access Restricted: Insufficient Privileges
              </h3>
              <p className="text-xs text-slate-500 mb-6 leading-relaxed">
                Your current role (<span className="font-semibold text-slate-700 uppercase">{userRole}</span>) does not have authorization to view this module (<code className="bg-slate-100 px-1.5 py-0.5 rounded text-[11px] text-slate-700">{location.pathname}</code>). Contact an administrator to grant access in Role Permissions.
              </p>
              <div className="flex items-center justify-center gap-3">
                <AppButton
                  type="primary"
                  onClick={() => navigate('/portal')}
                  style={{ backgroundColor: '#0096C7' }}
                >
                  Return to Dashboard
                </AppButton>
                <AppButton onClick={() => navigate('/')}>
                  Storefront
                </AppButton>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Page Footer */}
      <footer className="shrink-0 w-full bg-white border-t border-slate-200/80 shadow-[0_-3px_12px_rgba(0,0,0,0.04)] py-2.5 px-4 text-center text-xs text-slate-600 z-20 select-none">
        © 2026 Himalaya Online Shop · <span className="font-semibold text-slate-700">{isSeller ? 'Seller Portal' : isSupport ? 'Support Desk' : isManager ? 'Store Operations' : 'Super Admin'}</span>
      </footer>
    </div>
  );
};

export const AdminLayout = AuthorizedLayout;
export default AuthorizedLayout;
