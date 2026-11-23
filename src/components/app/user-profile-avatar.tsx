import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export function UserProfileAvatar({
  name,
  email,
  url,
  className,
}: {
  name: string | null;
  email: string | null;
  url: string | null;
  className?: string;
}) {
  const words = name?.trim().split(/\s+/).filter(Boolean) ?? [];
  const initials = words.length > 1
    ? `${words[0]?.[0] ?? ""}${words[words.length - 1]?.[0] ?? ""}`
    : (words[0]?.slice(0, 2) || email?.slice(0, 2) || "?");
  return (
    <Avatar className={cn("size-10 border border-border", className)}>
      {url ? <AvatarImage src={url} alt={`Foto de ${name || email || "usuário"}`} className="object-cover" /> : null}
      <AvatarFallback className="font-semibold text-muted-foreground" aria-label={`Perfil de ${name || email || "usuário"}`}>
        {initials.toLocaleUpperCase("pt-BR")}
      </AvatarFallback>
    </Avatar>
  );
}