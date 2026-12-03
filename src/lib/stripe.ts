import Stripe from "stripe";

export const AUTO_PRO_PRICE_LOOKUP_KEY = "techoyhecho_pro_monthly_auto";

export const isStripeEnabled =
  Boolean(process.env.STRIPE_SECRET_KEY?.trim()) &&
  process.env.NEXT_PUBLIC_STRIPE_ENABLED !== "false";

export function getTrialPeriodDays(): number {
  const parsed = Number(process.env.STRIPE_TRIAL_DAYS ?? 60);
  if (!Number.isFinite(parsed) || parsed < 0) return 60;
  return Math.floor(parsed);
}

export const STRIPE_PRO_CONFIG = {
  productName: "Techo y Hecho PRO",
  regularPriceEur: 2.99,
  trialDays: getTrialPeriodDays(),
  priceId: process.env.STRIPE_PRICE_ID_PRO?.trim() || "",
  couponIntroId: process.env.STRIPE_COUPON_INTRO_ID?.trim() || "",
};

export function getStripeClient(): Stripe | null {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!isStripeEnabled || !secretKey) {
    return null;
  }

  return new Stripe(secretKey, {
    typescript: true,
  });
}

export function isStripeTestMode(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim().startsWith("sk_test_"));
}

export function getSiteUrl(request?: Request): string {
  if (process.env.NEXT_PUBLIC_SITE_URL?.trim()) {
    return process.env.NEXT_PUBLIC_SITE_URL.trim().replace(/\/$/, "");
  }
  if (request) {
    const origin = request.headers.get("origin");
    if (origin) return origin.replace(/\/$/, "");
  }
  return "https://techo-y-hecho.vercel.app";
}

/**
 * Resuelve el precio mensual de 2,99 €/mes en el modo actual de la clave (Live o Test).
 * Si STRIPE_PRICE_ID_PRO pertenece a otro modo, cae automáticamente a lookup_key o crea producto+precio.
 */
export async function resolveStripeProPriceId(stripe: Stripe): Promise<string> {
  const envPriceId = process.env.STRIPE_PRICE_ID_PRO?.trim() || "";

  if (envPriceId) {
    try {
      const existing = await stripe.prices.retrieve(envPriceId);
      if (existing && existing.active) {
        return existing.id;
      }
    } catch {
      // ID de otro modo (p. ej. Live mientras usamos sk_test_) -> resolver en modo actual
    }
  }

  const byLookup = await stripe.prices.list({
    lookup_keys: [AUTO_PRO_PRICE_LOOKUP_KEY],
    active: true,
    limit: 1,
  });

  if (byLookup.data.length > 0) {
    return byLookup.data[0].id;
  }

  const products = await stripe.products.list({ active: true, limit: 25 });
  let product = products.data.find((p) => p.metadata?.app === "techoyhecho");

  if (!product) {
    product = await stripe.products.create({
      name: "Techo y Hecho PRO",
      description:
        "Gestión multi-vivienda, PDFs legales, comunicaciones automáticas e IA. Primer mes gratis y 2,99 €/mes a partir del 3er mes.",
      metadata: { app: "techoyhecho" },
    });
  }

  const createdPrice = await stripe.prices.create({
    product: product.id,
    unit_amount: 299,
    currency: "eur",
    recurring: { interval: "month" },
    tax_behavior: "inclusive",
    lookup_key: AUTO_PRO_PRICE_LOOKUP_KEY,
    transfer_lookup_key: true,
    metadata: { app: "techoyhecho" },
  });

  return createdPrice.id;
}
