import { useEffect, useState } from "react";
import { User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const MEMBER_PHOTO_BUCKET = "church-member-photos";
const TTL_SECONDS = 3600;
const cache = new Map<string, { url: string; expiresAt: number }>();
const pending = new Map<string, Promise<string | null>>();

/** As fotos ficam em área privada: a tela pede um link temporário só quando vai exibir. */
export async function resolveMemberPhotoUrl(path: string): Promise<string | null> {
  const hit = cache.get(path);
  if (hit && hit.expiresAt > Date.now()) return hit.url;
  const running = pending.get(path);
  if (running) return running;
  const job = supabase.storage
    .from(MEMBER_PHOTO_BUCKET)
    .createSignedUrl(path, TTL_SECONDS)
    .then(({ data, error }) => {
      pending.delete(path);
      if (error || !data?.signedUrl) return null;
      cache.set(path, { url: data.signedUrl, expiresAt: Date.now() + (TTL_SECONDS - 300) * 1000 });
      return data.signedUrl;
    });
  pending.set(path, job);
  return job;
}

export function forgetMemberPhoto(path: string) {
  cache.delete(path);
}

export function MemberPhoto({
  path,
  name,
  className = "h-10 w-10",
}: {
  path?: string | null;
  name: string;
  className?: string;
}) {
  const [url, setUrl] = useState<string | null>(() => (path ? cache.get(path)?.url ?? null : null));

  useEffect(() => {
    let alive = true;
    if (!path) {
      setUrl(null);
      return;
    }
    void resolveMemberPhotoUrl(path).then((u) => {
      if (alive) setUrl(u);
    });
    return () => {
      alive = false;
    };
  }, [path]);

  return (
    <div className={`${className} shrink-0 overflow-hidden rounded-md border border-border bg-muted flex items-center justify-center`}>
      {url ? (
        <img src={url} alt={`Foto de ${name}`} loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <User className="h-1/2 w-1/2 text-muted-foreground" aria-label="Sem foto" />
      )}
    </div>
  );
}
