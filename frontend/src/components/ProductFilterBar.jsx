import { FilterBar, SearchField, SelectField, NumberField } from './filters';

export const defaultProductFilters = {
  search: '',
  category: 'all',
  status: 'all',
  stock: 'all',
  minPrice: '',
  maxPrice: '',
  sort: 'newest',
};

const stockLevel = (p) => {
  const n = Number(p.total_stock);
  return n === 0 ? 'out' : n <= 10 ? 'low' : 'in';
};

// Applies the filters to the product list you already loaded (no extra API call)
export const filterProducts = (products, f) => {
  const term = f.search.trim().toLowerCase();
  const min = f.minPrice === '' ? null : Number(f.minPrice);
  const max = f.maxPrice === '' ? null : Number(f.maxPrice);

  const list = products.filter((p) => {
    if (term && !`${p.product_name} ${p.category_name || ''}`.toLowerCase().includes(term)) return false;
    if (f.category !== 'all' && (p.category_name || 'Uncategorized') !== f.category) return false;
    if (f.status === 'active' && !p.is_active) return false;
    if (f.status === 'inactive' && p.is_active) return false;
    if (f.stock !== 'all' && stockLevel(p) !== f.stock) return false;
    if (min !== null && Number(p.price) < min) return false;
    if (max !== null && Number(p.price) > max) return false;
    return true;
  });

  const sorters = {
    newest: (a, b) => b.id - a.id,
    oldest: (a, b) => a.id - b.id,
    name: (a, b) => a.product_name.localeCompare(b.product_name),
    price_asc: (a, b) => Number(a.price) - Number(b.price),
    price_desc: (a, b) => Number(b.price) - Number(a.price),
    stock_asc: (a, b) => Number(a.total_stock) - Number(b.total_stock),
    stock_desc: (a, b) => Number(b.total_stock) - Number(a.total_stock),
  };

  return [...list].sort(sorters[f.sort] || sorters.newest);
};

export default function ProductFilterBar({ products, filters, onChange }) {
  const set = (key) => (value) => onChange({ ...filters, [key]: value });

  const categories = [...new Set(products.map((p) => p.category_name || 'Uncategorized'))].sort();
  const active = JSON.stringify(filters) !== JSON.stringify(defaultProductFilters);

  return (
    <FilterBar active={active} onClear={() => onChange(defaultProductFilters)}>
      <SearchField value={filters.search} onChange={set('search')} placeholder="Name or category" />
      <SelectField
        label="Category"
        value={filters.category}
        onChange={set('category')}
        options={[{ value: 'all', label: 'All categories' }, ...categories.map((c) => ({ value: c, label: c }))]}
      />
      <SelectField
        label="Status"
        value={filters.status}
        onChange={set('status')}
        options={[
          { value: 'all', label: 'All' },
          { value: 'active', label: 'Active' },
          { value: 'inactive', label: 'Inactive' },
        ]}
      />
      <SelectField
        label="Stock"
        value={filters.stock}
        onChange={set('stock')}
        options={[
          { value: 'all', label: 'All' },
          { value: 'in', label: 'In stock' },
          { value: 'low', label: 'Low stock' },
          { value: 'out', label: 'Out of stock' },
        ]}
      />
      <NumberField label="Min price" value={filters.minPrice} onChange={set('minPrice')} />
      <NumberField label="Max price" value={filters.maxPrice} onChange={set('maxPrice')} />
      <SelectField
        label="Sort by"
        value={filters.sort}
        onChange={set('sort')}
        options={[
          { value: 'newest', label: 'Newest' },
          { value: 'oldest', label: 'Oldest' },
          { value: 'name', label: 'Name A to Z' },
          { value: 'price_asc', label: 'Price: low to high' },
          { value: 'price_desc', label: 'Price: high to low' },
          { value: 'stock_asc', label: 'Stock: low to high' },
          { value: 'stock_desc', label: 'Stock: high to low' },
        ]}
      />
    </FilterBar>
  );
}
