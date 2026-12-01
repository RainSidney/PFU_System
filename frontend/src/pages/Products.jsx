import { useEffect, useState } from "react";
import api from '../api/axios';
import ProductModal from "../components/ProductModal";
import { formatPrice } from "../utils/format";
import ProductFilterBar, { defaultProductFilters, filterProducts } from '../components/ProductFilterBar';

const renderStatusBadge = (stock) => {
    const qty = Number(stock);
    
    if(qty === 0){
        return <span className="rounded-full bg-red-100 px-2 py-1 text-xs text-red-700">Out of stock</span>;
    } else if (qty <=10 ) {
        return <span className="rounded-full bg-yellow-100 px-2 py-1 text-xs text-yellow-700">Low stock</span>;
    } else {
        return <span className="rounded-full bg-green-100 px-2 py-1 text-xs text-green-700">In stock</span>;
    }
};

const getUserRole = () => {
    const directRole = localStorage.getItem('role');
    if(directRole) return directRole.toLowerCase();

    try{
        const parsedUser = JSON.parse(localStorage.getItem('user') || 'null');
        return (parsedUser?.role || '').toLowerCase();
    } catch {
        return '';
    }
}

export default function Products(){
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [filters, setFilters] = useState(defaultProductFilters);
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);

    const isAdmin = getUserRole() === 'admin';

    const loadProducts = async () => {
        try {
            const res = await api.get('/products');
            setProducts(res.data);
            setError('');
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load products');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadProducts();
    }, []);

    const handleDelete = async (product) => {
        if(!window.confirm(`Delete "${product.product_name}"?`)) return;

        try {
            await api.delete(`/products/${product.id}`);
            loadProducts();
        } catch (err) {
            alert(err.response?.data?.message || 'Delete failed');
        }
    };

    const filtered = filterProducts(products, filters);

    if(loading) return <p className="p-6">Loading products...</p>;
    if(error) return <p className="p-6 text-red-600">{error}</p>;

    return(
        <div className="p-6">
            <div className="mb-4 flex items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold">Products/Inventory</h1>
                    <p className="text-gray-500">Product Management Status</p>
                </div>

                <button
                    type="button"
                    onClick={() => {
                        setEditing(null);
                        setModalOpen(true);
                    }}
                    className="rounded bg-[#586FFB] px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                    + Add Product
                </button>
            </div>

            <ProductFilterBar products={products} filters={filters} onChange={setFilters} />

            <div className="overflow-x-auto rounded-lg bg-white shadow">
                <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 text-gray-600">
                        <tr>
                            <th className="p-3">Image</th>
                            <th className="p-3">Product</th>
                            <th className="p-3">Category</th>
                            <th className="p-3">Price</th>
                            <th className="p-3">Total Stock</th>
                            <th className="p-3">Status</th>
                            <th className="p-3 text-right pr-10">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.length > 0 ? (
                            filtered.map((p) => (
                                <tr key={p.id} className="border-t border-black/30">
                                    <td className="p-3">
                                        {p.image_url ? (
                                            <img
                                                src={p.image_url}
                                                alt={p.product_name}
                                                loading="lazy"
                                                className="h-12 w-12 rounded border border-black/30 object-cover"
                                            />
                                        ) : (
                                            <div className="flex h-12 w-12 items-center justify-center rounded border bg-gray-100 text-[10px] text-gray-400">
                                                No image
                                            </div>
                                        )}
                                    </td>
                                    <td className="p-3 font-medium">{p.product_name}</td>
                                    <td className="p-3">{p.category_name || 'Uncategorized'}</td>
                                    <td className="p-3">{formatPrice(p.price)}</td>
                                    <td className="p-3">{p.total_stock}</td>
                                    <td className="p-3">{renderStatusBadge(p.total_stock)}</td>
                                    <td className="p-3 text-right pr-10">
                                        <div className="inline-flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setEditing(p);
                                                    setModalOpen(true);
                                                }}
                                                title="Edit product"
                                                aria-label="Edit product"
                                                className="rounded border border-gray-200 p-1.5 text-gray-700 transition-colors hover:bg-gray-100 hover:text-gray-900"
                                            >
                                                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                                    />
                                                </svg>
                                            </button>

                                            {isAdmin && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(p)}
                                                    title="Delete product"
                                                    aria-label="Delete product"
                                                    className="rounded bg-red-400 p-1.5 text-white transition-colors hover:bg-red-700"
                                                >
                                                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                                                        <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                                        />
                                                    </svg>
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr> 
                            ))
                        ) : (
                            <tr>
                                <td colSpan="7" className="p-6 text-center text-gray-500">
                                No Products found
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            {modalOpen && (
                <ProductModal
                    product={editing}
                    onClose={() => {
                        setModalOpen(false);
                        setEditing(null);
                        loadProducts();
                    }}
                    onSaved={() => {
                        setModalOpen(false);
                        setEditing(null);
                        loadProducts();
                    }}
                />
            )}  
        </div>
    );
}