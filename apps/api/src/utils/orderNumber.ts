/**
 * Order numbers look like ORD-20261130-0001.
 * The 4-digit suffix is random; uniqueness is enforced by the
 * unique constraint on Order.orderNumber, and creation retries
 * on a collision (see src/routes/orders.ts).
 */
export function generateOrderNumber(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const suffix = String(Math.floor(1000 + Math.random() * 9000));
  return `ORD-${y}${m}${d}-${suffix}`;
}

export default generateOrderNumber;
