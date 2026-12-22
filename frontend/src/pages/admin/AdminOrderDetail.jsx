import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { orderService } from '../../services/orderService.js';
import { formatCurrency } from '../../utils/formatCurrency.js';

const dateTime = (value) =>
  value
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
    : '—';

const addressLines = (address = {}) =>
  [
    address.line1,
    address.line2,
    [address.city, address.state, address.postalCode].filter(Boolean).join(', '),
    address.country,
  ].filter(Boolean);

function DetailCard({ title, children }) {
  return (
    <section className="rounded-2xl border border-graphite/10 bg-mist p-5">
      <h2 className="mb-4 font-display text-lg font-semibold text-char">{title}</h2>
      {children}
    </section>
  );
}

function DetailRow({ label, value }) {
  return (
    <div className="flex flex-wrap justify-between gap-3 border-b border-graphite/5 py-2 last:border-0">
      <dt className="font-body text-sm text-char/55">{label}</dt>
      <dd className="text-right font-body text-sm text-char">{value || '—'}</dd>
    </div>
  );
}

export default function AdminOrderDetail() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    orderService
      .getById(id)
      .then((data) => {
        if (active) setOrder(data.order);
      })
      .catch((requestError) => {
        if (active) setError(requestError?.response?.data?.message || 'Could not load this order.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <p className="font-body text-sm text-char/60">Loading order details…</p>;
  if (error) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p role="alert" className="font-body text-sm text-ember">{error}</p>
        <Link to="/admin/orders" className="font-mono text-xs text-char/60 underline">Back to orders</Link>
      </div>
    );
  }
  if (!order) return null;

  const address = order.shippingAddress || {};
  const customerName = address.fullName || order.user?.name || 'Customer';

  return (
    <div className="flex flex-col gap-5">
      <Link to="/admin/orders" className="w-fit font-mono text-xs text-char/55 underline hover:text-char">
        ← Back to orders
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-wideish text-char/50">Order details</p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-char">{order.orderNumber}</h1>
          <p className="mt-1 font-body text-sm text-char/55">Placed {dateTime(order.createdAt)}</p>
        </div>
        <span className="rounded-full border border-graphite/15 px-3 py-1.5 font-mono text-xs capitalize text-char">
          {order.status}
        </span>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
        <div className="flex flex-col gap-5">
          <DetailCard title="Customer">
            <dl>
              <DetailRow label="Name" value={customerName} />
              <DetailRow label="Account name" value={order.user?.name} />
              <DetailRow label="Email" value={order.user?.email || order.paymentResult?.email} />
              <DetailRow label="Phone" value={address.phone || order.user?.phone} />
            </dl>
          </DetailCard>

          <DetailCard title="Shipping address">
            <div className="font-body text-sm leading-6 text-char">
              <p className="font-medium">{customerName}</p>
              {addressLines(address).map((line, index) => <p key={`${index}-${line}`}>{line}</p>)}
              {address.phone && <p className="mt-2 text-char/60">Phone: {address.phone}</p>}
            </div>
          </DetailCard>

          <DetailCard title={`Items (${order.orderItems?.length || 0})`}>
            <div className="divide-y divide-graphite/10">
              {(order.orderItems || []).map((item, index) => (
                <div key={`${item.product}-${index}`} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-20 w-16 shrink-0 rounded-lg bg-graphite/5 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-body text-sm font-medium text-char">{item.name}</p>
                    <p className="mt-1 font-mono text-xs text-char/55">
                      {[item.size && `Size ${item.size}`, item.color].filter(Boolean).join(' · ') || 'Variant not specified'}
                    </p>
                    <p className="mt-1 font-mono text-xs text-char/55">
                      {formatCurrency(item.price)} × {item.quantity}
                    </p>
                  </div>
                  <p className="shrink-0 font-mono text-sm text-char">
                    {formatCurrency(item.price * item.quantity)}
                  </p>
                </div>
              ))}
            </div>
          </DetailCard>
        </div>

        <aside className="flex flex-col gap-5">
          <DetailCard title="Payment & fulfillment">
            <dl>
              <DetailRow
                label="Payment method"
                value={
                  order.paymentMethod === 'cod'
                    ? 'Cash on delivery'
                    : order.paymentMethod === 'razorpay'
                      ? 'Razorpay'
                      : 'Stripe'
                }
              />
              <DetailRow label="Payment status" value={order.isPaid ? 'Paid' : 'Unpaid'} />
              <DetailRow label="Paid at" value={dateTime(order.paidAt)} />
              <DetailRow label="Payment reference" value={order.paymentResult?.id} />
              <DetailRow label="Tracking number" value={order.trackingNumber} />
              <DetailRow label="Delivered at" value={dateTime(order.deliveredAt)} />
              <DetailRow label="Cancelled at" value={dateTime(order.cancelledAt)} />
              <DetailRow label="Coupon" value={order.couponCode} />
            </dl>
          </DetailCard>

          <DetailCard title="Order total">
            <dl>
              <DetailRow label="Items" value={formatCurrency(order.itemsPrice)} />
              <DetailRow label="Shipping" value={formatCurrency(order.shippingPrice)} />
              <DetailRow label="Tax" value={formatCurrency(order.taxPrice)} />
              <DetailRow label="Discount" value={`−${formatCurrency(order.discountAmount)}`} />
              <div className="mt-2 flex justify-between gap-3 border-t border-graphite/10 pt-4">
                <dt className="font-body text-sm font-semibold text-char">Total</dt>
                <dd className="font-mono text-base font-semibold text-char">{formatCurrency(order.totalPrice)}</dd>
              </div>
            </dl>
          </DetailCard>
        </aside>
      </div>
    </div>
  );
}
