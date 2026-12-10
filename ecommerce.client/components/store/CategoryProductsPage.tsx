import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams, useParams } from 'react-router-dom';
import {
  Search,
  Filter,
  X,
  Star,
  Heart,
  Eye,
  ShoppingBag,
  SlidersHorizontal,
  RotateCcw,
  Check,
} from 'lucide-react';
import { Input, Select, Slider, Spin, Empty, Breadcrumb } from 'antd';
import { ecommerceService } from '../../services/EcommerceAPIService';
import { Product, Category } from '../../types/ecommerce.types';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { CardSkeleton, AutoCompleteSelect } from 'shared-components';

export const CategoryProductsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { categoryId: paramCategoryId } = useParams<{ categoryId?: string }>();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters State
  const queryCategory = searchParams.get('category') || paramCategoryId || 'all';
  const querySearch = searchParams.get('q') || searchParams.get('search') || '';

  const [selectedCategory, setSelectedCategory] = useState<string>(queryCategory);
  const [searchQuery, setSearchQuery] = useState<string>(querySearch);
  const [sortBy, setSortBy] = useState<string>('default');
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 500]);
  const [wishlist, setWishlist] = useState<Set<string>>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('ecommerce_wishlist') || '[]');
      return new Set(saved.map((item: { _id: string }) => item._id));
    } catch {
      return new Set();
    }
  });
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const { addToCart } = useCart();
  const { showToast } = useToast();

  useEffect(() => {
    if (queryCategory !== selectedCategory) {
      setSelectedCategory(queryCategory);
    }
  }, [queryCategory]);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [prodRes, catRes] = await Promise.all([
          ecommerceService.getProducts({ limit: 100, status: 'active' }),
          ecommerceService.getCategories(),
        ]);
        if (prodRes.success && prodRes.data) {
          setProducts(prodRes.data.products);
          const highest = Math.max(
            500,
            ...prodRes.data.products.map((p) => p.salePrice ?? p.price)
          );
          setPriceRange([0, Math.ceil(highest)]);
        }
        if (catRes.success && catRes.data) {
          setCategories(catRes.data);
        }
      } catch {
        showToast('Failed to load products catalog', 'error');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleAddToCart = (product: Product, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    addToCart(product, 1);
    showToast(`Added ${product.name} to your bag`, 'success');
  };

  const toggleWishlist = (product: Product, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const productId = (product._id || product.id) as string;
    const isCurrentlySaved = wishlist.has(productId);

    setWishlist((prev) => {
      const next = new Set(prev);
      if (isCurrentlySaved) {
        next.delete(productId);
      } else {
        next.add(productId);
      }
      return next;
    });

    try {
      const current = JSON.parse(localStorage.getItem('ecommerce_wishlist') || '[]');
      const updated = isCurrentlySaved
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

    showToast(isCurrentlySaved ? 'Removed from wishlist' : 'Saved to wishlist', isCurrentlySaved ? 'info' : 'success');
  };

  const handleCategoryChange = (catId: string) => {
    setSelectedCategory(catId);
    const newParams = new URLSearchParams(searchParams);
    if (catId === 'all') {
      newParams.delete('category');
    } else {
      newParams.set('category', catId);
    }
    setSearchParams(newParams);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    const newParams = new URLSearchParams(searchParams);
    if (value.trim()) {
      newParams.set('q', value.trim());
    } else {
      newParams.delete('q');
    }
    setSearchParams(newParams);
  };

  const handleClearAllFilters = () => {
    setSelectedCategory('all');
    setSearchQuery('');
    const highest = Math.max(500, ...products.map((p) => p.salePrice ?? p.price));
    setPriceRange([0, Math.ceil(highest)]);
    const newParams = new URLSearchParams();
    setSearchParams(newParams);
  };

  // Category counts
  const categoryCountMap = useMemo(() => {
    const counts: Record<string, number> = {};
    products.forEach((p) => {
      const catId = typeof p.category === 'object' ? (p.category?._id || p.category?.id) : p.category;
      if (catId) {
        counts[catId] = (counts[catId] || 0) + 1;
      }
    });
    return counts;
  }, [products]);

  const maxProductPrice = useMemo(() => {
    if (products.length === 0) return 500;
    return Math.ceil(Math.max(...products.map((p) => p.salePrice ?? p.price)));
  }, [products]);

  // Filtered & Sorted Products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const effectivePrice = p.salePrice ?? p.price;
      const query = searchQuery.toLowerCase().trim();

      // Search matching
      const matchesSearch =
        !query ||
        p.name.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query) ||
        (p.brand && p.brand.toLowerCase().includes(query)) ||
        (p.tags && p.tags.some((t) => t.toLowerCase().includes(query)));

      // Category matching
      const catId = typeof p.category === 'object' ? (p.category?._id || p.category?.id) : p.category;
      const matchesCategory = selectedCategory === 'all' || catId === selectedCategory;

      // Price matching
      const matchesPrice = effectivePrice >= priceRange[0] && effectivePrice <= priceRange[1];

      return matchesSearch && matchesCategory && matchesPrice;
    }).sort((a, b) => {
      if (sortBy === 'price-low') {
        return (a.salePrice ?? a.price) - (b.salePrice ?? b.price);
      }
      if (sortBy === 'price-high') {
        return (b.salePrice ?? b.price) - (a.salePrice ?? a.price);
      }
      if (sortBy === 'rating') {
        return (b.rating || 0) - (a.rating || 0);
      }
      if (sortBy === 'newest') {
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      }
      return (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
    });
  }, [products, searchQuery, selectedCategory, priceRange, sortBy]);

  const activeCategoryObj = useMemo(() => {
    if (selectedCategory === 'all') return null;
    return categories.find((c) => (c._id || c.id) === selectedCategory) || null;
  }, [selectedCategory, categories]);

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    searchQuery.trim() !== '' ||
    priceRange[0] > 0 ||
    priceRange[1] < maxProductPrice;

  return (
    <div className="w-[98vw] max-w-[98vw] mx-auto px-2 sm:px-4 py-3 space-y-4 font-['Nunito_Sans','Poppins',sans-serif]">
      {/* Top Breadcrumb & Live Search Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <Breadcrumb
          items={[
            {
              title: (
                <Link to="/" className="text-slate-500 hover:text-sky-600 font-medium text-xs">
                  Home
                </Link>
              ),
            },
            {
              title: (
                <Link to="/products" className="text-slate-500 hover:text-sky-600 font-medium text-xs">
                  Catalog
                </Link>
              ),
            },
            ...(activeCategoryObj
              ? [
                  {
                    title: <span className="text-slate-900 font-bold text-xs">{activeCategoryObj.name}</span>,
                  },
                ]
              : [
                  {
                    title: <span className="text-slate-900 font-bold text-xs">All Collections</span>,
                  },
                ]),
          ]}
        />

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileFilterOpen(!mobileFilterOpen)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 shadow-2xs shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-600" />
            <span>Filters</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Layout Grid (Left: Filter Options 3 cols, Right: Products 9 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Filter Options Sidebar (Sticky + Own Scroll) */}
        <aside
          className={`lg:col-span-3 lg:sticky lg:top-20 lg:max-h-[calc(100vh-96px)] lg:overflow-y-auto custom-scrollbar space-y-4 bg-white rounded-lg p-4 shadow-sm ${
            mobileFilterOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="header-font-size font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-slate-700" />
              <span>Filter Options</span>
            </h3>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearAllFilters}
                className="text-xs font-bold text-rose-600 hover:text-rose-700 underline cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          {/* Section 1: Category */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Category
            </h4>
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1 scrollbar-thin">
              <button
                type="button"
                onClick={() => handleCategoryChange('all')}
                className={`w-full flex items-center justify-between text-xs font-bold py-1.5 px-2 rounded-lg transition-colors cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'text-slate-950 bg-amber-50/70'
                    : 'text-slate-700 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <div
                    className={`w-3.5 h-3.5 rounded-lg border flex items-center justify-center ${
                      selectedCategory === 'all'
                        ? 'border-[#2d1b0e] bg-[#2d1b0e] text-white'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {selectedCategory === 'all' && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </div>
                  <span>All Categories</span>
                </div>
                <span className="text-slate-400 font-semibold text-[11px]">
                  {products.length}
                </span>
              </button>

              {categories.map((cat) => {
                const cId = (cat._id || cat.id || '') as string;
                const isSelected = selectedCategory === cId;
                const count = categoryCountMap[cId] || 0;
                return (
                  <button
                    key={cId}
                    type="button"
                    onClick={() => handleCategoryChange(cId)}
                    className={`w-full flex items-center justify-between text-xs font-bold py-1.5 px-2 rounded-lg transition-colors cursor-pointer ${
                      isSelected
                        ? 'text-slate-950 bg-amber-50/70'
                        : 'text-slate-700 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className={`w-3.5 h-3.5 rounded-lg border flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'border-[#2d1b0e] bg-[#2d1b0e] text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </div>
                      <span className="truncate">{cat.name}</span>
                    </div>
                    <span className="text-slate-400 font-semibold text-[11px] shrink-0">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 2: Price Range */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs">
              <h4 className="font-bold uppercase tracking-wider text-slate-800">
                Price
              </h4>
              <span className="font-bold text-slate-900">
                ${priceRange[0]}.00 - ${priceRange[1]}.00
              </span>
            </div>
            <Slider
              range
              min={0}
              max={maxProductPrice}
              value={priceRange}
              onChange={(val) => setPriceRange(val as [number, number])}
              trackStyle={[{ backgroundColor: '#2d1b0e' }]}
              handleStyle={[
                { borderColor: '#2d1b0e', backgroundColor: '#2d1b0e' },
                { borderColor: '#2d1b0e', backgroundColor: '#2d1b0e' },
              ]}
            />
          </div>
        </aside>

        {/* Right Column: Catalog Grid Area (9 columns) */}
        <main className="lg:col-span-9 space-y-5">
          {/* Top Bar: Results Count & Sort Dropdown */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="text-slate-500 font-semibold">
              Showing 1–{filteredProducts.length} of {products.length} results
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <span className="text-slate-500 font-medium whitespace-nowrap shrink-0">Sort by:</span>
              <AutoCompleteSelect
                value={sortBy}
                onChange={(val) => setSortBy(val || 'default')}
                className="w-[200px]"
                theme="cyan"
                placeholder="Sort by"
                options={[
                  { value: 'default', label: 'Default Sorting' },
                  { value: 'price-low', label: 'Price: Low to High' },
                  { value: 'price-high', label: 'Price: High to Low' },
                  { value: 'rating', label: 'Highest Rated' },
                  { value: 'newest', label: 'Newest Additions' },
                ]}
              />
            </div>
          </div>

          {/* Active Filter Pills Row (Warm Golden Pills Matching Image) */}
          {hasActiveFilters && (
            <div className="flex items-center gap-2 flex-wrap text-xs pt-1">
              <span className="font-bold text-slate-500 mr-1">Active Filter:</span>

              {/* Category Pill */}
              {selectedCategory !== 'all' && activeCategoryObj && (
                <span className="inline-flex items-center gap-1.5 bg-[#f5d996] text-amber-950 font-bold px-3 py-1 rounded-lg text-xs shadow-2xs">
                  <span>{activeCategoryObj.name}</span>
                  <button
                    type="button"
                    onClick={() => handleCategoryChange('all')}
                    className="hover:text-rose-700 cursor-pointer"
                  >
                    ✕
                  </button>
                </span>
              )}

              {/* Price Range Pill */}
              {(priceRange[0] > 0 || priceRange[1] < maxProductPrice) && (
                <span className="inline-flex items-center gap-1.5 bg-[#f5d996] text-amber-950 font-bold px-3 py-1 rounded-lg text-xs shadow-2xs">
                  <span>Price: ${priceRange[0]} - ${priceRange[1]}</span>
                  <button
                    type="button"
                    onClick={() => setPriceRange([0, maxProductPrice])}
                    className="hover:text-rose-700 cursor-pointer"
                  >
                    ✕
                  </button>
                </span>
              )}

              {/* Search Query Pill */}
              {searchQuery && (
                <span className="inline-flex items-center gap-1.5 bg-[#f5d996] text-amber-950 font-bold px-3 py-1 rounded-lg text-xs shadow-2xs">
                  <span>Search: "{searchQuery}"</span>
                  <button
                    type="button"
                    onClick={() => handleSearchChange('')}
                    className="hover:text-rose-700 cursor-pointer"
                  >
                    ✕
                  </button>
                </span>
              )}

              {/* Clear All Action */}
              <button
                type="button"
                onClick={handleClearAllFilters}
                className="text-xs font-bold text-slate-500 hover:text-rose-600 underline ml-2 cursor-pointer"
              >
                Clear All
              </button>
            </div>
          )}

          {/* Product Cards Grid: 4 Columns on Desktop */}
          {loading ? (
            <CardSkeleton count={8} columns={4} />
          ) : filteredProducts.length === 0 ? (
            <div className="py-20 text-center bg-white rounded-lg border border-slate-100 p-8 shadow-xs">
              <Empty
                description={
                  <div className="space-y-2 mt-4">
                    <h3 className="header-font-size font-bold text-slate-900">
                      No products match your filter criteria
                    </h3>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      Try resetting your price range, color, or category filters to see more products.
                    </p>
                    <button
                      type="button"
                      onClick={handleClearAllFilters}
                      className="mt-3 px-4 py-2 rounded-lg bg-[#2d1b0e] hover:bg-black text-white font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      Clear All Filters
                    </button>
                  </div>
                }
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {filteredProducts.map((p) => {
                const pId = (p._id || p.id) as string;
                const finalPrice = p.salePrice ?? p.price;
                const hasDiscount = p.salePrice && p.salePrice < p.price;
                const discountPercent = hasDiscount
                  ? Math.round(((p.price - p.salePrice!) / p.price) * 100)
                  : 0;
                const isWishlisted = wishlist.has(pId);
                const categoryName =
                  typeof p.category === 'object'
                    ? p.category?.name
                    : p.category || 'Collection';

                return (
                  <div
                    key={pId}
                    onClick={() => navigate(`/product/${pId}`)}
                    className="bg-white rounded-lg shadow-sm overflow-hidden cursor-pointer flex flex-col justify-between"
                  >
                    <div className="aspect-square bg-slate-100 overflow-hidden relative">
                      <img
                        src={
                          p.images?.[0] ||
                          'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=600&q=80'
                        }
                        alt={p.name}
                        className="w-full h-full object-cover"
                      />
                      {hasDiscount && (
                        <span className="absolute top-2.5 left-2.5 bg-rose-500 text-white text-[10px] font-black px-2 py-0.5 rounded-lg uppercase">
                          Sale
                        </span>
                      )}
                    </div>

                    <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-1 text-xs mb-1">
                          <div className="flex items-center gap-1 text-amber-500 font-semibold">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            <span>{(p.rating || 4.8).toFixed(1)}</span>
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
                            ${finalPrice.toFixed(2)}
                          </div>
                          {hasDiscount && (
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
                              isWishlisted
                                ? 'text-rose-500'
                                : 'text-slate-600 hover:text-rose-500'
                            }`}
                            title="Save to Wishlist"
                          >
                            <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-rose-500' : ''}`} />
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
          )}
        </main>
      </div>
    </div>
  );
};

export default CategoryProductsPage;
