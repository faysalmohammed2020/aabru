import { resolveSeoSiteUrl } from "./seo-url";

type PaymentOriginEnvironment = {
  PAYMENT_PUBLIC_URL?: string;
  NEXT_PUBLIC_APP_URL?: string;
  NEXT_PUBLIC_BASE_URL?: string;
  NEXT_PUBLIC_SITE_URL?: string;
  APP_URL?: string;
  NEXTAUTH_URL?: string;
};

export function resolvePaymentPublicOrigin(env: PaymentOriginEnvironment): string {
  const configured = env.PAYMENT_PUBLIC_URL?.trim() || env.NEXT_PUBLIC_APP_URL ||
    env.NEXT_PUBLIC_BASE_URL || env.NEXT_PUBLIC_SITE_URL || env.APP_URL || env.NEXTAUTH_URL;
  return resolveSeoSiteUrl({ NODE_ENV: "production", NEXT_PUBLIC_BASE_URL: configured });
}
