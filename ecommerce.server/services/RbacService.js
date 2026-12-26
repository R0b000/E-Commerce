const mongoose = require('mongoose');
const { Menu } = require('../models/database/Menu');
const { Permission } = require('../models/database/Permission');
const { Role } = require('../models/database/Role');
const { User } = require('../../auth.server/models/database/User');
const { Response: ApiResponse } = require('../../Shared/API/wrappers/Response');
const { redisService } = require('./RedisService');

class RbacService {
  /**
   * Synchronizes standard E-Commerce menus and completely purges any non-ecommerce / reference menus
   */
  async syncStandardMenus() {
    try {
      // 1. Permanently remove all restaurant, HRM, and non-ecommerce menus
      const nonEcommerceNames = [
        'Restro Setup', 'Dining Tables', 'Restro Menu Categories', 'Restro Menu Items',
        'Floor Plan Editor', 'Live Floor Plan', 'Menu Selection Types', 'Restro',
        'Purchase', 'Purchase Requisition', 'Purchase Order', 'Receive Goods', 'Vendors', 'Bill Of Material',
        'Staff', 'Staff Setup', 'Staff Details', 'Staff Profile Picture', 'Staff Profile Picture Review',
        'Setting', 'Settings', 'Main Setup Layout', 'General Setup', 'Office Setup', 'Company Setup',
        'Department Branch Setup', 'Department Setup', 'Level Designation',
        'Holiday', 'Holiday Calendar', 'Holiday Setup', 'Holiday Lists',
        'Duty Roster', 'Duty Overview', 'Manage Duty',
        'Leave', 'Leave Setup', 'Leave Position Setup', 'Leave Request', 'Leave Approval',
        'Leave Request HR', 'Leave Request By HR', 'Leave Cancel HR', 'Leave Balance',
        'Attendance', 'Manual Attendance', 'Manual Attendance By HR', 'Manual Attendance Direct Approval',
        'Pending Attendance', 'Attendance Pending View HR',
        'Report', 'Order Report', 'Menu Items Report', 'Order Appraisal Report',
        'KOT', 'BOT', 'Auth', 'Create Order', 'Order Dashboard'
      ];

      const nonEcommercePaths = [
        /^\/restro/,
        /^\/tables/,
        /^\/menuitems/,
        /^\/floorplan/,
        /^\/dutyroster/,
        /^\/Leave/,
        /^\/Holiday/,
        /^\/ManualAttendance/,
        /^\/Attedance/,
        /^\/PendingAttendance/,
        /^\/hrm/,
        /^\/settings/,
        /^\/menuselectiontypes/,
        /^\/report/,
        /^\/orderitemdetails/,
        /^\/purchase/,
        /^\/auth$/,
        /^\/categories$/,
      ];

      await Menu.deleteMany({
        $or: [
          { name: { $in: nonEcommerceNames } },
          { path: { $in: ['/tables', '/categories', '/menuitems', '/floorplan/edit', '/floorplan/view', '/menuselectiontypes', '/restro/kot', '/restro/bot', '/restro/order-report', '/purchase', '/hrm', '/auth', '/settings'] } },
          ...nonEcommercePaths.map((regex) => ({ path: regex })),
        ],
      });

      // 2. Legitimate E-Commerce Platform Menus (Parents & Nested Submenus)
      const ecommerceMenus = [
        // 1. Dashboard (Single Page Root)
        {
          menuId: 1,
          name: 'Dashboard',
          menuNameNepali: '',
          path: '/portal',
          icon: 'dashboard',
          order: 1,
          parentId: null,
          isSinglePage: true,
          isPrimary: true,
          isNotParent: true,
          isNotChild: true,
          roles: ['admin', 'seller', 'support', 'manager', 'pickup_rider', 'delivery_rider'],
          isActive: true,
        },

        // 2. Products (Parent Menu)
        {
          menuId: 2,
          name: 'Products',
          menuNameNepali: '',
          path: '/portal/products',
          icon: 'shopping_cart',
          order: 2,
          parentId: null,
          isSinglePage: false,
          isPrimary: true,
          isNotParent: false,
          isNotChild: true,
          roles: ['admin', 'seller', 'manager'],
          isActive: true,
        },
        // 2.1 Products Submenus
        {
          menuId: 21,
          name: 'All Products',
          menuNameNepali: '',
          path: '/portal/products',
          icon: 'shopping_cart',
          order: 1,
          parentId: 2,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'seller', 'manager'],
          isActive: true,
        },
        {
          menuId: 22,
          name: 'Categories',
          menuNameNepali: '',
          path: '/portal/categories',
          icon: 'category',
          order: 2,
          parentId: 2,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'manager'],
          isActive: true,
        },
        {
          menuId: 24,
          name: 'Brands',
          menuNameNepali: '',
          path: '/portal/brands',
          icon: 'tag',
          order: 3,
          parentId: 2,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'seller', 'manager'],
          isActive: true,
        },
        {
          menuId: 23,
          name: 'Stock & Inventory',
          menuNameNepali: '',
          path: '/portal/inventory',
          icon: 'inventory_2',
          order: 4,
          parentId: 2,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'seller', 'manager'],
          isActive: true,
        },

        // 3. Order (Parent Menu)
        {
          menuId: 11,
          name: 'Order',
          menuNameNepali: '',
          path: '/portal/orders',
          icon: 'receipt_long',
          order: 3,
          parentId: null,
          isSinglePage: false,
          isPrimary: true,
          isNotParent: false,
          isNotChild: true,
          roles: ['admin', 'seller', 'support', 'manager'],
          isActive: true,
        },
        // 3.1 Order Submenus (Legacy "Orders" menuId: 12 replaced by Main Store + Seller Orders)
        {
          menuId: 16,
          name: 'Main Store',
          menuNameNepali: '',
          path: '/portal/main-store',
          icon: 'store',
          order: 1,
          parentId: 11,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'manager'],
          isActive: true,
        },
        {
          menuId: 19,
          name: 'Seller Orders',
          menuNameNepali: '',
          path: '/portal/seller-orders',
          icon: 'storefront',
          order: 2,
          parentId: 11,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'seller', 'manager'],
          isActive: true,
        },
        {
          menuId: 26,
          name: 'Order Workflow',
          menuNameNepali: '',
          path: '/portal/order-workflow',
          icon: 'account_tree',
          order: 3,
          parentId: 11,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'manager', 'seller', 'support'],
          isActive: true,
        },
        {
          menuId: 13,
          name: 'Billing',
          menuNameNepali: '',
          path: '/portal/billing',
          icon: 'receipt',
          order: 4,
          parentId: 11,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'seller', 'support', 'manager'],
          isActive: true,
        },
        {
          menuId: 14,
          name: 'Customer Reviews',
          menuNameNepali: '',
          path: '/portal/reviews',
          icon: 'star',
          order: 5,
          parentId: 11,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'support', 'seller'],
          isActive: true,
        },
        {
          menuId: 15,
          name: 'Cancelled Orders',
          menuNameNepali: '',
          path: '/portal/cancelled-orders',
          icon: 'cancel',
          order: 6,
          parentId: 11,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'seller', 'support', 'manager'],
          isActive: true,
        },

        // 3B. Task (Parent Menu for Riders & Operational Tasks)
        {
          menuId: 20,
          name: 'Task',
          menuNameNepali: '',
          path: '/portal/tasks',
          icon: 'task_alt',
          order: 4,
          parentId: null,
          isSinglePage: false,
          isPrimary: true,
          isNotParent: false,
          isNotChild: true,
          roles: ['admin', 'manager', 'seller', 'support', 'pickup_rider', 'delivery_rider'],
          isActive: true,
        },
        {
          menuId: 25,
          name: 'All Tasks',
          menuNameNepali: '',
          path: '/portal/tasks',
          icon: 'task_alt',
          order: 1,
          parentId: 20,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'manager', 'seller', 'support', 'pickup_rider', 'delivery_rider'],
          isActive: true,
        },
        {
          menuId: 17,
          name: 'Orders Pickup',
          menuNameNepali: '',
          path: '/portal/pickup-tasks',
          icon: 'local_shipping',
          order: 2,
          parentId: 20,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'manager', 'pickup_rider'],
          isActive: true,
        },
        {
          menuId: 18,
          name: 'MainStore Final Pick',
          menuNameNepali: '',
          path: '/portal/bulk-deliveries',
          icon: 'inventory_2',
          order: 3,
          parentId: 20,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'manager', 'delivery_rider'],
          isActive: true,
        },

        // 4. Marketing (Parent Menu)
        {
          menuId: 4,
          name: 'Marketing',
          menuNameNepali: '',
          path: '/portal/discounts',
          icon: 'tune',
          order: 4,
          parentId: null,
          isSinglePage: false,
          isPrimary: false,
          isNotParent: false,
          isNotChild: true,
          roles: ['admin', 'manager'],
          isActive: true,
        },
        // 4.1 Marketing Submenus
        {
          menuId: 41,
          name: 'Discounts & Coupons',
          menuNameNepali: '',
          path: '/portal/discounts',
          icon: 'tune',
          order: 1,
          parentId: 4,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'manager'],
          isActive: true,
        },
        {
          menuId: 42,
          name: 'Hero Banners',
          menuNameNepali: '',
          path: '/portal/banners',
          icon: 'photo_camera',
          order: 2,
          parentId: 4,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'manager'],
          isActive: true,
        },

        // 5. Accounts (Parent Menu)
        {
          menuId: 5,
          name: 'Accounts',
          menuNameNepali: 'खाताहरू',
          path: '/portal/accounts/employees',
          icon: 'groups',
          order: 5,
          parentId: null,
          isSinglePage: false,
          isPrimary: false,
          isNotParent: false,
          isNotChild: true,
          roles: ['admin', 'manager', 'support'],
          isActive: true,
        },
        // 5.1 Accounts Submenus
        {
          menuId: 51,
          name: 'Employee',
          menuNameNepali: 'कर्मचारीहरू',
          path: '/portal/accounts/employees',
          icon: 'badge',
          order: 1,
          parentId: 5,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'manager', 'support'],
          isActive: true,
        },
        {
          menuId: 52,
          name: 'Client',
          menuNameNepali: 'ग्राहक तथा बिक्रेता',
          path: '/portal/accounts/clients',
          icon: 'groups',
          order: 2,
          parentId: 5,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'manager', 'support', 'seller'],
          isActive: true,
        },

        // 6. Auth (Parent Menu)
        {
          menuId: 10,
          name: 'Auth',
          menuNameNepali: '',
          path: '/portal/auth',
          icon: 'shield',
          order: 6,
          parentId: null,
          isSinglePage: false,
          isPrimary: false,
          isNotParent: false,
          isNotChild: true,
          roles: ['admin'],
          isActive: true,
        },
        // 6.1 Auth Submenus
        {
          menuId: 101,
          name: 'Menu Setup',
          menuNameNepali: '',
          path: '/portal/menus',
          icon: 'menu',
          order: 1,
          parentId: 10,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin'],
          isActive: true,
        },
        {
          menuId: 103,
          name: 'User Setup',
          menuNameNepali: '',
          path: '/portal/customers',
          icon: 'person',
          order: 2,
          parentId: 10,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin'],
          isActive: true,
        },
        {
          menuId: 104,
          name: 'Role Permission',
          menuNameNepali: '',
          path: '/portal/permissions',
          icon: 'shield',
          order: 3,
          parentId: 10,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin'],
          isActive: true,
        },
        {
          menuId: 105,
          name: 'User Role Management',
          menuNameNepali: '',
          path: '/portal/user-roles',
          icon: 'group',
          order: 4,
          parentId: 10,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin'],
          isActive: true,
        },

        // 7. Security & System (Parent Menu)
        {
          menuId: 60,
          name: 'Security & System',
          menuNameNepali: '',
          path: '/portal/security',
          icon: 'lock',
          order: 7,
          parentId: null,
          isSinglePage: false,
          isPrimary: false,
          isNotParent: false,
          isNotChild: true,
          roles: ['admin'],
          isActive: true,
        },
        // 7.1 Security Submenus
        {
          menuId: 61,
          name: 'Security & Devices',
          menuNameNepali: '',
          path: '/portal/security',
          icon: 'lock',
          order: 1,
          parentId: 60,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'seller', 'support', 'manager', 'customer', 'user'],
          isActive: true,
        },
        {
          menuId: 62,
          name: 'Audit Logs',
          menuNameNepali: '',
          path: '/portal/audit-logs',
          icon: 'analytics',
          order: 2,
          parentId: 60,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin'],
          isActive: true,
        },
        {
          menuId: 63,
          name: 'Notifications',
          menuNameNepali: 'सूचनाहरू',
          path: '/portal/notifications',
          icon: 'notifications',
          order: 3,
          parentId: 60,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'seller', 'support', 'manager', 'customer', 'user'],
          isActive: true,
        },
        // 8. Setup (Parent Menu)
        {
          menuId: 70,
          name: 'Setup',
          menuNameNepali: 'सेटअप',
          path: '/portal/roles',
          icon: 'tune',
          order: 8,
          parentId: null,
          isSinglePage: false,
          isPrimary: false,
          isNotParent: false,
          isNotChild: true,
          roles: ['admin', 'manager'],
          isActive: true,
        },
        // 8.1 Setup Submenus
        {
          menuId: 102,
          name: 'Role Setup',
          menuNameNepali: 'पद सेटअप',
          path: '/portal/roles',
          icon: 'admin_panel_settings',
          order: 1,
          parentId: 70,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin'],
          isActive: true,
        },
        {
          menuId: 71,
          name: 'System Setup',
          menuNameNepali: 'प्रणाली सेटअप',
          path: '/portal/system-setup',
          icon: 'tune',
          order: 4,
          parentId: 70,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin'],
          isActive: true,
        },
        {
          menuId: 72,
          name: 'Payment Setup',
          menuNameNepali: 'भुक्तानी सेटअप',
          path: '/portal/payment-setup',
          icon: 'receipt',
          order: 5,
          parentId: 70,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin'],
          isActive: true,
        },
        {
          menuId: 73,
          name: 'Tag Setup',
          menuNameNepali: 'ट्याग सेटअप',
          path: '/portal/tag-setup',
          icon: 'tag',
          order: 6,
          parentId: 70,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin'],
          isActive: true,
        },
        {
          menuId: 74,
          name: 'Mail Setup',
          menuNameNepali: 'मेल सेटअप',
          path: '/portal/mail-setup',
          icon: 'mail',
          order: 7,
          parentId: 70,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin'],
          isActive: true,
        },
        {
          menuId: 75,
          name: 'Area & Store Hierarchy',
          menuNameNepali: 'क्षेत्र तथा स्टोर पदानुक्रम',
          path: '/portal/territory-hierarchy',
          icon: 'account_tree',
          order: 8,
          parentId: 70,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'manager'],
          isActive: true,
        },
        // 9. Report (Parent Menu)
        {
          menuId: 80,
          name: 'Report',
          menuNameNepali: 'रिपोर्ट',
          path: '/portal/reports/sales-review',
          icon: 'analytics',
          order: 9,
          parentId: null,
          isSinglePage: false,
          isPrimary: false,
          isNotParent: false,
          isNotChild: true,
          roles: ['admin', 'seller', 'manager'],
          isActive: true,
        },
        // 9.1 Report Submenus
        {
          menuId: 81,
          name: 'Sales Review',
          menuNameNepali: 'बिक्री समीक्षा',
          path: '/portal/reports/sales-review',
          icon: 'analytics',
          order: 1,
          parentId: 80,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'seller', 'manager'],
          isActive: true,
        },
        {
          menuId: 82,
          name: 'Seller Review',
          menuNameNepali: 'बिक्रेता समीक्षा',
          path: '/portal/reports/seller-review',
          icon: 'analytics',
          order: 2,
          parentId: 80,
          isSinglePage: true,
          isPrimary: false,
          isChild: true,
          isNotParent: true,
          isNotChild: false,
          roles: ['admin', 'seller', 'manager'],
          isActive: true,
        },
        // 10. Customer Account Pages (My Orders & My Payments)
        {
          menuId: 110,
          name: 'My Orders',
          menuNameNepali: 'मेरो अर्डर',
          path: '/portal/my-orders',
          icon: 'shopping_bag',
          order: 2,
          parentId: null,
          isSinglePage: true,
          isPrimary: true,
          isNotParent: true,
          isNotChild: true,
          roles: ['admin', 'customer', 'user'],
          isActive: true,
        },
        {
          menuId: 111,
          name: 'My Payments',
          menuNameNepali: 'मेरो भुक्तानी',
          path: '/portal/my-payments',
          icon: 'payments',
          order: 3,
          parentId: null,
          isSinglePage: true,
          isPrimary: true,
          isNotParent: true,
          isNotChild: true,
          roles: ['admin', 'customer', 'user'],
          isActive: true,
        },
      ];

      for (const m of ecommerceMenus) {
        await Menu.findOneAndUpdate(
          { menuId: m.menuId },
          { $setOnInsert: m },
          { upsert: true, new: true }
        );
      }

      // Retire legacy Orders submenu (menuId: 12) and ensure Order + Task menu hierarchy & role permissions stay synced
      await Menu.updateOne({ menuId: 12 }, { $set: { isActive: false } });
      await Menu.updateOne(
        { menuId: 11 },
        { $set: { order: 3, roles: ['admin', 'seller', 'support', 'manager'], isActive: true } }
      );
      await Menu.updateOne(
        { menuId: 16 },
        { $set: { name: 'Main Store', order: 1, parentId: 11, isActive: true, roles: ['admin', 'manager'] } }
      );
      await Menu.updateOne(
        { menuId: 19 },
        { $set: { name: 'Seller Orders', order: 2, parentId: 11, isActive: true, roles: ['admin', 'seller', 'manager'] } }
      );
      await Menu.updateOne(
        { menuId: 26 },
        { $set: { name: 'Order Workflow', path: '/portal/order-workflow', order: 3, parentId: 11, isActive: true, roles: ['admin', 'manager', 'seller', 'support'] } }
      );
      await Menu.updateOne({ menuId: 13 }, { $set: { order: 4, parentId: 11 } });
      await Menu.updateOne({ menuId: 14 }, { $set: { order: 5, parentId: 11 } });
      await Menu.updateOne({ menuId: 15 }, { $set: { order: 6, parentId: 11 } });

      // Task parent menu (menuId: 20) holding All Tasks (25), Orders Pickup (17), and MainStore Final Pick (18)
      await Menu.updateOne(
        { menuId: 20 },
        { $set: { name: 'Task', path: '/portal/tasks', order: 4, parentId: null, isActive: true, roles: ['admin', 'manager', 'seller', 'support', 'pickup_rider', 'delivery_rider'] } }
      );
      await Menu.updateOne(
        { menuId: 25 },
        { $set: { name: 'All Tasks', path: '/portal/tasks', order: 1, parentId: 20, isActive: true, roles: ['admin', 'manager', 'seller', 'support', 'pickup_rider', 'delivery_rider'] } }
      );
      await Menu.updateOne(
        { menuId: 17 },
        { $set: { name: 'Orders Pickup', order: 2, parentId: 20, isActive: true, roles: ['admin', 'manager', 'pickup_rider'] } }
      );
      await Menu.updateOne(
        { menuId: 18 },
        { $set: { name: 'MainStore Final Pick', order: 3, parentId: 20, isActive: true, roles: ['admin', 'manager', 'delivery_rider'] } }
      );

      const logisticsPermissions = [
        { code: 'pages:main_store', name: 'Main Store Page', module: 'Orders', description: 'Access Main Store hub & order dispatch control' },
        { code: 'main_store:read', name: 'View Main Store', module: 'Orders', description: 'View incoming seller items and hub readiness' },
        { code: 'main_store:edit', name: 'Manage & Dispatch Main Store Orders', module: 'Orders', description: 'Receive hub items and dispatch ready orders' },
        { code: 'pages:seller_orders', name: 'Seller Orders Page', module: 'Orders', description: 'Access seller-wise order fulfillment status' },
        { code: 'seller_orders:read', name: 'View Seller Orders', module: 'Orders', description: 'View order items grouped by seller' },
        { code: 'seller_orders:update_status', name: 'Update Seller Order Status', module: 'Orders', description: 'Confirm orders and mark items ready for rider pickup' },
        { code: 'pages:order_workflow', name: 'Order Workflow Page', module: 'Orders', description: 'View 5-stage order fulfillment workflow' },
        { code: 'order_workflow:read', name: 'View Order Workflow', module: 'Orders', description: 'Inspect step-by-step order workflow status' },
        { code: 'pages:tasks', name: 'All Tasks Page', module: 'Task', description: 'Access operational task board (New, Pending, Completed, Overdue)' },
        { code: 'tasks:read', name: 'View All Tasks', module: 'Task', description: 'View user-assigned operational tasks' },
        { code: 'pages:pickup_tasks', name: 'Orders Pickup Page', module: 'Task', description: 'Access rider pickup tasks for seller ready items' },
        { code: 'pickup_tasks:read', name: 'View Orders Pickup', module: 'Task', description: 'View available and assigned seller pickup tasks' },
        { code: 'pickup_tasks:edit', name: 'Update Orders Pickup', module: 'Task', description: 'Claim, pick up, and drop seller items at Main Store' },
        { code: 'pages:bulk_deliveries', name: 'MainStore Final Pick Page', module: 'Task', description: 'Access dispatched customer delivery batches from Main Store' },
        { code: 'bulk_deliveries:read', name: 'View MainStore Final Pick', module: 'Task', description: 'View dispatched delivery batches' },
        { code: 'bulk_deliveries:edit', name: 'Update MainStore Final Pick', module: 'Task', description: 'Start and complete customer batch deliveries' },
        { code: 'pages:territory_hierarchy', name: 'Area & Store Hierarchy Setup', module: 'Setup', description: 'Configure District, Area, Area Main Stores, SO, and Seller assignment' },
        { code: 'territory_hierarchy:manage', name: 'Manage Territory Hierarchy', module: 'Setup', description: 'Create/edit Districts, Areas, Main Stores, SO mapping, and Seller Areas' },
      ];
      for (const p of logisticsPermissions) {
        await Permission.findOneAndUpdate({ code: p.code }, { $setOnInsert: p }, { upsert: true });
      }

      await Role.updateOne(
        { name: 'admin' },
        { $addToSet: { permissions: { $each: logisticsPermissions.map((p) => p.code) } } }
      );
      await Role.updateOne(
        { name: 'seller' },
        { $addToSet: { permissions: { $each: ['pages:seller_orders', 'seller_orders:read', 'seller_orders:update_status', 'pages:order_workflow', 'order_workflow:read', 'pages:tasks', 'tasks:read'] } } }
      );
      await Role.updateOne(
        { name: 'support' },
        { $addToSet: { permissions: { $each: ['pages:order_workflow', 'order_workflow:read', 'pages:tasks', 'tasks:read'] } } }
      );
      await Role.updateOne(
        { name: 'manager' },
        {
          $addToSet: {
            permissions: {
              $each: [
                'pages:seller_orders',
                'seller_orders:read',
                'seller_orders:update_status',
                'pages:order_workflow',
                'order_workflow:read',
                'pages:main_store',
                'main_store:read',
                'main_store:edit',
                'pages:tasks',
                'tasks:read',
                'pages:pickup_tasks',
                'pickup_tasks:read',
                'pickup_tasks:edit',
                'pages:bulk_deliveries',
                'bulk_deliveries:read',
                'bulk_deliveries:edit',
                'pages:territory_hierarchy',
                'territory_hierarchy:manage',
              ],
            },
          },
        }
      );
      await Role.updateOne(
        { name: 'pickup_rider' },
        { $addToSet: { permissions: { $each: ['pages:tasks', 'tasks:read', 'pages:pickup_tasks', 'pickup_tasks:read', 'pickup_tasks:edit', 'orders:read', 'dashboard:view'] } } }
      );
      await Role.updateOne(
        { name: 'delivery_rider' },
        { $addToSet: { permissions: { $each: ['pages:tasks', 'tasks:read', 'pages:bulk_deliveries', 'bulk_deliveries:read', 'bulk_deliveries:edit', 'orders:read', 'dashboard:view'] } } }
      );

      await redisService.delByPattern('ecommerce:menus:*');
    } catch (err) {
      console.error('syncStandardMenus error:', err);
    }
  }

  /**
   * Returns dynamic navigation menus available to the logged in user
   * - Admin sees all menus
   * - Seller / Customer sees menus matching their role or granted via customPermissions
   */
  async getUserMenus(user = null, simulatedRole = null) {
    try {
      const userRole = (simulatedRole || user?.role || 'customer').toLowerCase();
      const isAdmin = userRole === 'admin';
      const cacheKey = `ecommerce:menus:${userRole}:${user?.id || 'anon'}`;

      // Check high-speed Redis cache
      const cached = await redisService.get(cacheKey);
      if (cached) {
        return ApiResponse.success(cached);
      }

      // Ensure standard hierarchical menu dataset is seeded
      await this.syncStandardMenus();

      // Load user custom permissions if user exists
      let userCustomPermissions = [];
      if (user?.id) {
        const u = await User.findById(user.id).select('customPermissions role').lean();
        if (u) {
          userCustomPermissions = u.customPermissions || [];
        }
      }

      // Load role permissions
      const roleDoc = await Role.findOne({ name: userRole }).lean();
      const rolePermissions = roleDoc?.permissions || [];
      const effectivePermissions = new Set([...rolePermissions, ...userCustomPermissions]);

      // Fetch all active menus sorted by display order (excluding removed Setting menu)
      const allMenus = await Menu.find({
        isActive: true,
        name: { $nin: ['Setting', 'Settings', 'Main Setup Layout', 'General Setup', 'Office Setup', 'Company Setup', 'Department Branch Setup', 'Department Setup', 'Level Designation'] },
        path: { $not: /^\/settings/ },
      })
        .sort({ order: 1, createdAt: 1 })
        .lean();

      const hasConfiguredPermissions = roleDoc && Array.isArray(roleDoc.permissions) && roleDoc.permissions.length > 0;

      // Grant wildcard only if admin has '*' or no explicit permission list is configured
      if ((isAdmin || userRole === 'admin') && (!hasConfiguredPermissions || rolePermissions.includes('*'))) {
        effectivePermissions.add('*');
      }

      const allowedMenus = allMenus.filter((menu) => {
        if (effectivePermissions.has('*')) return true;

        // Profile, My Orders, and My Payments are account pages; Dashboard/Billing/Security follow the Role Permission Matrix
        if (
          menu.path === '/portal/profile' ||
          menu.name.toLowerCase() === 'profile'
        ) {
          return true;
        }

        // Check required permission
        if (menu.requiredPermission && effectivePermissions.has(menu.requiredPermission)) {
          return true;
        }

        // Check permission prefix (e.g. products:read, orders:read, customers:read, etc.)
        const rawPathSlug = menu.path
          ? menu.path.replace(/^\/(portal|admin)\/?/, '').replace(/^\//, '').replace(/-/g, '_')
          : '';
        const codePrefix = rawPathSlug || menu.name.toLowerCase().replace(/\s+/g, '_');

        for (const perm of effectivePermissions) {
          if (perm.startsWith(`${codePrefix}:`) || perm === `pages:${codePrefix}` || perm === codePrefix) {
            return true;
          }
        }

        // Fallback to menu.roles ONLY if the role has no configured permissions defined in database
        if (!hasConfiguredPermissions || roleDoc.permissions.length === 0) {
          return Array.isArray(menu.roles) && menu.roles.includes(userRole);
        }

        return false;
      });

      // Construct nested tree structure (Parents and their SubItems)
      const menuMap = new Map();
      const roots = [];

      allowedMenus.forEach((m) => {
        const idStr = m._id ? m._id.toString() : String(m.id || m.menuId);
        const itemObj = {
          ...m,
          id: idStr,
          subItems: [],
        };
        menuMap.set(idStr, itemObj);
        if (m.menuId !== undefined && m.menuId !== null) {
          menuMap.set(String(m.menuId), itemObj);
        }
      });

      allowedMenus.forEach((m) => {
        const idStr = m._id ? m._id.toString() : String(m.id || m.menuId);
        const item = menuMap.get(idStr);
        let parentKey = null;

        if (m.parentId !== null && m.parentId !== undefined && m.parentId !== '' && m.parentId !== 'none') {
          if (typeof m.parentId === 'object' && m.parentId) {
            parentKey = (m.parentId._id || m.parentId.id || m.parentId.menuId || '').toString();
          } else {
            parentKey = String(m.parentId);
          }
        }

        if (parentKey && menuMap.has(parentKey) && menuMap.get(parentKey) !== item) {
          const parent = menuMap.get(parentKey);
          if (!parent.subItems.some((s) => s.id === item.id || (s.menuId && s.menuId === item.menuId) || s.label === item.name)) {
            parent.subItems.push({
              label: item.name,
              nameNepali: item.menuNameNepali || '',
              path: item.path,
              id: item.id,
              menuId: item.menuId,
              order: item.order || 0,
              icon: item.icon,
              isSinglePage: item.isSinglePage,
              isPrimary: item.isPrimary,
            });
          }
        } else {
          roots.push(item);
        }
      });

      // Filter out empty parent categories if user has no access to any of its children
      const finalRoots = roots.filter((root) => {
        if (['Order', 'Task', 'Account', 'Accounts', 'Logs', 'Setting'].includes(root.name) && (!root.subItems || root.subItems.length === 0)) {
          return false;
        }
        return true;
      });

      // Sort roots by display order
      finalRoots.sort((a, b) => (a.order || 0) - (b.order || 0));
      finalRoots.forEach((r) => {
        if (Array.isArray(r.subItems)) {
          r.subItems.sort((a, b) => (a.order || 0) - (b.order || 0));
        }
      });

      const resultData = {
        menus: finalRoots,
        userRole,
        effectivePermissions: Array.from(effectivePermissions),
      };

      await redisService.set(cacheKey, resultData, 180);

      return ApiResponse.success(resultData);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 500);
    }
  }

  /**
   * Returns all menus for the Menu Management CRUD page
   */
  async getAllMenus() {
    try {
      const menus = await Menu.find({
        name: { $nin: ['Setting', 'Settings', 'Main Setup Layout', 'General Setup', 'Office Setup', 'Company Setup', 'Department Branch Setup', 'Department Setup', 'Level Designation'] },
        path: { $not: /^\/settings/ },
      })
        .sort({ order: 1, menuId: 1, createdAt: 1 })
        .lean();

      return ApiResponse.success(
        menus.map((m) => ({ ...m, id: m._id.toString() }))
      );
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 500);
    }
  }

  /**
   * Creates a new dynamic menu / page entry
   */
  async createMenu(data) {
    try {
      if (!data.name || !data.path) {
        return ApiResponse.fail('Name and Path are required', [], 400);
      }

      let menuId = data.menuId;
      if (menuId === undefined || menuId === null || menuId === '') {
        const maxMenu = await Menu.findOne({ menuId: { $ne: null } })
          .sort({ menuId: -1 })
          .lean();
        menuId = (maxMenu?.menuId || 70) + 1;
      } else {
        menuId = Number(menuId);
      }

      let parentId = null;
      if (data.parentId !== undefined && data.parentId !== null && data.parentId !== '' && data.parentId !== 'none') {
        parentId = data.parentId;
      }

      let childId = null;
      if (data.childId !== undefined && data.childId !== null && data.childId !== '' && data.childId !== 'none') {
        childId = data.childId;
      }

      const menu = new Menu({
        ...data,
        menuId,
        parentId,
        childId,
        menuNameNepali: data.menuNameNepali || '',
        isSinglePage: Boolean(data.isSinglePage),
        isPrimary: Boolean(data.isPrimary),
        isChild: Boolean(data.isChild),
        isNotParent: data.isNotParent !== undefined ? Boolean(data.isNotParent) : true,
        isNotChild: data.isNotChild !== undefined ? Boolean(data.isNotChild) : true,
        menuCode: data.menuCode || '',
        path: data.path.startsWith('/') ? data.path : `/${data.path}`,
        roles: data.roles || ['admin'],
      });

      await menu.save();
      await redisService.delByPattern('ecommerce:menus:*');
      return ApiResponse.success(menu, ['Menu created successfully']);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  /**
   * Updates a dynamic menu entry
   */
  async updateMenu(id, data) {
    try {
      const updateData = { ...data };
      if ('parentId' in updateData) {
        if (
          updateData.parentId === '' ||
          updateData.parentId === 'none' ||
          updateData.parentId === null
        ) {
          updateData.parentId = null;
        }
      }
      if ('childId' in updateData) {
        if (
          updateData.childId === '' ||
          updateData.childId === 'none' ||
          updateData.childId === null
        ) {
          updateData.childId = null;
        }
      }
      if ('menuId' in updateData && updateData.menuId !== null && updateData.menuId !== undefined) {
        updateData.menuId = Number(updateData.menuId);
      }
      if ('isSinglePage' in updateData) updateData.isSinglePage = Boolean(updateData.isSinglePage);
      if ('isPrimary' in updateData) updateData.isPrimary = Boolean(updateData.isPrimary);
      if ('isChild' in updateData) updateData.isChild = Boolean(updateData.isChild);
      if ('isNotParent' in updateData) updateData.isNotParent = Boolean(updateData.isNotParent);
      if ('isNotChild' in updateData) updateData.isNotChild = Boolean(updateData.isNotChild);

      const updated = await Menu.findByIdAndUpdate(
        id,
        { $set: updateData },
        { new: true, runValidators: true }
      );
      if (!updated) {
        return ApiResponse.fail('Menu not found', [], 404);
      }
      await redisService.delByPattern('ecommerce:menus:*');
      return ApiResponse.success(updated, ['Menu updated successfully']);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  /**
   * Deletes a menu entry (prevents deleting core system menus)
   */
  async deleteMenu(id) {
    try {
      const menu = await Menu.findById(id);
      if (!menu) {
        return ApiResponse.fail('Menu not found', [], 404);
      }
      if (menu.isSystem) {
        return ApiResponse.fail('System core menus cannot be deleted', [], 400);
      }

      await Menu.findByIdAndDelete(id);
      await redisService.delByPattern('ecommerce:menus:*');
      return ApiResponse.success(null, ['Menu deleted successfully']);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 500);
    }
  }

  /**
   * Returns all roles with their permissions and active user counts
   */
  async getRoles() {
    try {
      let roles = await Role.find().lean();

      const defaultRoles = [
        {
          name: 'admin',
          label: 'Super Administrator',
          description: 'Full system control, permissions, users, catalog and analytics access',
          permissions: ['*'],
          isSystem: true,
        },
        {
          name: 'seller',
          label: 'Store Seller / Vendor',
          description: 'Manage own store products, inventory, order fulfillment and vendor metrics',
          permissions: ['products:read', 'products:create', 'products:edit', 'products:delete', 'orders:read', 'orders:update_status', 'pages:seller_orders', 'seller_orders:read', 'seller_orders:update_status', 'dashboard:view'],
          isSystem: true,
        },
        {
          name: 'customer',
          label: 'Store Customer / Buyer',
          description: 'Browse catalog, place orders, write reviews and track order history',
          permissions: ['profile:manage', 'pages:my_orders', 'pages:my_payments'],
          isSystem: true,
        },
        {
          name: 'support',
          label: 'Customer Support Specialist',
          description: 'Assist buyers, view customer orders, manage support tickets and resolve disputes',
          permissions: ['orders:read', 'orders:update_status', 'customers:read', 'support:tickets', 'support:chat'],
          isSystem: false,
        },
        {
          name: 'manager',
          label: 'Store & Inventory Manager',
          description: 'Supervise product catalog, manage stock levels, review categories and fulfillment',
          permissions: ['products:read', 'products:create', 'products:edit', 'categories:read', 'categories:manage', 'orders:read', 'orders:update_status', 'orders:tracking', 'inventory:adjust', 'pages:main_store', 'main_store:read', 'pages:seller_orders', 'seller_orders:read', 'seller_orders:update_status', 'pages:pickup_tasks', 'pages:bulk_deliveries'],
          isSystem: false,
        },
        {
          name: 'pickup_rider',
          label: 'Pickup Rider (Seller to Main Store)',
          description: 'Collect packed items from sellers by area and deliver them to the Main Store Hub',
          permissions: ['pages:pickup_tasks', 'pickup_tasks:read', 'orders:read', 'dashboard:view'],
          isSystem: true,
        },
        {
          name: 'delivery_rider',
          label: 'Delivery Rider (Bulk Hub to Customer)',
          description: 'Deliver dispatched bulk order batches from the Main Store Hub to customers',
          permissions: ['pages:bulk_deliveries', 'bulk_deliveries:read', 'orders:read', 'dashboard:view'],
          isSystem: true,
        },
      ];

      for (const defRole of defaultRoles) {
        const found = roles.find((r) => r.name === defRole.name);
        if (!found) {
          const created = await Role.create(defRole);
          roles.push(created.toObject ? created.toObject() : created);
        }
      }

      const users = await User.aggregate([
        { $group: { _id: '$role', count: { $sum: 1 } } },
      ]);

      const countMap = {};
      users.forEach((u) => {
        const r = (u._id || '').toLowerCase();
        countMap[r] = u.count;
      });

      const rolesWithCounts = roles.map((r) => ({
        ...r,
        id: r._id.toString(),
        userCount: countMap[r.name] || 0,
      }));

      return ApiResponse.success(rolesWithCounts);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 500);
    }
  }

  /**
   * Creates a new role
   */
  async createRole(data) {
    try {
      const name = (data.name || '').toLowerCase().trim().replace(/[\s-]+/g, '_');
      if (!name || !data.label) {
        return ApiResponse.fail('Role name and label are required', [], 400);
      }
      const existing = await Role.findOne({ name });
      if (existing) {
        return ApiResponse.fail(`Role "${name}" already exists`, [], 400);
      }

      const role = new Role({
        name,
        label: data.label.trim(),
        description: data.description?.trim() || '',
        permissions: data.permissions || [],
        isSystem: false,
      });

      await role.save();
      await redisService.delByPattern('ecommerce:menus:*');
      return ApiResponse.success(role, ['Role created successfully']);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  /**
   * Updates role details (label, description, permissions)
   */
  async updateRole(roleName, data) {
    try {
      const updateData = {};
      if (data.label !== undefined) updateData.label = data.label.trim();
      if (data.description !== undefined) updateData.description = data.description.trim();
      if (data.permissions !== undefined) updateData.permissions = data.permissions;

      const role = await Role.findOneAndUpdate(
        { name: roleName.toLowerCase() },
        { $set: updateData },
        { new: true, upsert: true }
      );
      if (!role) {
        return ApiResponse.fail(`Role "${roleName}" not found`, [], 404);
      }
      await redisService.delByPattern('ecommerce:menus:*');
      return ApiResponse.success(role, [`Role "${role.label || roleName}" updated successfully`]);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  /**
   * Updates permissions assigned to a role
   */
  async updateRolePermissions(roleName, permissions) {
    return this.updateRole(roleName, { permissions });
  }

  /**
   * Deletes a custom non-system role
   */
  async deleteRole(roleName) {
    try {
      const role = await Role.findOne({ name: roleName.toLowerCase() });
      if (!role) {
        return ApiResponse.fail(`Role "${roleName}" not found`, [], 404);
      }
      if (role.isSystem) {
        return ApiResponse.fail('System core roles cannot be deleted', [], 400);
      }
      await Role.deleteOne({ _id: role._id });
      await redisService.delByPattern('ecommerce:menus:*');
      return ApiResponse.success(null, [`Role "${role.label}" deleted successfully`]);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  /**
   * Returns all available permissions grouped by category/module
   */
  async getPermissions() {
    try {
      let permissions = await Permission.find().sort({ module: 1, name: 1 }).lean();

      // Fetch all roles to map which roles have each permission
      const roles = await Role.find().lean();

      const computeAction = (code, name) => {
        if (code.startsWith('pages:')) return 'page_access';
        if (code.includes(':create') || name.toLowerCase().includes('create') || name.toLowerCase().includes('add') || name.toLowerCase().includes('submit')) return 'create';
        if (code.includes(':edit') || code.includes(':update') || code.includes(':adjust') || name.toLowerCase().includes('edit') || name.toLowerCase().includes('update') || name.toLowerCase().includes('modify')) return 'edit';
        if (code.includes(':delete') || code.includes(':cancel') || name.toLowerCase().includes('delete') || name.toLowerCase().includes('deactivate') || name.toLowerCase().includes('revoke')) return 'delete';
        if (code.includes(':export') || name.toLowerCase().includes('export') || code.includes(':invoice')) return 'export';
        return 'special';
      };

      const enriched = permissions.map((p) => {
        const associatedRoles = roles
          .filter((r) => Array.isArray(r.permissions) && r.permissions.includes(p.code))
          .map((r) => r.name);

        return {
          ...p,
          id: p._id.toString(),
          action: computeAction(p.code, p.name),
          roles: associatedRoles,
        };
      });

      return ApiResponse.success(enriched);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 500);
    }
  }

  /**
   * Creates a new custom permission
   */
  async createPermission(data) {
    try {
      const code = data.code.toLowerCase().trim().replace(/\s+/g, ':');
      const existing = await Permission.findOne({ code });
      if (existing) {
        return ApiResponse.fail(`Permission code "${code}" already exists`, [], 400);
      }

      const perm = new Permission({
        ...data,
        code,
      });

      await perm.save();
      return ApiResponse.success(perm, ['Permission created successfully']);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  /**
   * Grants/revokes special custom permissions for a specific user
   */
  async assignUserPermissions(userId, customPermissions) {
    try {
      const user = await User.findByIdAndUpdate(
        userId,
        { $set: { customPermissions } },
        { new: true }
      ).select('firstName lastName email role customPermissions');

      if (!user) {
        return ApiResponse.fail('User not found', [], 404);
      }

      await redisService.delByPattern('ecommerce:menus:*');

      return ApiResponse.success(user, [
        `Custom permissions updated for ${user.firstName} ${user.lastName}`,
      ]);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  /**
   * Returns all users with their custom permissions for management
   */
  async getUsersWithPermissions() {
    try {
      const users = await User.find()
        .select('firstName lastName email role customPermissions isActive createdAt')
        .sort({ role: 1, firstName: 1 })
        .lean();

      return ApiResponse.success(
        users.map((u) => ({ ...u, id: u._id.toString() }))
      );
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 500);
    }
  }
}

module.exports = { RbacService };
