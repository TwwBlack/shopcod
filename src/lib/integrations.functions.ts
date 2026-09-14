import { createServerFn } from "@tanstack/react-start";

import { integrationSpecs, type IntegrationKey } from "@/config/integrations";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type IntegrationReport = {
  key: IntegrationKey;
  name: string;
  purpose: string;
  docs: string;
  configured: boolean;
  vars: { name: string; description: string; optional: boolean; present: boolean }[];
};

/**
 * Reports which server-side credentials exist. It never returns a value —
 * only whether the variable is present — so nothing sensitive reaches the browser.
 */
export const getIntegrationReport = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<IntegrationReport[]> => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Acesso restrito.");
    return integrationSpecs.map((spec) => {
      const vars = spec.envVars.map((variable) => ({
        name: variable.name,
        description: variable.description,
        optional: Boolean(variable.optional),
        present: Boolean(process.env[variable.name]),
      }));
      return {
        key: spec.key,
        name: spec.name,
        purpose: spec.purpose,
        docs: spec.docs,
        configured: vars.filter((item) => !item.optional).every((item) => item.present),
        vars,
      };
    });
  });
