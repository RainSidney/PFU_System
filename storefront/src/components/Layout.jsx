import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import api from '../api/client';
import { recordVisit } from '../utils/visits';

// Fallback popular product names if /store/products hasn't loaded yet or returns empty
const FALLBACK_POPULAR_PRODUCTS = [
  'LAYETH',
  'Good Will',
  'Prodigal Son',
  'Tuff as Nailz',
  'Thorns Keychain',
];

const QUICK_CATEGORIES = ['Cap', 'Carabiner', 'Hoodie', 'Keychain', 'T-shirt'];

export default function Layout() {
  const { customer, logout } = useAuth();
  const { count } = useCart();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const [term, setTerm] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [popularProducts, setPopularProducts] = useState(FALLBACK_POPULAR_PRODUCTS);
  const [categoriesMap, setCategoriesMap] = useState({});

  const searchContainerRef = useRef(null);
  const searchInputRef = useRef(null);
  const mobileSearchInputRef = useRef(null);
  const landingPathRef = useRef(pathname);

  // Count storefront visits (any page), at most once per 30 minutes per browser.
  useEffect(() => {
    recordVisit(landingPathRef.current);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    setSearchOpen(false);
    setMobileNavOpen(false);
  }, [pathname]);

  // Load real product names from your store so popular searches match actual products
  useEffect(() => {
    let active = true;
    api
      .get('/store/products', { params: { featured: 1, limit: 6 } })
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res.data?.data)
          ? res.data.data
          : Array.isArray(res.data)
            ? res.data
            : [];
        const names = Array.from(
          new Set(list.map((p) => p?.name?.trim()).filter(Boolean))
        );
        if (names.length > 0) {
          setPopularProducts(names);
        }
      })
      .catch(() => {
        // Keep FALLBACK_POPULAR_PRODUCTS if request fails
      });

    return () => {
      active = false;
    };
  }, []);

  // Load categories so quick category links resolve to their category ID
  useEffect(() => {
    let active = true;
    api
      .get('/store/categories')
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res.data?.data)
          ? res.data.data
          : Array.isArray(res.data)
            ? res.data
            : [];
        const map = {};
        for (const cat of list) {
          const catName = (cat?.name ?? cat?.category_name ?? '').trim().toLowerCase();
          if (catName && cat?.id != null) {
            map[catName] = cat.id;
          }
        }
        setCategoriesMap(map);
      })
      .catch(() => {
        // Keep fallback routing if request fails
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close on Escape or outside click
  useEffect(() => {
    if (!searchOpen && !mobileNavOpen) return;

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setMobileNavOpen(false);
        searchInputRef.current?.blur();
        mobileSearchInputRef.current?.blur();
      }
    };
    const onMouseDown = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setSearchOpen(false);
        setMobileNavOpen(false);
      }
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [searchOpen, mobileNavOpen]);

  // Focus the mobile search field when the mobile search row is revealed
  useEffect(() => {
    if (!searchOpen) return;
    if (window.matchMedia('(max-width: 767px)').matches) {
      mobileSearchInputRef.current?.focus();
    }
  }, [searchOpen]);

  const closeSearch = () => {
    setSearchOpen(false);
    searchInputRef.current?.blur();
    mobileSearchInputRef.current?.blur();
  };

  const closeMobileNav = () => setMobileNavOpen(false);

  const goToSearch = (queryText) => {
    const cleaned = queryText.trim();
    closeSearch();
    navigate(cleaned ? `/shop?search=${encodeURIComponent(cleaned)}` : '/shop');
  };

  const goToCategory = (categoryName) => {
    closeSearch();
    const matchedId = categoriesMap[categoryName.trim().toLowerCase()];
    if (matchedId != null) {
      navigate(`/shop?category=${encodeURIComponent(matchedId)}`);
    } else {
      navigate(`/shop?category=${encodeURIComponent(categoryName)}`);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    goToSearch(term);
  };

  const navClass = ({ isActive }) =>
    `relative py-1 text-sm font-medium transition-colors duration-200 after:absolute after:bottom-0 after:left-0 after:h-[1.5px] after:w-full after:origin-left after:bg-neutral-900 after:transition-transform after:duration-200 ${
      isActive
        ? 'text-neutral-900 after:scale-x-100'
        : 'text-neutral-600 after:scale-x-0 hover:text-neutral-900 hover:after:scale-x-100'
    }`;

  const matchingSuggestions = term.trim()
    ? popularProducts.filter((item) => item.toLowerCase().includes(term.trim().toLowerCase()))
    : [];

  return (
    <div className="flex min-h-screen flex-col">
      <header
        ref={searchContainerRef}
        className={`sticky top-0 z-40 border-b transition-all duration-300 ${
          scrolled || searchOpen
            ? 'border-neutral-200/90 bg-white/75 shadow-sm backdrop-blur-md'
            : 'border-neutral-200 bg-white'
        }`}
      >
        <div className="flex w-full items-center justify-between gap-2 px-4 py-2.5 sm:gap-4 sm:px-8 sm:py-3 lg:px-12">
          {/* Left: Mobile Menu Toggle + Brand Logo + Primary Links (smoothly collapses slightly when search expands) */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-4 lg:gap-10">
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen((open) => !open);
                setSearchOpen(false);
              }}
              aria-label={mobileNavOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileNavOpen}
              className="-ml-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-neutral-700 transition-colors hover:bg-neutral-100 hover:text-neutral-950 md:hidden"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                {mobileNavOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
                )}
              </svg>
            </button>

            <Link to="/" className="shrink-0" onClick={closeMobileNav}>
              <img
                src="/images/pfulogo.png"
                alt="PFU Clothing Line"
                className="h-8 w-auto object-contain sm:h-10"
              />
            </Link>

            <nav
              className={`hidden items-center gap-6 transition-all duration-300 ease-out md:flex lg:gap-8 ${
                searchOpen
                  ? 'pointer-events-none max-w-0 -translate-x-2 overflow-hidden opacity-0'
                  : 'max-w-md translate-x-0 opacity-100'
              }`}
            >
              <NavLink to="/shop" className={navClass}>
                SHOP
              </NavLink>
              <NavLink to="/about" className={navClass}>
                ABOUT
              </NavLink>
              <NavLink to="/contact" className={navClass}>
                CONTACT
              </NavLink>
            </nav>
          </div>

          {/* Center / Right: Single Expanding Search Bar + Cancel + Account + Bag */}
          <div className="flex flex-1 items-center justify-end gap-1.5 sm:gap-4">
            <form
              onSubmit={handleSubmit}
              className={`hidden items-center transition-all duration-300 ease-out md:flex ${
                searchOpen ? 'w-full max-w-2xl' : 'w-44 sm:w-56 lg:w-64'
              }`}
            >
              <div className="relative flex-1">
                <svg
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400 transition-colors duration-200"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 104.5 4.5a7.5 7.5 0 0012.15 12.15z"
                  />
                </svg>

                <input
                  ref={searchInputRef}
                  value={term}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => {
                    setTerm(e.target.value);
                    if (!searchOpen) setSearchOpen(true);
                  }}
                  placeholder={searchOpen ? 'Search products, categories...' : 'Search products'}
                  aria-label="Search products"
                  className={`rounded-full w-full py-1.5 pr-12 pl-10 text-sm text-neutral-900 placeholder:text-neutral-500 transition-all duration-300 ease-out focus:outline-none ${
                    searchOpen
                      ? 'rounded-full border border-neutral-300 bg-neutral-100/90 py-2 shadow-inner focus:border-neutral-900 focus:bg-white'
                      : 'rounded-[4px] border border-neutral-300/90 bg-neutral-100/70 hover:bg-neutral-100'
                  }`}
                />

                {term && (
                  <button
                    type="button"
                    onClick={() => {
                      setTerm('');
                      searchInputRef.current?.focus();
                    }}
                    aria-label="Clear search"
                    className="absolute top-1/2 right-3.5 -translate-y-1/2 text-xs font-medium text-neutral-400 transition-colors hover:text-neutral-900"
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* Smoothly revealed Cancel button beside the expanded search bar */}
              <div
                className={`overflow-hidden transition-all duration-300 ease-out ${
                  searchOpen ? 'ml-3 max-w-20 opacity-100' : 'ml-0 max-w-0 opacity-0'
                }`}
              >
                <button
                  type="button"
                  onClick={closeSearch}
                  className="whitespace-nowrap text-sm font-medium text-neutral-600 transition-colors hover:text-neutral-950"
                >
                  Cancel
                </button>
              </div>
            </form>

            {/* Mobile search toggle */}
            <button
              type="button"
              onClick={() => {
                setSearchOpen(true);
                setMobileNavOpen(false);
              }}
              aria-label="Search products"
              aria-expanded={searchOpen}
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-neutral-700 transition-colors hover:bg-neutral-100 hover:text-neutral-950 md:hidden ${
                searchOpen ? 'pointer-events-none opacity-0' : 'opacity-100'
              }`}
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 104.5 4.5a7.5 7.5 0 0012.15 12.15z"
                />
              </svg>
            </button>

            {/* Account & Bag Actions */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-4">
              {customer ? (
                <div className="flex items-center gap-1.5 text-sm">
                  <Link
                    to="/account"
                    className="inline-flex items-center gap-1.5 font-medium text-neutral-700 transition-colors hover:text-neutral-900"
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"
                      />
                    </svg>
                    <span className="hidden sm:inline">{customer.first_name}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={logout}
                    title="Log out"
                    aria-label="Log out"
                    className="inline-flex items-center gap-1 text-neutral-500 transition-colors hover:text-neutral-900"
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9"
                      />
                    </svg>
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-700 transition-colors hover:text-neutral-900"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"
                    />
                  </svg>
                  <span className="hidden sm:inline">Log in</span>
                </Link>
              )}

              <Link
                to="/cart"
                aria-label={`Cart (${count})`}
                className="inline-flex items-center gap-1 p-1.5 text-neutral-700 transition-colors hover:text-neutral-950"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007z"
                  />
                </svg>
                <span className="text-xs font-medium text-neutral-400 tabular-nums">
                  {count}
                </span>
              </Link>
            </div>
          </div>
        </div>

        {/* Mobile search row (revealed by the search icon) */}
        <div
          className={`px-4 pb-3 md:hidden ${
            searchOpen ? 'block' : 'hidden'
          }`}
        >
          <form onSubmit={handleSubmit} className="flex w-full items-center gap-2">
            <div className="relative flex-1">
              <svg
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 104.5 4.5a7.5 7.5 0 0012.15 12.15z"
                />
              </svg>

              <input
                ref={mobileSearchInputRef}
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Search products, categories..."
                aria-label="Search products"
                className="w-full rounded-full border border-neutral-300 bg-neutral-100/90 py-2 pr-16 pl-10 text-sm text-neutral-900 placeholder:text-neutral-500 shadow-inner transition-all duration-200 focus:border-neutral-900 focus:bg-white focus:outline-none"
              />

              {term && (
                <button
                  type="button"
                  onClick={() => {
                    setTerm('');
                    mobileSearchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-3.5 -translate-y-1/2 text-xs font-medium text-neutral-400 transition-colors hover:text-neutral-900"
                >
                  Clear
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={closeSearch}
              className="shrink-0 whitespace-nowrap text-sm font-medium text-neutral-600 transition-colors hover:text-neutral-950"
            >
              Cancel
            </button>
          </form>
        </div>

        {/* Sleek Animated Suggestions Drawer (Popular Searches & Categories) */}
        <div
          inert={!searchOpen}
          className={`grid transition-all duration-300 ease-out ${
            searchOpen
              ? 'grid-rows-[1fr] border-t border-neutral-200/80 opacity-100'
              : 'pointer-events-none grid-rows-[0fr] border-t border-transparent opacity-0'
          }`}
        >
          <div className="overflow-hidden">
            <div className="bg-white/100 px-5 pt-5 pb-7 shadow-lg backdrop-blur-md sm:px-8 lg:px-12">
              <div className="mx-auto max-w-5xl">
                {/* Live Query Matches when typing */}
                {term.trim() && (
                  <div className="mb-6">
                    <p className="mb-2.5 text-xs font-medium text-neutral-500">
                      Search for &ldquo;{term.trim()}&rdquo;
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => goToSearch(term)}
                        className="rounded-full bg-neutral-900 px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-neutral-800"
                      >
                        View all results for &ldquo;{term.trim()}&rdquo;
                      </button>
                      {matchingSuggestions.map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => {
                            setTerm(item);
                            goToSearch(item);
                          }}
                          className="rounded-full border border-neutral-200 bg-neutral-100/80 px-4 py-1.5 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-200/80"
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Popular Search Terms (Product Names) */}
                <div className="mb-6">
                  <p className="mb-3 text-xs font-medium text-neutral-500">Popular Search Terms</p>
                  <div className="flex flex-wrap gap-2">
                    {popularProducts.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => {
                          setTerm(item);
                          goToSearch(item);
                        }}
                        className="rounded-full border border-neutral-200/90 bg-neutral-100/80 px-4 py-1.5 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-200/80"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Categories */}
                <div>
                  <p className="mb-3 text-xs font-medium text-neutral-500">Categories</p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
                    {QUICK_CATEGORIES.map((category) => (
                      <button
                        key={category}
                        type="button"
                        onClick={() => goToCategory(category)}
                        className="flex items-center justify-between rounded-[4px] border border-neutral-200 px-3.5 py-2 text-left text-sm font-medium text-neutral-800 transition-colors hover:border-neutral-900 hover:bg-neutral-50"
                      >
                        <span>{category}</span>
                        <span className="text-neutral-400">→</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        <div
          inert={!mobileNavOpen}
          className={`absolute inset-x-0 top-full overflow-hidden border-t bg-white shadow-lg transition-all duration-300 ease-out md:hidden ${
            mobileNavOpen
              ? 'max-h-[75vh] border-neutral-200 opacity-100'
              : 'pointer-events-none max-h-0 border-transparent opacity-0'
          }`}
        >
          <nav className="flex max-h-[75vh] flex-col overflow-y-auto px-4 pt-2 pb-4">
            {[
              { to: '/shop', label: 'SHOP' },
              { to: '/about', label: 'ABOUT' },
              { to: '/contact', label: 'CONTACT' },
            ].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={closeMobileNav}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-xl px-3 py-3 text-sm font-semibold tracking-wide transition-colors ${
                    isActive
                      ? 'bg-neutral-100 text-neutral-950'
                      : 'text-neutral-700 hover:bg-neutral-50 hover:text-neutral-950'
                  }`
                }
              >
                {item.label}
                <svg className="h-4 w-4 text-neutral-400" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </NavLink>
            ))}

            <div className="mt-2 border-t border-neutral-200 pt-2">
              {customer ? (
                <>
                  <Link
                    to="/account"
                    onClick={closeMobileNav}
                    className="flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-medium text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-950"
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"
                      />
                    </svg>
                    My account
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      closeMobileNav();
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-3 text-left text-sm font-medium text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-950"
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9"
                      />
                    </svg>
                    Log out
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  onClick={closeMobileNav}
                  className="flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-medium text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-950"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"
                    />
                  </svg>
                  Log in
                </Link>
              )}
            </div>
          </nav>
        </div>
      </header>

      {/* Smoothly Fading Backdrop Overlay */}
      <div
        onClick={() => {
          closeSearch();
          closeMobileNav();
        }}
        aria-hidden="true"
        className={`fixed inset-0 z-30 bg-black/30 backdrop-blur-[1px] transition-opacity duration-300 ${
          searchOpen || mobileNavOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-black/30 bg-black">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm text-neutral-600 sm:grid-cols-3">
          <div>
            <p className="mb-2 font-semibold text-white">PFU Clothing Line</p>
            <p>Do you believe in divine intervention?</p>
          </div>
          <div className="space-y-1">
            <p className="mb-2 font-semibold text-white">Help</p>
            <Link className="block hover:underline" to="/faq">FAQ</Link>
            <Link className="block hover:underline" to="/shipping-returns">Shipping and returns</Link>
            <Link className="block hover:underline" to="/contact">Contact us</Link>
          </div>
          <div className="space-y-1">
            <p className="mb-2 font-semibold text-white">Legal</p>
            <Link className="block hover:underline" to="/privacy">Privacy policy</Link>
            <Link className="block hover:underline" to="/terms">Terms of service</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}