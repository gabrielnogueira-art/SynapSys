/**
 * Camada relacional de pessoas da Secretaria (public.church_secretariat_members).
 * Uma linha por pessoa, isolada por contract_id com RLS, gravada em lotes para
 * suportar bases grandes (dezenas de milhares de registros) sem estourar payload.
 */
import { supabase } from "@/integrations/supabase/client";
import type { FullSecretariatMember } from "./secretariatTypes";
import { memberToRow } from "./secretariatMemberRows";

const TABLE = "church_secretariat_members";
const PAGE_SIZE = 1000;
const UPSERT_CHUNK = 400;
const DELETE_CHUNK = 150;
const PARALLEL_PAGES = 4;

export type SaveProgress = { done: number; total: number };

// A tabela pode ainda não constar nos tipos gerados; acesso tipado de forma local.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = () => (supabase as any).from(TABLE);

export { diffMembers, memberToRow, toSqlDateOrNull } from "./secretariatMemberRows";

async function runPaged<T>(
  contractId: string,
  columns: string
): Promise<{ rows: T[]; error: string | null }> {
  const head = await table().select("id", { count: "exact", head: true }).eq("contract_id", contractId);
  if (head.error) return { rows: [], error: head.error.message };
  const total: number = head.count ?? 0;
  if (total === 0) return { rows: [], error: null };
  const pages = Math.ceil(total / PAGE_SIZE);
  const out: T[][] = new Array(pages);
  for (let start = 0; start < pages; start += PARALLEL_PAGES) {
    const batch = [];
    for (let p = start; p < Math.min(pages, start + PARALLEL_PAGES); p++) {
      batch.push(
        table()
          .select(columns)
          .eq("contract_id", contractId)
          .order("id", { ascending: true })
          .range(p * PAGE_SIZE, p * PAGE_SIZE + PAGE_SIZE - 1)
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .then((res: any) => {
            if (res.error) throw new Error(res.error.message);
            out[p] = (res.data ?? []) as T[];
          })
      );
    }
    try {
      await Promise.all(batch);
    } catch (e) {
      return { rows: [], error: e instanceof Error ? e.message : "Falha ao carregar pessoas." };
    }
  }
  return { rows: out.flat(), error: null };
}

export async function fetchAllSecretariatMembers(
  contractId: string
): Promise<{ members: FullSecretariatMember[]; error: string | null }> {
  const { rows, error } = await runPaged<{ id: string; payload: FullSecretariatMember }>(
    contractId,
    "id,payload"
  );
  if (error) return { members: [], error };
  const members = rows
    .filter((r) => r.payload && typeof r.payload === "object")
    .map((r) => ({ ...r.payload, id: r.id }));
  return { members, error: null };
}

export interface SecretariatMemberLite {
  id: string;
  matricula?: number;
  name: string;
  role: string;
  congregation: string;
  status: string;
  phone: string;
  gender?: "M" | "F";
  birthDate?: string;
  cpf?: string;
  email?: string;
  profession?: string;
}

/** Diretório leve (sem a ficha completa) para consultas de outros módulos, como a Tesouraria. */
export async function fetchSecretariatMemberDirectory(
  contractId: string
): Promise<SecretariatMemberLite[]> {
  const { rows, error } = await runPaged<{
    id: string;
    matricula: number | null;
    name: string;
    role: string;
    congregation: string;
    status: string;
    phone: string | null;
    gender: string | null;
    birth_date: string | null;
    cpf: string | null;
    email: string | null;
    profession: string | null;
  }>(contractId, "id,matricula,name,role,congregation,status,phone,gender,birth_date,cpf,email,profession");
  if (error) return [];
  return rows.map((r) => ({
    id: r.id,
    matricula: r.matricula ?? undefined,
    name: r.name,
    role: r.role,
    congregation: r.congregation,
    status: r.status,
    phone: r.phone ?? "",
    gender: r.gender === "M" || r.gender === "F" ? r.gender : undefined,
    birthDate: r.birth_date ?? undefined,
    cpf: r.cpf ?? undefined,
    email: r.email ?? undefined,
    profession: r.profession ?? undefined,
  }));
}

/**
 * Resolve a lista de pessoas para módulos consumidores: usa o que estiver no
 * registro legado do módulo e, se vazio, consulta a camada relacional.
 */
export async function resolveMemberDirectory<T>(
  contractId: string,
  legacyModuleData: unknown
): Promise<T[]> {
  const legacy = Array.isArray(legacyModuleData)
    ? legacyModuleData
    : legacyModuleData &&
      typeof legacyModuleData === "object" &&
      Array.isArray((legacyModuleData as { members?: unknown[] }).members)
    ? (legacyModuleData as { members: unknown[] }).members
    : [];
  if (legacy.length > 0) return legacy as T[];
  const cached = directoryCache.get(contractId);
  if (cached && Date.now() - cached.at < DIRECTORY_TTL_MS) return cached.data as unknown as T[];
  const data = await fetchSecretariatMemberDirectory(contractId);
  directoryCache.set(contractId, { at: Date.now(), data });
  return data as unknown as T[];
}

const DIRECTORY_TTL_MS = 120_000;
const directoryCache = new Map<string, { at: number; data: SecretariatMemberLite[] }>();

export function invalidateMemberDirectoryCache(contractId: string) {
  directoryCache.delete(contractId);
}

export async function upsertSecretariatMembers(
  contractId: string,
  members: FullSecretariatMember[],
  onProgress?: (p: SaveProgress) => void
): Promise<string | null> {
  const total = members.length;
  invalidateMemberDirectoryCache(contractId);
  for (let i = 0; i < total; i += UPSERT_CHUNK) {
    const chunk = members.slice(i, i + UPSERT_CHUNK).map((m) => memberToRow(contractId, m));
    const { error } = await table().upsert(chunk, { onConflict: "contract_id,id" });
    if (error) return error.message as string;
    onProgress?.({ done: Math.min(total, i + UPSERT_CHUNK), total });
  }
  return null;
}

export async function deleteSecretariatMembers(contractId: string, ids: string[]): Promise<string | null> {
  invalidateMemberDirectoryCache(contractId);
  for (let i = 0; i < ids.length; i += DELETE_CHUNK) {
    const { error } = await table()
      .delete()
      .eq("contract_id", contractId)
      .in("id", ids.slice(i, i + DELETE_CHUNK));
    if (error) return error.message as string;
  }
  return null;
}
