import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export default function Layout() {
  const { customer, logout } = useAuth();
  const { count } = useCart();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [term, setTerm] = useState('');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const search = (e) => {
    e.preventDefault();
    navigate(term.trim() ? `/shop?search=${encodeURIComponent(term.trim())}` : '/shop');
  };

  const navClass = ({ isActive }) => (isActive ? 'font-semibold' : 'text-neutral-600 hover:text-neutral-900');

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link to="/" className="text-xl font-bold tracking-tight">
            PFU
          </Link>

          <nav className="flex gap-4 text-sm">
            <NavLink to="/shop" className={navClass}>
              Shop
            </NavLink>
            <NavLink to="/about" className={navClass}>
              About
            </NavLink>
            <NavLink to="/contact" className={navClass}>
              Contact
            </NavLink>
          </nav>

          <form onSubmit={search} className="ml-auto hidden sm:block">
            <input
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Search products"
              aria-label="Search products"
              className="w-48 rounded border border-neutral-300 px-3 py-1.5 text-sm"
            />
          </form>

          <div className="ml-auto flex items-center gap-4 text-sm sm:ml-0">
            {customer ? (
              <>
                <Link to="/account" className="hover:underline">
                  {customer.first_name}
                </Link>
                <button onClick={logout} className="text-neutral-500 hover:text-neutral-900">
                  Log out
                </button>
              </>
            ) : (
              <Link to="/login" className="hover:underline">
                Log in
              </Link>
            )}
            <Link to="/cart" className="rounded bg-neutral-900 px-3 py-1.5 text-white">
              Cart ({count})
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-16 border-t bg-white">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm text-neutral-600 sm:grid-cols-3">
          <div>
            <p className="mb-2 font-semibold text-neutral-900">PFU Clothing Line</p>
            <p>Everyday clothing, made simple.</p>
          </div>
          <div className="space-y-1">
            <p className="mb-2 font-semibold text-neutral-900">Help</p>
            <Link className="block hover:underline" to="/faq">FAQ</Link>
            <Link className="block hover:underline" to="/shipping-returns">Shipping and returns</Link>
            <Link className="block hover:underline" to="/contact">Contact us</Link>
          </div>
          <div className="space-y-1">
            <p className="mb-2 font-semibold text-neutral-900">Legal</p>
            <Link className="block hover:underline" to="/privacy">Privacy policy</Link>
            <Link className="block hover:underline" to="/terms">Terms of service</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
