"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { CheckCircle2 } from "lucide-react";
import { createOrder, type ShippingCheckResult } from "@/lib/api";
import { formatINR } from "@/lib/utils";
import { useCartStore } from "@/store/useCartStore";
import {
  shippingDetailsSchema,
  type ShippingDetails,
} from "@/lib/validation";
import PostcodeChecker from "@/components/PostcodeChecker";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type FormErrors = Partial<Record<keyof ShippingDetails, string>>;

const EMPTY_FORM: ShippingDetails = {
  fullName: "",
  mobileNumber: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postcode: "",
};

export default function CheckoutPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const items = useCartStore((state) => state.items);
  const subtotal = useCartStore((state) => state.subtotal());
  const clearCart = useCartStore((state) => state.clearCart);
  const [form, setForm] = useState<ShippingDetails>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [shipping, setShipping] = useState<ShippingCheckResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [placedOrderNumber, setPlacedOrderNumber] = useState<string | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login?callbackUrl=/checkout");
  }, [status, router]);

  const setField = (key: keyof ShippingDetails, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    if (key === "postcode") {
      setShipping(null);
    }
  };

  const formValid = shippingDetailsSchema.safeParse(form).success;
  const canPlaceOrder =
    items.length > 0 &&
    formValid &&
    shipping !== null &&
    shipping.deliverable &&
    !submitting;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = shippingDetailsSchema.safeParse(form);
    if (!parsed.success) {
      const fieldErrors: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof ShippingDetails;
        fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      return;
    }
    if (!shipping || !shipping.deliverable) {
      setSubmitError("Check delivery for your postcode before placing the order.");
      return;
    }
    const token = session?.apiAccessToken;
    if (!token) {
      setSubmitError("Your session has expired. Please log in again.");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const order = await createOrder(token, {
        items: items.map((item) => ({
          variantId: item.variantId,
          quantity: item.quantity,
        })),
        shippingDetails: parsed.data,
        shippingFee: shipping.shippingFee,
      });
      setPlacedOrderNumber(order.orderNumber);
      clearCart();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Could not place the order",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (status === "loading") {
    return <p className="p-8 text-neutral-500">Loading checkout…</p>;
  }

  if (placedOrderNumber) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6">
        <CheckCircle2 className="mx-auto h-16 w-16 text-green-600" />
        <h1 className="mt-4 text-2xl font-bold">Order placed!</h1>
        <p className="mt-2 text-neutral-600">
          Your order number is{" "}
          <span className="font-semibold text-neutral-900">{placedOrderNumber}</span>.
          We will email you the tracking details once it ships.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button onClick={() => router.push("/orders")}>View my orders</Button>
          <Button variant="outline" onClick={() => router.push("/products")}>
            Continue shopping
          </Button>
        </div>
      </div>
    );
  }

  const total = subtotal + (shipping?.shippingFee ?? 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold">Checkout</h1>
      {items.length === 0 ? (
        <div className="mt-6">
          <p className="text-neutral-500">Your cart is empty.</p>
          <Button className="mt-4" onClick={() => router.push("/products")}>
            Browse products
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
          <Card>
            <CardHeader>
              <CardTitle>Shipping details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="fullName">Full name</Label>
                <Input
                  id="fullName"
                  value={form.fullName}
                  onChange={(e) => setField("fullName", e.target.value)}
                  placeholder="Your full name"
                />
                {errors.fullName && <p className="text-sm text-red-600">{errors.fullName}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mobileNumber">Mobile number</Label>
                <Input
                  id="mobileNumber"
                  inputMode="tel"
                  value={form.mobileNumber}
                  onChange={(e) => setField("mobileNumber", e.target.value.replace(/\D/g, "").slice(0, 10))}
                  placeholder="10-digit mobile number"
                />
                {errors.mobileNumber && <p className="text-sm text-red-600">{errors.mobileNumber}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="addressLine1">Address line 1</Label>
                <Input
                  id="addressLine1"
                  value={form.addressLine1}
                  onChange={(e) => setField("addressLine1", e.target.value)}
                  placeholder="House no., street, area"
                />
                {errors.addressLine1 && <p className="text-sm text-red-600">{errors.addressLine1}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="addressLine2">Address line 2 (optional)</Label>
                <Input
                  id="addressLine2"
                  value={form.addressLine2}
                  onChange={(e) => setField("addressLine2", e.target.value)}
                  placeholder="Landmark, apartment"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="city">City</Label>
                  <Input
                    id="city"
                    value={form.city}
                    onChange={(e) => setField("city", e.target.value)}
                    placeholder="City"
                  />
                  {errors.city && <p className="text-sm text-red-600">{errors.city}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="state">State</Label>
                  <Input
                    id="state"
                    value={form.state}
                    onChange={(e) => setField("state", e.target.value)}
                    placeholder="State"
                  />
                  {errors.state && <p className="text-sm text-red-600">{errors.state}</p>}
                </div>
              </div>
              <PostcodeChecker
                value={form.postcode}
                onChange={(postcode) => setField("postcode", postcode)}
                onResult={setShipping}
                autoCheck
              />
              {errors.postcode && <p className="text-sm text-red-600">{errors.postcode}</p>}
              {shipping && !shipping.deliverable && (
                <p className="text-sm text-red-600">
                  Delivery is not available to this postcode.
                </p>
              )}
              {!shipping && form.postcode.length === 6 && (
                <p className="text-sm text-neutral-500">
                  Calculating live shipping rate for {form.postcode}…
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="h-fit">
            <CardHeader>
              <CardTitle>Order summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {items.map((item) => (
                <div key={item.variantId} className="flex justify-between text-sm">
                  <span>
                    {item.title} · {item.color} / {item.size} × {item.quantity}
                  </span>
                  <span className="font-medium">{formatINR(item.price * item.quantity)}</span>
                </div>
              ))}
              <div className="flex justify-between border-t pt-3 text-sm">
                <span>Subtotal</span>
                <span>{formatINR(subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Shipping</span>
                <span>
                  {shipping ? formatINR(shipping.shippingFee) : "—"}
                </span>
              </div>
              <div className="flex justify-between border-t pt-3 font-semibold">
                <span>Total</span>
                <span>{formatINR(total)}</span>
              </div>
              {submitError && <p className="text-sm text-red-600">{submitError}</p>}
              <Button type="submit" size="lg" className="w-full" disabled={!canPlaceOrder}>
                {submitting ? "Placing order…" : "Place Order"}
              </Button>
              {!canPlaceOrder && items.length > 0 && (
                <p className="text-xs text-neutral-500">
                  Fill in all shipping details and wait for the live shipping rate
                  before placing your order.
                </p>
              )}
            </CardContent>
          </Card>
        </form>
      )}
    </div>
  );
}
