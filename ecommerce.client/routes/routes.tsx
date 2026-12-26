import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { RouteConfig } from 'shared-ui/router/RouteRenderer.types';
import { useToast } from '../context/ToastContext';
import { useAuth } from 'auth-client/hooks/useAuth';
import { PublicLayout } from '../components/store/PublicLayout';
import { StoreHomePage } from '../components/store/StoreHomePage';
import { ProductDetailPage } from '../components/store/ProductDetailPage';
import { CategoryProductsPage } from '../components/store/CategoryProductsPage';
import { CheckoutPage } from '../components/store/CheckoutPage';
import { PaymentVerificationPage } from '../components/store/PaymentVerificationPage';
import { AboutPage } from '../components/store/AboutPage';

// Direct component imports from dedicated feature folders
import { AuthorizedLayout } from '../components/admin/layout/AuthorizedLayout';
import DashboardOverview from '../components/admin/dashboard/DashboardOverview';
import ProductManagement from '../components/admin/products/ProductManagement';
import CategoryManagement from '../components/admin/categories/CategoryManagement';
import BrandManagement from '../components/admin/brands/BrandManagement';
import CustomerManagement from '../components/admin/customers/CustomerManagement';
import RoleManagement from '../components/admin/roles/RoleManagement';
import UserRoleManagement from '../components/admin/roles/UserRoleManagement';
import PermissionManagement from '../components/admin/permissions/PermissionManagement';
import MenuManagement from '../components/admin/menus/MenuManagement';
import ReviewManagement from '../components/admin/reviews/ReviewManagement';
import AuditLogManagement from '../components/admin/audit/AuditLogManagement';
import InventoryManagement from '../components/admin/inventory/InventoryManagement';
import SellerProfile from '../components/admin/profile/SellerProfile';
import UserProfile from '../components/admin/profile/UserProfile';
import SecurityManagement from '../components/admin/security/SecurityManagement';
import BillingManagement from '../components/admin/billing/BillingManagement';
import DiscountManagement from '../components/admin/discounts/DiscountManagement';
import { BannerManagement } from '../components/admin/banners/BannerManagement';
import NotificationManagement from '../components/admin/notifications/NotificationManagement';
import SalesReviewReport from '../components/admin/reports/SalesReviewReport';
import SellerReviewReport from '../components/admin/reports/SellerReviewReport';
import SystemSetupPage from '../components/admin/setup/SystemSetupPage';
import PaymentSetupPage from '../components/admin/setup/PaymentSetupPage';
import MailSetupPage from '../components/admin/setup/MailSetupPage';
import TagSetupPage from '../components/admin/setup/TagSetupPage';
import TerritoryHierarchyPage from '../components/admin/setup/TerritoryHierarchyPage';
import MyOrdersPage from '../components/admin/orders/MyOrdersPage';
import CancelledOrdersPage from '../components/admin/orders/CancelledOrdersPage';
import MyPaymentsPage from '../components/admin/billing/MyPaymentsPage';
import MainStoreHubPage from '../components/admin/orders/MainStoreHubPage';
import SellerOrdersPage from '../components/admin/orders/SellerOrdersPage';
import OrderWorkflowPage from '../components/admin/orders/OrderWorkflowPage';
import TasksPage from '../components/admin/orders/TasksPage';
import PickupTasksPage from '../components/admin/orders/PickupTasksPage';
import BulkDeliveriesPage from '../components/admin/orders/BulkDeliveriesPage';

import { LoginPage } from '../../Auth.Client/components/login/LoginPage';
import { RegisterPage } from '../../Auth.Client/components/register/RegisterPage';
import { SellerRegisterPage } from '../../Auth.Client/components/register/SellerRegisterPage';

const OrdersRouteRedirect: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    const role = (user?.role || '').toLowerCase();
    if (role === 'seller') {
      navigate('/portal/seller-orders', { replace: true });
    } else if (role === 'pickup_rider') {
      navigate('/portal/pickup-tasks', { replace: true });
    } else if (role === 'delivery_rider') {
      navigate('/portal/bulk-deliveries', { replace: true });
    } else if (role === 'customer' || role === 'user') {
      navigate('/portal/my-orders', { replace: true });
    } else {
      navigate('/portal/main-store', { replace: true });
    }
  }, [navigate, user?.role]);

  return null;
};

const InvalidRouteFallback: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const notifiedRef = useRef(false);

  useEffect(() => {
    if (!notifiedRef.current) {
      notifiedRef.current = true;
      showToast('Invalid route — redirected to home', 'error');
    }
    navigate('/', { replace: true });
  }, [navigate, showToast]);

  return null;
};

export const EcommerceRoutes: RouteConfig = {
  layout: '',
  routes: [
    {
      path: '/',
      element: PublicLayout,
      children: [
        { index: true, element: StoreHomePage },
        { path: 'products', element: CategoryProductsPage },
        { path: 'categories', element: CategoryProductsPage },
        { path: 'category/:categoryId', element: CategoryProductsPage },
        { path: 'product/:id', element: ProductDetailPage },
        { path: 'products/:id', element: ProductDetailPage },
        { path: 'checkout', element: CheckoutPage },
        { path: 'about', element: AboutPage },
        { path: 'payment/verify/:gateway', element: PaymentVerificationPage },
        { path: 'payment/verify', element: PaymentVerificationPage },
        { path: 'payment/success', element: PaymentVerificationPage },
      ],
    },
    {
      path: '/portal',
      element: AuthorizedLayout,
      children: [
        { index: true, element: DashboardOverview },
        { path: 'products', element: ProductManagement },
        { path: 'categories', element: CategoryManagement },
        { path: 'brands', element: BrandManagement },
        { path: 'orders', element: OrdersRouteRedirect },
        { path: 'seller-orders', element: SellerOrdersPage },
        { path: 'customers', element: CustomerManagement },
        { path: 'accounts', element: CustomerManagement },
        { path: 'accounts/employees', element: CustomerManagement },
        { path: 'accounts/clients', element: CustomerManagement },
        { path: 'employees', element: CustomerManagement },
        { path: 'clients', element: CustomerManagement },
        { path: 'reviews', element: ReviewManagement },
        { path: 'audit-logs', element: AuditLogManagement },
        { path: 'roles', element: RoleManagement },
        { path: 'permissions', element: PermissionManagement },
        { path: 'user-roles', element: UserRoleManagement },
        { path: 'menus', element: MenuManagement },
        { path: 'inventory', element: InventoryManagement },
        { path: 'seller-profile', element: SellerProfile },
        { path: 'profile', element: UserProfile },
        { path: 'profile/vendor', element: SellerProfile },
        { path: 'security', element: SecurityManagement },
        { path: 'billing', element: BillingManagement },
        { path: 'discounts', element: DiscountManagement },
        { path: 'banners', element: BannerManagement },
        { path: 'notifications', element: NotificationManagement },
        { path: 'reports/sales-review', element: SalesReviewReport },
        { path: 'reports/seller-review', element: SellerReviewReport },
        { path: 'system-setup', element: SystemSetupPage },
        { path: 'payment-setup', element: PaymentSetupPage },
        { path: 'mail-setup', element: MailSetupPage },
        { path: 'tag-setup', element: TagSetupPage },
        { path: 'territory-hierarchy', element: TerritoryHierarchyPage },
        { path: 'my-orders', element: MyOrdersPage },
        { path: 'cancelled-orders', element: CancelledOrdersPage },
        { path: 'main-store', element: MainStoreHubPage },
        { path: 'seller-orders', element: SellerOrdersPage },
        { path: 'order-workflow', element: OrderWorkflowPage },
        { path: 'tasks', element: TasksPage },
        { path: 'pickup-tasks', element: PickupTasksPage },
        { path: 'bulk-deliveries', element: BulkDeliveriesPage },
        { path: 'my-payments', element: MyPaymentsPage },
        { path: '*', element: InvalidRouteFallback },
      ],
    },
    { path: '/login', element: LoginPage },
    { path: '/register', element: RegisterPage },
    { path: '/register/seller', element: SellerRegisterPage },
    { path: '*', element: InvalidRouteFallback },
  ],
};
