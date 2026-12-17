/** Busca e ordenação de pessoas (funções puras, usadas na ficha e na aba Localizar). */

export interface SearchableMember {
  id: string;
  matricula?: number;
  name: string;
  role?: string;
  congregation?: string;
  status?: string;
  cpf?: string;
  phone?: string;
  email?: string;
}

export type MemberSortKey = "matricula" | "name" | "role" | "congregation" | "status";
export type SortDirection = "asc" | "desc";

export function foldSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const digitsOf = (v?: string | number | null) => String(v ?? "").replace(/\D/g, "");

/** Matrícula digitada como "1032", "#1032" ou " 1032 " ; qualquer outra coisa não é matrícula. */
export function parseMatriculaQuery(raw: string): number | null {
  const cleaned = raw.replace(/[#\s]/g, "");
  if (!/^\d{1,7}$/.test(cleaned)) return null;
  const n = parseInt(cleaned, 10);
  return n > 0 ? n : null;
}

export function memberMatchesQuery(m: SearchableMember, rawQuery: string): boolean {
  const q = foldSearchText(rawQuery.replace(/^#/, ""));
  if (!q) return true;
  const qDigits = digitsOf(q);
  const onlyDigits = qDigits.length > 0 && /^[\d.\-()\s/]+$/.test(q);
  if (onlyDigits) {
    if (String(m.matricula ?? "").startsWith(qDigits)) return true;
    if (qDigits.length >= 3 && digitsOf(m.cpf).includes(qDigits)) return true;
    if (qDigits.length >= 4 && digitsOf(m.phone).includes(qDigits)) return true;
    return false;
  }
  const hay = foldSearchText(`${m.name} ${m.role ?? ""} ${m.congregation ?? ""} ${m.email ?? ""}`);
  return q.split(" ").every((term) => hay.includes(term));
}

/**
 * Matrícula é única por pessoa: quando a busca é exatamente uma matrícula
 * existente, ela já identifica a pessoa — sem etapa de confirmar o nome.
 */
export function findMemberByMatricula<T extends SearchableMember>(
  members: T[],
  rawQuery: string
): T | null {
  const matricula = parseMatriculaQuery(rawQuery);
  if (matricula === null) return null;
  return members.find((m) => m.matricula === matricula) ?? null;
}

/** Matrícula exata vem primeiro; depois, quem casa com a busca. */
export function findMembers<T extends SearchableMember>(members: T[], rawQuery: string): T[] {
  const matricula = parseMatriculaQuery(rawQuery);
  if (matricula !== null) {
    const exact = members.filter((m) => m.matricula === matricula);
    if (exact.length > 0) return exact;
  }
  return members.filter((m) => memberMatchesQuery(m, rawQuery));
}

export function sortMembers<T extends SearchableMember>(members: T[], key: MemberSortKey, dir: SortDirection): T[] {
  const sign = dir === "asc" ? 1 : -1;
  const collator = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });
  return [...members].sort((a, b) => {
    let cmp: number;
    if (key === "matricula") cmp = (a.matricula ?? Number.MAX_SAFE_INTEGER) - (b.matricula ?? Number.MAX_SAFE_INTEGER);
    else cmp = collator.compare(String(a[key] ?? ""), String(b[key] ?? ""));
    if (cmp !== 0) return cmp * sign;
    return collator.compare(a.name, b.name);
  });
}
