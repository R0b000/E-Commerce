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
import { CardSkeleton } from 'shared-components';

const COLOR_SWATCHES = [
  { name: 'Black', hex: '#1e293b' },
  { name: 'Grey', hex: '#94a3b8' },
  { name: 'Green', hex: '#10b981' },
  { name: 'Red', hex: '#ef4444' },
  { name: 'Orange', hex: '#f97316' },
  { name: 'Blue', hex: '#3b82f6' },
  { name: 'Pink', hex: '#ec4899' },
  { name: 'White', hex: '#ffffff' },
];

const SIZE_OPTIONS = ['S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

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
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 500]);
  const [wishlist, setWishlist] = useState<Set<string>>(new Set());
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

  const toggleWishlist = (productId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setWishlist((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) {
        next.delete(productId);
        showToast('Removed from wishlist', 'info');
      } else {
        next.add(productId);
        showToast('Saved to wishlist', 'success');
      }
      return next;
    });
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
    setSelectedColor(null);
    setSelectedSize(null);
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

      // Color matching (checks tags, name or description)
      const matchesColor =
        !selectedColor ||
        p.name.toLowerCase().includes(selectedColor) ||
        p.description.toLowerCase().includes(selectedColor) ||
        (p.tags && p.tags.some((t) => t.toLowerCase().includes(selectedColor)));

      // Size matching (checks tags or description)
      const matchesSize =
        !selectedSize ||
        (p.tags && p.tags.some((t) => t.toUpperCase() === selectedSize)) ||
        p.description.toUpperCase().includes(`SIZE ${selectedSize}`) ||
        p.name.toUpperCase().includes(selectedSize);

      return matchesSearch && matchesCategory && matchesPrice && matchesColor && matchesSize;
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
  }, [products, searchQuery, selectedCategory, priceRange, selectedColor, selectedSize, sortBy]);

  const activeCategoryObj = useMemo(() => {
    if (selectedCategory === 'all') return null;
    return categories.find((c) => (c._id || c.id) === selectedCategory) || null;
  }, [selectedCategory, categories]);

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    selectedColor !== null ||
    selectedSize !== null ||
    searchQuery.trim() !== '' ||
    priceRange[0] > 0 ||
    priceRange[1] < maxProductPrice;

  return (
    <div className="w-[95vw] max-w-[95vw] mx-auto px-2 sm:px-4 py-6 space-y-6 font-['Nunito_Sans','Poppins',sans-serif]">
      {/* Top Breadcrumb & Live Search Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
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
          <div className="relative w-full sm:w-64">
            <Input
              size="middle"
              prefix={<Search className="w-3.5 h-3.5 text-slate-400 mr-1.5" />}
              placeholder="Search in catalog..."
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              allowClear
              className="rounded-lg border-slate-300 text-xs font-semibold shadow-2xs"
            />
          </div>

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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Filter Options Sidebar */}
        <aside
          className={`lg:col-span-3 space-y-6 bg-white rounded-lg p-6 shadow-xs border border-slate-100/90 ${
            mobileFilterOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="text-base font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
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
                className={`w-full flex items-center justify-between text-xs py-1.5 px-2 rounded-lg transition-colors cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'font-bold text-slate-950 bg-amber-50/70 border border-amber-200/60'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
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
                    className={`w-full flex items-center justify-between text-xs py-1.5 px-2 rounded-lg transition-colors cursor-pointer ${
                      isSelected
                        ? 'font-bold text-slate-950 bg-amber-50/70 border border-amber-200/60'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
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

          {/* Section 3: Color Swatches */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Color
            </h4>
            <div className="space-y-1.5">
              {COLOR_SWATCHES.map((c) => {
                const isSelected = selectedColor === c.name.toLowerCase();
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() =>
                      setSelectedColor(isSelected ? null : c.name.toLowerCase())
                    }
                    className={`w-full flex items-center gap-2.5 text-xs py-1.5 px-2 rounded-lg transition-colors cursor-pointer ${
                      isSelected
                        ? 'font-bold text-slate-950 bg-amber-50/70 border border-amber-200/60'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-lg-full color-swatch-circle shrink-0 border border-slate-300 shadow-2xs"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span>{c.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 4: Size */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Size
            </h4>
            <div className="grid grid-cols-3 gap-2">
              {SIZE_OPTIONS.map((s) => {
                const isSelected = selectedSize === s;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSelectedSize(isSelected ? null : s)}
                    className={`py-1.5 text-xs font-bold rounded-lg border transition-all cursor-pointer text-center ${
                      isSelected
                        ? 'bg-[#2d1b0e] text-white border-[#2d1b0e] shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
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
              <span className="text-slate-500 font-medium">Sort by:</span>
              <Select
                size="middle"
                value={sortBy}
                onChange={setSortBy}
                className="w-44 text-xs font-bold"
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

              {/* Color Pill */}
              {selectedColor && (
                <span className="inline-flex items-center gap-1.5 bg-[#f5d996] text-amber-950 font-bold px-3 py-1 rounded-lg text-xs shadow-2xs capitalize">
                  <span>{selectedColor}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedColor(null)}
                    className="hover:text-rose-700 cursor-pointer"
                  >
                    ✕
                  </button>
                </span>
              )}

              {/* Size Pill */}
              {selectedSize && (
                <span className="inline-flex items-center gap-1.5 bg-[#f5d996] text-amber-950 font-bold px-3 py-1 rounded-lg text-xs shadow-2xs">
                  <span>Size: {selectedSize}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedSize(null)}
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

          {/* Product Cards Grid: Exactly 3 Columns on Desktop */}
          {loading ? (
            <CardSkeleton count={9} columns={3} />
          ) : filteredProducts.length === 0 ? (
            <div className="py-20 text-center bg-white rounded-lg border border-slate-100 p-8 shadow-xs">
              <Empty
                description={
                  <div className="space-y-2 mt-4">
                    <h3 className="text-base font-bold text-slate-900">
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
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
                    className="group bg-white rounded-lg border border-slate-100 hover:shadow-xl transition-all duration-300 cursor-pointer overflow-hidden flex flex-col justify-between"
                  >
                    {/* Portrait Image Container */}
                    <div className="aspect-[3/4] relative bg-slate-50 overflow-hidden">
                      <img
                        src={
                          p.images?.[0] ||
                          'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=600&q=80'
                        }
                        alt={p.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />

                      {/* Top Left Discount Pill (Mint Green from reference) */}
                      {hasDiscount && (
                        <span className="absolute top-3 left-3 bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold px-2 py-0.5 rounded-lg shadow-2xs">
                          {discountPercent}% off
                        </span>
                      )}

                      {/* Top Right Floating Action Icons */}
                      <div className="absolute top-3 right-3 flex flex-col gap-1.5 opacity-0 group-hover:opacity-100 transition-all duration-300">
                        <button
                          type="button"
                          onClick={(e) => toggleWishlist(pId, e)}
                          className={`w-8 h-8 rounded-lg bg-white/95 shadow-md flex items-center justify-center transition-transform hover:scale-110 cursor-pointer ${
                            isWishlisted
                              ? 'text-rose-500'
                              : 'text-slate-600 hover:text-rose-500'
                          }`}
                          title="Save to wishlist"
                        >
                          <Heart
                            className={`w-4 h-4 ${isWishlisted ? 'fill-rose-500' : ''}`}
                          />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/product/${pId}`);
                          }}
                          className="w-8 h-8 rounded-lg bg-white/95 text-slate-600 hover:text-sky-600 shadow-md flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
                          title="Quick View"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => handleAddToCart(p, e)}
                          className="w-8 h-8 rounded-lg bg-white/95 text-slate-600 hover:text-emerald-700 shadow-md flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
                          title="Add to Shopping Bag"
                        >
                          <ShoppingBag className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Card Information */}
                    <div className="p-4 space-y-1.5">
                      {/* Category & Star Rating */}
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400 font-medium truncate max-w-[150px]">
                          {categoryName}
                        </span>
                        <div className="flex items-center gap-1 font-bold text-amber-500 shrink-0">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          <span>{(p.rating || 4.8).toFixed(1)}</span>
                        </div>
                      </div>

                      {/* Product Title */}
                      <h4 className="font-bold text-slate-900 text-sm group-hover:text-sky-600 transition-colors line-clamp-1">
                        {p.name}
                      </h4>

                      {/* Price Line */}
                      <div className="flex items-baseline gap-2 pt-0.5">
                        <span className="text-sm sm:text-base font-extrabold text-slate-950">
                          ${finalPrice.toFixed(2)}
                        </span>
                        {hasDiscount && (
                          <span className="text-xs text-slate-400 line-through font-semibold">
                            ${p.price.toFixed(2)}
                          </span>
                        )}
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
