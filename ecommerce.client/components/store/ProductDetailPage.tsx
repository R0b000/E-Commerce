import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ShoppingOutlined,
  CheckCircleOutlined,
  SafetyCertificateOutlined,
  ArrowLeftOutlined,
  CarOutlined,
  LockOutlined,
  StarFilled,
  PlusOutlined,
  MinusOutlined,
  ShareAltOutlined,
  ThunderboltFilled,
  MessageOutlined,
  CheckOutlined,
  FireOutlined,
  RollbackOutlined,
  HeartOutlined,
  HeartFilled,
  EnvironmentOutlined,
  InfoCircleOutlined,
  DollarCircleOutlined,
  LeftOutlined,
  RightOutlined,
} from '@ant-design/icons';
import { Rate, Tag, Spin, Form, Input, Breadcrumb, Tooltip } from 'antd';
import { Zap, ShoppingBag, Heart } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { ecommerceService } from '../../services/EcommerceAPIService';
import { Product } from '../../types/ecommerce.types';
import { AppButton, AppModal } from 'shared-components';

export const ProductDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { addToCart, setIsCartOpen } = useCart();
  const { showToast } = useToast();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedImage, setSelectedImage] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [activeDetailTab, setActiveDetailTab] = useState<'description' | 'additional' | 'review'>('description');

  // Variation & User interaction states
  const [selectedVariation, setSelectedVariation] = useState<string>('Standard');
  const [isWishlisted, setIsWishlisted] = useState<boolean>(false);
  const [deliveryLocation, setDeliveryLocation] = useState<string>(
    'Bagmati, Kathmandu Metro 22 - Newroad Area, Newroad'
  );
  const [isLocationModalOpen, setIsLocationModalOpen] = useState<boolean>(false);
  const [tempLocation, setTempLocation] = useState<string>('');

  // Seller Chat state
  const [isChatModalOpen, setIsChatModalOpen] = useState<boolean>(false);
  const [chatMessage, setChatMessage] = useState<string>('');

  // Review Modal
  const [isReviewModalOpen, setIsReviewModalOpen] = useState<boolean>(false);
  const [submittingReview, setSubmittingReview] = useState<boolean>(false);
  const [reviewForm] = Form.useForm();

  // Load product
  useEffect(() => {
    if (!id) return;
    let isMounted = true;
    setLoading(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const loadData = async () => {
      try {
        const res = await ecommerceService.getProduct(id);
        if (res.success && res.data && isMounted) {
          const p = res.data;
          setProduct(p);
          setSelectedImage(p.images?.[0] || '');
          try {
            const savedWishlist = JSON.parse(localStorage.getItem('ecommerce_wishlist') || '[]');
            const pId = p._id || p.id;
            setIsWishlisted(savedWishlist.some((item: { _id: string }) => item._id === pId));
          } catch {
            // Ignore
          }

          // Load related products from same category or general catalog
          const catId = typeof p.category === 'object' ? (p.category?._id || p.category?.id) : p.category;
          const relatedRes = await ecommerceService.getProducts(catId ? { category: catId, limit: 8 } : { limit: 8 });
          if (relatedRes.success && relatedRes.data && isMounted) {
            setRelatedProducts(
              relatedRes.data.products.filter((item) => (item._id || item.id) !== (p._id || p.id)).slice(0, 5)
            );
          }

          // Load reviews for this product
          const revRes = await ecommerceService.getReviews({ product: p._id || p.id });
          if (revRes.success && revRes.data && isMounted) {
            setReviews(revRes.data);
          }
        } else if (isMounted) {
          showToast('Product not found', 'error');
        }
      } catch (err: any) {
        if (isMounted) {
          showToast(err.response?.data?.messages?.[0] || 'Failed to load product details', 'error');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadData();
    return () => {
      isMounted = false;
    };
  }, [id]);

  const handleAddToCart = (openDrawer = false) => {
    if (!product) return;
    if (product.stock <= 0) {
      showToast('This product is currently out of stock', 'error');
      return;
    }
    addToCart(product, quantity);
    showToast(`Added ${quantity} × ${product.name} to your bag`, 'success');
    if (openDrawer) {
      setIsCartOpen(true);
    }
  };

  const handleBuyNow = () => {
    if (!product) return;
    if (product.stock <= 0) {
      showToast('This product is currently out of stock', 'error');
      return;
    }
    addToCart(product, quantity);
    navigate('/checkout');
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    showToast('Product link copied to clipboard!', 'success');
  };

  const handleSubmitReview = async () => {
    if (!product) return;
    const productId = (product._id || product.id) as string;
    try {
      const values = await reviewForm.validateFields();
      setSubmittingReview(true);
      const res = await ecommerceService.createReview({
        productId,
        rating: values.rating,
        title: values.title,
        comment: values.comment,
        userName: values.userName,
        userEmail: values.userEmail,
      });

      if (res.success) {
        showToast('Thank you! Your verified review has been submitted.', 'success');
        setIsReviewModalOpen(false);
        reviewForm.resetFields();
        // Refresh reviews
        const revRes = await ecommerceService.getReviews({ product: productId });
        if (revRes.success && revRes.data) {
          setReviews(revRes.data);
        }
      } else {
        showToast(res.messages?.[0] || 'Failed to submit review', 'error');
      }
    } catch (err: any) {
      if (err.errorFields) return;
      showToast('Error submitting review', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="w-[98vw] max-w-[98vw] mx-auto px-2 sm:px-4 py-3 space-y-5 animate-pulse">
        {/* Breadcrumb Skeleton */}
        <div className="flex items-center justify-between gap-4">
          <div className="h-4 w-64 rounded bg-slate-200" />
          <div className="h-4 w-14 rounded bg-slate-200" />
        </div>

        {/* Main 3-Column Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Col 1: Image Gallery Skeleton */}
          <div className="lg:col-span-4 space-y-3.5">
            <div className="aspect-square rounded-lg bg-slate-200" />
            <div className="flex items-center gap-2">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="w-16 h-16 rounded-lg bg-slate-200" />
              ))}
            </div>
          </div>

          {/* Col 2: Product Info Skeleton */}
          <div className="lg:col-span-5 space-y-4">
            <div className="space-y-2">
              <div className="h-6 w-3/4 rounded bg-slate-200" />
              <div className="h-4 w-1/2 rounded bg-slate-200" />
              <div className="h-3.5 w-1/3 rounded bg-slate-200" />
            </div>
            <div className="h-9 w-full rounded-lg bg-slate-200" />
            <div className="h-20 w-full rounded-lg bg-slate-200" />
            <div className="flex gap-2">
              <div className="h-8 w-20 rounded-lg bg-slate-200" />
              <div className="h-8 w-20 rounded-lg bg-slate-200" />
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="h-11 rounded-lg bg-slate-200" />
              <div className="h-11 rounded-lg bg-slate-200" />
            </div>
          </div>

          {/* Col 3: Delivery & Seller Skeleton */}
          <div className="lg:col-span-3 space-y-4">
            <div className="h-64 rounded-lg bg-slate-200" />
            <div className="h-32 rounded-lg bg-slate-200" />
          </div>
        </div>

        {/* Bottom Tabs Skeleton */}
        <div className="space-y-4 pt-2">
          <div className="flex items-center justify-center gap-8">
            <div className="h-4 w-20 rounded bg-slate-200" />
            <div className="h-4 w-32 rounded bg-slate-200" />
            <div className="h-4 w-16 rounded bg-slate-200" />
          </div>
          <div className="h-40 rounded-lg bg-slate-200" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center min-h-[60vh] flex flex-col items-center justify-center">
        <div className="w-16 h-16 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 text-3xl mb-4">
          <ShoppingOutlined />
        </div>
        <h2 className="header-font-size font-bold text-slate-800 mb-2">Product Not Found</h2>
        <p className="text-slate-500 text-sm mb-6 max-w-md">
          The item you are looking for may have been retired, sold out, or moved.
        </p>
        <Link to="/">
          <AppButton type="primary" icon={<ArrowLeftOutlined />} style={{ backgroundColor: '#0284c7' }}>
            Back to Storefront
          </AppButton>
        </Link>
      </div>
    );
  }

  const categoryName = typeof product.category === 'object' ? product.category?.name : 'Collection';
  const effectivePrice = product.salePrice ?? product.price;
  const hasDiscount = product.salePrice && product.salePrice < product.price;
  const discountPercent = hasDiscount
    ? Math.round(((product.price - product.salePrice!) / product.price) * 100)
    : 0;
  const isOutOfStock = product.stock <= 0;

  const displayImages = product.images && product.images.length > 0
    ? product.images
    : ['https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=800&q=80'];

  const variationOptions = product.tags && product.tags.length > 0
    ? product.tags.slice(0, 4)
    : ['Multicolor', 'Matte Black', 'Classic Silver'];

  const sellerName =
    typeof product.seller === 'object' && product.seller
      ? `${product.seller.firstName || ''} ${product.seller.lastName || ''}`.trim() || 'Himalaya Artisan Direct'
      : product.brand || 'Himalaya Official Store';

  return (
    <div className="w-[98vw] max-w-[98vw] mx-auto px-2 sm:px-4 py-3 space-y-5">
      {/* Top Breadcrumb & Back Action */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Breadcrumb
          items={[
            {
              title: (
                <Link to="/" className="text-slate-500 hover:text-[#0096C7] font-medium text-xs">
                  Storefront
                </Link>
              ),
            },
            {
              title: <span className="text-slate-500 font-medium text-xs">{categoryName}</span>,
            },
            {
              title: <span className="text-slate-500 font-medium text-xs">{product.brand || 'Artisan Direct'}</span>,
            },
            {
              title: (
                <span className="text-slate-800 font-bold text-xs truncate max-w-[200px] sm:max-w-xs">
                  {product.name}
                </span>
              ),
            },
          ]}
        />

        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0096C7] transition-colors"
        >
          <ArrowLeftOutlined />
          <span>Back</span>
        </Link>
      </div>

      {/* Main Product Showcase Grid: 3-Column Marketplace Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* ================= COLUMN 1: Image Gallery (Col 4) ================= */}
        <div className="lg:col-span-4 space-y-3.5">
          <div className="relative aspect-square rounded-lg overflow-hidden bg-slate-50 border border-slate-200/80 shadow-xs group">
            <img
              src={selectedImage || displayImages[0]}
              alt={product.name}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />

            {/* Badges Overlay */}
            <div className="absolute top-3 left-3 flex flex-col gap-1.5 pointer-events-none">
              {hasDiscount && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-rose-500 text-white text-[11px] font-black uppercase tracking-wider shadow-md">
                  <FireOutlined /> {discountPercent}% OFF
                </span>
              )}
              {product.isFeatured && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-bold uppercase tracking-wider shadow-md">
                  <StarFilled /> Featured Pick
                </span>
              )}
            </div>

          </div>

          {/* Thumbnails Row with Arrows */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={displayImages.length <= 1}
              onClick={() => {
                const currentIndex = displayImages.indexOf(selectedImage || displayImages[0]);
                const prevIndex = (currentIndex - 1 + displayImages.length) % displayImages.length;
                setSelectedImage(displayImages[prevIndex]);
              }}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
              title="Previous image"
            >
              <LeftOutlined className="text-xs" />
            </button>

            <div className="flex items-center gap-2 overflow-x-auto py-1 flex-1">
              {displayImages.map((imgUrl, idx) => (
                <button
                  key={idx}
                  onClick={() => setSelectedImage(imgUrl)}
                  className={`w-16 h-16 rounded-lg overflow-hidden border-2 transition-all cursor-pointer shrink-0 bg-slate-50 ${
                    (selectedImage || displayImages[0]) === imgUrl
                      ? 'border-amber-500 ring-2 ring-amber-500/20 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300 opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={imgUrl}
                    alt={`${product.name} ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={displayImages.length <= 1}
              onClick={() => {
                const currentIndex = displayImages.indexOf(selectedImage || displayImages[0]);
                const nextIndex = (currentIndex + 1) % displayImages.length;
                setSelectedImage(displayImages[nextIndex]);
              }}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
              title="Next image"
            >
              <RightOutlined className="text-xs" />
            </button>
          </div>
        </div>

        {/* ================= COLUMN 2: Product Core Info & Actions (Col 5) ================= */}
        <div className="lg:col-span-5 space-y-4">
          {/* Title Header with Wishlist & Share */}
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-lg sm:text-xl font-semibold text-slate-900 tracking-tight leading-snug">
              {product.name}
            </h1>

            <div className="flex items-center gap-1.5 shrink-0 pt-1">
              <button
                onClick={handleCopyLink}
                className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer"
                title="Share Product"
              >
                <ShareAltOutlined className="text-sm" />
              </button>
              <button
                onClick={() => {
                  const pId = (product._id || product.id) as string;
                  const nextState = !isWishlisted;
                  setIsWishlisted(nextState);
                  try {
                    const current = JSON.parse(localStorage.getItem('ecommerce_wishlist') || '[]');
                    const updated = nextState
                      ? [
                          ...current.filter((item: { _id: string }) => item._id !== pId),
                          {
                            _id: pId,
                            name: product.name,
                            price: effectivePrice,
                            image: product.images?.[0],
                          },
                        ]
                      : current.filter((item: { _id: string }) => item._id !== pId);
                    localStorage.setItem('ecommerce_wishlist', JSON.stringify(updated));
                    window.dispatchEvent(new Event('wishlist-updated'));
                  } catch {
                    // Ignore
                  }
                  showToast(
                    nextState ? 'Saved to Wishlist' : 'Removed from Wishlist',
                    'success'
                  );
                }}
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                  isWishlisted
                    ? 'bg-rose-50 text-rose-500 shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-rose-500'
                }`}
                title="Save to Wishlist"
              >
                {isWishlisted ? (
                  <HeartFilled className="text-sm text-rose-500" />
                ) : (
                  <HeartOutlined className="text-sm" />
                )}
              </button>
            </div>
          </div>

          {/* Rating, Reviews count & Brand links */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap text-xs">
              <Rate
                disabled
                allowHalf
                value={product.rating || 5}
                className="text-amber-400 text-xs"
              />
            </div>

            <div className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
              <span>Brand:</span>
              <span className="font-bold text-[#0096C7] hover:underline cursor-pointer">
                {product.brand || 'Authentic Himalayan'}
              </span>
            </div>
          </div>

          {/* Promotional Deal Banner (Simple & Clean) */}
          <div className="w-full rounded-lg bg-sky-50 border border-sky-100 text-slate-800 py-2 px-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-[#0284c7] text-white font-bold text-[10px] uppercase tracking-wider">
                SHOP NOW!
              </span>
              <span className="font-bold text-xs uppercase tracking-wide text-slate-800">
                Exclusive Online Sale
              </span>
            </div>
            <span className="text-[11px] font-bold text-[#ea580c] uppercase tracking-wider">
              {hasDiscount ? `SAVE ${discountPercent}%` : 'LIMITED DEALS'}
            </span>
          </div>

          {/* Price Block */}
          <div className="space-y-1">
            <div className="flex items-baseline gap-3">
              <span className="text-2xl sm:text-3xl font-black text-rose-600">
                ${effectivePrice.toFixed(2)}
              </span>
              {hasDiscount && (
                <>
                  <span className="text-sm text-slate-400 line-through font-semibold">
                    ${product.price.toFixed(2)}
                  </span>
                  <span className="text-xs font-black text-rose-600 bg-rose-50 px-2 py-0.5 rounded-lg border border-rose-100">
                    -{discountPercent}%
                  </span>
                </>
              )}
            </div>
            {hasDiscount && (
              <p className="text-[11px] text-emerald-700 font-medium">
                You save ${(product.price - product.salePrice!).toFixed(2)} off original price
              </p>
            )}
          </div>

          {/* Variation / Color Family */}
          <div className="space-y-2 pt-1 border-t border-slate-100">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500 font-medium">Color Family / Edition:</span>
              <span className="font-bold text-slate-900">{selectedVariation}</span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {variationOptions.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setSelectedVariation(v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer relative flex items-center gap-1.5 ${
                    selectedVariation === v
                      ? 'border-amber-500 bg-amber-50/70 text-slate-950 ring-2 ring-amber-500/20 shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <span>{v}</span>
                  {selectedVariation === v && (
                    <CheckOutlined className="text-[10px] text-amber-600" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Stock Status */}
          <div className="pt-1">
            <span className="text-[11px] text-slate-400">
              {isOutOfStock ? (
                <span className="text-rose-500 font-semibold">Out of Stock</span>
              ) : (
                `${product.stock} items available`
              )}
            </span>
          </div>

          {/* Dual Action CTAs: Buy Now (Cyan) & Add to Cart (Orange) */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={handleBuyNow}
              className="w-full py-3.5 px-4 rounded-lg bg-[#00a8e8] hover:bg-[#0096c7] active:scale-[0.98] text-white font-extrabold text-sm transition-all shadow-md shadow-sky-500/20 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
            >
              <Zap className="w-4 h-4 stroke-[2.25]" />
              <span>Buy Now</span>
            </button>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => handleAddToCart(true)}
              className="w-full py-3.5 px-4 rounded-lg bg-[#f97316] hover:bg-[#ea580c] active:scale-[0.98] text-white font-extrabold text-sm transition-all shadow-md shadow-orange-500/20 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 stroke-[2.25]" />
              <span>Add to Cart</span>
            </button>
          </div>
        </div>

        {/* ================= COLUMN 3: Delivery, Return, QR & Seller Sidebar (Col 3) ================= */}
        <div className="lg:col-span-3 space-y-4">
          <div className="rounded-lg bg-slate-100/80 p-4 space-y-4">
            {/* Delivery Options */}
            <div>
              <div className="flex items-center justify-between text-xs text-slate-500 font-bold mb-2">
                <span>Delivery Options</span>
                <Tooltip title="Delivery times and rates vary by region and method">
                  <InfoCircleOutlined className="cursor-pointer hover:text-slate-700" />
                </Tooltip>
              </div>

              {/* Delivery Location */}
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200/70">
                <div className="flex items-start gap-2 text-xs text-slate-800">
                  <EnvironmentOutlined className="text-[#0284c7] mt-0.5 text-sm shrink-0" />
                  <span className="leading-snug">{deliveryLocation}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTempLocation(deliveryLocation);
                    setIsLocationModalOpen(true);
                  }}
                  className="text-[#0096C7] hover:underline font-bold text-xs uppercase tracking-wider shrink-0 cursor-pointer"
                >
                  CHANGE
                </button>
              </div>

              {/* Standard Delivery */}
              <div className="flex items-start justify-between gap-2 py-3 border-b border-slate-200/70">
                <div className="flex items-start gap-2.5">
                  <CarOutlined className="text-[#f97316] mt-0.5 text-base shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-slate-900">Standard Delivery</div>
                    <div className="text-[11px] text-slate-500">Guaranteed in 2-3 days</div>
                  </div>
                </div>
                <div className="text-xs font-extrabold text-slate-900">
                  {effectivePrice >= 150 ? 'FREE' : '$5.00'}
                </div>
              </div>

              {/* Cash on Delivery */}
              <div className="flex items-center gap-2.5 pt-3">
                <DollarCircleOutlined className="text-emerald-600 text-base shrink-0" />
                <span className="text-xs font-semibold text-slate-800">
                  Cash on Delivery Available
                </span>
              </div>
            </div>

            {/* Return & Warranty */}
            <div className="pt-3 border-t border-slate-200/70">
              <div className="flex items-center justify-between text-xs text-slate-500 font-bold mb-2">
                <span>Return & Warranty</span>
                <Tooltip title="Satisfaction guarantee and authenticity warranty">
                  <InfoCircleOutlined className="cursor-pointer hover:text-slate-700" />
                </Tooltip>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <RollbackOutlined className="text-[#0284c7] text-base shrink-0" />
                  <span className="text-xs font-semibold text-slate-800">
                    14 Days Free Returns
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <SafetyCertificateOutlined className="text-emerald-600 text-base shrink-0" />
                  <span className="text-xs font-semibold text-slate-800">
                    100% Authentic Guarantee
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Sold by / Seller Card */}
          <div className="p-3.5 rounded-lg bg-slate-100/80 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Sold by
              </span>
              <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-100">
                Verified Store
              </span>
            </div>

            <div className="text-xs font-black text-slate-900 truncate">{sellerName}</div>

            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
              <span>Positive Ratings</span>
              <span className="font-extrabold text-slate-900">97%</span>
            </div>

            <button
              type="button"
              onClick={() => setIsChatModalOpen(true)}
              className="w-full mt-1 py-1.5 px-3 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#0096C7] font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <MessageOutlined />
              <span>Chat with Seller</span>
            </button>
          </div>
        </div>
      </div>

      {/* Product Details Tabs: Description | Additional Information | Review */}
      <section id="product-details-tabs" className="space-y-4">
        <div className="flex items-center justify-center gap-8">
          <button
            type="button"
            onClick={() => setActiveDetailTab('description')}
            style={{ borderRadius: 0 }}
            className={`pb-2 text-sm transition-colors cursor-pointer relative ${
              activeDetailTab === 'description'
                ? 'text-slate-900 font-bold'
                : 'text-slate-400 hover:text-slate-700 font-medium'
            }`}
          >
            <span>Description</span>
            {activeDetailTab === 'description' && (
              <span className="absolute left-0 right-0 bottom-0 h-0.5 bg-slate-900" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveDetailTab('additional')}
            style={{ borderRadius: 0 }}
            className={`pb-2 text-sm transition-colors cursor-pointer relative ${
              activeDetailTab === 'additional'
                ? 'text-slate-900 font-bold'
                : 'text-slate-400 hover:text-slate-700 font-medium'
            }`}
          >
            <span>Additional Information</span>
            {activeDetailTab === 'additional' && (
              <span className="absolute left-0 right-0 bottom-0 h-0.5 bg-slate-900" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveDetailTab('review')}
            style={{ borderRadius: 0 }}
            className={`pb-2 text-sm transition-colors cursor-pointer relative ${
              activeDetailTab === 'review'
                ? 'text-slate-900 font-bold'
                : 'text-slate-400 hover:text-slate-700 font-medium'
            }`}
          >
            <span>Review</span>
            {activeDetailTab === 'review' && (
              <span className="absolute left-0 right-0 bottom-0 h-0.5 bg-slate-900" />
            )}
          </button>
        </div>

        {/* Tab 1: Description */}
        {activeDetailTab === 'description' && (
          <div id="product-description" className="rounded-lg bg-white p-4 sm:p-5 space-y-4 shadow-sm">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200">
              <span className="w-1.5 h-5 bg-amber-500" />
              <h3 className="header-font-size font-bold text-slate-900">Product Overview & Detailed Description</h3>
            </div>

            <div className="space-y-4 w-full text-slate-700 text-sm leading-relaxed">
              <p className="whitespace-pre-line text-slate-700 font-normal leading-relaxed">
                {product.description}
              </p>

              <div className="p-4 rounded-lg bg-sky-50/60 border border-sky-100 text-xs text-sky-950 space-y-1.5">
                <div className="font-bold flex items-center gap-1.5 text-[#0096C7] text-sm">
                  <CheckCircleOutlined /> Direct Artisan Sourcing & Fair Trade Promise
                </div>
                <p className="text-slate-600 leading-relaxed">
                  Every piece in our catalog is rigorously verified for authentic craftsmanship, fair compensation to independent makers, and genuine Himalayan origin. By purchasing this item, you directly support certified artisan families and preserve generations of cultural heritage.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Additional Information */}
        {activeDetailTab === 'additional' && (
          <div id="product-specifications" className="rounded-lg bg-white p-4 sm:p-5 space-y-4 shadow-sm">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200">
              <span className="w-1.5 h-5 bg-[#0096C7]" />
              <h3 className="header-font-size font-bold text-slate-900">Specifications & Technical Details</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3 text-xs">
              <div className="flex justify-between py-2.5 border-b border-slate-100">
                <span className="text-slate-500 font-medium">SKU</span>
                <span className="text-slate-900 font-mono font-bold">{product.sku || 'N/A'}</span>
              </div>

              <div className="flex justify-between py-2.5 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Brand</span>
                <span className="text-slate-900 font-bold">{product.brand || 'Authentic Himalayan'}</span>
              </div>

              <div className="flex justify-between py-2.5 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Category</span>
                <span className="text-slate-900 font-bold">{categoryName}</span>
              </div>

              <div className="flex justify-between py-2.5 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Stock Status</span>
                <span className="text-slate-900 font-bold">
                  {isOutOfStock ? (
                    <span className="text-rose-600">Out of Stock</span>
                  ) : (
                    <span className="text-emerald-700">{product.stock} items available in warehouse</span>
                  )}
                </span>
              </div>

              <div className="flex justify-between py-2.5 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Customer Rating</span>
                <span className="text-slate-900 font-bold flex items-center gap-1">
                  <StarFilled className="text-amber-500 text-xs" />
                  {(product.rating || 5.0).toFixed(1)} / 5.0 ({reviews.length || product.numReviews || 0} reviews)
                </span>
              </div>

              <div className="flex justify-between py-2.5 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Warranty</span>
                <span className="text-slate-900 font-semibold flex items-center gap-1 text-emerald-700">
                  <SafetyCertificateOutlined /> {product.warranty || '100% Authentic Guarantee'}
                </span>
              </div>

              <div className="flex justify-between py-2.5 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Returns</span>
                <span className="text-slate-900 font-semibold flex items-center gap-1 text-slate-800">
                  <RollbackOutlined /> {product.returns || '14 Days Free Returns'}
                </span>
              </div>

              <div className="flex justify-between py-2.5 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Packaging</span>
                <span className="text-slate-900 font-semibold">{product.packaging || 'Eco-Friendly Artisan Cured Box'}</span>
              </div>
            </div>

            {product.tags && product.tags.length > 0 && (
              <div className="pt-2 flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold text-slate-400">Features:</span>
                {product.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-xs bg-slate-100 text-slate-700 px-3 py-1 rounded-lg font-medium border border-slate-200/60"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Review */}
        {activeDetailTab === 'review' && (
          <div id="customer-reviews" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Average Rating & Breakdown */}
        <div className="lg:col-span-4 space-y-3">
          <h3 className="header-font-size font-bold text-slate-900">Average Rating</h3>

          <div className="rounded-xl bg-white p-5 shadow-sm space-y-5">
            {/* Top Score Summary */}
            <div className="flex items-center gap-3.5">
              <div className="text-3xl font-black text-slate-900 leading-none">
                {(reviews.length > 0
                  ? reviews.reduce((sum, r) => sum + (r.rating || 0), 0) / reviews.length
                  : product.rating || 5.0
                ).toFixed(1)}
              </div>
              <div className="space-y-0.5">
                <Rate
                  disabled
                  allowHalf
                  value={
                    reviews.length > 0
                      ? reviews.reduce((sum, r) => sum + (r.rating || 0), 0) / reviews.length
                      : product.rating || 5
                  }
                  className="text-amber-400 text-xs"
                />
                <div className="text-xs text-slate-400 font-medium">
                  {reviews.length} {reviews.length === 1 ? 'Review' : 'Reviews'}
                </div>
              </div>
            </div>

            {/* 5-to-1 Star Distribution Bars */}
            <div className="space-y-2.5">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = reviews.filter((r) => Math.round(r.rating) === star).length;
                const pct = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0;
                return (
                  <div key={star} className="flex items-center gap-3 text-xs">
                    <span className="w-3 font-bold text-slate-700 shrink-0">{star}</span>
                    <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-400 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-8 text-right font-semibold text-slate-500 shrink-0">
                      {pct}%
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Write Your Review CTA */}
            <div className="pt-2 space-y-2.5">
              <div className="text-sm font-bold text-slate-900">Write your Review</div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Share your feedback and help create a better shopping experience for everyone.
              </p>
              <button
                type="button"
                onClick={() => {
                  reviewForm.setFieldsValue({ productId: product._id || product.id });
                  setIsReviewModalOpen(true);
                }}
                className="px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold text-xs shadow-sm transition-all cursor-pointer"
              >
                Submit Reviews
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Customer Feedback List */}
        <div className="lg:col-span-8 space-y-3">
          <h3 className="header-font-size font-bold text-slate-900">Customer Feedback</h3>

          {reviews.length === 0 ? (
            <div className="rounded-xl bg-white p-10 shadow-sm text-center text-slate-400 text-xs">
              No reviews recorded yet for this item. Be the first to share your experience!
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.map((rev, idx) => {
                const avatarThemes = [
                  'bg-sky-100 text-[#0284c7]',
                  'bg-purple-100 text-purple-600',
                  'bg-rose-100 text-rose-500',
                  'bg-orange-100 text-[#f97316]',
                  'bg-emerald-100 text-emerald-600',
                ];
                const initial = (rev.userName || 'U').charAt(0).toUpperCase();

                return (
                  <div
                    key={rev._id || rev.id}
                    className="rounded-xl bg-white p-5 shadow-sm space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shrink-0 ${
                            avatarThemes[idx % avatarThemes.length]
                          }`}
                        >
                          {initial}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                            {rev.userName || 'Verified Customer'}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {rev.createdAt
                              ? new Date(rev.createdAt).toLocaleDateString('en-US', {
                                  month: 'long',
                                  day: 'numeric',
                                  year: 'numeric',
                                })
                              : ''}
                          </div>
                        </div>
                      </div>

                      <Rate disabled allowHalf value={rev.rating} className="text-xs text-amber-400 shrink-0" />
                    </div>

                    {rev.title && (
                      <h5 className="font-bold text-slate-900 text-xs">{rev.title}</h5>
                    )}
                    <p className="text-font-size text-slate-500 leading-relaxed">
                      {rev.comment}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
          </div>
        )}
      </section>

      {/* Related Products Section */}
      {relatedProducts.length > 0 && (
        <section className="space-y-6 pt-4">
          <div className="flex items-center justify-between">
            <h3 className="header-font-size font-bold text-slate-900">You May Also Like</h3>
            <Link to="/" className="text-xs font-semibold text-[#0096C7] hover:underline">
              Explore All Items →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-5">
            {relatedProducts.map((p) => {
              const pId = p._id || p.id;
              return (
                <div
                  key={pId}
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
                        </div>
                      </div>
                      <h4 className="font-bold text-slate-900 text-sm line-clamp-1">
                        {p.name}
                      </h4>
                      <p className="text-xs text-slate-500 line-clamp-2 mt-1">{p.description}</p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <div className="font-extrabold text-slate-900 text-base">
                        ${(p.salePrice ?? p.price).toFixed(2)}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const relId = (p._id || p.id) as string;
                            try {
                              const current = JSON.parse(localStorage.getItem('ecommerce_wishlist') || '[]');
                              const exists = current.some((item: { _id: string }) => item._id === relId);
                              const updated = exists
                                ? current.filter((item: { _id: string }) => item._id !== relId)
                                : [
                                    ...current,
                                    {
                                      _id: relId,
                                      name: p.name,
                                      price: p.salePrice ?? p.price,
                                      image: p.images?.[0],
                                    },
                                  ];
                              localStorage.setItem('ecommerce_wishlist', JSON.stringify(updated));
                              window.dispatchEvent(new Event('wishlist-updated'));
                              showToast(exists ? 'Removed from Wishlist' : 'Saved to Wishlist', exists ? 'info' : 'success');
                            } catch {
                              // Ignore
                            }
                          }}
                          className="p-2 rounded-lg text-slate-600 hover:text-rose-500 transition-colors cursor-pointer"
                          title="Save to Wishlist"
                        >
                          <Heart className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            addToCart(p, 1);
                            showToast(`Added ${p.name} to your bag`, 'success');
                          }}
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

      {/* Review Modal */}
      <AppModal
        open={isReviewModalOpen}
        title="Write a Product Review"
        onCancel={() => {
          setIsReviewModalOpen(false);
          reviewForm.resetFields();
        }}
        onOk={handleSubmitReview}
        confirmLoading={submittingReview}
        okText="Submit Review"
        width={550}
      >
        <Form form={reviewForm} layout="vertical" className="pt-2">
          <Form.Item name="productId" hidden>
            <Input />
          </Form.Item>

          <Form.Item
            name="rating"
            label="Rating"
            rules={[{ required: true, message: 'Please select a star rating' }]}
            initialValue={5}
          >
            <Rate className="text-amber-500" />
          </Form.Item>

          <Form.Item
            name="title"
            label="Review Headline"
            rules={[{ required: true, message: 'Please enter a review summary' }]}
          >
            <Input placeholder="e.g. Stunning craftsmanship, exceeded expectations!" />
          </Form.Item>

          <Form.Item
            name="comment"
            label="Your Review Details"
            rules={[{ required: true, message: 'Please write your thoughts on this product' }]}
          >
            <Input.TextArea rows={4} placeholder="Describe the quality, touch, design, and overall satisfaction..." />
          </Form.Item>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item
              name="userName"
              label="Your Name"
              rules={[{ required: true, message: 'Please enter your display name' }]}
            >
              <Input placeholder="e.g. Jane Doe" />
            </Form.Item>

            <Form.Item
              name="userEmail"
              label="Your Email"
              rules={[{ type: 'email', message: 'Valid email required' }]}
            >
              <Input placeholder="jane@example.com (optional)" />
            </Form.Item>
          </div>
        </Form>
      </AppModal>

      {/* Change Delivery Location Modal */}
      <AppModal
        open={isLocationModalOpen}
        onCancel={() => setIsLocationModalOpen(false)}
        title="Change Delivery Destination"
        width={480}
        footer={[
          <AppButton key="cancel" onClick={() => setIsLocationModalOpen(false)}>
            Cancel
          </AppButton>,
          <AppButton
            key="save"
            type="primary"
            style={{ backgroundColor: '#0284c7' }}
            onClick={() => {
              if (tempLocation.trim()) {
                setDeliveryLocation(tempLocation.trim());
                showToast('Delivery address updated', 'success');
              }
              setIsLocationModalOpen(false);
            }}
          >
            Save Location
          </AppButton>,
        ]}
      >
        <div className="space-y-4 py-2">
          <p className="text-xs text-slate-500">
            Enter your region, city, or neighborhood to view accurate delivery rates and estimated delivery windows:
          </p>
          <Input
            value={tempLocation}
            onChange={(e) => setTempLocation(e.target.value)}
            placeholder="e.g. Bagmati, Kathmandu Metro 22 - Newroad Area"
            prefix={<EnvironmentOutlined className="text-slate-400" />}
            className="py-2 rounded-lg"
          />
          <div className="flex flex-wrap gap-2 pt-1">
            <span className="text-[11px] font-semibold text-slate-400">Popular regions:</span>
            {['Kathmandu Newroad', 'Lalitpur Pulchowk', 'Pokhara Lakeside', 'Bhaktapur Durbar'].map((city) => (
              <button
                key={city}
                type="button"
                onClick={() => setTempLocation(`Bagmati, ${city}`)}
                className="text-[11px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 px-2 py-0.5 rounded-lg cursor-pointer transition-colors"
              >
                {city}
              </button>
            ))}
          </div>
        </div>
      </AppModal>

      {/* Seller Chat Modal */}
      <AppModal
        open={isChatModalOpen}
        onCancel={() => {
          setIsChatModalOpen(false);
          setChatMessage('');
        }}
        title={`Chat with ${sellerName}`}
        width={500}
        footer={[
          <AppButton
            key="cancel"
            onClick={() => {
              setIsChatModalOpen(false);
              setChatMessage('');
            }}
          >
            Close
          </AppButton>,
          <AppButton
            key="send"
            type="primary"
            style={{ backgroundColor: '#0284c7' }}
            disabled={!chatMessage.trim()}
            onClick={() => {
              showToast(`Your message has been sent to ${sellerName}! They usually reply within 1 hour.`, 'success');
              setIsChatModalOpen(false);
              setChatMessage('');
            }}
          >
            Send Message
          </AppButton>,
        ]}
      >
        <div className="space-y-3 py-2">
          <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200/70">
            <div className="w-10 h-10 rounded-lg bg-sky-100 text-[#0096C7] flex items-center justify-center font-bold text-sm">
              {sellerName.charAt(0)}
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900">{sellerName}</div>
              <div className="text-[11px] text-emerald-600 font-semibold">● Typically replies in under 1 hour</div>
            </div>
          </div>

          <div className="text-xs font-medium text-slate-600">Inquiring about:</div>
          <div className="text-xs font-bold text-slate-800 bg-slate-100/70 p-2.5 rounded-lg border border-slate-200/50 truncate">
            {product.name}
          </div>

          <Input.TextArea
            rows={4}
            value={chatMessage}
            onChange={(e) => setChatMessage(e.target.value)}
            placeholder="Ask about dimensions, authenticity, customization, or shipping..."
            className="rounded-lg"
          />
        </div>
      </AppModal>
    </div>
  );
};

export default ProductDetailPage;
