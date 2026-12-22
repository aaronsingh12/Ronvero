import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StatCard from '../../components/admin/StatCard.jsx';
import SimpleBarChart from '../../components/admin/SimpleBarChart.jsx';
import { orderService } from '../../services/orderService.js';
import { useNotificationStore } from '../../store/useNotificationStore.js';
import { formatCurrency } from '../../utils/formatCurrency.js';

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notificationError, setNotificationError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const notifications = useNotificationStore((s) => s.notifications);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const loadNotifications = useNotificationStore((s) => s.load);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([orderService.getAnalytics(), orderService.listAdmin({ limit: 5 })])
      .then(([analytics, orders]) => {
        if (!active) return;
        setData(analytics);
        setRecentOrders(orders.orders || []);
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError?.response?.data?.message || 'Could not load the admin overview.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    setNotificationError('');
    loadNotifications({ limit: 10 }).catch((loadError) => {
      if (active) {
        setNotificationError(loadError?.response?.data?.message || 'Could not load notifications.');
      }
    });

    return () => {
      active = false;
    };
  }, [loadNotifications, refreshKey]);

  if (loading) return <p className="font-body text-sm text-char/50">Loading overview...</p>;

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-ember/20 bg-ember/5 p-5">
        <p className="font-body text-sm text-char">{error || 'Overview data is unavailable.'}</p>
        <button
          type="button"
          onClick={() => setRefreshKey((key) => key + 1)}
          className="mt-3 rounded-full border border-graphite/15 px-3 py-1.5 font-mono text-xs text-char hover:border-ember/50"
        >
          Try again
        </button>
      </div>
    );
  }

  const chartData = data.revenueByDay.map((day) => ({
    label: day._id.slice(5),
    value: day.revenue,
  }));

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ember">Store performance</p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-char">Overview</h1>
          <p className="mt-1 font-body text-sm text-char/55">A quick view of orders, sales, and store activity.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setRefreshKey((key) => key + 1)}
            className="rounded-full border border-graphite/15 px-4 py-2 font-mono text-xs text-char/70 transition hover:border-ember/40 hover:text-char"
          >
            Refresh
          </button>
          <Link
            to="/admin/orders"
            className="rounded-full bg-graphite px-4 py-2 font-mono text-xs text-chalk transition hover:bg-ember"
          >
            View orders
          </Link>
          <Link
            to="/admin/products"
            className="rounded-full border border-graphite/15 px-4 py-2 font-mono text-xs text-char/70 transition hover:border-ember/40 hover:text-char"
          >
            Manage products
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total revenue"
          value={formatCurrency(data.summary.totalRevenue)}
          sub="Paid orders only"
          to="/admin/orders"
        />
        <StatCard label="Total orders" value={data.summary.totalOrders} to="/admin/orders" />
        <StatCard
          label="Avg. order value"
          value={formatCurrency(data.summary.avgOrderValue)}
          sub="Paid orders only"
          to="/admin/orders"
        />
        <StatCard
          label="Unread alerts"
          value={unreadCount}
          sub="Orders, inventory and catalog"
          to="/admin/notifications"
        />
      </div>

      <div className="rounded-2xl border border-graphite/10 p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <p className="font-body text-sm font-medium text-char">Recent orders</p>
            <p className="mt-1 font-mono text-xs text-char/45">Latest activity across all payment statuses</p>
          </div>
          <Link to="/admin/orders" className="shrink-0 font-mono text-xs text-char/50 underline underline-offset-4 hover:text-char">
            View all
          </Link>
        </div>
        <div className="flex flex-col divide-y divide-graphite/10">
          {recentOrders.map((order) => (
            <Link
              key={order._id}
              to={`/admin/orders/${order._id}`}
              className="flex flex-wrap items-center justify-between gap-3 py-3 outline-none transition-colors hover:bg-char/[0.02] focus-visible:ring-2 focus-visible:ring-ember"
            >
              <span>
                <span className="block font-body text-sm text-char">{order.orderNumber}</span>
                <span className="mt-1 block font-mono text-xs text-char/50">
                  {order.shippingAddress?.fullName || order.user?.name || 'Customer'} - {order.status}
                </span>
              </span>
              <span className="font-mono text-sm text-char">{formatCurrency(order.totalPrice)}</span>
            </Link>
          ))}
          {recentOrders.length === 0 && <p className="py-4 font-body text-sm text-char/50">No orders yet.</p>}
        </div>
      </div>

      <div className="rounded-2xl border border-graphite/10 p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="font-body text-sm font-medium text-char">Revenue - last 30 days</p>
          <Link to="/admin/orders" className="font-mono text-xs text-char/50 underline underline-offset-4 hover:text-char">
            View orders
          </Link>
        </div>
        <SimpleBarChart data={chartData} formatValue={formatCurrency} />
      </div>

      <div className="rounded-2xl border border-graphite/10 p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="font-body text-sm font-medium text-char">Top paid products</p>
          <Link to="/admin/products" className="font-mono text-xs text-char/50 underline underline-offset-4 hover:text-char">
            View products
          </Link>
        </div>
        <div className="flex flex-col divide-y divide-graphite/10">
          {data.topProducts.map((product) => (
            <Link
              key={product._id}
              to={`/admin/products?edit=${product._id}`}
              className="flex items-center justify-between gap-3 py-3 outline-none transition-colors hover:bg-char/[0.02] focus-visible:ring-2 focus-visible:ring-ember"
            >
              <div>
                <p className="font-body text-sm text-char">{product.name}</p>
                <p className="font-mono text-xs text-char/50">{product.unitsSold} units sold</p>
              </div>
              <p className="font-mono text-sm text-char">{formatCurrency(product.revenue)}</p>
            </Link>
          ))}
          {data.topProducts.length === 0 && <p className="py-4 font-body text-sm text-char/50">No sales yet.</p>}
        </div>
      </div>

      <div className="rounded-2xl border border-graphite/10 p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="font-body text-sm font-medium text-char">Recent notifications</p>
          <Link to="/admin/notifications" className="font-mono text-xs text-char/50 underline">
            View all
          </Link>
        </div>
        <div className="flex flex-col divide-y divide-graphite/10">
          {notifications.slice(0, 5).map((notification) => {
            const target =
              notification.entityType === 'Order' && notification.entityId
                ? `/admin/orders/${notification.entityId}`
                : notification.entityType === 'Product'
                  ? notification.type === 'inventory' && notification.entityId
                    ? `/admin/products?edit=${notification.entityId}`
                    : '/admin/products'
                  : '/admin/notifications';
            return (
              <Link
                key={notification._id}
                to={target}
                className="flex items-start gap-3 rounded-lg py-3 outline-none transition-colors hover:bg-char/[0.02] focus-visible:ring-2 focus-visible:ring-ember"
              >
                <span className={`mt-1.5 h-2 w-2 rounded-full ${notification.read ? 'bg-char/20' : 'bg-ember'}`} />
                <span>
                  <span className="block font-body text-sm text-char">{notification.title}</span>
                  <span className="mt-0.5 block font-body text-xs text-char/50">{notification.message}</span>
                </span>
              </Link>
            );
          })}
          {notificationError && <p role="alert" className="py-4 font-body text-sm text-ember">{notificationError}</p>}
          {notifications.length === 0 && !notificationError && (
            <p className="py-4 font-body text-sm text-char/50">No notifications yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
