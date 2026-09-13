import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

export type PublicPlan = {
  code: string;
  name: string;
  description: string | null;
  price_month_cents: number;
  price_year_cents: number;
  is_recommended: boolean;
  sort_order: number;
  features: string[];
  capabilities: string[];
  limits: Record<string, number>;
};

export type PricingConfig = {
  plans: PublicPlan[];
  trialDays: number;
  annualDiscountPercent: number;
};

function publicClient() {
  return createClient<Database>(
    process.env["SUPABASE_URL"]!,
    process.env["SUPABASE_PUBLISHABLE_KEY"]!,
    { auth: { storage: undefined, persistSession: false, autoRefreshToken: false } },
  );
}

/** Public pricing configuration. Values live in the database so admins can change them. */
export const getPricingConfig = createServerFn({ method: "GET" }).handler(
  async (): Promise<PricingConfig> => {
    const supabase = publicClient();
    const [{ data: plans, error }, { data: settings }] = await Promise.all([
      supabase
        .from("plans")
        .select(
          "code,name,description,price_month_cents,price_year_cents,is_recommended,sort_order,features,capabilities,limits",
        )
        .eq("is_active", true)
        .order("sort_order"),
      supabase.from("app_settings").select("key,value").in("key", ["trial", "annual_discount"]),
    ]);

    if (error) throw new Error("Não foi possível carregar os planos.");

    const map = new Map((settings ?? []).map((s) => [s.key, s.value as Record<string, number>]));

    return {
      plans: (plans ?? []).map((plan) => ({
        ...plan,
        features: Array.isArray(plan.features) ? (plan.features as string[]) : [],
        capabilities: Array.isArray(plan.capabilities) ? (plan.capabilities as string[]) : [],
        limits: (plan.limits ?? {}) as Record<string, number>,
      })),
      trialDays: Number(map.get("trial")?.["days"] ?? 7),
      annualDiscountPercent: Number(map.get("annual_discount")?.["percent"] ?? 20),
    };
  },
);

export const pricingQueryOptions = {
  queryKey: ["pricing-config"] as const,
  queryFn: () => getPricingConfig(),
  staleTime: 5 * 60 * 1000,
};
