import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { orderService } from '../../services/orderService.js';
import { formatCurrency } from '../../utils/formatCurrency.js';

const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
    : 'Not available';

export default function AccountOrderDetail() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancellationError, setCancellationError] = useState('');
  const [notice, setNotice] = useState('');
  const [showCancellationForm, setShowCancellationForm] = useState(false);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    orderService
      .getById(id)
      .then(({ order: loadedOrder }) => {
        if (active) setOrder(loadedOrder);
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

  const submitCancellation = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setCancellationError('');
    setNotice('');
    try {
      const result = await orderService.requestCancellation(id, { reason });
      setOrder(result.order);
      setReason('');
      setShowCancellationForm(false);
      setNotice(
        result.cancellationRequested
          ? 'Your cancellation request was sent for admin review. Any refund will be handled after review.'
          : 'Your order has been cancelled.'
      );
    } catch (requestError) {
      setCancellationError(requestError?.response?.data?.message || 'Could not process the cancellation.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <p className="font-body text-sm text-char/60">Loading order details...</p>;
  if (error) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p role="alert" className="font-body text-sm text-ember">{error}</p>
        <Link to="/account/orders" className="font-mono text-xs text-char/60 underline">Back to orders</Link>
      </div>
    );
  }
  if (!order) return null;

  const isPaid =
    order.isPaid || (order.paymentMethod === 'razorpay' && order.paymentResult?.status === 'captured');
  const canCancel = ['pending', 'processing'].includes(order.status);
  const cancellationPending = order.cancellationRequestStatus === 'pending';
  const address = order.shippingAddress || {};

  return (
    <div className="flex flex-col gap-6">
      <Link to="/account/orders" className="w-fit font-mono text-xs text-char/55 underline hover:text-char">
        Back to my orders
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-graphite/10 p-5">
        <div>
          <p className="font-mono text-xs uppercase tracking-wideish text-char/50">Order details</p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-char">{order.orderNumber}</h2>
          <p className="mt-1 font-body text-sm text-char/55">Placed {formatDate(order.createdAt)}</p>
        </div>
        <span className="rounded-full border border-graphite/15 px-3 py-1.5 font-mono text-xs capitalize text-char">
          {order.status}
        </span>
      </header>

      {notice && <p role="status" className="rounded-xl border border-green-700/20 bg-green-700/5 p-4 font-body text-sm text-green-900">{notice}</p>}
      {cancellationPending && (
        <p className="rounded-xl border border-amber-700/20 bg-amber-700/5 p-4 font-body text-sm text-amber-900">
          Your cancellation request is awaiting admin review. Since this order is paid, any refund is handled after review.
        </p>
      )}
      {order.cancellationRequestStatus === 'rejected' && (
        <p className="rounded-xl border border-graphite/10 bg-graphite/5 p-4 font-body text-sm text-char">
          The cancellation request was declined{order.cancellationReviewNote ? `: ${order.cancellationReviewNote}` : '.'}
        </p>
      )}
      {order.cancellationRequestStatus === 'approved' && (
        <p className="rounded-xl border border-green-700/20 bg-green-700/5 p-4 font-body text-sm text-green-900">
          Cancellation approved.
          {order.refundReference ? ` Refund reference: ${order.refundReference}` : ''}
        </p>
      )}

      <section className="rounded-2xl border border-graphite/10 p-5">
        <h3 className="mb-3 font-display text-lg font-semibold text-char">Items</h3>
        <div className="divide-y divide-graphite/10">
          {order.orderItems.map((item, index) => (
            <div key={`${item.product}-${index}`} className="flex gap-4 py-4 first:pt-0 last:pb-0">
              <img src={item.image} alt={item.name} className="h-20 w-16 shrink-0 rounded-lg bg-graphite/5 object-cover" />
              <div className="min-w-0 flex-1">
                <p className="font-body text-sm font-medium text-char">{item.name}</p>
                <p className="mt-1 font-mono text-xs text-char/55">
                  {[item.size && `Size ${item.size}`, item.color].filter(Boolean).join(' / ') || 'Variant not specified'}
                </p>
                <p className="mt-1 font-mono text-xs text-char/55">
                  {formatCurrency(item.price)} x {item.quantity}
                </p>
              </div>
              <p className="shrink-0 font-mono text-sm text-char">{formatCurrency(item.price * item.quantity)}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="rounded-2xl border border-graphite/10 p-5">
          <h3 className="mb-3 font-display text-lg font-semibold text-char">Delivery</h3>
          <div className="font-body text-sm leading-6 text-char/70">
            <p className="font-medium text-char">{address.fullName}</p>
            {[address.line1, address.line2, [address.city, address.state, address.postalCode].filter(Boolean).join(', '), address.country]
              .filter(Boolean)
              .map((line, index) => <p key={`${index}-${line}`}>{line}</p>)}
            {address.phone && <p className="mt-2">Phone: {address.phone}</p>}
          </div>
          {order.trackingNumber && (
            <p className="mt-4 font-mono text-xs text-char/60">Tracking: {order.trackingNumber}</p>
          )}
        </section>

        <section className="rounded-2xl border border-graphite/10 p-5">
          <h3 className="mb-3 font-display text-lg font-semibold text-char">Payment and total</h3>
          <dl className="flex flex-col gap-2 font-body text-sm">
            <div className="flex justify-between gap-3 text-char/60">
              <dt>Method</dt>
              <dd className="text-right text-char">
                {order.paymentMethod === 'cod' ? 'Cash on delivery' : order.paymentMethod === 'razorpay' ? 'Razorpay' : 'Stripe'}
              </dd>
            </div>
            <div className="flex justify-between gap-3 text-char/60">
              <dt>Payment status</dt>
              <dd className="text-char">{order.refundStatus === 'processed' ? 'Refunded' : isPaid ? 'Paid' : 'Unpaid'}</dd>
            </div>
            <div className="flex justify-between gap-3 text-char/60"><dt>Items</dt><dd>{formatCurrency(order.itemsPrice)}</dd></div>
            <div className="flex justify-between gap-3 text-char/60"><dt>Shipping</dt><dd>{formatCurrency(order.shippingPrice)}</dd></div>
            <div className="flex justify-between gap-3 text-char/60"><dt>Tax</dt><dd>{formatCurrency(order.taxPrice)}</dd></div>
            <div className="flex justify-between gap-3 border-t border-graphite/10 pt-3 font-semibold text-char">
              <dt>Total</dt><dd>{formatCurrency(order.totalPrice)}</dd>
            </div>
          </dl>
        </section>
      </div>

      {canCancel && !cancellationPending && (
        <section className="rounded-2xl border border-graphite/10 p-5">
          <h3 className="font-display text-lg font-semibold text-char">
            {isPaid ? 'Request cancellation' : 'Cancel this order'}
          </h3>
          <p className="mt-1 font-body text-sm text-char/60">
            {isPaid
              ? 'Paid order cancellations are reviewed by the store team. Refunds are handled after review.'
              : 'This order is unpaid and will be cancelled immediately. Reserved stock will be released.'}
          </p>
          {!showCancellationForm ? (
            <button
              type="button"
              onClick={() => setShowCancellationForm(true)}
              className="mt-4 rounded-full border border-ember/30 px-4 py-2 font-mono text-xs text-ember transition hover:bg-ember/5"
            >
              {isPaid ? 'Start cancellation request' : 'Cancel order'}
            </button>
          ) : (
            <form onSubmit={submitCancellation} className="mt-4 flex flex-col gap-3">
              <label htmlFor="cancellation-reason" className="font-mono text-xs uppercase tracking-wideish text-char/50">
                Reason (optional)
              </label>
              <textarea
                id="cancellation-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={500}
                rows={3}
                className="w-full rounded-xl border border-graphite/15 bg-transparent px-3.5 py-2.5 font-body text-sm outline-none focus:border-char"
              />
              {cancellationError && <p role="alert" className="font-body text-sm text-ember">{cancellationError}</p>}
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-full bg-ember px-4 py-2 font-mono text-xs text-chalk disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : isPaid ? 'Send request' : 'Confirm cancellation'}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setShowCancellationForm(false)}
                  className="rounded-full border border-graphite/15 px-4 py-2 font-mono text-xs text-char/70"
                >
                  Keep order
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
