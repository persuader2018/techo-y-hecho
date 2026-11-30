import Stripe from "stripe";

export const isStripeEnabled =
  process.env.NEXT_PUBLIC_STRIPE_ENABLED === "true" &&
  Boolean(process.env.STRIPE_SECRET_KEY);

export const STRIPE_PRO_CONFIG = {
  productName: "Techo y Hecho PRO",
  introPriceEur: 0.99,
  regularPriceEur: 2.99,
  introMonths: 3,
  priceId: process.env.STRIPE_PRICE_ID_PRO || "",
  couponIntroId: process.env.STRIPE_COUPON_INTRO_ID || "",
};

export function getStripeClient(): Stripe | null {
  if (!isStripeEnabled || !process.env.STRIPE_SECRET_KEY) {
    return null;
  }

  return new Stripe(process.env.STRIPE_SECRET_KEY, {
    typescript: true,
  });
}

export function getSiteUrl(request?: Request): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  }
  if (request) {
    const origin = request.headers.get("origin");
    if (origin) return origin.replace(/\/$/, "");
  }
  return "https://techo-y-hecho.vercel.app";
}
