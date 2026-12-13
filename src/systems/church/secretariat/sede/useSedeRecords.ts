import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { SedeArea } from "./sedeRules";

export const SEDE_BUCKET = "church-sede-files";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type SedeData = Record<string, any>;
export interface SedeRecord { id: string; kind: string; data: SedeData; created_at: string }
export interface SedeStore {
  contractId: string; area: SedeArea; records: SedeRecord[]; loading: boolean; error: string | null;
  reload: () => Promise<void>;
  save: (kind: string, data: SedeData, id?: string) => Promise<string | null>;
  remove: (id: string) => Promise<string | null>;
}

/** Registros de uma área da Sede; uma falha de leitura vira erro com nova tentativa, nunca lista vazia. */
export function useSedeRecords(contractId: string, area: SedeArea): SedeStore {
  const [state, setState] = useState<{ records: SedeRecord[]; loading: boolean; error: string | null }>({ records: [], loading: true, error: null });
  const reload = useCallback(async () => {
    const all: SedeRecord[] = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await supabase.from("church_sede_records").select("id,kind,data,created_at").eq("contract_id", contractId).eq("area", area).order("created_at").order("id").range(offset, offset + 499);
      if (error) { setState((s) => ({ ...s, loading: false, error: error.message })); return; }
      all.push(...((data ?? []) as unknown as SedeRecord[]));
      if ((data?.length ?? 0) < 500) break;
    }
    setState({ records: all, loading: false, error: null });
  }, [contractId, area]);
  useEffect(() => {
    void reload();
    const onChange = (p: { new: unknown }) => { if ((p.new as { area?: string })?.area === area) void reload(); };
    const channel = supabase.channel(`sede-${area}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "church_sede_records", filter: `contract_id=eq.${contractId}` }, onChange)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "church_sede_records", filter: `contract_id=eq.${contractId}` }, onChange)
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [contractId, area, reload]);
  const save = useCallback(async (kind: string, data: SedeData, id?: string) => {
    const { error } = id
      ? await supabase.from("church_sede_records").update({ data: data as never }).eq("id", id).eq("contract_id", contractId)
      : await supabase.from("church_sede_records").insert({ contract_id: contractId, area, kind, data: data as never });
    await reload();
    return error?.message ?? null;
  }, [contractId, area, reload]);
  const remove = useCallback(async (id: string) => {
    const { error } = await supabase.from("church_sede_records").delete().eq("id", id).eq("contract_id", contractId);
    await reload();
    return error?.message ?? null;
  }, [contractId, reload]);
  return { contractId, area, ...state, reload, save, remove };
}

export async function sedeFileUrl(path: string | undefined | null): Promise<string | null> {
  if (!path) return null;
  const { data } = await supabase.storage.from(SEDE_BUCKET).createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

/** Abre um documento para impressão e só imprime depois que as imagens carregarem. */
export function printSedeHtml(html: string) {
  const win = window.open("", "_blank", "width=1100,height=800");
  if (!win) return false;
  win.document.open(); win.document.write(html); win.document.close();
  const imgs = Array.from(win.document.images);
  const go = () => { win.focus(); win.print(); };
  if (imgs.length === 0) { setTimeout(go, 200); return true; }
  let left = imgs.length; const done = () => { if (--left === 0) setTimeout(go, 100); };
  imgs.forEach((i) => { if (i.complete) done(); else { i.onload = done; i.onerror = done; } });
  return true;
}
