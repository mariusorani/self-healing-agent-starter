export function calculateTotal(price: number, discountCode?: string): number {
  // Demo bug: throws a TypeError when no promo code is sent
  const code = discountCode!.trim().toUpperCase();
  if (code === "AI20") return Math.round(price * 0.8);
  return price;
}
