import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SearchIcon } from '../../components/ui/Icons.jsx';
import { useDebounce } from '../../hooks/useDebounce.js';
import { adminSearchService } from '../../services/adminSearchService.js';
import { formatCurrency } from '../../utils/formatCurrency.js';

const SECTIONS = [
  { key: 'orders', title: 'Orders', path: '/admin/orders' },
  { key: 'products', title: 'Products', path: '/admin/products' },
  { key: 'categories', title: 'Categories', path: '/admin/categories' },
  { key: 'collections', title: 'Collections', path: '/admin/collections' },
  { key: 'reviews', title: 'Reviews', path: '/admin/reviews' },
  { key: 'coupons', title: 'Coupons', path: '/admin/coupons' },
  { key: 'banners', title: 'Banners', path: '/admin/banners' },
  { key: 'testimonials', title: 'Testimonials', path: '/admin/testimonials' },
];

function resultTitle(type, item) {
  if (type === 'orders') return item.orderNumber;
  if (type === 'products') return item.name;
  if (type === 'reviews') return item.title || `Review by ${item.user?.name || 'customer'}`;
  if (type === 'coupons') return item.code;
  if (type === 'testimonials') return item.name;
  return item.name || item.title;
}

function resultDescription(type, item) {
  if (type === 'orders') {
    return [item.shippingAddress?.fullName || item.user?.name, item.user?.email, item.status, formatCurrency(item.totalPrice)]
      .filter(Boolean)
      .join(' · ');
  }
  if (type === 'products') {
    return [item.sku, item.status, formatCurrency(item.discountPrice || item.price)].filter(Boolean).join(' · ');
  }
  if (type === 'categories') return item.description || (item.isActive ? 'Active' : 'Inactive');
  if (type === 'collections') return item.tagline || (item.isActive ? 'Active' : 'Inactive');
  if (type === 'reviews') return [item.product?.name, `${item.rating} stars`, item.comment].filter(Boolean).join(' · ');
  if (type === 'coupons') return [item.description, `${item.discountValue}${item.discountType === 'percentage' ? '%' : ''} off`].filter(Boolean).join(' · ');
  if (type === 'banners') return [item.position, item.subtitle].filter(Boolean).join(' · ');
  return [item.role, item.location, item.message].filter(Boolean).join(' · ');
}

function resultPath(type, item, fallback) {
  return type === 'orders' ? `/admin/orders/${item._id}` : fallback;
}

export default function AdminSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const debouncedQuery = useDebounce(query.trim(), 300);

  useEffect(() => {
    if (debouncedQuery.length < 2) {
      setResults(null);
      setError('');
      setLoading(false);
      return undefined;
    }

    let active = true;
    setLoading(true);
    setError('');
    adminSearchService
      .search(debouncedQuery)
      .then((data) => {
        if (active) setResults(data.results);
      })
      .catch((requestError) => {
        if (active) setError(requestError?.response?.data?.message || 'Search could not be completed.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [debouncedQuery]);

  const resultCount = results
    ? SECTIONS.reduce((total, section) => total + (results[section.key]?.length || 0), 0)
    : 0;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-2xl font-semibold text-char">Search admin</h1>
        <p className="mt-1 font-body text-sm text-char/60">Search orders, products, reviews, and other store content.</p>
      </div>

      <label className="flex max-w-2xl items-center gap-3 rounded-xl border border-graphite/15 bg-mist px-4 py-3 focus-within:border-char">
        <SearchIcon size={18} className="shrink-0 text-char/45" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search order number, customer, product, testimonial…"
          className="w-full bg-transparent font-body text-sm text-char outline-none placeholder:text-char/40"
        />
      </label>

      {query.trim().length > 0 && query.trim().length < 2 && (
        <p className="font-mono text-xs text-char/50">Enter at least 2 characters to search.</p>
      )}
      {loading && <p className="font-mono text-xs text-char/50">Searching…</p>}
      {error && <p role="alert" className="font-body text-sm text-ember">{error}</p>}
      {!loading && results && resultCount === 0 && (
        <p className="rounded-xl border border-graphite/10 bg-mist p-5 font-body text-sm text-char/55">
          No matching items found for “{debouncedQuery}”.
        </p>
      )}

      {results && resultCount > 0 && (
        <div className="grid gap-4 xl:grid-cols-2">
          {SECTIONS.map((section) => {
            const items = results[section.key] || [];
            if (!items.length) return null;

            return (
              <section key={section.key} className="overflow-hidden rounded-2xl border border-graphite/10 bg-mist">
                <header className="flex items-center justify-between border-b border-graphite/10 px-4 py-3">
                  <h2 className="font-mono text-xs uppercase tracking-wideish text-char/60">{section.title}</h2>
                  <span className="font-mono text-xs text-char/40">{items.length}</span>
                </header>
                <ul className="divide-y divide-graphite/5">
                  {items.map((item) => (
                    <li key={item._id}>
                      <Link
                        to={resultPath(section.key, item, section.path)}
                        className="block px-4 py-3 transition-colors hover:bg-graphite/[0.03]"
                      >
                        <p className="font-body text-sm font-medium text-char">{resultTitle(section.key, item)}</p>
                        <p className="mt-1 line-clamp-2 font-body text-xs leading-5 text-char/55">
                          {resultDescription(section.key, item)}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
