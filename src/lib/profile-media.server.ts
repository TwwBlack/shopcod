import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { profileImagePath } from "@/lib/profile-image";

/** Call only after verifying the owner or the platform administrator. */
export async function signProfilePhoto(
  client: Pick<SupabaseClient<Database>, "storage">,
  storedUrl: string | null,
  userId: string,
) {
  const path = profileImagePath(storedUrl, userId);
  if (!path) return null;
  const { data, error } = await client.storage.from("shopcod-media").createSignedUrl(path, 300);
  if (error || !data) return null;
  const signedUrl = new URL(data.signedUrl);
  // Server storage may use a sandbox-only host; media must use the browser host.
  const browserHost = new URL(import.meta.env['VITE_SUPABASE_URL']);
  signedUrl.protocol = browserHost.protocol;
  signedUrl.host = browserHost.host;
  return signedUrl.toString();
}