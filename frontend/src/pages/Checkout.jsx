import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import CheckoutStepper from '../components/checkout/CheckoutStepper.jsx';
import RazorpayPaymentButton from '../components/checkout/RazorpayPaymentButton.jsx';
import AddressForm from '../components/account/AddressForm.jsx';
import Button from '../components/ui/Button.jsx';
import { formatCurrency } from '../utils/formatCurrency.js';
import { useCartStore } from '../store/useCartStore.js';
import { useAuthStore } from '../store/useAuthStore.js';
import { orderService } from '../services/orderService.js';
import { userService } from '../services/userService.js';
import { cn } from '../utils/cn.js';

export default function Checkout() {
  const navigate = useNavigate();
  const items = useCartStore((s) => s.items);
  const clearCart = useCartStore((s) => s.clearCart);
  const toApiPayload = useCartStore((s) => s.toApiPayload);
  const couponCode = useCartStore((s) => s.couponCode);
  const user = useAuthStore((s) => s.user);

  const [step, setStep] = useState(1);
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [address, setAddress] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [paymentConfig, setPaymentConfig] = useState(null);
  const [paymentConfigError, setPaymentConfigError] = useState('');
  const [pricing, setPricing] = useState(null);
  const [pricingError, setPricingError] = useState('');
  const [pricingLoading, setPricingLoading] = useState(true);
  const [razorpayOrder, setRazorpayOrder] = useState(null);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [orderError, setOrderError] = useState('');
  const orderPlacedRef = useRef(false);

  useEffect(() => {
    if (items.length === 0 && !orderPlacedRef.current) navigate('/cart', { replace: true });
  }, [items, navigate]);

  useEffect(() => {
    if (user) userService.getAddresses().then((data) => setSavedAddresses(data.addresses));
  }, [user]);

  useEffect(() => {
    let active = true;
    orderService
      .getPaymentConfig()
      .then((config) => {
        if (!active) return;
        setPaymentConfig(config);
        if (config.enabled) setPaymentMethod('razorpay');
      })
      .catch((err) => {
        if (!active) return;
        setPaymentConfig({ enabled: false, keyId: null });
        setPaymentConfigError(err?.response?.data?.message || 'Online payment availability could not be checked.');
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setPricingLoading(true);
    setPricingError('');
    setRazorpayOrder(null);
    orderService
      .getPricing(toApiPayload(), couponCode)
      .then((data) => {
        if (active) setPricing(data);
      })
      .catch((err) => {
        if (!active) return;
        setPricing(null);
        setPricingError(err?.response?.data?.message || 'Your cart could not be verified.');
      })
      .finally(() => {
        if (active) setPricingLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, couponCode]);

  const canCheckout = Boolean(pricing) && !pricingError && !pricingLoading;

  useEffect(() => {
    if (step === 4 && paymentMethod === 'razorpay' && paymentConfig?.enabled && canCheckout && !razorpayOrder) {
      let active = true;
      setOrderError('');
      orderService
        .createRazorpayOrder(toApiPayload(), couponCode)
        .then((data) => {
          if (active) setRazorpayOrder(data);
        })
        .catch((err) => {
          if (active) setOrderError(err?.response?.data?.message || 'Could not start Razorpay payment.');
        });

      return () => {
        active = false;
      };
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, paymentMethod, paymentConfig, razorpayOrder, couponCode, canCheckout]);

  const placeOrder = async (paymentResult) => {
    if (!canCheckout) {
      setOrderError(pricingError || 'Your cart is still being verified.');
      return;
    }

    setPlacingOrder(true);
    setOrderError('');
    try {
      const { order } = await orderService.create({
        items: toApiPayload(),
        shippingAddress: address,
        paymentMethod,
        paymentResult,
        couponCode,
      });
      orderPlacedRef.current = true;
      clearCart();
      navigate(`/order-success/${order._id}`, { replace: true });
      return true;
    } catch (err) {
      setOrderError(err?.response?.data?.message || 'Could not place your order');
      return false;
    } finally {
      setPlacingOrder(false);
    }
  };

  if (items.length === 0) return null;

  return (
    <div className="mx-auto max-w-4xl px-5 py-10 md:px-8">
      <h1 className="mb-8 font-display text-3xl font-semibold text-char">Checkout</h1>
      <CheckoutStepper currentStep={step} />

      {step === 1 && (
        <div className="flex flex-col gap-6">
          {savedAddresses.length > 0 && !address && (
            <div className="flex flex-col gap-3">
              <p className="font-mono text-xs uppercase tracking-wideish text-char/50">Saved addresses</p>
              {savedAddresses.map((a) => (
                <button
                  key={a._id}
                  type="button"
                  onClick={() => setAddress(a)}
                  className="rounded-2xl border border-graphite/15 p-4 text-left font-body text-sm hover:border-char"
                >
                  <p className="font-medium text-char">{a.fullName}</p>
                  <p className="text-char/60">
                    {a.line1}, {a.city}, {a.state} {a.postalCode}
                  </p>
                </button>
              ))}
              <p className="font-mono text-xs text-char/40">— or enter a new address below —</p>
            </div>
          )}
          <AddressForm
            defaultValues={address}
            submitLabel="Continue to shipping"
            onSubmit={(data) => {
              setAddress(data);
              setStep(2);
            }}
          />
        </div>
      )}

      {step === 2 && (
        <div className="flex flex-col gap-6">
          <div className="rounded-2xl border border-graphite/15 p-5">
            <p className="font-body text-sm font-medium text-char">Standard shipping</p>
            <p className="mt-1 font-mono text-xs text-char/60">Delivered in 3–5 business days</p>
            <p className="mt-3 font-mono text-sm text-char">
              {pricing?.shippingPrice === 0 ? 'Free' : formatCurrency(pricing?.shippingPrice ?? 99)}
            </p>
          </div>
          <div className="flex gap-3">
            <Button variant="ghost" magnetic={false} onClick={() => setStep(1)}>
              Back
            </Button>
            <Button variant="primary" magnetic={false} onClick={() => setStep(3)} disabled={!canCheckout}>
              Continue to payment
            </Button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <button
              type="button"
              disabled={!paymentConfig?.enabled}
              onClick={() => setPaymentMethod('razorpay')}
              className={cn(
                'rounded-2xl border p-4 text-left font-body text-sm',
                paymentMethod === 'razorpay' ? 'border-char' : 'border-graphite/15',
                !paymentConfig?.enabled && 'cursor-not-allowed opacity-40'
              )}
            >
              <p className="font-medium text-char">Razorpay</p>
              <p className="text-char/60">
                {paymentConfig?.enabled ? 'Secured by Razorpay' : 'Configure Razorpay API keys to enable'}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setPaymentMethod('cod')}
              className={cn(
                'rounded-2xl border p-4 text-left font-body text-sm',
                paymentMethod === 'cod' ? 'border-char' : 'border-graphite/15'
              )}
            >
              <p className="font-medium text-char">Cash on delivery</p>
              <p className="text-char/60">Pay when your order arrives</p>
            </button>
          </div>
          {paymentConfigError && <p role="alert" className="font-mono text-xs text-ember">{paymentConfigError}</p>}
          <div className="flex gap-3">
            <Button variant="ghost" magnetic={false} onClick={() => setStep(2)}>
              Back
            </Button>
            <Button variant="primary" magnetic={false} onClick={() => setStep(4)} disabled={!canCheckout}>
              Continue to review
            </Button>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="flex flex-col gap-6">
          <div className="rounded-2xl border border-graphite/15 p-5">
            <p className="font-mono text-xs uppercase tracking-wideish text-char/50">Shipping to</p>
            <p className="mt-2 font-body text-sm text-char">{address?.fullName}</p>
            <p className="font-body text-sm text-char/70">
              {address?.line1}, {address?.city}, {address?.state} {address?.postalCode}
            </p>
          </div>

          <div className="flex flex-col gap-1.5 rounded-2xl border border-graphite/15 p-5 font-mono text-sm">
            <div className="flex justify-between text-char/70">
              <span>Subtotal</span>
              <span>{formatCurrency(pricing?.itemsPrice)}</span>
            </div>
            <div className="flex justify-between text-char/70">
              <span>Shipping</span>
              <span>{pricing?.shippingPrice === 0 ? 'Free' : formatCurrency(pricing?.shippingPrice)}</span>
            </div>
            <div className="flex justify-between text-char/70">
              <span>Tax</span>
              <span>{formatCurrency(pricing?.taxPrice)}</span>
            </div>
            <div className="mt-1 flex justify-between border-t border-graphite/10 pt-2 text-base font-semibold text-char">
              <span>Total</span>
              <span>{formatCurrency(pricing?.totalPrice)}</span>
            </div>
          </div>

          {pricingLoading && <p className="font-mono text-xs text-char/50">Checking current stock and prices…</p>}
          {pricingError && <p className="font-mono text-xs text-ember">{pricingError}</p>}
          {orderError && <p className="font-mono text-xs text-ember">{orderError}</p>}

          {paymentMethod === 'cod' ? (
            <Button variant="accent" magnetic={false} onClick={() => placeOrder(null)} disabled={placingOrder || !canCheckout}>
              {placingOrder ? 'Placing order…' : 'Place order'}
            </Button>
          ) : canCheckout && razorpayOrder ? (
            <RazorpayPaymentButton
              config={paymentConfig}
              order={razorpayOrder}
              user={user}
              address={address}
              onConfirmed={(paymentResult) => placeOrder(paymentResult)}
              onError={setOrderError}
            />
          ) : orderError ? null : (
            <p className="font-mono text-xs text-char/50">Preparing Razorpay checkout…</p>
          )}

          <Button variant="ghost" magnetic={false} onClick={() => setStep(3)}>
            Back
          </Button>
        </div>
      )}
    </div>
  );
}
