import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import api from '../api/client';
import ProductCard from '../components/ProductCard';
import { Spinner, ErrorMessage, btnPrimary } from '../components/ui';
import { getErrorMessage } from '../utils/format';

// Experiment controls for hero slide headings (tweak freely while testing)
const HERO_EXPERIMENT = {
  fontFamily: '"Oswald", "Anton", sans-serif', // try '"Anton", "Oswald", sans-serif'
  fontWeight: 800,
  italic: true,          // true = slanted like the PRAY sample, false = upright
  scaleX: 1.70,          // wideness: 1 = normal, 1.15–1.3 = stretched wider
  scaleY: 1.40,          // height: 1 = normal, 1.05–1.15 = taller
  tracking: '0.08em',    // letter spacing
  strokeWidth: '1.9px',  // extra thickness: '0px', '0.75px', '1px', '1.5px', '2px'
  // Options: 'hard' | 'glow' | 'layered' | 'none'
  shadowStyle: 'layered',
  // Optional small label above the heading to frame the pop
  showKicker: true,
  kickerText: 'Buy now!!!',
  // Pop-in animation whenever the slide changes
  popAnimation: true,
  // Options: 'center' | 'bottom-left' | 'bottom-center' | 'top-left'
  position: 'bottom-left',
};

const SHADOW_PRESETS = {
  none: 'none',
  hard: '4px 4px 0px rgba(0, 0, 0, 0.92)',
  glow: '0 0 24px rgba(255, 255, 255, 0.28), 0 8px 24px rgba(0, 0, 0, 0.85)',
  layered: '3px 3px 0px rgba(88, 111, 251, 0.75), 7px 7px 0px rgba(0, 0, 0, 0.9)',
};

const POSITION_CLASSES = {
  center: 'items-center justify-center px-5 py-12 text-center sm:px-6 sm:py-16',
  'bottom-center': 'items-center justify-end px-5 pt-10 pb-24 text-center sm:px-6 sm:pt-12 sm:pb-16',
  'bottom-left': 'items-start justify-end px-5 pt-10 pb-24 text-left sm:px-12 sm:pt-12 sm:pb-16 lg:px-16',
  'top-left': 'items-start justify-start px-5 pt-20 pb-10 text-left sm:px-12 sm:pt-24 sm:pb-12 lg:px-16',
};

// 1. Video -> 2. Image -> 3. Video -> 4. Image
const HERO_SLIDES = [
  {
    id: 'slide-1',
    type: 'video',
    src: '/videos/herovid1.mp4',
    poster: '/images/hero-1-poster.jpg',
    heading: 'PRAY FOR US',
    subtext: 'Visit us now down below',
    shopLabel: 'Shop',
    shopTo: '/shop',
    aboutLabel: 'About',
    aboutTo: '/about',
  },
  {
    id: 'slide-2',
    type: 'image',
    src: '/images/heroimg1.jpg',
    alt: 'PFU Clothing Line featured collection',
    heading: 'Saint Ice',
    subtext: 'Battle MC Ambassador',
    aboutLabel: 'About',
    aboutTo: '/about',
  },
  {
    id: 'slide-3',
    type: 'video',
    src: '/videos/herovid2.mp4',
    poster: '/images/hero-3-poster.jpg',
    heading: 'T-shirt collection',
    subtext: 'Check out our latest designs',
    shopLabel: 'Shop',
    shopTo: '/shop/T-shirt',
  },
  {
    id: 'slide-4',
    type: 'image',
    src: '/images/heroimg2.jpg',
    alt: 'PFU Clothing Line essentials',
    heading: 'cap collection',
    subtext: 'learn more about us.',
    shopLabel: 'Shop',
    shopTo: '/shop',
    aboutLabel: 'About',
    aboutTo: '/about',
  },
];

// Extract primary image URL from a product regardless of backend field shape
const getProductCover = (product) => {
  if (!product) return null;
  if (product.image_url) return product.image_url;
  if (product.cover_image) return product.cover_image;
  if (product.thumbnail) return product.thumbnail;
  if (Array.isArray(product.images) && product.images.length > 0) {
    const first = product.images[0];
    return typeof first === 'string' ? first : first?.url || null;
  }
  return null;
};

const formatCount = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString() : '0';
};

// Automatically adapts Bento spans so every category count forms a tight, squared-off bento without gaps
// Mobile keeps a true 2-column bento; md+ keeps the original 4-column composition
const getBentoTileSpan = (index, total) => {
  if (total === 1) {
    return 'col-span-2 min-h-[240px] md:col-span-4 md:row-span-2 md:min-h-[300px]';
  }
  if (total === 2) {
    return 'col-span-1 min-h-[200px] md:col-span-2 md:row-span-2 md:min-h-[280px]';
  }
  if (total === 3) {
    return index === 0
      ? 'col-span-2 min-h-[240px] md:col-span-2 md:row-span-2 md:min-h-[280px]'
      : 'col-span-1 min-h-[180px] md:col-span-2 md:row-span-1 md:min-h-[220px]';
  }
  if (total === 4) {
    if (index === 0) return 'col-span-2 min-h-[240px] md:col-span-2 md:row-span-2 md:min-h-[280px]';
    if (index === 1) return 'col-span-1 min-h-[180px] md:col-span-2 md:row-span-1 md:min-h-[220px]';
    if (index === 2) return 'col-span-1 min-h-[180px] md:col-span-1 md:row-span-1 md:min-h-[220px]';
    return 'col-span-2 min-h-[180px] md:col-span-1 md:row-span-1 md:min-h-[220px]';
  }
  if (total === 5) {
    if (index === 0) return 'col-span-2 min-h-[240px] md:col-span-2 md:row-span-2 md:min-h-[280px]';
    if (index === 1) return 'col-span-2 min-h-[180px] md:col-span-2 md:row-span-1 md:min-h-[220px]';
    if (index === 2 || index === 3) return 'col-span-1 min-h-[170px] md:col-span-1 md:row-span-1 md:min-h-[220px]';
    // Give the 5th full-width banner 2 rows of height so tall graphics like tees aren't cropped into a thin strip
    return 'col-span-2 min-h-[220px] md:col-span-4 md:row-span-2 md:min-h-[300px]';
  }

  // 6+ categories: balanced blocks with taller rows for full-width banners
  const blockIndex = Math.floor(index / 4);
  const blockStart = blockIndex * 4;
  const blockSize = Math.min(4, total - blockStart);
  const posInBlock = index - blockStart;

  if (blockSize === 4) {
    if (posInBlock === 0) return 'col-span-2 min-h-[240px] md:col-span-2 md:row-span-2 md:min-h-[280px]';
    if (posInBlock === 1) return 'col-span-1 min-h-[180px] md:col-span-2 md:row-span-1 md:min-h-[220px]';
    if (posInBlock === 2) return 'col-span-1 min-h-[180px] md:col-span-1 md:row-span-1 md:min-h-[220px]';
    return 'col-span-2 min-h-[180px] md:col-span-1 md:row-span-1 md:min-h-[220px]';
  }
  if (blockSize === 3) {
    return posInBlock === 0
      ? 'col-span-2 min-h-[240px] md:col-span-2 md:row-span-2 md:min-h-[280px]'
      : 'col-span-1 min-h-[180px] md:col-span-2 md:row-span-1 md:min-h-[220px]';
  }
  if (blockSize === 2) {
    return 'col-span-1 min-h-[200px] md:col-span-2 md:row-span-2 md:min-h-[280px]';
  }
  return 'col-span-2 min-h-[220px] md:col-span-4 md:row-span-2 md:min-h-[300px]';
};

function CategoryBentoCard({ category, images, spanClass }) {
  const [hovered, setHovered] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);

  useEffect(() => {
    if (!hovered || images.length <= 1) {
      setSlideIndex(0);
      return;
    }

    // Advance immediately on hover so the user gets instant visual feedback, then loop
    setSlideIndex(1 % images.length);
    const interval = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % images.length);
    }, 1150);

    return () => window.clearInterval(interval);
  }, [hovered, images.length]);

  const hasImages = images.length > 0;

  return (
    <Link
      to={`/shop?category=${category.id}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl bg-neutral-900 p-5 text-white shadow-sm transition-transform duration-300 hover:-translate-y-0.5 ${spanClass}`}
    >
      {/* Background Product Images (First product cover by default, slideshow on hover) */}
      {hasImages ? (
        images.map((src, idx) => (
          <img
            key={`${category.id}-${idx}-${src}`}
            src={src}
            alt={`${category.name} product ${idx + 1}`}
            loading="lazy"
            className={`absolute inset-0 h-full w-full object-cover object-center transition-all duration-700 ease-out ${
              idx === slideIndex ? 'scale-105 opacity-100' : 'scale-100 opacity-0'
            }`}
          />
        ))
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-neutral-800 via-neutral-900 to-black" />
      )}

      {/* Subtle vignette so background image remains clearly visible while keeping text crisp */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/25 transition-opacity duration-300 group-hover:from-black/80 group-hover:via-black/15" />

      {/* Top Row: Slide Progress Dots (only when hovering with multiple product images) */}
      <div className="relative z-10 flex items-center justify-between">
        {images.length > 1 ? (
          <div
            className={`flex items-center gap-1.5 rounded-full bg-black/40 px-2.5 py-1 backdrop-blur-xs transition-opacity duration-300 ${
              hovered ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {images.map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx === slideIndex ? 'w-4 bg-white' : 'w-1.5 bg-white/45'
                }`}
              />
            ))}
          </div>
        ) : (
          <span />
        )}

        <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-xs transition-all duration-300 group-hover:border-white group-hover:bg-white group-hover:text-neutral-950">
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M7 17L17 7M9 7h8v8" />
          </svg>
        </span>
      </div>

      {/* Foreground Category Name */}
      <div className="relative z-10 mt-auto pt-8">
        <h3 className="font-display text-2xl font-bold tracking-wide text-white uppercase drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] sm:text-3xl">
          {category.name}
        </h3>
        <p className="mt-0.5 text-xs font-medium text-white/80 drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
          {hasImages
            ? `${images.length} ${images.length === 1 ? 'piece' : 'pieces'}`
            : 'Explore collection'}
        </p>
      </div>
    </Link>
  );
}

export default function Home() {
  const [featured, setFeatured] = useState([]);
  const [latest, setLatest] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryImages, setCategoryImages] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visitStats, setVisitStats] = useState(null);

  useEffect(() => {
    let active = true;

    api
      .get('/store/visits')
      .then((res) => {
        if (active) setVisitStats(res.data);
      })
      .catch(() => {
        // The counter is decorative; hide it if analytics is unavailable.
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    Promise.all([
      api.get('/store/products', { params: { featured: 1, limit: 4 } }),
      api.get('/store/products', { params: { sort: 'newest', limit: 8 } }),
      api.get('/store/categories'),
    ])
      .then(async ([f, l, c]) => {
        if (!active) return;
        const cats = Array.isArray(c.data) ? c.data : [];
        setFeatured(f.data.data);
        setLatest(l.data.data);
        setCategories(cats);

        // Fetch product images for each category (first product's image becomes default cover)
        const entries = await Promise.all(
          cats.map(async (cat) => {
            try {
              const res = await api.get('/store/products', {
                params: { category: cat.id, limit: 8 },
              });
              const list = Array.isArray(res.data?.data)
                ? res.data.data
                : Array.isArray(res.data)
                  ? res.data
                  : [];
              const covers = Array.from(
                new Set(list.map(getProductCover).filter(Boolean))
              );
              return [cat.id, covers];
            } catch {
              return [cat.id, []];
            }
          })
        );

        if (active) {
          setCategoryImages(Object.fromEntries(entries));
        }
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [paused]);

  const currentSlide = HERO_SLIDES[activeIndex];
  const placementClass = POSITION_CLASSES[HERO_EXPERIMENT.position] || POSITION_CLASSES.center;
  const isLeftAligned = HERO_EXPERIMENT.position.endsWith('left');
  const activeShadow = SHADOW_PRESETS[HERO_EXPERIMENT.shadowStyle] || SHADOW_PRESETS.none;

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  return (
    <div>
      <style>{`
        @keyframes heroHeadingPop {
          0% {
            opacity: 0;
            translate: 0 14px;
          }
          100% {
            opacity: 1;
            translate: 0 0;
          }
        }

        .hero-heading {
          transform: scale(var(--hero-scale-x), var(--hero-scale-y));
        }

        @media (max-width: 639px) {
          .hero-heading {
            transform: scale(
              calc(var(--hero-scale-x) * 0.6),
              calc(var(--hero-scale-y) * 0.72)
            );
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .hero-heading {
            animation: none !important;
          }
        }
      `}</style>

      {/* Hero Section: Video -> Image -> Video -> Image */}
      <section className="relative h-[75vh] min-h-[440px] max-h-[600px] w-full overflow-hidden bg-neutral-950 text-white sm:h-[82vh] sm:min-h-[500px] sm:max-h-[720px] lg:h-[88vh] lg:max-h-[860px]">
        {HERO_SLIDES.map((slide, idx) => {
          const isCurrent = idx === activeIndex;
          return (
            <div
              key={slide.id}
              className={`absolute inset-0 transition-opacity duration-700 ease-out ${
                isCurrent ? 'z-10 opacity-100' : 'pointer-events-none z-0 opacity-0'
              }`}
            >
              {slide.type === 'video' ? (
                <video
                  src={slide.src}
                  poster={slide.poster}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="h-full w-full object-cover"
                />
              ) : (
                <img
                  src={slide.src}
                  alt={slide.alt || slide.heading}
                  className="h-full w-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/25" />
            </div>
          );
        })}

        {/* Live site visit counter */}
        {visitStats && Number(visitStats.total_visits) > 0 && (
          <div className="absolute top-4 right-4 z-20 sm:top-6 sm:right-8">
            <span
              title={`${formatCount(visitStats.today_visits)} visits today · ${formatCount(visitStats.unique_visitors)} unique visitors`}
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/40 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-white backdrop-blur-sm sm:text-xs"
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75 motion-reduce:animate-none" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              {formatCount(visitStats.total_visits)} visits
            </span>
          </div>
        )}

        {/* Positioned Overlay Text & Actions */}
        <div className={`relative z-20 mx-auto flex h-full w-full max-w-7xl flex-col ${placementClass}`}>
          {HERO_EXPERIMENT.showKicker && (
            <span className="mb-2.5 inline-flex w-fit items-center gap-2 rounded-full border border-white/20 bg-black/40 px-3 py-1 text-[10px] font-semibold tracking-[0.18em] text-neutral-100 uppercase backdrop-blur-xs sm:mb-3 sm:text-[11px]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#586FFB]" />
              {HERO_EXPERIMENT.kickerText}
            </span>
          )}

          <h1
            key={currentSlide.id}
            style={{
              fontFamily: HERO_EXPERIMENT.fontFamily,
              fontWeight: HERO_EXPERIMENT.fontWeight,
              letterSpacing: HERO_EXPERIMENT.tracking,
              WebkitTextStroke:
                HERO_EXPERIMENT.strokeWidth !== '0px'
                  ? `${HERO_EXPERIMENT.strokeWidth} rgba(0, 0, 0, 0.55)`
                  : 'none',
              textShadow: activeShadow,
              '--hero-scale-x': HERO_EXPERIMENT.scaleX,
              '--hero-scale-y': HERO_EXPERIMENT.scaleY,
              transformOrigin: isLeftAligned ? 'left center' : 'center center',
              animation: HERO_EXPERIMENT.popAnimation
                ? 'heroHeadingPop 0.42s cubic-bezier(0.22, 1, 0.36, 1) both'
                : 'none',
            }}
            className={`hero-heading mb-4 max-w-4xl text-[2.5rem] leading-[0.95] uppercase sm:mb-6 sm:text-7xl ${
              HERO_EXPERIMENT.italic ? 'italic' : 'not-italic'
            }`}
          >
            {currentSlide.heading}
          </h1>

          <p className="mb-5 max-w-xl text-sm text-neutral-200 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] sm:mb-6 sm:text-base">
            {currentSlide.subtext}
          </p>

          <div className={`flex flex-wrap items-center gap-3 ${isLeftAligned ? 'justify-start' : 'justify-center'}`}>
            {currentSlide.shopLabel && (
              <Link
                to={currentSlide.shopTo || '/shop'}
                className="rounded-full bg-white px-6 py-3 text-sm font-medium text-neutral-950 shadow-md transition-colors hover:bg-neutral-200 sm:py-2.5"
              >
                {currentSlide.shopLabel}
              </Link>
            )}

            {currentSlide.aboutLabel && (
              <Link
                to={currentSlide.aboutTo || '/about'}
                className="rounded-full border border-white/80 bg-black/40 px-6 py-3 text-sm font-medium text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-neutral-950 sm:py-2.5"
              >
                {currentSlide.aboutLabel}
              </Link>
            )}
          </div>
        </div>

        {/* Slide Dots (Bottom Center) */}
        <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center sm:bottom-5">
          {HERO_SLIDES.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`Go to slide ${idx + 1}`}
              className="group flex h-7 w-7 items-center justify-center"
            >
              <span
                className={`block h-2 rounded-full transition-all ${
                  idx === activeIndex ? 'w-6 bg-white' : 'w-2 bg-white/45 group-hover:bg-white/75'
                }`}
              />
            </button>
          ))}
        </div>

        {/* Pause/Play & Prev/Next Controls (Bottom Right like Nike) */}
        <div className="absolute right-4 bottom-4 z-20 flex items-center gap-2 sm:right-8 sm:bottom-5">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Play slideshow' : 'Pause slideshow'}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-neutral-900 shadow transition-colors hover:bg-white sm:h-9 sm:w-9"
          >
            {paused ? (
              <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            ) : (
              <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
              </svg>
            )}
          </button>

          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous slide"
            className="hidden h-9 w-9 items-center justify-center rounded-full bg-white/90 text-neutral-900 shadow transition-colors hover:bg-white sm:flex"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          <button
            type="button"
            onClick={goNext}
            aria-label="Next slide"
            className="hidden h-9 w-9 items-center justify-center rounded-full bg-white/90 text-neutral-900 shadow transition-colors hover:bg-white sm:flex"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-10">
        <ErrorMessage>{error}</ErrorMessage>
        {loading ? (
          <Spinner />
        ) : (
          <>
            {categories.length > 0 && (
              <section className="mb-12">
                <div className="mb-4 flex items-end justify-between">
                  <h2 className="text-xl font-semibold">Shop by category</h2>
                  <Link to="/shop" className="text-sm font-medium text-neutral-500 hover:text-neutral-900">
                    Browse all &rarr;
                  </Link>
                </div>

                <div className="grid grid-flow-dense grid-cols-2 gap-3 sm:gap-4 md:auto-rows-[230px] md:grid-cols-4">
                  {categories.map((c, idx) => (
                    <CategoryBentoCard
                      key={c.id}
                      category={c}
                      images={categoryImages[c.id] || []}
                      spanClass={getBentoTileSpan(idx, categories.length)}
                    />
                  ))}
                </div>
              </section>
            )}

            {featured.length > 0 && (
              <section className="mb-12">
                <h2 className="mb-4 text-xl font-semibold">Featured</h2>
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  {featured.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              </section>
            )}

            <section>
              <h2 className="mb-4 text-xl font-semibold">New arrivals</h2>
              {latest.length === 0 ? (
                <p className="text-neutral-500">No products yet. Check back soon.</p>
              ) : (
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  {latest.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              )}
              <div className="mt-8 text-center">
                <Link to="/shop" className={btnPrimary}>
                  View all products
                </Link>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
