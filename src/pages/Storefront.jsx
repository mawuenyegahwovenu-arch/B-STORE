import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export default function Storefront() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addToCart, updateQty, cart } = useCart();
  const { user, loading: authLoading } = useAuth();

  const [store, setStore] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [addedId, setAddedId] = useState(null);
  const [wishlistIds, setWishlistIds] = useState([]);
  const [wishlistLoading, setWishlistLoading] = useState(false);

  useEffect(() => {
    let alive = true;

    async function loadStore() {
      setLoading(true);
      setError('');

      const { data, error: rpcError } = await supabase.rpc(
        'get_public_storefront',
        { p_slug: slug }
      );

      if (!alive) return;

      if (rpcError) {
        setError('This shop could not be loaded. Please try again.');
        setStore(null);
        setProducts([]);
      } else if (!data?.seller) {
        setError('This shop does not exist or is not yet available.');
        setStore(null);
        setProducts([]);
      } else {
        setStore(data.seller);
        setProducts(Array.isArray(data.products) ? data.products : []);
      }

      setLoading(false);
    }

    loadStore();

    return () => {
      alive = false;
    };
  }, [slug]);

  // Use the same wishlists table and user_id/product_id fields as the main shop.
  useEffect(() => {
    let alive = true;

    async function loadWishlist() {
      if (!user) {
        setWishlistIds([]);
        return;
      }

      setWishlistLoading(true);
      const { data, error: wishlistError } = await supabase
        .from('wishlists')
        .select('product_id')
        .eq('user_id', user.id);

      if (alive) {
        if (wishlistError) {
          console.error('Could not load favourites:', wishlistError);
        } else {
          setWishlistIds((data || []).map(item => item.product_id));
        }
        setWishlistLoading(false);
      }
    }

    loadWishlist();

    return () => {
      alive = false;
    };
  }, [user]);

  const categories = useMemo(
    () => ['all', ...new Set(products.map(p => p.category_name).filter(Boolean))],
    [products]
  );

  const visibleProducts = useMemo(() => {
    return products.filter(product => {
      const matchesCategory =
        category === 'all' || product.category_name === category;

      const query = search.trim().toLowerCase();
      const matchesSearch =
        !query ||
        `${product.name || ''} ${product.description || ''} ${product.category_name || ''}`
          .toLowerCase()
          .includes(query);

      return matchesCategory && matchesSearch;
    });
  }, [products, category, search]);

  function requireLogin() {
    if (authLoading) return false;

    if (!user) {
      window.alert('Please sign in or create an account to continue.');
      navigate('/login');
      return false;
    }

    return true;
  }

  function getQtyInCart(productId) {
    const item = cart.find(item => item.id === productId);
    return item ? item.qty : 0;
  }

  function addProduct(product) {
    if (!requireLogin()) return;

    addToCart(product, 1);
    setAddedId(product.id);
    window.setTimeout(() => setAddedId(null), 900);
  }

  async function toggleFavourite(productId) {
    if (!requireLogin() || wishlistLoading) return;

    const alreadyFavourite = wishlistIds.includes(productId);

    if (alreadyFavourite) {
      const { error: deleteError } = await supabase
        .from('wishlists')
        .delete()
        .eq('user_id', user.id)
        .eq('product_id', productId);

      if (deleteError) {
        window.alert('Could not remove this product from favourites. Please try again.');
        return;
      }

      setWishlistIds(previous => previous.filter(id => id !== productId));
    } else {
      const { error: insertError } = await supabase
        .from('wishlists')
        .insert({ user_id: user.id, product_id: productId });

      if (insertError) {
        window.alert('Could not add this product to favourites. Please try again.');
        return;
      }

      setWishlistIds(previous => [...previous, productId]);
    }
  }

  const whatsapp = (store?.whatsapp || '').replace(/\D/g, '');
  const whatsappNumber = whatsapp.startsWith('0')
    ? `233${whatsapp.slice(1)}`
    : whatsapp;

  if (loading || authLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin h-10 w-10 border-4 border-indigo-600 border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-gray-500 font-medium">Loading shop...</p>
        </div>
      </div>
    );
  }

  if (error || !store) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-20 text-center">
        <div className="text-5xl mb-4">🏪</div>
        <h1 className="text-2xl font-black text-gray-900 mb-2">Shop unavailable</h1>
        <p className="text-gray-500 mb-6">
          {error || 'This shop could not be found.'}
        </p>
        <Link
          to="/"
          className="inline-flex bg-indigo-700 text-white px-6 py-3 rounded-xl font-bold hover:bg-indigo-800"
        >
          Back to B STORE
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 pb-14">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-5">
        {/* Seller shop identity */}
        <section className="rounded-2xl overflow-hidden bg-white border border-gray-100 shadow-sm">
          <div className="bg-gradient-to-r from-indigo-950 via-indigo-800 to-blue-700 px-6 py-8 sm:px-10 sm:py-12">
            <div className="inline-flex items-center gap-2 bg-white/10 text-white rounded-full px-4 py-2 text-xs font-bold tracking-wider mb-5">
              <span className="h-2 w-2 rounded-full bg-green-400" />
              B STORE SELLER SHOP
            </div>
            <h1 className="text-2xl sm:text-4xl font-black text-white">
              {store.store_name || store.full_name}
            </h1>
            <p className="text-indigo-100 mt-2 text-sm sm:text-base">
              Discover products from this seller on B STORE.
            </p>
          </div>

          <div className="p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Welcome to our shop</h2>
              <p className="text-sm text-gray-500 mt-1">
                {store.store_description ||
                  'Browse our available products and find something you love.'}
              </p>
              {store.region && (
                <p className="text-xs text-gray-400 mt-3">📍 {store.region}</p>
              )}
            </div>

            {whatsappNumber && (
              <button
                type="button"
                onClick={() => {
                  const message = encodeURIComponent(
                    `Hello ${store.store_name || store.full_name}, I found your shop on B STORE.`
                  );
                  window.open(`https://wa.me/${whatsappNumber}?text=${message}`, '_blank', 'noopener,noreferrer');
                }}
                className="shrink-0 inline-flex justify-center items-center gap-2 bg-green-600 text-white px-5 py-3 rounded-xl text-sm font-bold hover:bg-green-700 transition"
              >
                WhatsApp Seller ↗
              </button>
            )}
          </div>
        </section>

        {/* Browse and search */}
        <section className="mt-9">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
                Explore this shop
              </p>
              <h2 className="text-2xl font-black text-gray-900 mt-1">Shop products</h2>
              <p className="text-sm text-gray-500 mt-1">
                {products.length} {products.length === 1 ? 'product' : 'products'} available
              </p>
            </div>

            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Search products..."
              className="w-full sm:w-80 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {categories.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-4">
              {categories.map(item => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setCategory(item)}
                  className={`shrink-0 rounded-full px-5 py-2.5 text-xs font-bold capitalize transition ${
                    category === item
                      ? 'bg-indigo-700 text-white shadow-sm'
                      : 'bg-white border border-gray-200 text-gray-600 hover:border-indigo-400'
                  }`}
                >
                  {item === 'all' ? 'All products' : item}
                </button>
              ))}
            </div>
          )}

          {visibleProducts.length === 0 ? (
            <div className="rounded-2xl border border-gray-100 bg-white p-12 text-center">
              <div className="text-4xl mb-3">🛍️</div>
              <h3 className="font-bold text-gray-800">
                {products.length ? 'No matching products found' : 'No products available yet'}
              </h3>
              <p className="text-sm text-gray-500 mt-2">
                {products.length
                  ? 'Try another search or category.'
                  : 'Please check back later.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
              {visibleProducts.map(product => {
                const qty = getQtyInCart(product.id);
                const inWishlist = wishlistIds.includes(product.id);
                const outOfStock = Number(product.stock) <= 0;

                return (
                  <article
                    key={product.id}
                    className="relative flex flex-col overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm hover:shadow-lg transition"
                  >
                    <button
                      type="button"
                      onClick={() => toggleFavourite(product.id)}
                      aria-label={inWishlist ? 'Remove from favourites' : 'Add to favourites'}
                      title={inWishlist ? 'Remove from favourites' : 'Add to favourites'}
                      className={`absolute top-2 right-2 z-10 rounded-full w-9 h-9 flex items-center justify-center shadow-md transition text-lg ${
                        inWishlist
                          ? 'bg-red-500 hover:bg-red-600 text-white'
                          : 'bg-amber-100 hover:bg-amber-200 border-2 border-amber-300'
                      }`}
                    >
                      {inWishlist ? '❤️' : '🤍'}
                    </button>

                    <Link
                      to={`/product/${product.id}`}
                      className="block h-32 sm:h-40 bg-gray-50 p-2 sm:p-3"
                    >
                      <img
                        src={product.image_url || '/icon-192.png'}
                        alt={product.name}
                        loading="lazy"
                        className="h-full w-full object-contain"
                      />
                    </Link>

                    <div className="p-2 sm:p-3 flex-1 flex flex-col">
                      <Link to={`/product/${product.id}`}>
                        <span className="text-[10px] sm:text-xs text-indigo-600 font-semibold uppercase">
                          {product.category_name || 'Product'}
                        </span>
                        <h3 className="font-bold text-gray-800 text-xs sm:text-sm line-clamp-2 min-h-10 hover:text-indigo-600">
                          {product.name}
                        </h3>
                      </Link>

                      <p className="text-[10px] sm:text-xs text-gray-500 mt-1">
                        By {product.seller_name || store.store_name || store.full_name}
                      </p>

                      <div className="flex items-center justify-between mt-auto pt-2 sm:pt-3">
                        <span className="font-bold text-gray-900 text-xs sm:text-sm">
                          GHS {Number(product.price || 0).toFixed(2)}
                        </span>
                        <span className={`text-[10px] sm:text-xs ${
                          Number(product.stock) > 0 ? 'text-green-600' : 'text-red-500'
                        }`}>
                          {Number(product.stock) > 0 ? `${product.stock} left` : 'Out'}
                        </span>
                      </div>

                      <div className="mt-2 space-y-1.5">
                        {outOfStock ? (
                          <button
                            type="button"
                            disabled
                            className="w-full font-medium py-2 rounded-lg text-xs bg-gray-300 text-gray-500 cursor-not-allowed uppercase"
                          >
                            OUT OF STOCK
                          </button>
                        ) : qty === 0 ? (
                          <button
                            type="button"
                            onClick={() => addProduct(product)}
                            className={`w-full font-medium py-2 rounded-lg text-xs transition-all duration-300 uppercase ${
                              addedId === product.id
                                ? 'bg-emerald-500 text-white'
                                : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                            }`}
                          >
                            {addedId === product.id ? '✓ ADDED!' : 'ADD TO CART'}
                          </button>
                        ) : (
                          <div className="flex items-center justify-between bg-emerald-600 rounded-lg overflow-hidden">
                            <button
                              type="button"
                              onClick={() => {
                                if (requireLogin()) updateQty(product.id, qty - 1);
                              }}
                              className="text-white font-bold text-lg w-9 sm:w-10 py-1.5 hover:bg-emerald-700 transition"
                            >
                              −
                            </button>
                            <span className="text-white font-bold text-xs flex-1 text-center">
                              {qty} IN CART
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                if (requireLogin()) updateQty(product.id, qty + 1);
                              }}
                              disabled={qty >= Number(product.stock)}
                              className={`text-white font-bold text-lg w-9 sm:w-10 py-1.5 transition ${
                                qty >= Number(product.stock)
                                  ? 'opacity-40 cursor-not-allowed'
                                  : 'hover:bg-emerald-700'
                              }`}
                            >
                              +
                            </button>
                          </div>
                        )}

                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <footer className="mt-12 border-t border-gray-200 pt-6 text-center">
          <Link to="/" className="text-sm font-black text-indigo-700">B STORE</Link>
          <p className="text-xs text-gray-400 mt-1">
            Shop with confidence. Shop on B STORE.
          </p>
        </footer>
      </div>
    </main>
  );
}
