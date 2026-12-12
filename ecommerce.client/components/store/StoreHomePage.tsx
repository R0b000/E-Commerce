import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ShoppingOutlined,
  StarFilled,
  SearchOutlined,
  ThunderboltFilled,
  ThunderboltOutlined,
  PlusOutlined,
  CloseOutlined,
  CheckCircleOutlined,
  LeftOutlined,
  RightOutlined,
  ClockCircleOutlined,
  QrcodeOutlined,
  FireOutlined,
  ArrowRightOutlined,
  AppstoreOutlined,
  CopyOutlined,
  GiftOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { Tag, Spin, Input, Rate, Form, Select } from 'antd';
import {
  Laptop,
  Shirt,
  Home,
  Sparkles,
  Dumbbell,
  Gamepad2,
  BookOpen,
  PawPrint,
  Watch,
  Headphones,
  ShoppingBag,
  LayoutGrid,
  Award,
  Heart,
} from 'lucide-react';
import { ecommerceService } from '../../services/EcommerceAPIService';
import { Product, Category, BannerItem } from '../../types/ecommerce.types';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { AppCard, AppButton, AppModal, CardSkeleton } from 'shared-components';
import { ProductQrModal } from '../admin/products/ProductQrModal';
import { INITIAL_POPULAR_BRANDS } from '../admin/brands/BrandManagement';

export const StoreHomePage: React.FC = () => {
  const navigate = useNavigate();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [qrModalProduct, setQrModalProduct] = useState<Product | null>(null);
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const dragStartX = useRef<number | null>(null);
  const didDrag = useRef(false);

  const [searchParams] = useSearchParams();
  const productParam = searchParams.get('product') || searchParams.get('viewProduct');

  const { addToCart } = useCart();
  const { showToast } = useToast();
  const [wishlist, setWishlist] = useState<Set<string>>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('ecommerce_wishlist') || '[]');
      return new Set(saved.map((item: { _id: string }) => item._id));
    } catch {
      return new Set();
    }
  });

  useEffect(() => {
    const sync = () => {
      try {
        const saved = JSON.parse(localStorage.getItem('ecommerce_wishlist') || '[]');
        setWishlist(new Set(saved.map((item: { _id: string }) => item._id)));
      } catch {
        setWishlist(new Set());
      }
    };
    window.addEventListener('wishlist-updated', sync);
    return () => window.removeEventListener('wishlist-updated', sync);
  }, []);

  const toggleWishlist = (product: Product, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const productId = (product._id || product.id) as string;
    const isSaved = wishlist.has(productId);
    setWishlist((prev) => {
      const next = new Set(prev);
      if (isSaved) next.delete(productId);
      else next.add(productId);
      return next;
    });
    try {
      const current = JSON.parse(localStorage.getItem('ecommerce_wishlist') || '[]');
      const updated = isSaved
        ? current.filter((item: { _id: string }) => item._id !== productId)
        : [
            ...current.filter((item: { _id: string }) => item._id !== productId),
            {
              _id: productId,
              name: product.name,
              price: product.salePrice ?? product.price,
              image: product.images?.[0],
            },
          ];
      localStorage.setItem('ecommerce_wishlist', JSON.stringify(updated));
      window.dispatchEvent(new Event('wishlist-updated'));
    } catch {
      // Ignore
    }
    showToast(isSaved ? 'Removed from wishlist' : 'Saved to wishlist', isSaved ? 'info' : 'success');
  };

  // Daraz-style Flash Sale real-time Countdown Timer
  const [flashTime, setFlashTime] = useState({
    hours: 5,
    minutes: 42,
    seconds: 18,
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setFlashTime((prev) => {
        if (prev.seconds > 0) {
          return { ...prev, seconds: prev.seconds - 1 };
        } else if (prev.minutes > 0) {
          return { ...prev, minutes: 59, seconds: 59 };
        } else if (prev.hours > 0) {
          return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
        } else {
          return { hours: 12, minutes: 0, seconds: 0 };
        }
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Daraz-style Flash Sale Deals
  const flashSaleProducts = useMemo(() => {
    if (!products.length) return [];
    const withSale = products.filter((p) => p.salePrice && p.salePrice < p.price);
    const standard = products.filter((p) => !p.salePrice || p.salePrice >= p.price);
    const pool = [...withSale, ...standard].slice(0, 6);

    return pool.map((p, idx) => {
      const regularPrice = p.price;
      const finalSalePrice =
        p.salePrice && p.salePrice < regularPrice
          ? p.salePrice
          : Math.round(regularPrice * 0.72 * 100) / 100;
      const discountPercent = Math.max(
        15,
        Math.round(((regularPrice - finalSalePrice) / regularPrice) * 100)
      );
      const itemsSold = 10 + ((idx * 7) % 25);
      const itemsLeft = Math.max(2, (p.stock || 25) - itemsSold);
      const percentSold = Math.min(92, Math.round((itemsSold / (itemsSold + itemsLeft)) * 100));

      return {
        ...p,
        finalSalePrice,
        discountPercent,
        itemsSold,
        itemsLeft,
        percentSold,
      };
    });
  }, [products]);

  // Curate top 2-3 trending categories with active products & counts
  const trendingCategories = useMemo(() => {
    if (!categories.length || !products.length) return [];
    const countMap: Record<string, { count: number; products: Product[] }> = {};
    products.forEach((p) => {
      const catId = typeof p.category === 'object' ? (p.category?._id || p.category?.id) : p.category;
      if (!catId) return;
      if (!countMap[catId]) {
        countMap[catId] = { count: 0, products: [] };
      }
      countMap[catId].count += 1;
      countMap[catId].products.push(p);
    });

    return categories
      .map((cat) => {
        const catId = (cat._id || cat.id || '') as string;
        const info = countMap[catId] || { count: 0, products: [] };
        return {
          ...cat,
          productCount: info.count,
          topProducts: info.products.slice(0, 5),
        };
      })
      .filter((cat) => cat.productCount > 0)
      .sort((a, b) => b.productCount - a.productCount)
      .slice(0, 3);
  }, [categories, products]);

  // Top Brands ranked by purchase / popularity score using the real Brand Management registry + products
  const topBrands = useMemo(() => {
    if (!products.length) return [];

    type BrandEntry = {
      name: string;
      description: string;
      score: number;
      productCount: number;
      image: string;
      isActive: boolean;
    };

    const brandMap = new Map<string, BrandEntry>();

    // 1. Seed from BrandManagement's INITIAL_POPULAR_BRANDS
    INITIAL_POPULAR_BRANDS.forEach((b) => {
      brandMap.set(b.name.toLowerCase(), {
        name: b.name,
        description: b.desc,
        score: 0,
        productCount: 0,
        image: b.logo,
        isActive: true,
      });
    });

    // 2. Merge custom / edited brands from BrandManagement localStorage
    try {
      const saved = localStorage.getItem('ecommerce_custom_brands');
      if (saved) {
        const customBrands: Array<{
          name: string;
          description?: string;
          logo?: string;
          isActive?: boolean;
        }> = JSON.parse(saved);
        customBrands.forEach((cb) => {
          const key = (cb.name || '').trim().toLowerCase();
          if (!key) return;
          const existing = brandMap.get(key);
          brandMap.set(key, {
            name: cb.name,
            description: cb.description || existing?.description || '',
            score: existing?.score || 0,
            productCount: existing?.productCount || 0,
            image: cb.logo || existing?.image || '',
            isActive: cb.isActive !== undefined ? cb.isActive : true,
          });
        });
      }
    } catch {
      // Ignore storage errors
    }

    // 3. Aggregate real product & purchase counts from catalog
    products.forEach((p) => {
      const rawBrand = (p.brand || '').trim();
      if (!rawBrand) return;
      const key = rawBrand.toLowerCase();
      const productScore =
        (p as Product & { soldCount?: number; totalSold?: number }).soldCount ??
        (p as Product & { totalSold?: number }).totalSold ??
        (p.numReviews > 0 ? p.numReviews : p.isFeatured ? 5 : 1);

      const existing = brandMap.get(key) || {
        name: rawBrand,
        description: p.shortDescription || '',
        score: 0,
        productCount: 0,
        image: p.images?.[0] || '',
        isActive: true,
      };

      existing.score += productScore;
      existing.productCount += 1;
      if (!existing.image && p.images?.[0]) {
        existing.image = p.images[0];
      }
      brandMap.set(key, existing);
    });

    return Array.from(brandMap.values())
      .filter((b) => b.isActive)
      .sort((a, b) => b.score - a.score || b.productCount - a.productCount)
      .slice(0, 3);
  }, [products]);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [prodRes, catRes, bannerRes] = await Promise.all([
          ecommerceService.getProducts({ limit: 100, status: 'active' }),
          ecommerceService.getCategories(),
          ecommerceService.getActiveBanners({ position: 'hero_main' }),
        ]);
        if (prodRes.success && prodRes.data) {
          setProducts(prodRes.data.products);
        }
        if (catRes.success && catRes.data) {
          setCategories(catRes.data);
        }
        if (bannerRes.success && bannerRes.data) {
          setBanners(bannerRes.data);
        }
      } catch {
        showToast('Failed to load store catalog', 'error');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Direct Product QR scan listener (?product=... or ?viewProduct=...)
  useEffect(() => {
    if (!productParam) return;
    const match = products.find(
      (p) =>
        (p._id && p._id.toString() === productParam) ||
        (p.id && p.id.toString() === productParam) ||
        (p.sku && p.sku.toLowerCase() === productParam.toLowerCase())
    );
    if (match) {
      navigate(`/product/${match._id || match.id}`);
    } else if (!loading) {
      ecommerceService
        .getProduct(productParam)
        .then((res) => {
          if (res.success && res.data) {
            navigate(`/product/${res.data._id || res.data.id}`);
          }
        })
        .catch(() => {});
    }
  }, [productParam, products, loading]);

  // Auto-cycle through scheduled active banners every 7 seconds
  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentBannerIndex((prev) => (prev + 1) % banners.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [banners.length]);

  const handleBannerCtaClick = (banner: BannerItem, link?: string) => {
    ecommerceService.recordBannerClick(banner._id).catch(() => {});
    if (link) {
      if (link.startsWith('http')) {
        window.open(link, '_blank');
      } else if (link.startsWith('/#')) {
        const elementId = link.replace('/#', '');
        const elem = document.getElementById(elementId);
        if (elem) {
          elem.scrollIntoView({ behavior: 'smooth' });
        } else {
          window.location.hash = elementId;
        }
      } else {
        window.location.href = link;
      }
    }
  };

  const handleAddToCart = (product: Product, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    addToCart(product, 1);
    showToast(`Added ${product.name} to your bag`, 'success');
  };

  const getCategoryIcon = (name: string) => {
    const lower = name.toLowerCase();
    const cls = 'w-5 h-5 stroke-[2.25]';
    if (lower.includes('electron') || lower.includes('tech') || lower.includes('computer') || lower.includes('laptop')) return <Laptop className={cls} />;
    if (lower.includes('audio') || lower.includes('headphone') || lower.includes('sound') || lower.includes('music')) return <Headphones className={cls} />;
    if (lower.includes('fashion') || lower.includes('cloth') || lower.includes('apparel') || lower.includes('wear')) return <Shirt className={cls} />;
    if (lower.includes('watch') || lower.includes('accessor') || lower.includes('jewel')) return <Watch className={cls} />;
    if (lower.includes('home') || lower.includes('living') || lower.includes('furniture') || lower.includes('decor')) return <Home className={cls} />;
    if (lower.includes('beauty') || lower.includes('health') || lower.includes('skin') || lower.includes('care')) return <Sparkles className={cls} />;
    if (lower.includes('sport') || lower.includes('fit') || lower.includes('outdoor') || lower.includes('trek')) return <Dumbbell className={cls} />;
    if (lower.includes('toy') || lower.includes('kid') || lower.includes('game')) return <Gamepad2 className={cls} />;
    if (lower.includes('book') || lower.includes('stationery') || lower.includes('office')) return <BookOpen className={cls} />;
    if (lower.includes('pet') || lower.includes('animal')) return <PawPrint className={cls} />;
    return <ShoppingBag className={cls} />;
  };

  return (
    <div className="w-[98vw] max-w-[98vw] mx-auto px-2 sm:px-4 space-y-6 pt-3 pb-8 font-['Nunito_Sans','Poppins',sans-serif]">
      {/* Above-the-fold Hero + Categories Strip: Combined Header (100px) + Hero + Categories = 95vh on Laptop+ (lg) */}
      <div className="flex flex-col gap-4 lg:h-[calc(95vh-112px)] lg:min-h-[520px]">
        {/* Hero Visual Advertisement Slider */}
        {(() => {
          if (loading) {
            return (
              <div className="relative w-full h-[320px] sm:h-[400px] lg:h-auto lg:flex-1 lg:min-h-0 rounded-lg overflow-hidden bg-slate-200/80 animate-pulse" />
            );
          }

          const currentBanner = banners.length > 0 ? banners[currentBannerIndex] : null;

          const handleBannerClick = () => {
            if (didDrag.current) {
              didDrag.current = false;
              return;
            }
            if (currentBanner?.ctaLink) {
              if (currentBanner.ctaLink.startsWith('http')) {
                window.open(currentBanner.ctaLink, '_blank');
              } else {
                navigate(currentBanner.ctaLink);
              }
            } else {
              navigate('/products');
            }
          };

          const handlePointerDown = (e: React.PointerEvent) => {
            dragStartX.current = e.clientX;
            didDrag.current = false;
          };

          const handlePointerUp = (e: React.PointerEvent) => {
            if (dragStartX.current === null || banners.length <= 1) {
              dragStartX.current = null;
              return;
            }
            const deltaX = e.clientX - dragStartX.current;
            dragStartX.current = null;
            if (Math.abs(deltaX) > 40) {
              didDrag.current = true;
              if (deltaX < 0) {
                setCurrentBannerIndex((prev) => (prev + 1) % banners.length);
              } else {
                setCurrentBannerIndex((prev) => (prev - 1 + banners.length) % banners.length);
              }
            }
          };

          return (
            <div
              onClick={handleBannerClick}
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUp}
              onPointerLeave={() => { dragStartX.current = null; }}
              className="group relative w-full h-[320px] sm:h-[400px] lg:h-auto lg:flex-1 lg:min-h-0 rounded-lg overflow-hidden shadow-sm bg-slate-900 cursor-grab active:cursor-grabbing select-none touch-pan-y"
            >
            {/* Banner Image */}
            {currentBanner?.imageUrl ? (
              <img
                key={currentBanner._id || currentBannerIndex}
                src={currentBanner.imageUrl}
                alt={currentBanner.title || 'Promotional Banner'}
                draggable={false}
                className="w-full h-full object-cover pointer-events-none"
              />
            ) : (
              /* Fallback if banner image is missing */
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0369a1] via-[#0096c7] to-[#0284c7] text-white p-8 text-center">
                <span className="text-xs font-bold uppercase tracking-widest text-amber-300 mb-2">
                  Featured Promotion
                </span>
                <h2 className="header-font-size font-black max-w-xl">
                  {currentBanner?.title || 'Authentic Himalayan Craftsmanship'}
                </h2>
                <span className="mt-4 px-6 py-2.5 rounded-lg bg-white text-sky-700 font-bold text-xs uppercase tracking-wider shadow-md hover:bg-amber-400 hover:text-slate-900 transition-colors">
                  Shop Now →
                </span>
              </div>
            )}

            {/* Clean Bottom Pagination Indicators (No Background) */}
            {banners.length > 1 && (
              <div
                className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2"
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
              >
                {banners.map((b, idx) => (
                  <button
                    key={b._id || idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrentBannerIndex(idx);
                    }}
                    className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer drop-shadow ${
                      idx === currentBannerIndex
                        ? 'w-7 bg-[#f97316]'
                        : 'w-2.5 bg-white/60 hover:bg-white'
                    }`}
                    title={b.title || `Slide ${idx + 1}`}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {/* Quick Categories Strip (Real Data, Orange & Blue Theme) */}
      <section aria-label="Shop by Category" className="shrink-0 py-1">
        {loading ? (
          <div className="flex flex-wrap items-center justify-center gap-5 sm:gap-7 py-1">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div key={idx} className="flex flex-col items-center gap-1.5 shrink-0 w-20 animate-pulse">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-slate-100" />
                <div className="w-14 h-3 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : categories.length > 0 ? (
          <div className="flex flex-wrap items-center justify-center gap-5 sm:gap-7 py-1">
            {categories.slice(0, 8).map((cat, idx) => {
              const cId = (cat._id || cat.id || '') as string;
              const isOrange = idx % 2 === 1;
              return (
                <button
                  key={`quick-cat-${cId}`}
                  type="button"
                  onClick={() => navigate(`/products?category=${cId}`)}
                  className="group flex flex-col items-center gap-1.5 shrink-0 w-20 sm:w-24 cursor-pointer focus:outline-none"
                >
                  <div
                    className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center shadow-sm transition-colors duration-200 ${
                      isOrange
                        ? 'bg-orange-50/90 text-[#f97316] group-hover:bg-[#f97316] group-hover:text-white'
                        : 'bg-sky-50/90 text-[#0284c7] group-hover:bg-[#0284c7] group-hover:text-white'
                    }`}
                  >
                    {getCategoryIcon(cat.name)}
                  </div>
                  <span
                    className={`text-font-size font-bold text-slate-700 text-center line-clamp-2 leading-tight w-full transition-colors ${
                      isOrange ? 'group-hover:text-[#ea580c]' : 'group-hover:text-[#0284c7]'
                    }`}
                  >
                    {cat.name}
                  </span>
                </button>
              );
            })}

            {/* View All Categories */}
            <button
              type="button"
              onClick={() => navigate('/categories')}
              className="group flex flex-col items-center gap-1.5 shrink-0 w-20 sm:w-24 cursor-pointer focus:outline-none"
            >
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center bg-slate-50 shadow-sm text-slate-700 transition-colors duration-200 group-hover:bg-[#0284c7] group-hover:text-white">
                <LayoutGrid className="w-5 h-5 stroke-[2.25]" />
              </div>
              <span className="text-font-size font-bold text-slate-700 group-hover:text-[#0284c7] text-center line-clamp-2 leading-tight transition-colors">
                View All
              </span>
            </button>
          </div>
        ) : null}
      </section>
      </div>

      <div id="trending-sections" className="space-y-8">
        {/* Flash Sale Section */}
        {(loading || flashSaleProducts.length > 0) && (
        <section id="flash-sale-section" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            {/* Left: Title & Live Countdown Timer */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <div className="flex items-center gap-2 text-slate-900 font-black header-font-size tracking-tight">
                <ThunderboltFilled className="text-[#f97316] header-font-size" />
                <span>Himalaya Sales</span>
              </div>

              <div className="flex items-center gap-1.5 text-font-size font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded-lg">
                <span className="text-slate-600">Ending in</span>
                <div className="flex items-center gap-1 font-mono font-black">
                  <span className="text-[#0284c7] text-xs min-w-[18px] text-center">
                    {String(flashTime.hours).padStart(2, '0')}
                  </span>
                  <span className="text-slate-400 font-bold">:</span>
                  <span className="text-[#0284c7] text-xs min-w-[18px] text-center">
                    {String(flashTime.minutes).padStart(2, '0')}
                  </span>
                  <span className="text-slate-400 font-bold">:</span>
                  <span className="text-[#f97316] text-xs min-w-[18px] text-center">
                    {String(flashTime.seconds).padStart(2, '0')}
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Shop More Link */}
            <button
              onClick={() => {
                const el = document.getElementById('catalog-grid');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              className="text-font-size font-extrabold text-[#0284c7] hover:text-[#0369a1] transition-colors flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
            >
              <span>SHOP MORE DEALS</span>
              <ArrowRightOutlined className="text-xs" />
            </button>
          </div>

          {/* Flash Sale Cards Grid (6 Items) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {loading
              ? Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={`flash-skeleton-${idx}`}
                    className="bg-white rounded-lg shadow-sm overflow-hidden animate-pulse flex flex-col justify-between"
                  >
                    <div className="aspect-square bg-slate-200" />
                    <div className="p-3 space-y-2.5">
                      <div className="h-3.5 w-4/5 rounded bg-slate-200" />
                      <div className="h-4 w-1/2 rounded bg-slate-200" />
                      <div className="h-1.5 w-full rounded bg-slate-200" />
                      <div className="h-7 w-full rounded-lg bg-slate-200" />
                    </div>
                  </div>
                ))
              : flashSaleProducts.map((p) => {
              const pId = p._id || p.id;
              return (
                <div
                  key={`flash-${pId}`}
                  onClick={() => navigate(`/product/${pId}`)}
                  className="bg-white rounded-lg shadow-sm overflow-hidden group cursor-pointer flex flex-col justify-between"
                >
                  <div className="aspect-square bg-slate-100 overflow-hidden relative">
                    <img
                      src={
                        p.images?.[0] ||
                        'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=400&q=80'
                      }
                      alt={p.name}
                      className="w-full h-full object-cover"
                    />
                    {/* Discount Badge */}
                    <div className="absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-[#f97316] text-white text-[10px] font-black uppercase tracking-wider shadow-sm">
                      -{p.discountPercent}%
                    </div>
                  </div>

                  <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                    <div>
                      <h4 className="font-medium text-slate-900 text-[13px] line-clamp-2 leading-snug">
                        {p.name}
                      </h4>

                      <div className="mt-1.5 flex items-baseline gap-1.5 flex-wrap">
                        <span className="font-black text-emerald-600 text-sm sm:text-base">
                          ${p.finalSalePrice.toFixed(2)}
                        </span>
                        <span className="text-[10px] text-orange-500 line-through">
                          ${p.price.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-slate-100">
                      {/* Urgency Progress Bar */}
                      <div>
                        <div className="flex items-center justify-between text-[9px] font-bold text-slate-500 mb-0.5">
                          <span>{p.itemsSold} Sold</span>
                          <span className="text-[#ea580c]">{p.itemsLeft} Left</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-lg overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-amber-400 to-amber-500 rounded-lg"
                            style={{ width: `${p.percentSold}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={(e) => toggleWishlist(p, e)}
                          className={`p-2 rounded-lg transition-colors cursor-pointer ${
                            wishlist.has(pId as string)
                              ? 'text-rose-500'
                              : 'text-slate-600 hover:text-rose-500'
                          }`}
                          title="Save to Wishlist"
                        >
                          <Heart className={`w-4 h-4 ${wishlist.has(pId as string) ? 'fill-rose-500' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleAddToCart(p, e)}
                          className="p-2 rounded-lg text-[#0284c7] hover:text-[#0369a1] transition-colors cursor-pointer"
                          title="Add to Cart"
                        >
                          <ShoppingBag className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        )}

        {/* Section Header: Trending Category (After Flash Sale) */}
        {trendingCategories.length > 0 && (
          <div className="pt-2">
            <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight">
              Trending Category
            </h2>
          </div>
        )}

        {/* Curated Product Shelves for the Top Trending Categories */}
        {loading ? (
          <section className="space-y-4 pt-2 animate-pulse">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-slate-200" />
                <div className="h-5 w-44 rounded bg-slate-200" />
              </div>
              <div className="h-4 w-16 rounded bg-slate-200" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-5">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div key={`shelf-skel-${idx}`} className="bg-white rounded-lg shadow-sm overflow-hidden">
                  <div className="aspect-square bg-slate-200" />
                  <div className="p-4 space-y-2.5">
                    <div className="h-3.5 w-16 rounded bg-slate-200" />
                    <div className="h-4 w-4/5 rounded bg-slate-200" />
                    <div className="h-3 w-full rounded bg-slate-200" />
                    <div className="pt-2 flex items-center justify-between">
                      <div className="h-5 w-14 rounded bg-slate-200" />
                      <div className="h-7 w-16 rounded-lg bg-slate-200" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : trendingCategories.map((cat) => {
          const cId = (cat._id || cat.id || '') as string;
          return (
            <section key={`shelf-${cId}`} className="space-y-4 pt-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-sky-50 text-[#0284c7] flex items-center justify-center shrink-0">
                    {getCategoryIcon(cat.name)}
                  </div>
                  <h3 className="header-font-size font-bold text-slate-900">{cat.name}</h3>
                </div>

                <button
                  onClick={() => {
                    navigate(`/products?category=${cId}`);
                  }}
                  className="text-xs font-bold text-[#0096C7] hover:text-sky-700 transition-colors flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
                >
                  <span>View All</span>
                  <ArrowRightOutlined className="text-[10px]" />
                </button>
              </div>

              {/* 5 Products in this Trending Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-5">
                {cat.topProducts.map((p) => {
                  const pId = (p._id || p.id || '') as string;
                  return (
                    <div
                      key={`top-${pId}`}
                      onClick={() => navigate(`/product/${pId}`)}
                      className="bg-white rounded-lg shadow-sm overflow-hidden group cursor-pointer flex flex-col justify-between"
                    >
                      <div className="aspect-square bg-slate-100 overflow-hidden relative">
                        <img
                          src={p.images?.[0] || 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=600&q=80'}
                          alt={p.name}
                          className="w-full h-full object-cover"
                        />
                        {p.salePrice && (
                          <span className="absolute top-2.5 left-2.5 bg-rose-500 text-white text-[10px] font-black px-2 py-0.5 rounded-lg uppercase">
                            Sale
                          </span>
                        )}
                      </div>

                      <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-1 text-xs mb-1">
                            <div className="flex items-center gap-1 text-amber-500 font-semibold">
                              <StarFilled />
                              <span>{(p.rating || 5.0).toFixed(1)}</span>
                              <span className="text-slate-400 text-[10px]">({p.numReviews || 0})</span>
                            </div>
                          </div>
                          <h4 className="font-medium text-slate-900 text-[13px] line-clamp-1">
                            {p.name}
                          </h4>
                          <p className="text-xs text-slate-500 line-clamp-2 mt-1">
                            {p.description}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                          <div>
                            <div className="font-extrabold text-slate-900 text-base">
                              ${(p.salePrice ?? p.price).toFixed(2)}
                            </div>
                            {p.salePrice && (
                              <div className="text-[10px] text-slate-400 line-through">
                                ${p.price.toFixed(2)}
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => toggleWishlist(p, e)}
                              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                                wishlist.has(pId)
                                  ? 'text-rose-500'
                                  : 'text-slate-600 hover:text-rose-500'
                              }`}
                              title="Save to Wishlist"
                            >
                              <Heart className={`w-4 h-4 ${wishlist.has(pId) ? 'fill-rose-500' : ''}`} />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleAddToCart(p, e)}
                              className="p-2 rounded-lg text-[#0284c7] hover:text-[#0369a1] transition-colors cursor-pointer"
                              title="Add to Cart"
                            >
                              <ShoppingBag className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}

        {/* Top Brands by Purchase Spotlight */}
        {!loading && topBrands.length > 0 && (
          <section aria-label="Top Brands by Purchase" className="space-y-4 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-sky-50 text-[#0284c7] flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5 stroke-[2.25]" />
                </div>
                <h2 className="header-font-size font-semibold text-slate-900 tracking-tight">
                  Top Brands
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {topBrands.map((brand, idx) => {
              const cardThemes = [
                'bg-emerald-50/80',
                'bg-orange-50/90',
                'bg-sky-50/90',
              ];
              const rankLabels = ['#1 Top Purchased Brand', '#2 Customer Favorite', '#3 Trending Brand'];

              return (
                <div
                  key={`top-brand-${brand.name}`}
                  onClick={() => navigate(`/products?q=${encodeURIComponent(brand.name)}`)}
                  className={`h-28 sm:h-32 rounded-xl shadow-sm flex items-stretch justify-between overflow-hidden group cursor-pointer ${
                    cardThemes[idx % cardThemes.length]
                  }`}
                >
                  <div className="px-5 py-3.5 flex-1 min-w-0 flex flex-col justify-center space-y-1">
                    <span className="block text-font-size font-medium text-slate-600 truncate">
                      {idx < 3 && brand.score > 0
                        ? rankLabels[idx]
                        : brand.productCount > 0
                        ? `${brand.productCount} ${brand.productCount === 1 ? 'Product' : 'Products'}`
                        : 'Featured Brand'}
                    </span>
                    <h3 className="header-font-size font-semibold text-slate-900 leading-tight line-clamp-1">
                      {brand.name}
                    </h3>
                    <div className="pt-0.5 inline-flex items-center gap-1.5 text-font-size font-medium text-slate-900 group-hover:text-[#0284c7] transition-colors">
                      <span>Shop Now</span>
                      <ArrowRightOutlined className="text-xs" />
                    </div>
                  </div>

                  {brand.image && (
                    <div className="w-28 sm:w-32 h-full shrink-0">
                      <img
                        src={brand.image}
                        alt={brand.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                </div>
              );
            })}
            </div>
          </section>
        )}
      </div>

      {/* Quick View Modal */}
      {quickViewProduct && (
        <AppModal
          open={!!quickViewProduct}
          title={`SKU: ${quickViewProduct.sku}`}
          onCancel={() => setQuickViewProduct(null)}
          footer={null}
          width={650}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
            <div className="h-60 sm:h-full rounded-lg overflow-hidden bg-slate-100">
              <img
                src={quickViewProduct.images?.[0]}
                alt={quickViewProduct.name}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="space-y-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-1 text-amber-500 text-xs font-bold">
                    <StarFilled />
                    <span>{quickViewProduct.rating} / 5.0 Rating</span>
                  </div>
                  {quickViewProduct.brand && (
                    <span className="text-xs font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-lg border border-sky-100 uppercase tracking-wider">
                      {quickViewProduct.brand}
                    </span>
                  )}
                </div>

                <h2 className="header-font-size font-bold text-slate-900">{quickViewProduct.name}</h2>

                <div className="mt-2 text-2xl font-black text-slate-900">
                  ${quickViewProduct.salePrice ? quickViewProduct.salePrice.toFixed(2) : quickViewProduct.price.toFixed(2)}
                  {quickViewProduct.salePrice && (
                    <span className="ml-2 text-sm text-slate-400 line-through">
                      ${quickViewProduct.price.toFixed(2)}
                    </span>
                  )}
                </div>

                <p className="mt-3 text-xs text-slate-600 leading-relaxed">
                  {quickViewProduct.description}
                </p>

                {quickViewProduct.tags && quickViewProduct.tags.length > 0 && (
                  <div className="mt-3">
                    <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                      Product Tags & Classifications:
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {quickViewProduct.tags.map((tag) => (
                        <span
                          key={tag}
                          className="text-xs bg-sky-50 text-sky-800 border border-sky-200 px-2.5 py-0.5 rounded-lg font-semibold"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-3 flex items-center gap-2">
                  <span className="inline-block w-2 h-2 rounded-lg bg-emerald-500" />
                  <span className="text-xs text-slate-500">
                    In Stock ({quickViewProduct.stock} units available)
                  </span>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center gap-2">
                <AppButton
                  type="primary"
                  size="large"
                  block
                  icon={<ShoppingOutlined />}
                  onClick={() => {
                    handleAddToCart(quickViewProduct);
                    setQuickViewProduct(null);
                  }}
                  style={{ backgroundColor: '#0284c7' }}
                >
                  Add To Bag
                </AppButton>
                <AppButton
                  size="large"
                  icon={<QrcodeOutlined />}
                  onClick={() => setQrModalProduct(quickViewProduct)}
                  title="Marketing & Advertisement QR Codes"
                >
                  QR Code
                </AppButton>
              </div>
            </div>
          </div>
        </AppModal>
      )}

      {/* Product Marketing & Advertisement QR Hub */}
      <ProductQrModal
        product={qrModalProduct}
        open={Boolean(qrModalProduct)}
        onClose={() => setQrModalProduct(null)}
      />
    </div>
  );
};

export default StoreHomePage;
