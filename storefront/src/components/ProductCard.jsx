import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import api from '../api/client';
import { formatPrice } from '../utils/format';
import { ProductImage } from './ui';

const extractImages = (product, extraImages = []) => {
  const raw = [];
  if (Array.isArray(extraImages)) raw.push(...extraImages);
  for (const field of [product?.images, product?.gallery, product?.product_images]) {
    if (Array.isArray(field)) raw.push(...field);
  }
  for (const single of [product?.image_url, product?.cover_image, product?.thumbnail]) {
    if (single) raw.push(single);
  }

  const urls = raw
    .map((entry) => {
      if (!entry) return null;
      if (typeof entry === 'string') return entry;
      return entry.url || entry.image_url || entry.src || entry.path || null;
    })
    .filter(Boolean);

  return Array.from(new Set(urls));
};

export default function ProductCard({ product, color }) {
  const [fetchedImages, setFetchedImages] = useState([]);
  const [hovered, setHovered] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);

  const images = useMemo(
    () => extractImages(product, fetchedImages),
    [product, fetchedImages]
  );

  useEffect(() => {
    setFetchedImages([]);
    setSlideIndex(0);
  }, [product?.id]);

  // If the product list item only has 1 image, fetch product detail once on hover to get all slides
  useEffect(() => {
    // On the shop's colour filter, keep the colour-specific cover instead of cycling other colours.
    if (color) return;
    if (!hovered || !product?.id || images.length > 1 || fetchedImages.length > 0) return;

    let active = true;
    api
      .get(`/store/products/${product.id}`)
      .then((res) => {
        if (!active) return;
        const detailImages = Array.isArray(res.data?.images) ? res.data.images : [];
        if (detailImages.length > 1) {
          setFetchedImages(detailImages);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [hovered, product?.id, images.length, fetchedImages.length, color]);

  // Automatically cycle through slides while hovered
  useEffect(() => {
    if (!hovered || images.length <= 1) {
      setSlideIndex(0);
      return;
    }

    setSlideIndex((prev) => (prev + 1) % images.length);
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % images.length);
    }, 1100);

    return () => window.clearInterval(timer);
  }, [hovered, images.length]);

  return (
    <Link
      to={`/product/${product.id}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="group block"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded bg-neutral-100">
        {images.length > 0 ? (
          images.map((src, idx) => (
            <ProductImage
              key={`${product.id}-${idx}-${src}`}
              src={src}
              alt={`${product.name} ${idx + 1}`}
              className={`absolute inset-0 h-full w-full object-cover transition-all duration-500 ease-out ${
                idx === slideIndex
                  ? 'scale-100 opacity-100 group-hover:scale-105'
                  : 'pointer-events-none scale-100 opacity-0'
              }`}
            />
          ))
        ) : (
          <ProductImage
            src={product.image_url}
            alt={product.name}
            className="aspect-[3/4] w-full transition duration-300 group-hover:scale-105"
          />
        )}

        {!product.in_stock && (
          <span className="absolute left-2 top-2 z-10 rounded bg-neutral-900 px-2 py-1 text-xs text-white">
            Sold out
          </span>
        )}
        {product.sale_price && product.in_stock && (
          <span className="absolute left-2 top-2 z-10 rounded bg-red-600 px-2 py-1 text-xs text-white">
            Sale
          </span>
        )}

        {images.length > 1 && (
          <div
            className={`pointer-events-none absolute inset-x-2 bottom-2 z-10 flex items-center gap-1 transition-opacity duration-200 ${
              hovered ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {images.map((_, idx) => (
              <span
                key={idx}
                className={`h-1 flex-1 rounded-full transition-colors ${
                  idx === slideIndex ? 'bg-white shadow-xs' : 'bg-white/45'
                }`}
              />
            ))}
          </div>
        )}
      </div>

      <h3 className="mt-2 text-sm font-medium">{product.name}</h3>
      <p className="text-sm">
        {product.sale_price ? (
          <>
            <span className="font-semibold">{formatPrice(product.sale_price)}</span>{' '}
            <span className="text-neutral-400 line-through">{formatPrice(product.price)}</span>
          </>
        ) : (
          formatPrice(product.price)
        )}
      </p>
    </Link>
  );
}