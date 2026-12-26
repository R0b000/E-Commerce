import React from 'react';
import { Role } from 'auth-client/config/appConfig';
import { AutoCompleteSelect } from 'shared-components';

export interface RoleOption {
  key: Role;
  label: string;
  defaultPage: string;
}

export const ROLE_OPTIONS: RoleOption[] = [
  { key: 'admin', label: 'Super Admin', defaultPage: '/portal/main-store' },
  { key: 'manager', label: 'Store Manager', defaultPage: '/portal/main-store' },
  { key: 'seller', label: 'Seller / Vendor', defaultPage: '/portal/seller-orders' },
  { key: 'pickup_rider', label: 'Pickup Rider', defaultPage: '/portal/pickup-tasks' },
  { key: 'delivery_rider', label: 'Delivery Rider', defaultPage: '/portal/bulk-deliveries' },
  { key: 'support', label: 'Customer Support', defaultPage: '/portal/main-store' },
  { key: 'customer', label: 'Customer', defaultPage: '/portal/my-orders' },
];

interface RoleSwitcherSelectProps {
  currentRole: Role | string;
  onRoleSelect: (role: Role, defaultPage: string) => void;
  allowedRoles?: string[];
  className?: string;
  showLabel?: boolean;
}

export const RoleSwitcherSelect: React.FC<RoleSwitcherSelectProps> = ({
  currentRole,
  onRoleSelect,
  allowedRoles,
  className = '',
  showLabel = true,
}) => {
  const normalizedAllowed = allowedRoles?.map((r) => r.toLowerCase().trim()).filter(Boolean);
  const filteredRoleOptions =
    normalizedAllowed && normalizedAllowed.length > 0
      ? [
          ...ROLE_OPTIONS.filter((r) => normalizedAllowed.includes(r.key.toLowerCase())),
          ...normalizedAllowed
            .filter((r) => !ROLE_OPTIONS.some((opt) => opt.key.toLowerCase() === r))
            .map((r) => ({
              key: r as Role,
              label: r.charAt(0).toUpperCase() + r.slice(1).replace(/_/g, ' '),
              defaultPage: '/portal',
            })),
        ]
      : ROLE_OPTIONS;

  const options = filteredRoleOptions.map((r) => ({
    value: r.key,
    label: r.label,
    defaultPage: r.defaultPage,
  }));

  const handleChange = (selectedVal: any) => {
    const roleOpt = filteredRoleOptions.find((r) => r.key === selectedVal) || filteredRoleOptions[0];
    onRoleSelect(roleOpt.key, roleOpt.defaultPage);
  };

  return (
    <AutoCompleteSelect
      options={options}
      value={currentRole}
      onChange={handleChange}
      disabled={options.length <= 1}
      label={showLabel ? 'Current role' : undefined}
      showLabel={showLabel}
      className={className}
      theme="amber"
    />
  );
};

export default RoleSwitcherSelect;
