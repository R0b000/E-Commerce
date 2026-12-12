import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  TeamOutlined,
  SearchOutlined,
  SyncOutlined,
  SafetyCertificateOutlined,
  ShopOutlined,
  UserOutlined,
  KeyOutlined,
  CheckCircleOutlined,
  InfoCircleOutlined,
  LockOutlined,
  EditOutlined,
  CrownOutlined,
  ArrowRightOutlined,
  CheckOutlined,
  LeftOutlined,
  RightOutlined,
  DownOutlined,
} from '@ant-design/icons';
import { Breadcrumb, Tag, Tooltip, Modal, Radio, Spin, Dropdown } from 'antd';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { Customer, RoleItem } from '../../../types/ecommerce.types';
import { useToast } from '../../../context/ToastContext';
import {
  AppTable,
  AppButton,
  AppInput,
  AppSelect,
  TableSkeleton,
} from 'shared-components';

export const UserRoleManagement: React.FC = () => {
  const { showToast } = useToast();

  const [users, setUsers] = useState<Customer[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>('all');

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modal State for granting role access
  const [targetUser, setTargetUser] = useState<Customer | null>(null);
  const [selectedNewRole, setSelectedNewRole] = useState<string>('');
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalSaving, setModalSaving] = useState(false);

  const loadData = async (isManual = false) => {
    if (!isManual) setLoading(true);
    try {
      const [usersRes, rolesRes] = await Promise.all([
        ecommerceService.getCustomers(),
        ecommerceService.getRoles(),
      ]);

      if (usersRes.success && Array.isArray(usersRes.data)) {
        setUsers(usersRes.data);
      }
      if (rolesRes.success && Array.isArray(rolesRes.data)) {
        setRoles(rolesRes.data);
      }
      if (isManual) {
        showToast('User accounts and role policies refreshed', 'success');
      }
    } catch {
      showToast('Failed to load user role data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Handle direct role update
  const handleRoleChange = async (userId: string, userName: string, newRole: string) => {
    setUpdatingUserId(userId);
    try {
      const res = await ecommerceService.updateUserRole(userId, newRole);
      if (res.success) {
        showToast(`Role access for ${userName} updated to ${newRole.toUpperCase()} successfully!`, 'success');
        setUsers((prev) =>
          prev.map((u) => {
            const uid = u._id || u.id;
            return uid === userId ? { ...u, role: newRole } : u;
          })
        );
      } else {
        showToast(res.messages?.[0] || 'Failed to update user role', 'error');
      }
    } catch (err: any) {
      showToast(err.response?.data?.messages?.[0] || 'Network error updating user role', 'error');
    } finally {
      setUpdatingUserId(null);
    }
  };

  // Open Role Access Modal for a specific user
  const openRoleModal = (user: Customer) => {
    setTargetUser(user);
    const currentRoles =
      Array.isArray(user.roles) && user.roles.length > 0
        ? user.roles.map((r) => r.toLowerCase())
        : [(user.role || 'customer').toLowerCase()];
    setSelectedRoles(currentRoles);
    setSelectedNewRole((user.role || currentRoles[0] || 'customer').toLowerCase());
    setIsModalOpen(true);
  };

  const toggleRoleSelection = (roleVal: string) => {
    setSelectedRoles((prev) => {
      if (prev.includes(roleVal)) {
        if (prev.length <= 1) {
          showToast('User must have at least one assigned role', 'error');
          return prev;
        }
        const next = prev.filter((r) => r !== roleVal);
        if (selectedNewRole === roleVal) {
          setSelectedNewRole(next[0]);
        }
        return next;
      }
      return [...prev, roleVal];
    });
  };

  const handleModalSave = async () => {
    if (!targetUser || selectedRoles.length === 0) return;
    const uid = targetUser._id || targetUser.id || '';
    const fullName = `${targetUser.firstName || ''} ${targetUser.lastName || ''}`.trim() || 'User';
    const primaryRole = selectedRoles.includes(selectedNewRole) ? selectedNewRole : selectedRoles[0];

    setModalSaving(true);
    try {
      const res = await ecommerceService.updateUserRole(uid, primaryRole, selectedRoles);
      if (res.success) {
        showToast(`Updated roles for ${fullName} (${selectedRoles.join(', ').toUpperCase()})!`, 'success');
        setUsers((prev) =>
          prev.map((u) => {
            const currentId = u._id || u.id;
            return currentId === uid ? { ...u, role: primaryRole, roles: selectedRoles } : u;
          })
        );
        setIsModalOpen(false);
      } else {
        showToast(res.messages?.[0] || 'Failed to update role access', 'error');
      }
    } catch (err: any) {
      showToast(err.response?.data?.messages?.[0] || 'Error granting role access', 'error');
    } finally {
      setModalSaving(false);
    }
  };

  // KPI Metrics
  const totalUsers = users.length;
  const customerCount = users.filter((u) => {
    const r = (u.role || '').toLowerCase();
    return r === 'customer' || r === 'user';
  }).length;
  const sellerCount = users.filter((u) => (u.role || '').toLowerCase() === 'seller').length;
  const customOrStaffCount = users.filter((u) => {
    const r = (u.role || '').toLowerCase();
    return r !== 'customer' && r !== 'user' && r !== 'seller';
  }).length;

  // Filtered list
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const q = searchQuery.toLowerCase().trim();
      const name = `${u.firstName || ''} ${u.lastName || ''}`.toLowerCase();
      const email = (u.email || '').toLowerCase();
      const role = (u.role || '').toLowerCase();

      const matchesSearch = !q || name.includes(q) || email.includes(q) || role.includes(q);
      const matchesRole =
        selectedRoleFilter === 'all' ||
        (selectedRoleFilter === 'customer' && (role === 'customer' || role === 'user')) ||
        role === selectedRoleFilter.toLowerCase();

      return matchesSearch && matchesRole;
    });
  }, [users, searchQuery, selectedRoleFilter]);

  // Combined role options for assignment
  const roleOptions = useMemo(() => {
    const baseRoles = [
      { value: 'customer', label: 'Customer (Storefront Buyer)' },
      { value: 'seller', label: 'Seller (Merchant Vendor)' },
      { value: 'admin', label: 'Administrator (Full Access)' },
      { value: 'manager', label: 'Manager (Operations)' },
      { value: 'support', label: 'Support Agent (Care Team)' },
    ];

    const customRoles = roles
      .filter((r) => !['customer', 'seller', 'admin', 'manager', 'support', 'user'].includes(r.name.toLowerCase()))
      .map((r) => ({
        value: r.name.toLowerCase(),
        label: `${r.label || r.name} (Custom Role)`,
      }));

    return [...baseRoles, ...customRoles];
  }, [roles]);

  // Color helper for roles
  const getRoleTagColor = (role: string) => {
    const r = (role || '').toLowerCase();
    switch (r) {
      case 'admin':
        return 'purple';
      case 'seller':
        return 'orange';
      case 'customer':
      case 'user':
        return 'blue';
      case 'manager':
        return 'cyan';
      case 'support':
        return 'gold';
      default:
        return 'geekblue';
    }
  };

  // Helper description of what each role does
  const getRoleDescription = (role: string) => {
    switch (role.toLowerCase()) {
      case 'customer':
        return 'Default role for regular shoppers. Can browse storefront, place orders, write reviews, and manage personal address & passkeys.';
      case 'seller':
        return 'Default role for merchants. Access to vendor portal, product inventory, sales catalog, store orders, and seller profile.';
      case 'manager':
        return 'Staff manager. Access to products, categories, orders, inventory restocking, and operational analytics.';
      case 'support':
        return 'Customer care specialist. Access to order fulfillment tracking, reviews, customer lookup, and ticket resolution.';
      case 'admin':
        return 'Executive Super Administrator with unrestricted root access to RBAC, database menus, security, billing, and system controls.';
      default:
        return 'Custom administrative role configured with bespoke permissions in the Permissions Matrix.';
    }
  };

  const roleFilterOptions = useMemo(() => {
    const base = [
      { value: 'all', label: `All Roles (${totalUsers})` },
      { value: 'customer', label: `Customers (${customerCount})` },
      { value: 'seller', label: `Sellers (${sellerCount})` },
      { value: 'admin', label: 'Administrators' },
      { value: 'manager', label: 'Managers' },
      { value: 'support', label: 'Support Agents' },
    ];
    const custom = roles
      .filter((r) => !['customer', 'seller', 'admin', 'manager', 'support', 'user'].includes(r.name.toLowerCase()))
      .map((r) => ({
        value: r.name.toLowerCase(),
        label: `Custom: ${r.label || r.name}`,
      }));
    return [...base, ...custom];
  }, [roles, totalUsers, customerCount, sellerCount]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const paginatedUsers = filteredUsers.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="w-full h-full flex flex-col min-h-0 overflow-hidden font-['Poppins','Inter',sans-serif] space-y-2.5">
      {/* Top Bar: Breadcrumb Navigation */}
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
              title: (
                <Link to="/admin/roles" className="text-slate-500 hover:text-[#0096C7] transition-colors font-semibold">
                  Designation Setup
                </Link>
              ),
            },
            {
              title: <span className="text-slate-700 font-semibold">User Role Management</span>,
            },
          ]}
        />

        <Link
          to="/admin/permissions"
          className="text-[11px] text-[#0096C7] hover:underline font-semibold flex items-center gap-1"
        >
          <SafetyCertificateOutlined />
          <span>Role Permission Matrix</span>
        </Link>
      </div>

      {/* Main Two-Column Split (matches RoleManagement layout) */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row items-stretch gap-3 sm:gap-4 overflow-hidden">
        {/* Left Column: Users Table Canvas */}
        <div className="flex-1 min-w-0 h-full bg-white rounded-t-2xl rounded-b-[2px] shadow-xs overflow-hidden flex flex-col">
          {/* Table Top Controls & Integrated Header */}
          <div className="pl-4 pr-4 py-3 border-b border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white relative z-20 rounded-t-2xl shrink-0">
            <div className="flex flex-col min-w-0">
              <h3 className="text-base font-bold text-slate-900 tracking-tight">
                User Role Management
              </h3>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="w-full sm:w-[220px] shrink-0">
                <AppInput
                  prefix={<SearchOutlined className="text-slate-400" />}
                  placeholder="Search users or roles..."
                  value={searchQuery}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  allowClear
                />
              </div>
              <div className="w-full sm:w-[190px] shrink-0">
                <AppSelect
                  value={selectedRoleFilter}
                  onChange={(val) => {
                    setSelectedRoleFilter(val || 'all');
                    setCurrentPage(1);
                  }}
                  theme="cyan"
                  options={roleFilterOptions}
                />
              </div>
            </div>
          </div>

          {/* Table Content Canvas (independent scroll) */}
          <div className="flex-1 min-h-0 overflow-y-auto brand-table-scroll">
            <AppTable>
              <thead>
                <tr>
                  <th className="py-2.5 px-6 font-medium text-[12px]">User Details</th>
                  <th className="py-2.5 px-4 font-medium text-[12px]">Sign-up Type</th>
                  <th className="py-2.5 px-4 font-medium text-[12px]">Assigned Roles</th>
                  <th className="py-2.5 px-4 text-center font-medium text-[12px]">Status</th>
                  <th className="py-2.5 px-6 text-right font-medium text-[12px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[11px] font-normal">
                {loading ? (
                  <TableSkeleton columns={5} rows={6} hasAvatar={true} />
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400 text-[11px] font-normal">
                      No users found matching current filters.
                    </td>
                  </tr>
                ) : (
                  paginatedUsers.map((user) => {
                    const userId = user._id || user.id || '';
                    const fullName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Account User';
                    const userRole = (user.role || 'customer').toLowerCase();
                    const userRolesList =
                      Array.isArray(user.roles) && user.roles.length > 0
                        ? user.roles.map((r) => r.toLowerCase())
                        : [userRole];

                    return (
                      <tr key={userId} className="hover:bg-slate-50/70 transition-colors group cursor-default text-[11px] font-normal">
                        {/* User Details */}
                        <td className="py-3 px-6 whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-sky-50 text-[#0096C7] border border-sky-200 flex items-center justify-center font-bold text-xs shrink-0">
                              {user.firstName ? user.firstName.charAt(0).toUpperCase() : 'U'}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 text-xs truncate">{fullName}</div>
                              <div className="text-[10px] text-slate-400 truncate mt-0.5">{user.email}</div>
                            </div>
                          </div>
                        </td>

                        {/* Account Type */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          {user.vendorProfile || userRole === 'seller' ? (
                            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 text-[10px] font-semibold border border-orange-200/60">
                              <ShopOutlined />
                              <span>Seller Account</span>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-[#0096c7] text-[10px] font-semibold border border-blue-200/60">
                              <UserOutlined />
                              <span>Customer Account</span>
                            </div>
                          )}
                        </td>

                        {/* Assigned Roles */}
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap items-center gap-1">
                            {userRolesList.map((r) => (
                              <Tag
                                key={r}
                                color={getRoleTagColor(r)}
                                className="font-medium font-mono uppercase text-[10px] rounded-md px-2 py-0.5 m-0"
                              >
                                {r}
                              </Tag>
                            ))}
                          </div>
                        </td>

                        {/* Account Status */}
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <Tag
                            color={user.isActive !== false ? 'green' : 'red'}
                            className="font-bold text-[10px] rounded-full px-2.5 py-0.5 m-0"
                          >
                            {user.isActive !== false ? 'ACTIVE' : 'DEACTIVATED'}
                          </Tag>
                        </td>

                        {/* Update Action Button */}
                        <td className="py-3 px-6 text-right whitespace-nowrap">
                          <AppButton
                            size="small"
                            icon={<EditOutlined />}
                            onClick={() => openRoleModal(user)}
                            title="Update User Roles"
                          >
                            Update
                          </AppButton>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </AppTable>
          </div>

          {/* Signature Cyan Footer Toolbar (Fixed at Bottom of Column) */}
          <div className="px-6 h-[30px] min-h-[30px] bg-[#0096C7] text-white rounded-b-md flex items-center justify-between text-[11px] shadow-inner select-none shrink-0">
            {/* Left Side: Count */}
            <div className="flex items-center gap-1.5 leading-none">
              <span className="font-medium text-white/90 text-[11px] leading-none">Total Accounts:</span>
              <span className="font-bold text-white text-[11px] leading-none">
                {filteredUsers.length} Items
              </span>
            </div>

            {/* Right Side: Pagination Controls */}
            {filteredUsers.length > 0 && (
              <div className="flex items-center gap-2.5 leading-none">
                <div className="flex items-center gap-1.5 text-[10px] text-white/95 font-medium leading-none">
                  <span>Items:</span>
                  <Dropdown
                    menu={{
                      items: [
                        { key: '10', label: <span className="font-semibold text-xs text-slate-800">10 / page</span> },
                        { key: '20', label: <span className="font-semibold text-xs text-slate-800">20 / page</span> },
                        { key: '50', label: <span className="font-semibold text-xs text-slate-800">50 / page</span> },
                        { key: '100', label: <span className="font-semibold text-xs text-slate-800">100 / page</span> },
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
                      className="inline-flex items-center gap-1 bg-white/20 hover:bg-white/30 active:bg-white/40 border border-white/35 text-white font-bold text-[10px] rounded px-1.5 h-[20px] outline-none cursor-pointer transition-all leading-none"
                      title="Change page size"
                    >
                      <span>{pageSize}</span>
                      <DownOutlined className="text-[7px] text-white/85" />
                    </button>
                  </Dropdown>
                </div>

                <span className="text-[10px] text-white/95 font-medium whitespace-nowrap leading-none">
                  {filteredUsers.length > 0 ? (currentPage - 1) * pageSize + 1 : 0}-{Math.min(currentPage * pageSize, filteredUsers.length)} of {filteredUsers.length}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    title="Previous page"
                    className="!w-5 !h-5 !min-w-0 !min-h-0 p-0 flex items-center justify-center rounded bg-white/15 hover:bg-white/25 active:bg-white/30 disabled:opacity-30 disabled:hover:bg-white/15 disabled:cursor-not-allowed text-white transition-all cursor-pointer border border-white/20 leading-none"
                  >
                    <LeftOutlined className="text-[8px]" />
                  </button>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    title="Next page"
                    className="!w-5 !h-5 !min-w-0 !min-h-0 p-0 flex items-center justify-center rounded bg-white/15 hover:bg-white/25 active:bg-white/30 disabled:opacity-30 disabled:hover:bg-white/15 disabled:cursor-not-allowed text-white transition-all cursor-pointer border border-white/20 leading-none"
                  >
                    <RightOutlined className="text-[8px]" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Actions + Account Summary (matches RoleManagement sidebar) */}
        <div className="w-full lg:w-[280px] xl:w-[320px] shrink-0 h-full overflow-y-auto brand-sidebar-scroll space-y-3.5 pr-1">
          {/* Card 1: Quick Actions */}
          <div className="bg-white rounded-2xl shadow-xs px-4 py-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadData(true)}
              className="flex-1 h-[32px] flex items-center justify-center gap-1.5 bg-[#0096C7] hover:bg-[#0083ae] active:bg-[#007096] text-white font-semibold text-xs rounded-md shadow-xs transition-colors cursor-pointer"
            >
              <SyncOutlined className="text-xs" />
              <span>Refresh</span>
            </button>
            <Link
              to="/admin/roles"
              className="flex-1 h-[32px] flex items-center justify-center gap-1.5 bg-sky-50 hover:bg-sky-100 text-[#0096C7] border border-sky-200 font-semibold text-xs rounded-md transition-colors"
            >
              <KeyOutlined className="text-xs" />
              <span>Designations</span>
            </Link>
          </div>

          {/* Card 2: Account Summary */}
          <div className="bg-white rounded-2xl shadow-xs p-4 space-y-3">
            <div className="flex items-center justify-between pb-1">
              <h4 className="text-xs font-bold text-slate-900">Account Summary</h4>
              <span className="text-[10px] font-bold text-[#0096C7] bg-sky-50 px-2.5 py-0.5 rounded-full">
                Role Access
              </span>
            </div>

            <div className="space-y-1">
              {/* Metric 1: Total Accounts */}
              <div className="py-2 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] font-bold text-slate-800 tracking-tight">
                    Total Accounts
                  </span>
                  <span className="text-2xl font-black text-slate-900 leading-tight block">
                    {totalUsers}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">
                    Registered users
                  </span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center text-lg shrink-0">
                  <TeamOutlined />
                </div>
              </div>

              {/* Metric 2: Customer Accounts */}
              <div className="py-2 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] font-bold text-slate-800 tracking-tight">
                    Customer Accounts
                  </span>
                  <span className="text-2xl font-black text-[#0284c7] leading-tight block">
                    {customerCount}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">
                    Storefront buyers
                  </span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0284c7] flex items-center justify-center text-lg shrink-0">
                  <UserOutlined />
                </div>
              </div>

              {/* Metric 3: Seller Accounts */}
              <div className="py-2 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] font-bold text-slate-800 tracking-tight">
                    Seller Accounts
                  </span>
                  <span className="text-2xl font-black text-orange-600 leading-tight block">
                    {sellerCount}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">
                    Marketplace vendors
                  </span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center text-lg shrink-0">
                  <ShopOutlined />
                </div>
              </div>

              {/* Metric 4: Staff & Custom Roles */}
              <div className="py-2 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] font-bold text-slate-800 tracking-tight">
                    Staff & Custom Roles
                  </span>
                  <span className="text-2xl font-black text-purple-600 leading-tight block">
                    {customOrStaffCount}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">
                    Admin & staff tiers
                  </span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center text-lg shrink-0">
                  <SafetyCertificateOutlined />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Grant Role Access Modal */}
      <Modal
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        width={600}
        centered
        title={
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#0096c7] flex items-center justify-center text-base border border-sky-100">
              <KeyOutlined />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 leading-tight">
                Grant User Role Access
              </h3>
              <p className="text-[11px] text-slate-400 font-normal">
                Choose the role access level to grant to this account
              </p>
            </div>
          </div>
        }
        footer={
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              disabled={modalSaving}
              className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleModalSave}
              disabled={modalSaving}
              className="px-4 py-1.5 rounded-xl bg-[#0096c7] hover:bg-[#0077b6] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
            >
              {modalSaving ? <Spin size="small" /> : <CheckOutlined />}
              <span>{modalSaving ? 'Granting Access...' : 'Confirm Role Access'}</span>
            </button>
          </div>
        }
      >
        {targetUser && (
          <div className="space-y-4 py-2 font-['Poppins','Inter',sans-serif]">
            {/* User Details Preview */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#0096c7] to-cyan-400 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                  {targetUser.firstName ? targetUser.firstName.charAt(0).toUpperCase() : 'U'}
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    {targetUser.firstName} {targetUser.lastName}
                  </div>
                  <div className="text-[11px] text-slate-400">{targetUser.email}</div>
                </div>
              </div>

              <div className="text-right">
                <span className="text-[10px] text-slate-400 block uppercase font-bold">Current Role</span>
                <Tag color={getRoleTagColor(targetUser.role || 'customer')} className="m-0 font-bold uppercase text-[10px]">
                  {targetUser.role || 'customer'}
                </Tag>
              </div>
            </div>

            {/* Multi-Role Group Assignment Grid */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">
                Assign Roles for {targetUser.firstName} {targetUser.lastName}:
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[300px] overflow-y-auto pr-1">
                {roleOptions.map((opt) => {
                  const isChecked = selectedRoles.includes(opt.value);
                  return (
                    <label
                      key={opt.value}
                      onClick={(e) => {
                        e.preventDefault();
                        toggleRoleSelection(opt.value);
                      }}
                      className={`p-2.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between gap-2 select-none ${
                        isChecked
                          ? 'border-[#0096c7] bg-sky-50/70 shadow-2xs'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {}}
                          className="w-4 h-4 rounded accent-[#0096c7] cursor-pointer shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">{opt.label}</div>
                          <div className="text-[10px] font-mono uppercase text-slate-400">{opt.value}</div>
                        </div>
                      </div>

                      {isChecked && (
                        <Tag color={getRoleTagColor(opt.value)} className="m-0 text-[9px] font-bold uppercase px-1.5 py-0 shrink-0">
                          Active
                        </Tag>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default UserRoleManagement;
