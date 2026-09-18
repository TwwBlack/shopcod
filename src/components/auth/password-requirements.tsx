import { Check, X } from "lucide-react";

export type PasswordRule = { label: string; valid: boolean };

export function getPasswordRules(password: string): PasswordRule[] {
  return [
    { label: "Pelo menos 8 caracteres", valid: password.length >= 8 },
    { label: "Uma letra maiúscula (A-Z)", valid: /[A-ZÀ-Þ]/.test(password) },
    { label: "Uma letra minúscula (a-z)", valid: /[a-zß-ÿ]/.test(password) },
    { label: "Um número (0-9)", valid: /\d/.test(password) },
    { label: "Um símbolo (!, @, #, ...)", valid: /[^A-Za-z0-9]/.test(password) },
  ];
}

export function isPasswordValid(password: string) {
  return getPasswordRules(password).every((rule) => rule.valid);
}

export function PasswordRequirements({ password }: { password: string }) {
  const rules = getPasswordRules(password);
  return (
    <ul className="mt-2 space-y-1">
      {rules.map((rule) => (
        <li
          key={rule.label}
          className={`flex items-center gap-2 text-xs ${rule.valid ? "text-foreground" : "text-muted-foreground"}`}
        >
          {rule.valid ? (
            <Check className="h-3.5 w-3.5 text-primary" aria-hidden />
          ) : (
            <X className="h-3.5 w-3.5 opacity-60" aria-hidden />
          )}
          {rule.label}
        </li>
      ))}
      <li className="pt-1 text-xs text-muted-foreground">
        Evite senhas comuns ou já usadas em outros sites.
      </li>
    </ul>
  );
}
