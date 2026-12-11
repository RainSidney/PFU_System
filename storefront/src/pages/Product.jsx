import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import ProductCard from '../components/ProductCard';
import { Spinner, ErrorMessage, ProductImage, btnPrimary, btnSecondary } from '../components/ui';
import { formatPrice, getErrorMessage } from '../utils/format';
import { sortApparelSizes } from '../pages/Shop';
import ProductReviews from '../components/ProductReviews';
import { saveBuyNowItem } from '../utils/checkout';

export default function Product() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { customer } = useAuth();
  const { add } = useCart();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const [galleryPaused, setGalleryPaused] = useState(false);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError('');
    setAdded(false);
    setActiveImage(0);
    setQuantity(1);

    api
      .get(`/store/products/${id}`)
      .then((res) => {
        const p = res.data;
        setProduct(p);
        document.title = `${p.name} | PrayForUs`;

        const ordered = sortApparelSizes(p.sizes || []);
        const availableVariant =
          ordered.map((s) => p.variants.find((v) => v.size === s && v.status !== 'sold_out')).find(Boolean) ||
          p.variants.find((v) => v.status !== 'sold_out') ||
          p.variants[0];

        setSize(availableVariant?.size || '');
        setColor(availableVariant?.color || '');
      })
      .catch((err) => setError(err.response?.status === 404 ? 'Product not found' : getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [id]);

  const allImages = (Array.isArray(product?.images) ? product.images : []).map((img) =>
    typeof img === 'string' ? { url: img, color: null } : img
  );
  // Photos tagged with the chosen colour; untagged products keep the full gallery.
  const tagged = color
    ? allImages.filter((img) => img.color && img.color.toLowerCase() === color.toLowerCase())
    : [];
  const images = tagged.length ? tagged : allImages;
  const orderedSizes = useMemo(() => sortApparelSizes(product?.sizes || []), [product?.sizes]);

  // Coming from "Write a review" on an order: jump to the reviews section.
  useEffect(() => {
    if (!product || window.location.hash !== '#reviews') return;
    document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [product]);

  // Switching colour starts at the first photo of that colour.
  useEffect(() => {
    setActiveImage(0);
  }, [color]);

  // Automatically slide through product images on the product page
  useEffect(() => {
    if (galleryPaused || images.length <= 1) return;

    const timer = window.setInterval(() => {
      setActiveImage((prev) => (prev + 1) % images.length);
    }, 3200);

    return () => window.clearInterval(timer);
  }, [galleryPaused, images.length, color]);

  if (loading) return <Spinner />;
  if (error || !product) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <ErrorMessage>{error}</ErrorMessage>
        <Link to="/shop" className={btnSecondary}>
          Back to shop
        </Link>
      </div>
    );
  }

  const variantFor = (s, c) => product.variants.find((v) => v.size === s && v.color === c);
  const variant = variantFor(size, color);
  const sizeAvailable = (s) => product.variants.some((v) => v.size === s && v.status !== 'sold_out');
  const colorAvailable = (c) => {
    const v = variantFor(size, c);
    return Boolean(v) && v.status !== 'sold_out';
  };

  const pickSize = (s) => {
    setSize(s);
    setQuantity(1);
    if (!variantFor(s, color) || variantFor(s, color).status === 'sold_out') {
      const alt = product.variants.find((v) => v.size === s && v.status !== 'sold_out');
      if (alt) setColor(alt.color);
    }
  };

  const soldOut = !variant || variant.status === 'sold_out';
  const max = variant?.max_quantity || 1;

  const buildCartItem = () => ({
    variantId: variant.id,
    quantity,
    name: product.name,
    size,
    color,
    image_url: images[0]?.url || null,
    price: product.effective_price,
  });

  const addToCart = () => {
    if (soldOut) return;
    add(buildCartItem());
    setAdded(true);
  };

  const buyNow = () => {
    if (soldOut) return;

    // Buy now skips the cart: only this variant is sent to checkout, and it is
    // kept in session storage so it survives the login redirect for guests.
    const intent = saveBuyNowItem({ variantId: variant.id, quantity });
    sessionStorage.removeItem('pfu_selected_checkout_variants');
    setAdded(false);

    if (customer) {
      navigate('/checkout', { state: { buyNowItem: intent } });
    } else {
      navigate('/login', { state: { from: { pathname: '/checkout' } } });
    }
  };

  const chip = (active, disabled) =>
    `rounded border px-4 py-2 text-sm ${
      active ? 'border-neutral-900 bg-neutral-900 text-white' : 'bg-white hover:bg-neutral-100'
    } ${disabled ? 'cursor-not-allowed opacity-40 line-through' : ''}`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <p className="mb-4 text-sm text-neutral-500">
        <Link to="/shop" className="hover:underline">Shop</Link>
        {product.category_name && ` / ${product.category_name}`}
      </p>

      <div className="grid gap-8 md:grid-cols-2">
        <div
          onMouseEnter={() => setGalleryPaused(true)}
          onMouseLeave={() => setGalleryPaused(false)}
        >
          <div className="relative aspect-[3/4] w-full overflow-hidden rounded bg-neutral-100">
            {images.length > 0 ? (
              images.map((img, i) => (
                <ProductImage
                  key={`${img.url}-${i}`}
                  src={img.url}
                  alt={`${product.name} ${i + 1}`}
                  className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ease-out ${
                    i === activeImage ? 'opacity-100' : 'pointer-events-none opacity-0'
                  }`}
                />
              ))
            ) : (
              <ProductImage src={null} alt={product.name} className="h-full w-full object-cover" />
            )}
          </div>

          {images.length > 1 && (
            <div className="mt-3 flex gap-2">
              {images.map((img, i) => (
                <button key={`${img.url}-thumb-${i}`} onClick={() => setActiveImage(i)} aria-label={`Show image ${i + 1}`}>
                  <ProductImage
                    src={img.url}
                    alt=""
                    className={`h-20 w-16 rounded border-2 object-cover ${i === activeImage ? 'border-neutral-900' : 'border-transparent'}`}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <h1 className="mb-2 text-3xl font-bold">{product.name}</h1>
          <p className="mb-6 text-xl">
            {product.sale_price ? (
              <>
                <span className="font-semibold">{formatPrice(product.sale_price)}</span>{' '}
                <span className="text-neutral-400 line-through">{formatPrice(product.price)}</span>
              </>
            ) : (
              formatPrice(product.price)
            )}
          </p>

          {orderedSizes.length > 0 && (
            <div className="mb-4">
              <p className="mb-2 text-sm font-medium">Size</p>
              <div className="flex flex-wrap gap-2">
                {orderedSizes.map((s) => (
                  <button key={s} onClick={() => pickSize(s)} disabled={!sizeAvailable(s)} className={chip(s === size, !sizeAvailable(s))}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {product.colors.length > 0 && (
            <div className="mb-4">
              <p className="mb-2 text-sm font-medium">Color</p>
              <div className="flex flex-wrap gap-2">
                {product.colors.map((c) => (
                  <button key={c} onClick={() => { setColor(c); setQuantity(1); }} disabled={!colorAvailable(c)} className={chip(c === color, !colorAvailable(c))}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className={`mb-4 text-sm ${soldOut ? 'text-red-600' : variant?.status === 'low' ? 'text-yellow-700' : 'text-green-700'}`}>
            {soldOut ? 'Sold out' : variant.status === 'low' ? `Only ${variant.left} left` : 'In stock'}
          </p>

          <div className="mb-6 space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex items-center rounded border bg-white">
                <button className="px-3 py-2 disabled:opacity-40" disabled={quantity <= 1} onClick={() => setQuantity(quantity - 1)} aria-label="Decrease quantity">-</button>
                <span className="w-8 text-center">{quantity}</span>
                <button className="px-3 py-2 disabled:opacity-40" disabled={soldOut || quantity >= max} onClick={() => setQuantity(quantity + 1)} aria-label="Increase quantity">+</button>
              </div>
              <button onClick={addToCart} disabled={soldOut} className={`${btnSecondary} flex-1`}>
                {soldOut ? 'Sold out' : 'Add to cart'}
              </button>
            </div>

            <button onClick={buyNow} disabled={soldOut} className={`${btnPrimary} w-full`}>
              {soldOut ? 'Sold out' : 'Buy now'}
            </button>
          </div>

          {added && (
            <p className="mb-4 rounded bg-green-50 p-3 text-sm text-green-700">
              Added to your cart. <Link to="/cart" className="font-medium underline">View cart</Link>
            </p>
          )}

          {product.description && (
            <div>
              <h2 className="mb-1 font-semibold">Description</h2>
              <p className="whitespace-pre-line text-neutral-600">{product.description}</p>
            </div>
          )}
        </div>
      </div>
      <ProductReviews productId={product.id} />
      {product.related.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-4 text-xl font-semibold">You may also like</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {product.related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}