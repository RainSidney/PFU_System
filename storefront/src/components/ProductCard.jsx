import { Link } from 'react-router';
import { formatPrice } from '../utils/format';
import { ProductImage } from './ui';

export default function ProductCard({ product }) {
  return (
    <Link to={`/product/${product.id}`} className="group block">
      <div className="relative overflow-hidden rounded bg-neutral-100">
        <ProductImage
          src={product.image_url}
          alt={product.name}
          className="aspect-[3/4] w-full transition group-hover:scale-105"
        />
        {!product.in_stock && (
          <span className="absolute left-2 top-2 rounded bg-neutral-900 px-2 py-1 text-xs text-white">
            Sold out
          </span>
        )}
        {product.sale_price && product.in_stock && (
          <span className="absolute left-2 top-2 rounded bg-red-600 px-2 py-1 text-xs text-white">
            Sale
          </span>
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
