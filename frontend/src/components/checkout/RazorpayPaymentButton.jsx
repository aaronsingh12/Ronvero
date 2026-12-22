import { useState } from 'react';
import Button from '../ui/Button.jsx';

let scriptPromise;

function loadRazorpayScript() {
  if (window.Razorpay) return Promise.resolve(true);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => {
        scriptPromise = null;
        resolve(false);
      };
      document.body.appendChild(script);
    });
  }
  return scriptPromise;
}

export default function RazorpayPaymentButton({ config, order, user, address, onConfirmed, onError }) {
  const [submitting, setSubmitting] = useState(false);

  const handlePayment = async () => {
    setSubmitting(true);
    try {
      if (!(await loadRazorpayScript()) || !window.Razorpay) {
        throw new Error('Razorpay checkout could not be loaded. Check your connection and try again.');
      }

      const checkout = new window.Razorpay({
        key: config.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'RONVERO',
        description: 'Order payment',
        order_id: order.orderId,
        prefill: {
          name: address?.fullName || user?.name || '',
          email: user?.email || '',
          contact: address?.phone || '',
        },
        theme: { color: '#1E211D' },
        modal: { ondismiss: () => setSubmitting(false) },
        handler: async (paymentResult) => {
          try {
            await onConfirmed(paymentResult);
          } finally {
            setSubmitting(false);
          }
        },
      });

      checkout.on('payment.failed', (event) => {
        onError(event.error?.description || 'Razorpay could not complete the payment.');
        setSubmitting(false);
      });
      checkout.open();
    } catch (error) {
      onError(error.message || 'Could not start Razorpay checkout.');
      setSubmitting(false);
    }
  };

  return (
    <Button
      variant="accent"
      magnetic={false}
      onClick={handlePayment}
      disabled={submitting || !order}
    >
      {submitting ? 'Processing…' : 'Pay & place order'}
    </Button>
  );
}
