import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Truck, Sparkles, HeartHandshake, Award, MapPin } from 'lucide-react';

export const AboutPage: React.FC = () => {
  return (
    <div className="w-[98vw] max-w-[98vw] mx-auto px-2 sm:px-4 py-4 space-y-6 font-['Nunito_Sans','Poppins',sans-serif]">
      {/* Hero Banner */}
      <section className="rounded-xl bg-gradient-to-r from-sky-50 via-white to-orange-50 p-6 sm:p-8 shadow-sm">
        <div className="max-w-3xl space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-sky-100/80 text-[#0284c7] text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Our Story</span>
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Authentic Craftsmanship &amp; Modern Essentials from the Himalayas
          </h1>
          <p className="text-font-size text-slate-600 leading-relaxed">
            Himalaya Online Shop connects discerning shoppers with curated, high-quality products — from handmade Himalayan singing bowls and organic wellness extracts to precision electronics and outdoor gear. Every item is vetted for authenticity, fair sourcing, and lasting value.
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-3">
            <Link
              to="/products"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold text-xs transition-colors"
            >
              <span>Explore Catalog</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/categories"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-orange-50 hover:bg-[#f97316] text-[#ea580c] hover:text-white font-bold text-xs transition-colors"
            >
              <span>Browse Categories</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Key Highlights */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white p-5 shadow-sm space-y-2">
          <div className="w-9 h-9 rounded-lg bg-sky-50 text-[#0284c7] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h3 className="header-font-size font-bold text-slate-900">100% Authentic</h3>
          <p className="text-font-size text-slate-500 leading-relaxed">
            Every product is verified directly with trusted makers and authorized brand partners.
          </p>
        </div>

        <div className="rounded-xl bg-white p-5 shadow-sm space-y-2">
          <div className="w-9 h-9 rounded-lg bg-orange-50 text-[#f97316] flex items-center justify-center">
            <HeartHandshake className="w-5 h-5" />
          </div>
          <h3 className="header-font-size font-bold text-slate-900">Fair Artisan Sourcing</h3>
          <p className="text-font-size text-slate-500 leading-relaxed">
            We partner directly with local workshops and independent creators for fair compensation.
          </p>
        </div>

        <div className="rounded-xl bg-white p-5 shadow-sm space-y-2">
          <div className="w-9 h-9 rounded-lg bg-sky-50 text-[#0284c7] flex items-center justify-center">
            <Truck className="w-5 h-5" />
          </div>
          <h3 className="header-font-size font-bold text-slate-900">Fast Nationwide Delivery</h3>
          <p className="text-font-size text-slate-500 leading-relaxed">
            Reliable dispatch with free shipping on qualifying orders over $150 and easy 30-day returns.
          </p>
        </div>

        <div className="rounded-xl bg-white p-5 shadow-sm space-y-2">
          <div className="w-9 h-9 rounded-lg bg-orange-50 text-[#f97316] flex items-center justify-center">
            <Award className="w-5 h-5" />
          </div>
          <h3 className="header-font-size font-bold text-slate-900">Customer-First Support</h3>
          <p className="text-font-size text-slate-500 leading-relaxed">
            Dedicated 24/7 assistance, transparent order tracking, and secure checkout options.
          </p>
        </div>
      </section>

      {/* Mission & Location */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 rounded-xl bg-white p-5 shadow-sm space-y-2.5">
          <h2 className="header-font-size font-bold text-slate-900">Our Mission</h2>
          <p className="text-font-size text-slate-600 leading-relaxed">
            We believe online shopping should feel personal, transparent, and dependable. By combining curated catalog standards with direct-to-customer logistics, Himalaya Online Shop delivers products that elevate everyday living without compromising quality or heritage.
          </p>
        </div>

        <div className="lg:col-span-4 rounded-xl bg-slate-100/80 p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-[#0284c7] font-bold text-xs uppercase tracking-wider">
            <MapPin className="w-4 h-4" />
            <span>Headquarters</span>
          </div>
          <div className="header-font-size font-bold text-slate-900">Kathmandu, Nepal</div>
          <p className="text-font-size text-slate-500 leading-relaxed">
            Serving customers nationwide and internationally with verified quality assurance.
          </p>
        </div>
      </section>
    </div>
  );
};

export default AboutPage;
