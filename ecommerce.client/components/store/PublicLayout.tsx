import React, { useEffect, useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import {
  ShoppingOutlined,
  AppstoreOutlined,
  UserOutlined,
  LogoutOutlined,
  FileTextOutlined,
  ShopOutlined,
  CheckCircleOutlined,
  ThunderboltFilled,
  FullscreenOutlined,
  FullscreenExitOutlined,
} from '@ant-design/icons';
import {
  Truck,
  RotateCcw,
  Headphones,
  Mail,
  Phone,
  MapPin,
  ArrowRight,
  CheckCircle2,
  Search,
  Heart,
  X,
  Trash2,
  Clock,
  TrendingUp,
  ShoppingBag,
} from 'lucide-react';
import { Badge, Avatar, Modal, Drawer, Tag, Spin, Popover } from 'antd';
import { useCart } from '../../context/CartContext';
import { CartDrawer } from './CartDrawer';
import { useAuth } from 'auth-client/hooks/useAuth';
import { AppButton, StatusBadge } from 'shared-components';
import { ecommerceService } from '../../services/EcommerceAPIService';
import { Order } from '../../types/ecommerce.types';

export const PublicLayout: React.FC = () => {
  const { cartCount, setIsCartOpen } = useCart();
  const { user, isAuthenticated, logout, formattedExpiry } = useAuth();
  const navigate = useNavigate();

  const userRole = (user?.role || '').toLowerCase();
  const isSeller = userRole === 'seller';
  const isAdmin = userRole === 'admin';
  const isCustomer = userRole === 'customer' || userRole === 'user';

  // Fullscreen Mode
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  // Customer Orders Modal
  const [isOrdersModalOpen, setIsOrdersModalOpen] = useState(false);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Navbar Search Drawer & Wishlist
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [navSearchQuery, setNavSearchQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('ecommerce_recent_searches');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const popularSearches = [
    'Singing Bowl',
    'Trekking Poles',
    'Smartwatch',
    'Shilajit',
    'Mechanical Keyboard',
    'Sleeping Bag',
  ];

  const [isWishlistModalOpen, setIsWishlistModalOpen] = useState(false);
  const [wishlistItems, setWishlistItems] = useState<
    Array<{ _id: string; name: string; price: number; image?: string }>
  >([]);

  const syncWishlist = () => {
    try {
      const raw = localStorage.getItem('ecommerce_wishlist');
      setWishlistItems(raw ? JSON.parse(raw) : []);
    } catch {
      setWishlistItems([]);
    }
  };

  useEffect(() => {
    syncWishlist();
    window.addEventListener('wishlist-updated', syncWishlist);
    window.addEventListener('storage', syncWishlist);
    return () => {
      window.removeEventListener('wishlist-updated', syncWishlist);
      window.removeEventListener('storage', syncWishlist);
    };
  }, []);

  const removeFromWishlist = (id: string) => {
    const next = wishlistItems.filter((item) => item._id !== id);
    setWishlistItems(next);
    try {
      localStorage.setItem('ecommerce_wishlist', JSON.stringify(next));
      window.dispatchEvent(new Event('wishlist-updated'));
    } catch {
      // Ignore
    }
  };

  const saveRecentSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    const next = [clean, ...recentSearches.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
    setRecentSearches(next);
    try {
      localStorage.setItem('ecommerce_recent_searches', JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const executeSearch = (term: string) => {
    const q = term.trim();
    if (q) saveRecentSearch(q);
    navigate(q ? `/products?q=${encodeURIComponent(q)}` : '/products');
    setIsSearchOpen(false);
  };

  const handleNavSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeSearch(navSearchQuery);
  };

  // Newsletter state
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterSubscribed, setNewsletterSubscribed] = useState(false);

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterSubscribed(true);
    setNewsletterEmail('');
  };

  const openMyOrders = async () => {
    setIsOrdersModalOpen(true);
    setLoadingOrders(true);
    try {
      const res = await ecommerceService.getOrders({ limit: 50 });
      if (res.success && res.data) {
        setCustomerOrders(res.data.orders);
      }
    } catch {
      // Failed to load
    } finally {
      setLoadingOrders(false);
    }
  };

  return (
    <div className="customer-storefront min-h-screen bg-white text-slate-800 flex flex-col antialiased">
      {/* Top Banner Notice (Height: 36px) */}
      <div className="h-9 bg-[#0096C7] text-white text-xs font-semibold px-4 text-center tracking-wide flex items-center justify-center gap-2 shrink-0 print:hidden">
        <ThunderboltFilled className="text-amber-300 text-xs" />
        <span>Himalaya Online Shop: Free Nationwide Delivery on orders over $150</span>
      </div>

      {/* Main Navbar (Height: 64px) */}
      <header className="h-16 sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs shrink-0 print:hidden">
        <div className="w-[98vw] max-w-[98vw] mx-auto px-2 sm:px-4 h-full flex items-center justify-between gap-4">
          {/* Brand */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <img
              src="/images/logo.png"
              alt="Himalaya Online Shop"
              className="h-10 w-auto max-w-[200px] object-contain group-hover:scale-105 transition-transform"
            />
          </Link>

          {/* Navigation Links */}
          <nav className="hidden sm:flex items-center gap-2">
            <Link
              to="/"
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:text-[#0096C7] hover:bg-slate-50 transition-colors"
            >
              Home
            </Link>
            <Link
              to="/products"
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-800 hover:text-[#0096C7] hover:bg-sky-50/70 transition-colors flex items-center gap-1.5"
            >
              <AppstoreOutlined className="text-sky-600" />
              <span>Catalog & Categories</span>
            </Link>
            <Link
              to="/about"
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:text-[#0096C7] hover:bg-slate-50 transition-colors"
            >
              About Us
            </Link>
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Search Drawer Trigger */}
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              className="w-9 h-9 inline-flex items-center justify-center text-slate-700 hover:text-[#0096C7] rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              title="Search Products"
            >
              <Search className="w-5 h-5" />
            </button>

            {/* Wishlist Trigger */}
            <button
              type="button"
              onClick={() => setIsWishlistModalOpen(true)}
              className="relative w-9 h-9 inline-flex items-center justify-center text-slate-700 hover:text-rose-500 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              title="Wishlist"
            >
              <Badge count={wishlistItems.length} size="small" offset={[2, -2]} className="flex items-center justify-center">
                <Heart className="w-5 h-5" />
              </Badge>
            </button>

            {isAuthenticated ? (
              <>
                {/* Shopping Bag Trigger */}
                <button
                  type="button"
                  onClick={() => setIsCartOpen(true)}
                  className="relative w-9 h-9 inline-flex items-center justify-center text-slate-700 hover:text-[#0096C7] rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                  title="Shopping Cart"
                >
                  <Badge count={cartCount} size="small" offset={[2, -2]} className="flex items-center justify-center">
                    <ShoppingBag className="w-5 h-5" />
                  </Badge>
                </button>

                {/* Account Menu (replaces Sign In when authenticated) */}
                <Popover
                  trigger="click"
                  placement="bottomRight"
                  content={
                    <div className="w-56 p-1 space-y-2 select-none">
                      <div className="p-2 border-b border-slate-100 flex items-center gap-2.5">
                        <Avatar
                          shape="circle"
                          style={{
                            backgroundColor: isSeller ? '#f97316' : '#0284c7',
                            color: '#fff',
                          }}
                          icon={<UserOutlined />}
                          size="middle"
                        >
                          {user?.firstName?.[0] || 'U'}
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-slate-900 text-xs truncate">
                            {user?.firstName} {user?.lastName}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {user?.email}
                          </div>
                          <div className="mt-1">
                            <span className="inline-block px-1.5 py-0.5 rounded-lg text-[10px] font-semibold bg-slate-100 text-slate-600 uppercase">
                              {user?.role || 'Customer'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <button
                          onClick={openMyOrders}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                        >
                          <FileTextOutlined className="text-slate-400" />
                          <span>My Orders</span>
                        </button>

                        <Link
                          to="/portal"
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors text-left"
                        >
                          <ShopOutlined className="text-slate-400" />
                          <span>
                            {isSeller
                              ? 'Seller Dashboard'
                              : isAdmin
                              ? 'Admin Dashboard'
                              : 'Admin Portal'}
                          </span>
                        </Link>

                        <button
                          type="button"
                          onClick={toggleFullscreen}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                        >
                          {isFullscreen ? (
                            <FullscreenExitOutlined className="text-slate-400" />
                          ) : (
                            <FullscreenOutlined className="text-slate-400" />
                          )}
                          <span>{isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}</span>
                        </button>

                        <button
                          onClick={() => {
                            logout();
                            navigate('/', { replace: true, state: null });
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer text-left"
                        >
                          <LogoutOutlined className="text-rose-500" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  }
                >
                  <button
                    type="button"
                    className="flex items-center justify-center p-0.5 rounded-full hover:ring-2 hover:ring-[#0096C7]/30 transition-all cursor-pointer"
                    title={`Account: ${user?.firstName} (${user?.role}) • Session Expiry: ${formattedExpiry || '24h'}`}
                  >
                    <Avatar
                      shape="circle"
                      style={{
                        backgroundColor: isSeller ? '#f97316' : '#0284c7',
                        color: '#fff',
                      }}
                      icon={<UserOutlined />}
                      size="default"
                    >
                      {user?.firstName?.[0] || 'U'}
                    </Avatar>
                  </button>
                </Popover>
              </>
            ) : (
              <>
                {/* Shopping Bag Trigger */}
                <button
                  type="button"
                  onClick={() => setIsCartOpen(true)}
                  className="relative w-9 h-9 inline-flex items-center justify-center text-slate-700 hover:text-[#0096C7] rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                  title="Shopping Cart"
                >
                  <Badge count={cartCount} size="small" offset={[2, -2]} className="flex items-center justify-center">
                    <ShoppingBag className="w-5 h-5" />
                  </Badge>
                </button>

                {/* Sign In Button */}
                <Link to="/login">
                  <AppButton size="middle" className="rounded-lg">
                    Sign In
                  </AppButton>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Cart Drawer */}
      <CartDrawer />

      {/* Search Drawer (Bottom-to-Top, Transparent Black) */}
      <Drawer
        open={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        placement="bottom"
        height="90vh"
        closable={false}
        rootClassName="search-transparent-drawer"
        styles={{
          mask: { backgroundColor: 'rgba(15, 23, 42, 0.84)', backdropFilter: 'blur(8px)' },
          wrapper: { boxShadow: 'none' },
          content: { backgroundColor: 'transparent', boxShadow: 'none' },
          body: { padding: '24px 16px', backgroundColor: 'transparent' },
        }}
      >
        <div className="w-[98vw] max-w-3xl mx-auto space-y-6 pt-2">
          {/* Top Header & Close */}
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-widest text-white">
              Search Store
            </span>
            <button
              type="button"
              onClick={() => setIsSearchOpen(false)}
              className="p-2 rounded-full text-white hover:text-slate-300 transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Solid Search Input Row */}
          <form onSubmit={handleNavSearchSubmit} className="flex items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                autoFocus
                value={navSearchQuery}
                onChange={(e) => setNavSearchQuery(e.target.value)}
                placeholder="Search products, brands, or categories..."
                className="w-full pl-11 pr-10 py-3 rounded-xl bg-white text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
              />
              {navSearchQuery && (
                <button
                  type="button"
                  onClick={() => setNavSearchQuery('')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  title="Clear"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="px-6 py-3 rounded-xl bg-[#0284c7] hover:bg-[#0096C7] text-white font-bold text-xs transition-colors cursor-pointer shrink-0"
            >
              Search
            </button>
          </form>

          {/* Recent Searches (Transparent Pills, Solid Text) */}
          {recentSearches.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-white">
                  <Clock className="w-3.5 h-3.5 text-[#38bdf8]" />
                  <span>Recent Searches</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setRecentSearches([]);
                    try {
                      localStorage.removeItem('ecommerce_recent_searches');
                    } catch {
                      // Ignore
                    }
                  }}
                  className="text-[11px] font-semibold text-slate-300 hover:text-rose-400 cursor-pointer"
                >
                  Clear All
                </button>
              </div>
              <div className="flex flex-wrap gap-3">
                {recentSearches.map((term) => (
                  <button
                    key={`recent-${term}`}
                    type="button"
                    onClick={() => {
                      setNavSearchQuery(term);
                      executeSearch(term);
                    }}
                    className="inline-flex items-center gap-1.5 py-1 text-xs font-semibold text-white hover:text-[#38bdf8] transition-colors cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5 text-slate-300" />
                    <span>{term}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Popular Searches (Transparent, Solid Text) */}
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-white">
              <TrendingUp className="w-3.5 h-3.5 text-[#f97316]" />
              <span>Popular Searches</span>
            </div>
            <div className="flex flex-wrap gap-4">
              {popularSearches.map((term) => (
                <button
                  key={`pop-${term}`}
                  type="button"
                  onClick={() => {
                    setNavSearchQuery(term);
                    executeSearch(term);
                  }}
                  className="inline-flex items-center gap-1.5 py-1 text-xs font-semibold text-white hover:text-[#f97316] transition-colors cursor-pointer"
                >
                  <span>{term}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </Drawer>

      {/* Wishlist Modal */}
      <Modal
        open={isWishlistModalOpen}
        onCancel={() => setIsWishlistModalOpen(false)}
        footer={null}
        title={
          <div className="flex items-center gap-2 font-bold text-slate-900 text-base">
            <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
            <span>My Wishlist ({wishlistItems.length})</span>
          </div>
        }
        width={520}
      >
        <div className="py-2">
          {wishlistItems.length === 0 ? (
            <div className="py-10 text-center text-slate-400">
              <Heart className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-600">Your wishlist is empty</p>
              <p className="text-xs text-slate-400 mt-1">
                Tap the heart icon on any product to save it for later.
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
              {wishlistItems.map((item) => (
                <div
                  key={item._id}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-50"
                >
                  <Link
                    to={`/product/${item._id}`}
                    onClick={() => setIsWishlistModalOpen(false)}
                    className="flex items-center gap-3 min-w-0 flex-1"
                  >
                    <img
                      src={item.image || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=80'}
                      alt={item.name}
                      className="w-12 h-12 rounded-lg object-cover shrink-0 bg-white"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-slate-900 text-[13px] truncate">{item.name}</div>
                      <div className="text-xs font-semibold text-[#0284c7] mt-0.5">
                        ${Number(item.price || 0).toFixed(2)}
                      </div>
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={() => removeFromWishlist(item._id)}
                    className="p-2 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                    title="Remove from wishlist"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      {/* Customer Orders Modal */}
      <Modal
        open={isOrdersModalOpen}
        onCancel={() => setIsOrdersModalOpen(false)}
        footer={null}
        title={
          <div className="flex items-center gap-2 font-bold text-slate-900 text-base">
            <FileTextOutlined className="text-[#0096C7]" />
            <span>My Order History</span>
          </div>
        }
        width={700}
      >
        <div className="py-2">
          {loadingOrders ? (
            <div className="space-y-3 py-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="p-4 rounded-lg border border-slate-100 bg-slate-50 space-y-2.5">
                  <div className="flex justify-between">
                    <div className="w-28 h-3.5 bg-slate-200 animate-pulse rounded-lg" />
                    <div className="w-16 h-3.5 bg-slate-200 animate-pulse rounded-lg" />
                  </div>
                  <div className="w-48 h-3 bg-slate-200 animate-pulse rounded-lg" />
                </div>
              ))}
            </div>
          ) : customerOrders.length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <ShoppingOutlined className="text-4xl text-slate-300 mb-2" />
              <p className="text-sm font-medium text-slate-600">No orders placed yet</p>
              <p className="text-xs text-slate-400 mt-1">Start shopping on Himalaya Online Shop!</p>
            </div>
          ) : (
            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
              {customerOrders.map((order) => (
                <div
                  key={order._id || order.id}
                  className="p-4 rounded-lg border border-slate-200 bg-white shadow-2xs hover:border-[#0096C7]/40 transition-colors space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div>
                      <span className="font-mono text-xs font-bold text-[#0096C7]">
                        {order.orderNumber}
                      </span>
                      <div className="text-[11px] text-slate-400">
                        {new Date(order.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={order.orderStatus} />
                    </div>
                  </div>

                  {/* Items List */}
                  <div className="space-y-2">
                    {order.items?.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={item.image || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=80'}
                            alt={item.name}
                            className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                          <div>
                            <div className="font-semibold text-slate-800">{item.name}</div>
                            <div className="text-slate-400 text-[11px]">Qty: {item.quantity}</div>
                          </div>
                        </div>
                        <div className="font-bold text-slate-800">
                          ${(item.price * item.quantity).toFixed(2)}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Order Summary & Tracking */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                    <div>
                      {order.trackingNumber ? (
                        <div className="flex items-center gap-1.5 text-slate-600 font-mono text-[11px]">
                          <Truck className="w-3.5 h-3.5 text-[#0096C7]" />
                          <span>Tracking: {order.trackingNumber}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-[11px]">Preparing for shipment</span>
                      )}
                    </div>
                    <div className="text-right">
                      <span className="text-slate-500 text-xs mr-2">Total Paid:</span>
                      <span className="text-base font-extrabold text-slate-900">
                        ${order.totalAmount?.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      {/* Main View */}
      <main className="flex-1 w-full">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="mt-4 bg-white text-slate-700 border-t border-slate-200 font-normal font-['Inter','Poppins',system-ui,sans-serif] subpixel-antialiased [text-rendering:optimizeLegibility] print:hidden">
        <div className="w-[98vw] max-w-[98vw] mx-auto px-2 sm:px-4 py-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 pb-6 border-b border-slate-200">
            {/* Brand & Contact */}
            <div className="lg:col-span-4 space-y-4">
              <Link to="/" className="inline-flex items-center">
                <img
                  src="/images/logo.png"
                  alt="Himalaya Online Shop"
                  className="h-14 w-auto max-w-[240px] object-contain"
                />
              </Link>
              <p className="text-[12px] leading-relaxed text-slate-700 max-w-sm">
                Your trusted destination for curated products, transparent pricing, and reliable nationwide delivery.
              </p>
              <div className="space-y-2 text-[12px] text-slate-700">
                <div className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-[#0096C7] shrink-0" />
                  <span>support@himalayaonlineshop.com</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-[#0096C7] shrink-0" />
                  <span>+1 (800) 555-0199</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <MapPin className="w-4 h-4 text-[#0096C7] shrink-0" />
                  <span>Fast Nationwide &amp; Express Delivery</span>
                </div>
              </div>
            </div>

            {/* Shop Links */}
            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
                Shop
              </h3>
              <ul className="space-y-2 text-[12px]">
                <li>
                  <Link to="/" className="text-slate-700 hover:text-[#0096C7] inline-flex items-center gap-1.5 transition-colors">
                    Home
                  </Link>
                </li>
                <li>
                  <Link to="/products" className="text-slate-700 hover:text-[#0096C7] inline-flex items-center gap-1.5 transition-colors">
                    All Products
                  </Link>
                </li>
                <li>
                  <Link to="/categories" className="text-slate-700 hover:text-[#0096C7] inline-flex items-center gap-1.5 transition-colors">
                    Categories
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setIsCartOpen(true)}
                    className="text-slate-700 hover:text-[#0096C7] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    Shopping Cart
                  </button>
                </li>
                <li>
                  <Link to="/checkout" className="text-slate-700 hover:text-[#0096C7] inline-flex items-center gap-1.5 transition-colors">
                    Checkout
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="text-slate-700 hover:text-[#0096C7] inline-flex items-center gap-1.5 transition-colors">
                    About Us
                  </Link>
                </li>
              </ul>
            </div>

            {/* Account Links */}
            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
                Account
              </h3>
              <ul className="space-y-2 text-[12px]">
                <li>
                  <button
                    type="button"
                    onClick={() => (isAuthenticated ? openMyOrders() : navigate('/login'))}
                    className="text-slate-700 hover:text-[#0096C7] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    My Orders
                  </button>
                </li>
                {!isAuthenticated ? (
                  <>
                    <li>
                      <Link to="/login" className="text-slate-700 hover:text-[#0096C7] inline-flex items-center gap-1.5 transition-colors">
                        Sign In
                      </Link>
                    </li>
                    <li>
                      <Link to="/register" className="text-slate-700 hover:text-[#0096C7] inline-flex items-center gap-1.5 transition-colors">
                        Create Account
                      </Link>
                    </li>
                  </>
                ) : (
                  (isSeller || isAdmin) && (
                    <li>
                      <Link to="/portal" className="text-slate-700 hover:text-[#0096C7] inline-flex items-center gap-1.5 transition-colors">
                        {isSeller ? 'Seller Dashboard' : 'Admin Dashboard'}
                      </Link>
                    </li>
                  )
                )}
              </ul>
            </div>

            {/* Newsletter & Trust */}
            <div className="lg:col-span-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
                Stay in the Loop
              </h3>
              <p className="text-[12px] text-slate-700 leading-relaxed">
                Get updates on new arrivals, seasonal offers, and exclusive deals.
              </p>

              {newsletterSubscribed ? (
                <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Thanks for subscribing! We&apos;ll keep you updated.</span>
                </div>
              ) : (
                <form onSubmit={handleNewsletterSubmit} className="flex items-center gap-2">
                  <input
                    type="email"
                    required
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder="Enter your email"
                    aria-label="Email address for newsletter"
                    className="flex-1 min-w-0 rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2 text-xs text-slate-900 placeholder:text-neutral-500 placeholder:font-normal focus:outline-none focus:bg-white focus:border-[#0096C7] focus:ring-1 focus:ring-[#0096C7] transition-colors"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0096C7] hover:bg-[#007ea8] text-white font-semibold text-xs px-4 py-2 transition-colors shrink-0 cursor-pointer"
                  >
                    <span>Subscribe</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-600">
            <p>
              &copy; {new Date().getFullYear()} Himalaya Online Shop. All rights reserved.
            </p>
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#0096C7]" />
                <span>Free Shipping over $150</span>
              </span>
              <span className="text-slate-300">&bull;</span>
              <span className="inline-flex items-center gap-1.5">
                <RotateCcw className="w-3.5 h-3.5 text-[#f97316]" />
                <span>30-Day Returns</span>
              </span>
              <span className="text-slate-300">&bull;</span>
              <span className="inline-flex items-center gap-1.5">
                <Headphones className="w-3.5 h-3.5 text-[#0096C7]" />
                <span>24/7 Support</span>
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export const StoreLayout = PublicLayout;
export default PublicLayout;
