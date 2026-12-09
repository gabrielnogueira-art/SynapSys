/** Funções puras de mapeamento/diferença de pessoas (sem acesso a rede), testáveis isoladamente. */
import type { FullSecretariatMember } from "./secretariatTypes";

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function toSqlDateOrNull(value?: string | null): string | null {
  if (!value) return null;
  const m = ISO_DATE.exec(value.trim().slice(0, 10));
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 1800 || y > 2200 || mo < 1 || mo > 12 || d < 1) return null;
  const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  if (d > last) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

const txt = (v: unknown): string | null => {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s ? s : null;
};

export function memberToRow(contractId: string, m: FullSecretariatMember) {
  const matricula =
    typeof m.matricula === "number" && Number.isFinite(m.matricula) ? Math.trunc(m.matricula) : null;
  return {
    id: m.id,
    contract_id: contractId,
    matricula,
    person_category: m.personCategory === "outro" ? "outro" : "membro",
    name: txt(m.name) ?? "(sem nome)",
    role: txt(m.role) ?? "MEMBRO",
    congregation: txt(m.congregation) ?? "IGREJA/SEDE",
    status: txt(m.status) ?? "Ativo",
    gender: txt(m.gender),
    birth_date: toSqlDateOrNull(m.birthDate),
    cpf: txt(m.cpf),
    phone: txt(m.phone),
    email: txt(m.email),
    profession: txt(m.profession),
    marital_status: txt(m.maritalStatus),
    city: txt(m.city),
    state: txt(m.state),
    payload: m,
    updated_at: new Date().toISOString(),
  };
}

/** Diferença por identidade de referência entre o que está gravado e o próximo estado. */
export function diffMembers(
  persisted: Map<string, FullSecretariatMember>,
  next: FullSecretariatMember[]
): { upserts: FullSecretariatMember[]; deletes: string[] } {
  const upserts: FullSecretariatMember[] = [];
  const seen = new Set<string>();
  for (const m of next) {
    if (!m?.id || seen.has(m.id)) continue;
    seen.add(m.id);
    if (persisted.get(m.id) !== m) upserts.push(m);
  }
  const deletes: string[] = [];
  persisted.forEach((_v, id) => {
    if (!seen.has(id)) deletes.push(id);
  });
  return { upserts, deletes };
}

