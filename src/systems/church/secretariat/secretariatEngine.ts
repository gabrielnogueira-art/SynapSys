import type {
  AuxCatalogItem,
  FullChurchUnit,
  FullSecretariatMember,
  IssuedDocumentRecord,
  MemberOccurrenceRecord,
  PersonTransferItem,
  ScheduledOccurrenceItem,
  SecretariatFullStoreData,
  SecretariatReportNumber,
} from "./secretariatTypes";
import { SECRETARIAT_REPORT_TITLES } from "./secretariatTypes";
import { CREDENCIAL_BACK_BG, CREDENCIAL_FRONT_BG } from "./credencialModelAssets";

export interface SecretariatReportFilters {
  congregation?: string;
  status?: string;
  role?: string;
  gender?: string;
  maritalStatus?: string;
  profession?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  month?: string;
  year?: string;
  dateFrom?: string;
  dateTo?: string;
  matriculaStart?: string;
  matriculaEnd?: string;
  ageStart?: string;
  ageEnd?: string;
  search?: string;
  peopleTemplate?: string;
  occurrenceName?: string;
}

export interface SecretariatReportTableResult {
  reportNumber: SecretariatReportNumber;
  title: string;
  subtitle: string;
  columns: string[];
  rows: string[][];
  summary: Array<{ label: string; value: string }>;
  chartData?: Array<{ name: string; value: number; secondary?: number }>;
  labelsData?: Array<{
    name: string;
    matricula?: number;
    address: string;
    neighborhoodCity: string;
    cep: string;
    congregation: string;
  }>;
}

export function escapeHtmlSec(input: string | number | undefined | null): string {
  return String(input ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Neutraliza injeção de fórmulas em CSV/XLS (OWASP CSV Injection).
 */
export function sanitizeCsvCell(value: unknown): string {
  let str = String(value ?? "").replace(/\r?\n/g, " ").trim();
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(";") || str.includes('"') || str.includes(",")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvDocument(columns: string[], rows: string[][]): string {
  const header = columns.map(sanitizeCsvCell).join(";");
  const body = rows.map((r) => r.map(sanitizeCsvCell).join(";")).join("\n");
  return `\uFEFF${header}\n${body}`;
}

export function formatIsoDateBr(iso?: string): string {
  if (!iso) return "-";
  const core = iso.slice(0, 10);
  const m = core.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function computeAgeYears(birthDate?: string, refDate = new Date()): number | null {
  if (!birthDate) return null;
  const m = birthDate.slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const yr = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const dy = Number(m[3]);
  let age = refDate.getFullYear() - yr;
  if (refDate.getMonth() < mo || (refDate.getMonth() === mo && refDate.getDate() < dy)) {
    age--;
  }
  return age >= 0 && age <= 150 ? age : null;
}

/**
 * Mescla dois cadastros duplicados (Manutenção de Pessoas):
 * preserva `keepId`, absorve campos vazios, familiares, históricos, reuniões e anexos de `removeId`,
 * e remove `removeId` da lista.
 */
export function mergeDuplicateMembers(
  members: FullSecretariatMember[],
  keepId: string,
  removeId: string
): { members: FullSecretariatMember[]; mergedMember: FullSecretariatMember | null } {
  if (keepId === removeId) return { members, mergedMember: null };
  const keeper = members.find((m) => m.id === keepId);
  const dup = members.find((m) => m.id === removeId);
  if (!keeper || !dup) return { members, mergedMember: null };

  const pick = <T,>(a: T | undefined, b: T | undefined): T | undefined =>
    a !== undefined && a !== "" ? a : b;

  const dedupeById = <T extends { id: string }>(a?: T[], b?: T[]): T[] => {
    const map = new Map<string, T>();
    (a ?? []).forEach((x) => map.set(x.id, x));
    (b ?? []).forEach((x) => {
      if (!map.has(x.id)) map.set(x.id, x);
    });
    return [...map.values()];
  };

  const merged: FullSecretariatMember = {
    ...dup,
    ...keeper,
    id: keeper.id,
    matricula: keeper.matricula ?? dup.matricula,
    name: keeper.name || dup.name,
    phone: pick(keeper.phone, dup.phone) || "",
    email: pick(keeper.email, dup.email),
    cpf: pick(keeper.cpf, dup.cpf),
    rg: pick(keeper.rg, dup.rg),
    birthDate: pick(keeper.birthDate, dup.birthDate),
    gender: pick(keeper.gender, dup.gender),
    maritalStatus: pick(keeper.maritalStatus, dup.maritalStatus),
    profession: pick(keeper.profession, dup.profession),
    address: pick(keeper.address, dup.address),
    neighborhood: pick(keeper.neighborhood, dup.neighborhood),
    city: pick(keeper.city, dup.city),
    state: pick(keeper.state, dup.state),
    cep: pick(keeper.cep, dup.cep),
    spouseName: pick(keeper.spouseName, dup.spouseName),
    marriageDate: pick(keeper.marriageDate, dup.marriageDate),
    baptismDate: pick(keeper.baptismDate, dup.baptismDate),
    fatherName: pick(keeper.fatherName, dup.fatherName),
    motherName: pick(keeper.motherName, dup.motherName),
    educationLevel: pick(keeper.educationLevel, dup.educationLevel),
    familyLinks: dedupeById(keeper.familyLinks, dup.familyLinks),
    occurrences: dedupeById(keeper.occurrences, dup.occurrences),
    meetingsEvents: dedupeById(keeper.meetingsEvents, dup.meetingsEvents),
    attachments: dedupeById(keeper.attachments, dup.attachments),
    functions: [...new Set([...(keeper.functions ?? []), ...(dup.functions ?? [])])],
    groups: [...new Set([...(keeper.groups ?? []), ...(dup.groups ?? [])])],
    notes: [keeper.notes, dup.notes, `Cadastro mesclado com #${dup.matricula ?? dup.id} (${dup.name})`]
      .filter(Boolean)
      .join(" | "),
    updatedAt: new Date().toISOString(),
  };

  return {
    members: members
      .filter((m) => m.id !== removeId)
      .map((m) => (m.id === keepId ? merged : m)),
    mergedMember: merged,
  };
}

/**
 * Confirma um agendamento de ocorrência:
 * - Registra no histórico de ocorrências do membro
 * - Se `occurrenceType === "Saída"`, altera status para "Inativo"
 * - Se `occurrenceType === "Entrada"`, altera status para "Ativo"
 * - Se o item no catálogo `ocorrencias` tiver `promoteToRole`, atualiza o `role` (cargo) do membro!
 */
export function applyOccurrenceConfirmation(
  members: FullSecretariatMember[],
  scheduled: ScheduledOccurrenceItem[],
  scheduleId: string,
  ocorrenciasCatalog: AuxCatalogItem[],
  confirmedBy: string
): {
  members: FullSecretariatMember[];
  scheduledOccurrences: ScheduledOccurrenceItem[];
  updatedMember: FullSecretariatMember | null;
} {
  const target = scheduled.find((s) => s.id === scheduleId);
  if (!target || target.status !== "pendente") {
    return { members, scheduledOccurrences: scheduled, updatedMember: null };
  }

  const catalogMatch = ocorrenciasCatalog.find(
    (c) =>
      c.name.trim().toLowerCase() === target.occurrenceName.trim().toLowerCase() ||
      (target.occurrenceCode && c.code === target.occurrenceCode)
  );

  const nowIso = new Date().toISOString();
  let updatedMember: FullSecretariatMember | null = null;

  const nextMembers = members.map((m) => {
    const match =
      (target.memberId && m.id === target.memberId) ||
      (target.matricula && m.matricula === target.matricula);
    if (!match) return m;

    const record: MemberOccurrenceRecord = {
      id: `occ-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: target.date,
      occurrenceCode: target.occurrenceCode ?? catalogMatch?.code,
      occurrenceName: target.occurrenceName,
      occurrenceType: target.occurrenceType,
      locality: target.locality,
      notes: target.notes,
      createdBy: confirmedBy,
    };

    const nextStatus =
      target.occurrenceType === "Saída"
        ? "Inativo"
        : target.occurrenceType === "Entrada"
        ? "Ativo"
        : m.status;

    const nextRole = catalogMatch?.promoteToRole ? catalogMatch.promoteToRole : m.role;
    const isBaptism = target.occurrenceName.toLowerCase().includes("batismo nas");

    updatedMember = {
      ...m,
      status: nextStatus,
      role: nextRole,
      personCategory: nextRole === "MEMBRO" || m.personCategory === "membro" ? "membro" : m.personCategory,
      baptismDate: isBaptism && !m.baptismDate ? target.date : m.baptismDate,
      occurrences: [record, ...(m.occurrences ?? [])],
      updatedAt: nowIso,
    };
    return updatedMember;
  });

  const nextScheduled = scheduled.map((s) =>
    s.id === scheduleId
      ? { ...s, status: "confirmado" as const, confirmedAt: nowIso, confirmedBy }
      : s
  );

  return { members: nextMembers, scheduledOccurrences: nextScheduled, updatedMember };
}

/**
 * Conclui recebimento (individual ou em lote) de transferências de pessoas entre congregações.
 */
export function applyReceiveTransfers(
  members: FullSecretariatMember[],
  transfers: PersonTransferItem[],
  transferIds: string[],
  params: { receivedDate: string; receivedOccurrence: string; receivedBy: string }
): {
  members: FullSecretariatMember[];
  transfers: PersonTransferItem[];
  receivedCount: number;
} {
  const idSet = new Set(transferIds);
  const matching = transfers.filter((t) => idSet.has(t.id) && t.status === "pendente_recebimento");
  if (matching.length === 0) return { members, transfers, receivedCount: 0 };

  const transferByMemberId = new Map<string, PersonTransferItem>();
  matching.forEach((t) => transferByMemberId.set(t.memberId, t));
  const nowIso = new Date().toISOString();

  const nextMembers = members.map((m) => {
    const tr = transferByMemberId.get(m.id);
    if (!tr) return m;
    const occ: MemberOccurrenceRecord = {
      id: `occ-tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: params.receivedDate,
      occurrenceName: params.receivedOccurrence,
      occurrenceType: "Entrada",
      locality: tr.destinationCongregation,
      notes: `Recebido de ${tr.originCongregation}${tr.notes ? ` — ${tr.notes}` : ""}`,
      createdBy: params.receivedBy,
    };
    return {
      ...m,
      congregation: tr.destinationCongregation,
      status: "Ativo",
      occurrences: [occ, ...(m.occurrences ?? [])],
      updatedAt: nowIso,
    };
  });

  const nextTransfers = transfers.map((t) =>
    idSet.has(t.id) && t.status === "pendente_recebimento"
      ? {
          ...t,
          status: "recebido" as const,
          receivedDate: params.receivedDate,
          receivedOccurrence: params.receivedOccurrence,
          receivedBy: params.receivedBy,
        }
      : t
  );

  return { members: nextMembers, transfers: nextTransfers, receivedCount: matching.length };
}

export function filterMembersForReport(
  members: FullSecretariatMember[],
  filters: SecretariatReportFilters
): FullSecretariatMember[] {
  const q = (filters.search || "").trim().toLowerCase();
  const matStart = filters.matriculaStart ? Number(filters.matriculaStart) : null;
  const matEnd = filters.matriculaEnd ? Number(filters.matriculaEnd) : null;
  const ageStart = filters.ageStart ? Number(filters.ageStart) : null;
  const ageEnd = filters.ageEnd ? Number(filters.ageEnd) : null;

  return members.filter((m) => {
    if (filters.congregation && filters.congregation !== "TODAS" && m.congregation !== filters.congregation) {
      return false;
    }
    if (filters.status && filters.status !== "TODOS") {
      if (filters.status === "Ativos" && m.status !== "Ativo") return false;
      if (filters.status === "Inativos" && m.status === "Ativo") return false;
      if (filters.status !== "Ativos" && filters.status !== "Inativos" && m.status !== filters.status) return false;
    }
    if (filters.role && filters.role !== "TODOS" && m.role !== filters.role) return false;
    if (filters.gender && filters.gender !== "TODOS" && m.gender !== filters.gender) return false;
    if (filters.maritalStatus && filters.maritalStatus !== "TODOS" && m.maritalStatus !== filters.maritalStatus) {
      return false;
    }
    if (filters.profession && filters.profession !== "TODOS" && m.profession !== filters.profession) {
      return false;
    }
    if (filters.neighborhood && filters.neighborhood !== "TODOS" && m.neighborhood !== filters.neighborhood) {
      return false;
    }
    if (filters.city && filters.city !== "TODOS" && m.city !== filters.city) return false;
    if (filters.state && filters.state !== "TODOS" && m.state !== filters.state) return false;
    if (matStart !== null && Number.isFinite(matStart) && (m.matricula ?? 0) < matStart) return false;
    if (matEnd !== null && Number.isFinite(matEnd) && (m.matricula ?? 0) > matEnd) return false;
    if (ageStart !== null || ageEnd !== null) {
      const age = computeAgeYears(m.birthDate);
      if (age === null) return false;
      if (ageStart !== null && Number.isFinite(ageStart) && age < ageStart) return false;
      if (ageEnd !== null && Number.isFinite(ageEnd) && age > ageEnd) return false;
    }
    if (q) {
      const hay = `${m.matricula ?? ""} ${m.name} ${m.congregation} ${m.role} ${m.cpf ?? ""} ${m.phone ?? ""} ${m.neighborhood ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export const PEOPLE_REPORT_TEMPLATES = [
  "Lista com endereços",
  "Lista sem endereços (R2)",
  "Lista de telefones",
  "Lista de aniversariantes",
  "Lista para protocolo",
  "Lista de protocolo para cartório",
  "Protocolo para recebimento",
  "Lista geral simplificada",
  "Lista de e-mails",
  "Qtde de Pessoas x Igreja (R1)",
  "Ficha Cadastral Resumida",
  "Lista de Casais",
  "Ficha Cadastral em Branco",
  "Lista Pessoas por Bairro",
  "Lista Pessoas por Profissão",
  "Lista Pessoas por Profissão - Igreja",
  "Lista Pessoas com telefone e e-mail",
  "Lista Pessoas por Adotante (R3)",
] as const;

export function computeSecretariatReport(
  reportNumber: SecretariatReportNumber,
  store: SecretariatFullStoreData,
  units: FullChurchUnit[],
  filters: SecretariatReportFilters = {}
): SecretariatReportTableResult {
  const meta = SECRETARIAT_REPORT_TITLES[reportNumber];
  const filteredMembers = filterMembersForReport(store.members, filters);
  const now = new Date();
  const currentMonth = String(now.getMonth() + 1).padStart(2, "0");
  const currentDay = String(now.getDate()).padStart(2, "0");

  switch (reportNumber) {
    case 1: {
      const filteredUnits = units.filter((u) => {
        if (filters.status && filters.status !== "TODOS" && u.status !== filters.status) return false;
        if (filters.state && filters.state !== "TODOS" && u.state !== filters.state) return false;
        if (filters.search) {
          const q = filters.search.toLowerCase();
          if (!`${u.code} ${u.name} ${u.sectorRegional ?? ""} ${u.city}`.toLowerCase().includes(q)) return false;
        }
        return true;
      });
      const countByChurch = new Map<string, number>();
      store.members.forEach((m) => {
        countByChurch.set(m.congregation, (countByChurch.get(m.congregation) ?? 0) + 1);
      });
      return {
        reportNumber,
        title: meta.menuLabel,
        subtitle: "Relação cadastral das igrejas, congregações e subcongregações vinculadas",
        columns: ["Código", "Igreja / Congregação", "Setor / Regional", "Hierarquia", "Cidade/UF", "Situação", "Membros"],
        rows: filteredUnits.map((u) => [
          u.code,
          u.name,
          u.sectorRegional || "NÃO DECLARADO",
          u.hierarchy,
          `${u.city || "-"}${u.state ? `/${u.state}` : ""}`,
          u.status,
          String(countByChurch.get(u.name) ?? 0),
        ]),
        summary: [
          { label: "Total listadas", value: String(filteredUnits.length) },
          { label: "Ativas", value: String(filteredUnits.filter((u) => u.status === "Ativa").length) },
          { label: "Inativas", value: String(filteredUnits.filter((u) => u.status !== "Ativa").length) },
        ],
      };
    }

    case 2: {
      const allCultos = [
        ...store.cultos,
        ...units.flatMap((u) =>
          (u.serviceSchedules ?? []).map((s) => ({ ...s, churchName: s.churchName || u.name }))
        ),
      ].filter((c) => !filters.congregation || filters.congregation === "TODAS" || c.churchName === filters.congregation);
      return {
        reportNumber,
        title: meta.menuLabel,
        subtitle: "Horários e agendamentos de cultos cadastrados por igreja",
        columns: ["Igreja", "Dia da Semana", "Horário", "Descrição do Culto", "Notificar App"],
        rows: allCultos.map((c) => [c.churchName, c.dayOfWeek, c.time, c.description, c.notifyApp ? "Sim" : "Não"]),
        summary: [{ label: "Total de horários", value: String(allCultos.length) }],
      };
    }

    case 3: {
      const evs = store.events.filter((e) => {
        if (filters.dateFrom && e.date < filters.dateFrom) return false;
        if (filters.dateTo && e.date > filters.dateTo) return false;
        return true;
      });
      return {
        reportNumber,
        title: meta.menuLabel,
        subtitle: "Compromissos da Agenda Pastoral por período",
        columns: ["Data", "Horário", "Tipo", "Evento / Compromisso", "Local / Igreja", "Observações"],
        rows: evs
          .sort((a, b) => a.date.localeCompare(b.date))
          .map((e) => [
            formatIsoDateBr(e.date),
            e.time || "-",
            e.agendaType || "Geral",
            e.title,
            e.location || e.congregation || "-",
            e.notes || "-",
          ]),
        summary: [{ label: "Compromissos no período", value: String(evs.length) }],
      };
    }

    case 4:
    case 5: {
      const targetMonth = filters.month || currentMonth;
      const list = filteredMembers
        .filter((m) => {
          if (!m.birthDate) return false;
          const mm = m.birthDate.slice(5, 7);
          const dd = m.birthDate.slice(8, 10);
          if (reportNumber === 5) return mm === currentMonth && dd === currentDay;
          return targetMonth === "TODOS" ? true : mm === targetMonth;
        })
        .sort((a, b) => (a.birthDate || "").slice(5, 10).localeCompare((b.birthDate || "").slice(5, 10)));
      return {
        reportNumber,
        title: meta.menuLabel,
        subtitle:
          reportNumber === 5
            ? `Aniversariantes do dia ${currentDay}/${currentMonth}`
            : `Aniversariantes filtrados (Mês: ${targetMonth})`,
        columns: ["Dia/Mês", "Matrícula", "Nome", "Cargo", "Igreja", "Telefone", "Idade"],
        rows: list.map((m) => [
          `${(m.birthDate || "").slice(8, 10)}/${(m.birthDate || "").slice(5, 7)}`,
          String(m.matricula ?? "-"),
          m.name,
          m.role,
          m.congregation,
          m.phone || "-",
          String(computeAgeYears(m.birthDate) ?? "-"),
        ]),
        summary: [{ label: "Aniversariantes", value: String(list.length) }],
      };
    }

    case 6: {
      const targetMonth = filters.month || currentMonth;
      const list = filteredMembers
        .filter((m) => {
          if (!m.marriageDate) return false;
          return targetMonth === "TODOS" ? true : m.marriageDate.slice(5, 7) === targetMonth;
        })
        .sort((a, b) => (a.marriageDate || "").slice(5, 10).localeCompare((b.marriageDate || "").slice(5, 10)));
      return {
        reportNumber,
        title: meta.menuLabel,
        subtitle: `Aniversariantes de casamento (Mês: ${targetMonth})`,
        columns: ["Data Casamento", "Matrícula", "Nome", "Cônjuge", "Igreja", "Telefone"],
        rows: list.map((m) => [
          formatIsoDateBr(m.marriageDate),
          String(m.matricula ?? "-"),
          m.name,
          m.spouseName || "-",
          m.congregation,
          m.phone || "-",
        ]),
        summary: [{ label: "Casais aniversariantes", value: String(list.length) }],
      };
    }

    case 7: {
      const tpl = filters.peopleTemplate || "Lista com endereços";
      if (tpl === "Qtde de Pessoas x Igreja (R1)") {
        const counts = new Map<string, { total: number; ativos: number; obreiros: number }>();
        filteredMembers.forEach((m) => {
          const cur = counts.get(m.congregation) ?? { total: 0, ativos: 0, obreiros: 0 };
          cur.total++;
          if (m.status === "Ativo") cur.ativos++;
          if (m.role && m.role.toUpperCase() !== "MEMBRO" && m.role.toUpperCase() !== "CONGREGADO") cur.obreiros++;
          counts.set(m.congregation, cur);
        });
        const sorted = [...counts.entries()].sort((a, b) => b[1].total - a[1].total);
        return {
          reportNumber,
          title: `${meta.menuLabel} — ${tpl}`,
          subtitle: "Quantitativo consolidado por igreja / congregação",
          columns: ["Igreja / Congregação", "Total Cadastros", "Ativos", "Obreiros"],
          rows: sorted.map(([church, c]) => [church, String(c.total), String(c.ativos), String(c.obreiros)]),
          summary: [
            { label: "Igrejas com cadastros", value: String(sorted.length) },
            { label: "Total de pessoas", value: String(filteredMembers.length) },
          ],
        };
      }
      if (tpl === "Ficha Cadastral Resumida") {
        return {
          reportNumber,
          title: `${meta.menuLabel} — ${tpl}`,
          subtitle: "Ficha resumida por pessoa, com foto, para impressão e arquivamento",
          columns: ["Matrícula", "Nome", "Cargo", "Igreja", "Nascimento", "Telefone", "Situação"],
          rows: filteredMembers.map((m) => [
            String(m.matricula ?? "-"),
            m.name,
            m.role,
            m.congregation,
            formatIsoDateBr(m.birthDate),
            m.phone || "-",
            m.status,
          ]),
          summary: [
            { label: "Fichas", value: String(filteredMembers.length) },
            { label: "Com foto", value: String(filteredMembers.filter((m) => m.photoPath).length) },
          ],
        };
      }
      if (tpl === "Lista de telefones") {
        return {
          reportNumber,
          title: `${meta.menuLabel} — ${tpl}`,
          subtitle: "Lista telefônica para secretaria e visitação",
          columns: ["Matrícula", "Nome", "Cargo", "Igreja", "Telefone"],
          rows: filteredMembers.map((m) => [String(m.matricula ?? "-"), m.name, m.role, m.congregation, m.phone || "-"]),
          summary: [{ label: "Registros", value: String(filteredMembers.length) }],
        };
      }
      if (tpl === "Lista de e-mails") {
        const withEmail = filteredMembers.filter((m) => m.email);
        return {
          reportNumber,
          title: `${meta.menuLabel} — ${tpl}`,
          subtitle: "Membros com endereço de e-mail cadastrado",
          columns: ["Matrícula", "Nome", "Igreja", "E-mail"],
          rows: withEmail.map((m) => [String(m.matricula ?? "-"), m.name, m.congregation, m.email || "-"]),
          summary: [{ label: "Com e-mail", value: String(withEmail.length) }],
        };
      }
      if (tpl === "Lista de Casais") {
        const married = filteredMembers.filter((m) => (m.maritalStatus || "").toLowerCase().includes("casad"));
        return {
          reportNumber,
          title: `${meta.menuLabel} — ${tpl}`,
          subtitle: "Relação de membros casados",
          columns: ["Matrícula", "Nome", "Cônjuge", "Data Casamento", "Igreja", "Telefone"],
          rows: married.map((m) => [
            String(m.matricula ?? "-"),
            m.name,
            m.spouseName || "-",
            formatIsoDateBr(m.marriageDate),
            m.congregation,
            m.phone || "-",
          ]),
          summary: [{ label: "Casados listados", value: String(married.length) }],
        };
      }
      if (tpl === "Lista Pessoas por Bairro") {
        const sorted = [...filteredMembers].sort((a, b) =>
          (a.neighborhood || "ZZZ").localeCompare(b.neighborhood || "ZZZ", "pt-BR")
        );
        return {
          reportNumber,
          title: `${meta.menuLabel} — ${tpl}`,
          subtitle: "Ordenado por bairro de residência",
          columns: ["Bairro", "Matrícula", "Nome", "Endereço", "Igreja", "Telefone"],
          rows: sorted.map((m) => [
            m.neighborhood || "Não informado",
            String(m.matricula ?? "-"),
            m.name,
            m.address || "-",
            m.congregation,
            m.phone || "-",
          ]),
          summary: [{ label: "Registros", value: String(sorted.length) }],
        };
      }
      if (tpl === "Lista Pessoas por Profissão" || tpl === "Lista Pessoas por Profissão - Igreja") {
        const sorted = [...filteredMembers].sort((a, b) =>
          (a.profession || "ZZZ").localeCompare(b.profession || "ZZZ", "pt-BR")
        );
        return {
          reportNumber,
          title: `${meta.menuLabel} — ${tpl}`,
          subtitle: "Agrupado por profissão declarada",
          columns: ["Profissão", "Igreja", "Matrícula", "Nome", "Cargo", "Telefone"],
          rows: sorted.map((m) => [
            m.profession || "Não informada",
            m.congregation,
            String(m.matricula ?? "-"),
            m.name,
            m.role,
            m.phone || "-",
          ]),
          summary: [{ label: "Registros", value: String(sorted.length) }],
        };
      }
      if (tpl === "Lista para protocolo" || tpl === "Lista de protocolo para cartório" || tpl === "Protocolo para recebimento") {
        return {
          reportNumber,
          title: `${meta.menuLabel} — ${tpl}`,
          subtitle: "Lista com coluna de assinatura para controle e protocolo",
          columns: ["Matrícula", "Nome", "CPF", "Igreja", "Assinatura / Protocolo"],
          rows: filteredMembers.map((m) => [
            String(m.matricula ?? "-"),
            m.name,
            m.cpf || "-",
            m.congregation,
            "__________________________",
          ]),
          summary: [{ label: "Linhas de protocolo", value: String(filteredMembers.length) }],
        };
      }
      // Padrão completo (12+ colunas idênticas ao dump XLS - Arquivo do Membros Web)
      return {
        reportNumber,
        title: `${meta.menuLabel} — ${tpl}`,
        subtitle: "Listagem completa de pessoas com dados cadastrais",
        columns: [
          "Id",
          "nome",
          "fone",
          "dtnascimento",
          "igreja",
          "cargo",
          "endereco",
          "cpf",
          "identidade",
          "email",
          "estadocivil",
          "dtcadastro",
        ],
        rows: filteredMembers.map((m) => [
          String(m.matricula ?? ""),
          m.name,
          m.phone || "",
          formatIsoDateBr(m.birthDate),
          m.congregation,
          m.role,
          [m.address, m.neighborhood, m.city].filter(Boolean).join(" - "),
          m.cpf || "",
          m.rg || "",
          m.email || "",
          m.maritalStatus || "",
          formatIsoDateBr(m.memberSince || m.createdAt),
        ]),
        summary: [
          { label: "Total filtrado", value: String(filteredMembers.length) },
          { label: "Ativos", value: String(filteredMembers.filter((m) => m.status === "Ativo").length) },
        ],
      };
    }

    case 8: {
      const rows: string[][] = [];
      filteredMembers.forEach((m) => {
        if (m.spouseName) {
          rows.push([String(m.matricula ?? "-"), m.name, m.congregation, "Cônjuge", m.spouseName, "-"]);
        }
        (m.familyLinks ?? []).forEach((f) => {
          rows.push([
            String(m.matricula ?? "-"),
            m.name,
            m.congregation,
            f.relationship,
            f.name,
            f.relatedMatricula ? `#${f.relatedMatricula}` : "-",
          ]);
        });
      });
      return {
        reportNumber,
        title: meta.menuLabel,
        subtitle: "Vínculos familiares cadastrados por membro",
        columns: ["Matrícula", "Titular", "Igreja", "Parentesco", "Familiar", "Matrícula Familiar"],
        rows,
        summary: [{ label: "Vínculos encontrados", value: String(rows.length) }],
      };
    }

    case 9: {
      const labelsData = filteredMembers.map((m) => ({
        name: m.name,
        matricula: m.matricula,
        address: [m.address, m.addressNumber, m.complement].filter(Boolean).join(", ") || "Endereço não informado",
        neighborhoodCity: [m.neighborhood, m.city, m.state].filter(Boolean).join(" — ") || "-",
        cep: m.cep || "-",
        congregation: m.congregation,
      }));
      return {
        reportNumber,
        title: meta.menuLabel,
        subtitle: "Etiquetas de correspondência (grade 3 colunas pronta para impressão)",
        columns: ["Matrícula", "Destinatário", "Endereço", "Bairro / Cidade", "CEP", "Igreja"],
        rows: labelsData.map((l) => [
          String(l.matricula ?? "-"),
          l.name,
          l.address,
          l.neighborhoodCity,
          l.cep,
          l.congregation,
        ]),
        summary: [{ label: "Etiquetas geradas", value: String(labelsData.length) }],
        labelsData,
      };
    }

    case 10: {
      const rows: string[][] = [];
      filteredMembers.forEach((m) => {
        (m.occurrences ?? []).forEach((o) => {
          if (filters.dateFrom && o.date < filters.dateFrom) return;
          if (filters.dateTo && o.date > filters.dateTo) return;
          if (filters.occurrenceName && filters.occurrenceName !== "TODAS" && o.occurrenceName !== filters.occurrenceName) {
            return;
          }
          rows.push([
            formatIsoDateBr(o.date),
            String(m.matricula ?? "-"),
            m.name,
            m.congregation,
            o.occurrenceName,
            o.occurrenceType,
            o.locality || "-",
          ]);
        });
      });
      return {
        reportNumber,
        title: meta.menuLabel,
        subtitle: "Histórico consolidado de ocorrências registradas nas fichas",
        columns: ["Data", "Matrícula", "Membro", "Igreja", "Ocorrência", "Tipo", "Localidade"],
        rows,
        summary: [{ label: "Ocorrências no histórico", value: String(rows.length) }],
      };
    }

    case 11: {
      const list = store.scheduledOccurrences.filter((s) => {
        if (filters.congregation && filters.congregation !== "TODAS" && s.congregation !== filters.congregation) {
          return false;
        }
        if (filters.dateFrom && s.date < filters.dateFrom) return false;
        if (filters.dateTo && s.date > filters.dateTo) return false;
        return true;
      });
      return {
        reportNumber,
        title: meta.menuLabel,
        subtitle: "Ocorrências agendadas (pendentes e confirmadas)",
        columns: ["Data", "Ocorrência", "Tipo", "Matrícula", "Pessoa", "Igreja", "Status"],
        rows: list.map((s) => [
          formatIsoDateBr(s.date),
          s.occurrenceName,
          s.occurrenceType,
          String(s.matricula ?? "-"),
          s.memberName,
          s.congregation,
          s.status,
        ]),
        summary: [
          { label: "Total agendado", value: String(list.length) },
          { label: "Pendentes", value: String(list.filter((x) => x.status === "pendente").length) },
          { label: "Confirmadas", value: String(list.filter((x) => x.status === "confirmado").length) },
        ],
      };
    }

    case 12: {
      const targetYear = filters.year || String(now.getFullYear());
      const byOcc = new Map<string, number[]>();
      filteredMembers.forEach((m) => {
        (m.occurrences ?? []).forEach((o) => {
          if (!o.date.startsWith(targetYear)) return;
          const mo = Number(o.date.slice(5, 7)) - 1;
          if (mo < 0 || mo > 11) return;
          const arr = byOcc.get(o.occurrenceName) ?? Array(12).fill(0);
          arr[mo]++;
          byOcc.set(o.occurrenceName, arr);
        });
      });
      return {
        reportNumber,
        title: `${meta.menuLabel} (${targetYear})`,
        subtitle: "Matriz mensal de ocorrências por tipo no ano",
        columns: ["Ocorrência", "Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez", "Total"],
        rows: [...byOcc.entries()].map(([name, arr]) => [
          name,
          ...arr.map(String),
          String(arr.reduce((a, b) => a + b, 0)),
        ]),
        summary: [{ label: "Tipos com movimento", value: String(byOcc.size) }],
      };
    }

    case 13: {
      const counts = new Map<string, number>();
      filteredMembers.forEach((m) => {
        const key = m.profession || "Não informada";
        counts.set(key, (counts.get(key) ?? 0) + 1);
      });
      const total = Math.max(1, filteredMembers.length);
      const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
      return {
        reportNumber,
        title: meta.menuLabel,
        subtitle: "Distribuição de profissões / funções ocupacionais declaradas",
        columns: ["Profissão / Ocupação", "Quantidade", "% do Total"],
        rows: sorted.map(([p, q]) => [p, String(q), `${((q / total) * 100).toFixed(2)}%`]),
        summary: [{ label: "Profissões distintas", value: String(sorted.length) }],
      };
    }

    case 14: {
      const bands = store.auxCatalogs.faixasEtarias.length
        ? store.auxCatalogs.faixasEtarias
        : [
            { id: "1", code: "1", name: "Criança: 0 a 11 anos", minAge: 0, maxAge: 11 },
            { id: "2", code: "2", name: "Adolescente: 12 a 18 anos", minAge: 12, maxAge: 18 },
            { id: "3", code: "3", name: "Jovens: 18 a 35 anos", minAge: 18, maxAge: 35 },
            { id: "4", code: "4", name: "Adultos: 19 a 59 anos", minAge: 19, maxAge: 59 },
            { id: "5", code: "5", name: "Idosos: 60 a 150 anos", minAge: 60, maxAge: 150 },
          ];
      const total = Math.max(1, filteredMembers.length);
      const rows = bands.map((b) => {
        const min = b.minAge ?? 0;
        const max = b.maxAge ?? 150;
        let masc = 0;
        let fem = 0;
        let totalBand = 0;
        filteredMembers.forEach((m) => {
          const age = computeAgeYears(m.birthDate);
          if (age === null || age < min || age > max) return;
          totalBand++;
          if (m.gender === "M") masc++;
          else if (m.gender === "F") fem++;
        });
        return [
          b.name,
          String(masc),
          `${totalBand ? ((masc / totalBand) * 100).toFixed(1) : "0.0"}%`,
          String(fem),
          `${totalBand ? ((fem / totalBand) * 100).toFixed(1) : "0.0"}%`,
          String(totalBand),
          `${((totalBand / total) * 100).toFixed(2)}%`,
        ];
      });
      return {
        reportNumber,
        title: meta.menuLabel,
        subtitle: "Resumo demográfico por faixa etária e gênero",
        columns: ["Faixa Etária", "Masc.", "% Masc.", "Fem.", "% Fem.", "Total Faixa", "% Membros"],
        rows,
        summary: [{ label: "Base analisada", value: String(filteredMembers.length) }],
      };
    }

    case 15: {
      const docs = store.issuedDocuments.filter((d) => {
        if (filters.congregation && filters.congregation !== "TODAS" && d.congregation !== filters.congregation) {
          return false;
        }
        if (filters.dateFrom && d.issuedAt.slice(0, 10) < filters.dateFrom) return false;
        if (filters.dateTo && d.issuedAt.slice(0, 10) > filters.dateTo) return false;
        return true;
      });
      return {
        reportNumber,
        title: meta.menuLabel,
        subtitle: "Auditoria de cartas, credenciais e certificados emitidos (Zero File Storage)",
        columns: ["Data Emissão", "Tipo", "Matrícula", "Pessoa", "Igreja", "Status", "Emitido Por"],
        rows: docs.map((d) => [
          formatIsoDateBr(d.issuedAt),
          d.kind,
          String(d.matricula ?? "-"),
          d.memberName,
          d.congregation,
          d.status,
          d.issuedBy || "-",
        ]),
        summary: [{ label: "Documentos emitidos", value: String(docs.length) }],
      };
    }

    case 16:
    case 23: {
      const counts = new Map<string, number>();
      filteredMembers.forEach((m) => {
        const k = m.role || "MEMBRO";
        counts.set(k, (counts.get(k) ?? 0) + 1);
      });
      const total = Math.max(1, filteredMembers.length);
      const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
      return {
        reportNumber,
        title: meta.menuLabel,
        subtitle: "Distribuição estatística por cargo eclesiástico",
        columns: ["Cargo Eclesiástico", "Quantidade", "% do Total"],
        rows: sorted.map(([role, qty]) => [role, String(qty), `${((qty / total) * 100).toFixed(2)}%`]),
        summary: [
          { label: "Total analisado", value: String(filteredMembers.length) },
          { label: "Cargos representados", value: String(sorted.length) },
        ],
        chartData: sorted.map(([name, value]) => ({ name, value })),
      };
    }

    case 17:
    case 25: {
      const targetYear = filters.year || String(now.getFullYear());
      const monthNames = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
      const counts = Array(12).fill(0);
      filteredMembers.forEach((m) => {
        const dt = (m.memberSince || m.createdAt || "").slice(0, 10);
        if (!dt.startsWith(targetYear)) return;
        const mo = Number(dt.slice(5, 7)) - 1;
        if (mo >= 0 && mo < 12) counts[mo]++;
      });
      let acc = 0;
      const rows = monthNames.map((mn, idx) => {
        acc += counts[idx];
        return [mn, String(counts[idx]), String(acc)];
      });
      return {
        reportNumber,
        title: `${meta.menuLabel} (${targetYear})`,
        subtitle:
          reportNumber === 25
            ? "Evolução mensal e acumulada de novos cadastros"
            : "Quantidade de cadastros realizados mês a mês",
        columns: ["Mês", "Novos Cadastros", "Acumulado no Ano"],
        rows,
        summary: [{ label: `Total em ${targetYear}`, value: String(acc) }],
        chartData: monthNames.map((name, idx) => ({
          name,
          value: counts[idx],
          secondary: rows[idx] ? Number(rows[idx][2]) : 0,
        })),
      };
    }

    case 18:
    case 19: {
      const pending = store.transfers.filter((t) => {
        if (t.status !== "pendente_recebimento") return false;
        if (filters.congregation && filters.congregation !== "TODAS") {
          return reportNumber === 18
            ? t.originCongregation === filters.congregation
            : t.destinationCongregation === filters.congregation;
        }
        return true;
      });
      return {
        reportNumber,
        title: meta.menuLabel,
        subtitle:
          reportNumber === 18
            ? "Pessoas transferidas aguardando confirmação na igreja de destino"
            : "Pessoas encaminhadas para esta igreja aguardando recebimento",
        columns: ["Data", "Matrícula", "Membro", "Origem", "Destino", "Ocorrência", "Status"],
        rows: pending.map((t) => [
          formatIsoDateBr(t.date),
          String(t.matricula ?? "-"),
          t.memberName,
          t.originCongregation,
          t.destinationCongregation,
          t.occurrenceName,
          "Pendente",
        ]),
        summary: [{ label: "Pendências abertas", value: String(pending.length) }],
      };
    }

    case 20: {
      const operators = new Map<string, number>();
      store.members.forEach((m) => {
        const op = m.createdBy || "SISTEMA";
        operators.set(op, (operators.get(op) ?? 0) + 1);
      });
      store.issuedDocuments.forEach((d) => {
        const op = d.issuedBy || "SISTEMA";
        operators.set(op, (operators.get(op) ?? 0) + 1);
      });
      const sorted = [...operators.entries()].sort((a, b) => b[1] - a[1]);
      return {
        reportNumber,
        title: meta.menuLabel,
        subtitle: "Operadores registrados em cadastros e emissões de documentos",
        columns: ["Operador / Usuário", "Ações Registradas"],
        rows: sorted.map(([op, qty]) => [op, String(qty)]),
        summary: [{ label: "Operadores identificados", value: String(sorted.length) }],
      };
    }

    case 21: {
      const counts = new Map<string, number>();
      filteredMembers.forEach((m) => {
        const st = m.state || "Não informado";
        counts.set(st, (counts.get(st) ?? 0) + 1);
      });
      const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
      return {
        reportNumber,
        title: meta.menuLabel,
        subtitle: "Distribuição geográfica de pessoas por UF / Estado",
        columns: ["Estado (UF)", "Quantidade de Pessoas"],
        rows: sorted.map(([st, q]) => [st, String(q)]),
        summary: [{ label: "Estados", value: String(sorted.length) }],
      };
    }

    case 22: {
      const counts = new Map<string, number>();
      units.forEach((u) => {
        const st = u.state || "RJ";
        counts.set(st, (counts.get(st) ?? 0) + 1);
      });
      const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
      return {
        reportNumber,
        title: meta.menuLabel,
        subtitle: "Distribuição de igrejas e congregações por Estado",
        columns: ["Estado (UF)", "Quantidade de Igrejas"],
        rows: sorted.map(([st, q]) => [st, String(q)]),
        summary: [{ label: "Total de Igrejas", value: String(units.length) }],
      };
    }

    case 24: {
      const counts = new Map<string, number>();
      filteredMembers.forEach((m) => {
        (m.occurrences ?? []).forEach((o) => {
          counts.set(o.occurrenceName, (counts.get(o.occurrenceName) ?? 0) + 1);
        });
      });
      const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
      return {
        reportNumber,
        title: meta.menuLabel,
        subtitle: "Ranking das ocorrências mais frequentes na secretaria",
        columns: ["Posição", "Ocorrência", "Quantidade"],
        rows: sorted.map(([name, q], idx) => [`#${idx + 1}`, name, String(q)]),
        summary: [{ label: "Ocorrências ranqueadas", value: String(sorted.length) }],
        chartData: sorted.slice(0, 12).map(([name, value]) => ({ name, value })),
      };
    }
  }
}

export function credencialAuthCode(doc: IssuedDocumentRecord): string {
  return `SYN-${doc.id.slice(-8).toUpperCase()}`;
}

const ROLE_FULL: Record<string, string> = {
  MB: "MEMBRO",
  DC: "DIÁCONO",
  DCA: "DIACONISA",
  PB: "PRESBÍTERO",
  CG: "CONGREGADO",
  EV: "EVANGELISTA",
  PR: "PASTOR",
  AUX: "AUXILIAR",
};

function formatCpf(value?: string): string {
  const d = (value ?? "").replace(/\D/g, "");
  if (d.length !== 11) return value ?? "";
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

function fieldFont(value: string, boxWidthPct: number): string {
  // Fonte que cabe numa linha só dentro da caixa branca (cartão tamanho RG: 85,6mm).
  const boxMm = (boxWidthPct / 100) * 85.6 - 3.4;
  const fit = boxMm / Math.max(value.length, 1) / 0.66;
  return `${Math.max(1.45, Math.min(2.7, fit)).toFixed(2)}mm`;
}

/**
 * Credencial no modelo oficial da igreja (arte frente/verso do Membros Web):
 * os dados são sobrepostos dentro das caixas brancas da arte (posições
 * medidas na arte), alinhados à esquerda e centralizados na vertical.
 */
function credencialCardHtml(
  doc: IssuedDocumentRecord,
  member?: FullSecretariatMember,
  photoUrl?: string | null,
  qrUrl?: string | null
): string {
  const roleRaw = (member?.role || "MEMBRO").trim().toUpperCase();
  const atividade = ROLE_FULL[roleRaw] ?? roleRaw;
  const baptismOccurrence = (member?.occurrences ?? []).find((o) =>
    o.occurrenceName.toLowerCase().includes("batismo")
  );
  const naturalidade = [member?.birthplace, member?.birthState]
    .filter(Boolean)
    .join("-")
    .toUpperCase();
  const identidade = member?.rg
    ? `${member.rg}${member.rgIssuer ? ` - ${member.rgIssuer}` : ""}`
    : "";
  const f = (value: string, left: number, top: number, width: number, height = 6.3) =>
    `<div class="fld" style="left:${left}%;top:${top}%;width:${width}%;height:${height}%;font-size:${fieldFont(value, width)}">${escapeHtmlSec(value)}</div>`;

  const front = `<div class="card">
    <img class="bg" src="${CREDENCIAL_FRONT_BG}" alt="" />
    ${f(doc.memberName.toUpperCase(), 25.5, 35.9, 69.2)}
    ${f(formatCpf(member?.cpf), 25.5, 52.2, 36.1)}
    ${f(String(doc.matricula ?? ""), 63.7, 52.2, 30.9)}
    ${f(atividade, 25.5, 68.4, 49.1)}
    ${f(doc.congregation.toUpperCase(), 25.3, 84.5, 49.2, 6.1)}
    ${qrUrl ? `<img class="qr" src="${escapeHtmlSec(qrUrl)}" alt="QR" />` : ""}
    ${photoUrl ? `<img class="photo" src="${escapeHtmlSec(photoUrl)}" alt="Foto" />` : ""}
  </div>`;

  const back = `<div class="card">
    <img class="bg" src="${CREDENCIAL_BACK_BG}" alt="" />
    ${f(member?.baptismDate ? formatIsoDateBr(member.baptismDate) : "", 7.5, 11.9, 26.9, 7)}
    ${f((baptismOccurrence?.locality ?? "").toUpperCase(), 37.5, 11.9, 57.7, 7)}
    ${f(naturalidade, 7.5, 30.7, 42.7, 7)}
    ${f(member?.birthDate ? formatIsoDateBr(member.birthDate) : "", 52.5, 30.9, 42.7, 6.9)}
    ${f(member?.gender ?? "", 7.5, 49.5, 17.3, 7)}
    ${f(member?.maritalStatus ?? "", 26.9, 49.5, 23.8, 7)}
    ${f(identidade, 52.5, 49.5, 42.7, 7)}
  </div>`;

  return `<div class="pair">${front}${back}</div>`;
}

function credencialPageHtml(cards: string[], titleName: string): string {
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8" /><title>Credencial — ${escapeHtmlSec(titleName)}</title>
<style>
  @page { size: A4 portrait; margin: 8mm; }
  body { font-family: Arial, sans-serif; background: #f1f5f9; padding: 16px; margin: 0; }
  .pair { display: flex; gap: 4mm; margin-bottom: 4mm; break-inside: avoid; }
  .card { position: relative; width: 85.6mm; height: 54mm; flex: none; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .bg { position: absolute; inset: 0; width: 100%; height: 100%; }
  .fld { position: absolute; display: flex; align-items: center; justify-content: flex-start; text-align: left; padding-left: 1.6mm; box-sizing: border-box; white-space: nowrap; font-weight: 700; color: #111827; line-height: 1.05; overflow: hidden; }
  .photo { position: absolute; left: 76.6%; top: 61.2%; width: 18.1%; height: 29.4%; object-fit: cover; }
  .qr { position: absolute; left: 3.4%; top: 64.8%; width: 15.8%; height: 22.2%; object-fit: contain; }
  @media print { body { background: #fff; padding: 0; } }
</style></head><body>
  ${cards.join("\n")}
  <script>
    // Imprime só depois que as fotos carregarem (senão o PDF sai sem foto).
    Promise.all(Array.from(document.images).map(function (img) {
      return img.complete ? Promise.resolve() : new Promise(function (res) { img.onload = img.onerror = res; });
    })).then(function () { setTimeout(function () { window.__printed = true; window.print(); }, 150); });
    setTimeout(function () { if (!window.__printed) { window.__printed = true; window.print(); } }, 4000);
  </script>
</body></html>`;
}

/** Emissão em lote: várias credenciais (frente+verso) numa única impressão. */
export function buildPrintableCredencialsHtml(
  churchName: string,
  items: {
    doc: IssuedDocumentRecord;
    member?: FullSecretariatMember;
    photoUrl?: string | null;
    qrUrl?: string | null;
  }[]
): string {
  void churchName;
  return credencialPageHtml(
    items.map((i) => credencialCardHtml(i.doc, i.member, i.photoUrl, i.qrUrl)),
    items.length === 1 ? items[0].doc.memberName : `${items.length} credenciais`
  );
}

export function buildPrintableSecretariatDocumentHtml(params: {
  churchName: string;
  doc: IssuedDocumentRecord;
  member?: FullSecretariatMember;
  childName?: string;
  childBirthDate?: string;
  fatherName?: string;
  motherName?: string;
  destinationChurch?: string;
  validDays?: number;
  photoUrl?: string | null;
  qrUrl?: string | null;
}): string {
  const { churchName, doc, member } = params;
  const issueBr = formatIsoDateBr(doc.issuedAt);
  const authCode = `SYN-${doc.id.slice(-8).toUpperCase()}`;

  if (doc.kind === "credencial" || doc.kind === "credencial_digital") {
    return credencialPageHtml([credencialCardHtml(doc, member, params.photoUrl, params.qrUrl)], doc.memberName);
  }

  const isLetter =
    doc.kind === "carta_mudanca" ||
    doc.kind === "carta_recomendacao" ||
    doc.kind === "carta_transferencia";

  const titleMap: Record<IssuedDocumentRecord["kind"], string> = {
    carta_mudanca: "CARTA DE MUDANÇA",
    carta_recomendacao: "CARTA DE RECOMENDAÇÃO",
    carta_transferencia: "CARTA DE TRANSFERÊNCIA",
    certificado_batismo: "CERTIFICADO DE BATISMO NAS ÁGUAS",
    apresentacao_crianca: "CERTIFICADO DE APRESENTAÇÃO DE CRIANÇA",
    credencial: "CREDENCIAL DE MEMBRO",
    credencial_digital: "CREDENCIAL DIGITAL",
    solicitacao_credencial: "SOLICITAÇÃO DE CREDENCIAL",
  };

  const bodyHtml = isLetter
    ? `<p>Saudações no Senhor Jesus Cristo.</p>
       <p>Recomendamos e apresentamos à amada igreja <strong>${escapeHtmlSec(params.destinationChurch || "onde esta for apresentada")}</strong> o(a) irmão(ã) <strong>${escapeHtmlSec(doc.memberName)}</strong> (Matrícula #${escapeHtmlSec(doc.matricula ?? "-")}), exercendo o cargo de <strong>${escapeHtmlSec(member?.role || "MEMBRO")}</strong>, congregando em <strong>${escapeHtmlSec(doc.congregation)}</strong>, achando-se em plena comunhão com esta igreja até a presente data.</p>
       ${
         doc.includedFamilyNames && doc.includedFamilyNames.length > 0
           ? `<p><strong>Familiares inclusos nesta carta:</strong> ${escapeHtmlSec(doc.includedFamilyNames.join(", "))}.</p>`
           : ""
       }
       <p>Validade desta carta: ${escapeHtmlSec(params.validDays ?? 30)} dias a contar de ${escapeHtmlSec(issueBr)}.</p>`
    : doc.kind === "certificado_batismo"
    ? `<p style="text-align:center;font-size:16px">Certificamos para os devidos fins que</p>
       <h2 style="text-align:center;margin:12px 0">${escapeHtmlSec(doc.memberName)}</h2>
       <p style="text-align:center">Matrícula #${escapeHtmlSec(doc.matricula ?? "-")} • Congregação: <strong>${escapeHtmlSec(doc.congregation)}</strong></p>
       <p style="text-align:center">foi batizado(a) nas águas em nome do Pai, do Filho e do Espírito Santo (Mateus 28:19), em <strong>${escapeHtmlSec(formatIsoDateBr(member?.baptismDate || doc.issuedAt))}</strong>.</p>`
    : `<p style="text-align:center;font-size:16px">Certificamos que a criança</p>
       <h2 style="text-align:center;margin:12px 0">${escapeHtmlSec(params.childName || doc.memberName)}</h2>
       <p style="text-align:center">Nascida em ${escapeHtmlSec(formatIsoDateBr(params.childBirthDate))}, filho(a) de <strong>${escapeHtmlSec(params.fatherName || "-")}</strong> e <strong>${escapeHtmlSec(params.motherName || "-")}</strong>,</p>
       <p style="text-align:center">foi apresentada ao Senhor em culto solene em <strong>${escapeHtmlSec(doc.congregation)}</strong>, em ${escapeHtmlSec(issueBr)}.</p>`;

  const isCertificate = doc.kind === "certificado_batismo" || doc.kind === "apresentacao_crianca";
  const verse =
    doc.kind === "certificado_batismo"
      ? "“Quem crer e for batizado será salvo.” — Marcos 16:16"
      : doc.kind === "apresentacao_crianca"
        ? "“Deixai vir a mim os pequeninos, e não os impeçais.” — Mateus 19:14"
        : "";

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8" /><title>${escapeHtmlSec(titleMap[doc.kind])}</title>
<style>
  @page { size: A4 ${isCertificate ? "landscape" : "portrait"}; margin: 0; }
  body { font-family: Georgia, 'Times New Roman', serif; color: #0f172a; margin: 0; }
  .frame { border: 3px double #1e3a5f; padding: 36px 44px; margin: 14mm; ${isCertificate ? "height: calc(210mm - 28mm); box-sizing: border-box; display: flex; flex-direction: column;" : ""} }
  h1 { text-align: center; font-size: 21px; margin: 0 0 4px; color: #1e3a5f; letter-spacing: .03em; }
  .sub { text-align: center; font-size: 14px; letter-spacing: .12em; color: #334155; margin-bottom: 10px; }
  .verse { text-align: center; font-style: italic; font-size: 12px; color: #64748b; margin-bottom: 20px; }
  p { line-height: 1.75; font-size: 14.5px; }
  .spacer { flex: 1; }
  .place { text-align: center; font-size: 13px; margin-top: 18px; }
  .sigs { display: flex; justify-content: space-between; margin-top: 44px; gap: 40px; }
  .sig { flex: 1; text-align: center; border-top: 1px solid #334155; padding-top: 6px; font-size: 12.5px; }
  .sig small { display: block; color: #64748b; font-size: 10.5px; }
  .foot { margin-top: 22px; font-size: 9.5px; color: #64748b; text-align: center; }
</style></head><body>
  <div class="frame">
    <h1>${escapeHtmlSec(churchName)}</h1>
    <div class="sub">${escapeHtmlSec(titleMap[doc.kind])}</div>
    ${verse ? `<div class="verse">${escapeHtmlSec(verse)}</div>` : ""}
    ${bodyHtml}
    ${doc.notes ? `<p><em>Observações: ${escapeHtmlSec(doc.notes)}</em></p>` : ""}
    ${isCertificate ? `<div class="spacer"></div><div class="place">${escapeHtmlSec(doc.congregation)}, ${escapeHtmlSec(issueBr)}</div>` : ""}
    <div class="sigs">
      <div class="sig">${escapeHtmlSec(doc.pastorName || "Pastor Presidente")}<small>Pastor Presidente</small></div>
      <div class="sig">${escapeHtmlSec(doc.secretaryName || "Secretário(a) Geral")}<small>Secretário(a)</small></div>
    </div>
    <div class="foot">Documento gerado sob demanda pelo SynapSys (Zero File Storage) • Código de autenticação: ${escapeHtmlSec(authCode)}</div>
  </div>
  <script>window.print()</script>
</body></html>`;
}

export function buildPrintableLabelsHtml(
  churchName: string,
  labels: NonNullable<SecretariatReportTableResult["labelsData"]>
): string {
  const cells = labels
    .map(
      (l) => `<div class="lbl">
        <div class="nm">${escapeHtmlSec(l.name)} ${l.matricula ? `<span>#${escapeHtmlSec(l.matricula)}</span>` : ""}</div>
        <div>${escapeHtmlSec(l.address)}</div>
        <div>${escapeHtmlSec(l.neighborhoodCity)}</div>
        <div>CEP: ${escapeHtmlSec(l.cep)} • ${escapeHtmlSec(l.congregation)}</div>
      </div>`
    )
    .join("");
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8" /><title>Etiquetas — ${escapeHtmlSec(churchName)}</title>
<style>
  body { font-family: Arial, sans-serif; margin: 12mm; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6mm; }
  .lbl { border: 1px dashed #94a3b8; padding: 6px 8px; font-size: 10px; line-height: 1.35; break-inside: avoid; min-height: 25mm; }
  .nm { font-weight: 700; font-size: 11px; margin-bottom: 2px; }
  .nm span { font-weight: 400; color: #64748b; }
</style></head><body><div class="grid">${cells}</div><script>window.print()</script></body></html>`;
}

/**
 * Ficha cadastral imprimível de uma pessoa da Secretaria.
 * Gerada sob demanda a partir do cadastro aberto na tela (sem armazenar
 * arquivo): a janela de impressão permite salvar em PDF ou imprimir.
 * A foto, quando informada, entra por link temporário da área privada.
 */
export function buildPrintableMemberRecordHtml(params: {
  member: FullSecretariatMember;
  photoUrl?: string | null;
  issuedAt?: Date;
}): string {
  const m = params.member;
  const issued = params.issuedAt ?? new Date();
  const issuedBr = issued.toLocaleDateString("pt-BR");
  const genderLabel = m.gender === "M" ? "Masculino" : m.gender === "F" ? "Feminino" : "";
  const addressLine = [
    m.address,
    m.addressNumber ? `nº ${m.addressNumber}` : "",
    m.complement,
    m.neighborhood,
    m.city,
    m.state,
    m.cep ? `CEP ${m.cep}` : "",
    m.country,
  ]
    .filter(Boolean)
    .join(" — ");

  const row = (label: string, value?: string | number | null) =>
    value === undefined || value === null || String(value).trim() === ""
      ? ""
      : `<div class="field"><span>${escapeHtmlSec(label)}</span><strong>${escapeHtmlSec(value)}</strong></div>`;

  const section = (title: string, fields: string) =>
    fields.trim() === ""
      ? ""
      : `<section><h2>${escapeHtmlSec(title)}</h2><div class="grid">${fields}</div></section>`;

  const principais = [
    row("Matrícula", m.matricula ? `#${m.matricula}` : ""),
    row("Nome completo", m.name),
    row("Apelido", m.nickname),
    row("Situação", m.statusReason ? `${m.status} — ${m.statusReason}` : m.status),
    row("Igreja / Congregação", m.congregation),
    row("Cargo eclesiástico", m.role),
    row("Tipo de pessoa", m.personType),
    row("Sexo", genderLabel),
    row("Nascimento", m.birthDate ? formatIsoDateBr(m.birthDate) : ""),
    row("Telefone / WhatsApp", m.phone),
    row("E-mail", m.email),
    row("Estado civil", m.maritalStatus),
    row("Endereço", addressLine),
  ].join("");

  const complementares = [
    row("CPF", m.cpf),
    row("RG", [m.rg, m.rgIssuer].filter(Boolean).join(" / ")),
    row("Matrícula convencional", m.conventionalMatricula),
    row("Profissão", m.profession),
    row("Grau de instrução", m.educationLevel),
    row("Formação acadêmica", m.academicFormation),
    row("Origem religiosa", m.religiousOrigin),
    row("Batismo nas águas", m.baptismDate ? formatIsoDateBr(m.baptismDate) : ""),
    row("Membro desde", m.memberSince ? formatIsoDateBr(m.memberSince) : ""),
    row("Data de casamento", m.marriageDate ? formatIsoDateBr(m.marriageDate) : ""),
    row("Cônjuge", m.spouseName),
    row("Pai", m.fatherName),
    row("Mãe", m.motherName),
    row("Tipo sanguíneo", m.bloodType),
    row("Naturalidade", [m.birthplace, m.birthState].filter(Boolean).join(" / ")),
    row("Nacionalidade", m.nationality),
    row("Funções", (m.functions ?? []).join(", ")),
    row("Grupos", (m.groups ?? []).join(", ")),
    row("Observações", m.notes),
  ].join("");

  const familiares = (m.familyLinks ?? [])
    .map(
      (f) =>
        `<tr><td>${escapeHtmlSec(f.name)}</td><td>${escapeHtmlSec(f.relationship)}</td><td>${escapeHtmlSec(
          f.relatedMatricula ? `#${f.relatedMatricula}` : "-"
        )}</td></tr>`
    )
    .join("");
  const familiaresHtml = familiares
    ? `<section><h2>Familiares</h2><table><thead><tr><th>Nome</th><th>Parentesco</th><th>Matrícula</th></tr></thead><tbody>${familiares}</tbody></table></section>`
    : "";

  const historicos = (m.occurrences ?? [])
    .map(
      (o) =>
        `<tr><td>${escapeHtmlSec(formatIsoDateBr(o.date))}</td><td>${escapeHtmlSec(o.occurrenceName)}</td><td>${escapeHtmlSec(
          o.locality || "-"
        )}</td><td>${escapeHtmlSec(o.notes || "-")}</td></tr>`
    )
    .join("");
  const historicosHtml = historicos
    ? `<section><h2>Históricos</h2><table><thead><tr><th>Data</th><th>Ocorrência</th><th>Local</th><th>Observações</th></tr></thead><tbody>${historicos}</tbody></table></section>`
    : "";

  const eventos = (m.meetingsEvents ?? [])
    .map(
      (e) =>
        `<tr><td>${escapeHtmlSec(formatIsoDateBr(e.date))}</td><td>${escapeHtmlSec(e.title)}</td><td>${escapeHtmlSec(
          e.kind === "evento" ? "Evento" : "Reunião"
        )}</td><td>${e.present ? "Presente" : "Ausente"}</td></tr>`
    )
    .join("");
  const eventosHtml = eventos
    ? `<section><h2>Reuniões e Eventos</h2><table><thead><tr><th>Data</th><th>Título</th><th>Tipo</th><th>Presença</th></tr></thead><tbody>${eventos}</tbody></table></section>`
    : "";

  const photoHtml = params.photoUrl
    ? `<img class="photo" src="${escapeHtmlSec(params.photoUrl)}" alt="Foto de ${escapeHtmlSec(m.name)}" />`
    : `<div class="photo photo-empty">Sem foto</div>`;

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8" /><title>Ficha Cadastral — ${escapeHtmlSec(m.name)}${
    m.matricula ? ` (#${escapeHtmlSec(m.matricula)})` : ""
  }</title>
<style>
  body { font-family: Arial, sans-serif; color: #0f172a; margin: 24px; }
  .sheet { max-width: 820px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 8px; padding: 24px; }
  header { display: flex; gap: 16px; align-items: center; border-bottom: 2px solid #1e3a5f; padding-bottom: 14px; margin-bottom: 16px; }
  .photo { width: 84px; height: 112px; object-fit: cover; border-radius: 6px; border: 1px solid #cbd5e1; }
  .photo-empty { display: flex; align-items: center; justify-content: center; background: #f1f5f9; color: #64748b; font-size: 11px; }
  h1 { font-size: 18px; margin: 0 0 4px; color: #1e3a5f; }
  .sub { font-size: 12px; color: #475569; line-height: 1.6; }
  section { margin-top: 18px; }
  h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .4px; color: #1e3a5f; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin: 0 0 10px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 20px; }
  .field span { display: block; font-size: 10px; text-transform: uppercase; color: #64748b; }
  .field strong { font-size: 13px; font-weight: 600; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { border: 1px solid #e2e8f0; padding: 5px 7px; text-align: left; }
  th { background: #f8fafc; }
  .foot { margin-top: 22px; font-size: 10px; color: #64748b; text-align: center; }
  @media print { body { margin: 0; } .sheet { border: none; } }
</style></head><body>
  <div class="sheet">
    <header>
      ${photoHtml}
      <div>
        <h1>Ficha Cadastral${m.matricula ? ` — #${escapeHtmlSec(m.matricula)}` : ""}</h1>
        <div class="sub"><strong>${escapeHtmlSec(m.name)}</strong><br/>
        ${escapeHtmlSec(m.congregation)}${m.role ? ` • ${escapeHtmlSec(m.role)}` : ""} • Situação: ${escapeHtmlSec(m.status)}<br/>
        Emitida em ${escapeHtmlSec(issuedBr)} pela Secretaria</div>
      </div>
    </header>
    ${section("Dados Principais", principais)}
    ${section("Dados Complementares", complementares)}
    ${familiaresHtml}
    ${historicosHtml}
    ${eventosHtml}
    <div class="foot">Documento gerado sob demanda pelo SynapSys a partir do cadastro da Secretaria.</div>
  </div>
  <script>window.print()</script>
</body></html>`;
}

/**
 * Ficha Cadastral (resumida) no modelo do Membros Web, capturado por
 * inspeção somente leitura em 2026-12-17: A4 retrato, uma ficha por página,
 * cabeçalho com a igreja à esquerda e Nº Matrícula/Data Cadastro à direita,
 * foto 3x4 no canto superior direito, seções DADOS PESSOAIS, DADOS
 * ECLESIÁSTICOS, ENDEREÇO, CONTATO, FAMÍLIA e OBSERVAÇÕES nesta ordem, e
 * rodapé de assinaturas (Membro | Pastor/Secretário | Data).
 */
export function buildPrintableResumedMemberRecordsHtml(params: {
  churchName: string;
  records: Array<{ member: FullSecretariatMember; photoUrl?: string | null }>;
  issuedAt?: Date;
}): string {
  const issued = params.issuedAt ?? new Date();
  const issuedBr = issued.toLocaleDateString("pt-BR");

  const ageOf = (birthDate?: string): string => {
    if (!birthDate) return "";
    const birth = new Date(`${birthDate}T00:00:00`);
    if (Number.isNaN(birth.getTime())) return "";
    let age = issued.getFullYear() - birth.getFullYear();
    const m = issued.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && issued.getDate() < birth.getDate())) age--;
    return age >= 0 ? `${age} anos` : "";
  };

  const cell = (label: string, value?: string | number | null, span = 1) =>
    `<div class="c" style="grid-column: span ${span}"><span>${escapeHtmlSec(label)}</span><strong>${
      value === undefined || value === null || String(value).trim() === "" ? "&nbsp;" : escapeHtmlSec(value)
    }</strong></div>`;

  const section = (title: string, cells: string) =>
    `<h3>${escapeHtmlSec(title)}</h3><div class="grid">${cells}</div>`;

  const cards = params.records
    .map(({ member: m, photoUrl }) => {
      const baptismOccurrence = (m.occurrences ?? []).find((o) =>
        o.occurrenceName.toLowerCase().includes("batismo")
      );
      const conversionOccurrence = (m.occurrences ?? []).find((o) =>
        o.occurrenceName.toLowerCase().includes("convers")
      );
      const children = (m.familyLinks ?? [])
        .filter((f) => /filh/i.test(f.relationship))
        .map((f) => f.name)
        .join("; ");
      const phones = (m.phones ?? []).map((ph) => `(${ph.ddd}) ${ph.number}`).join(" • ");
      const photo = photoUrl
        ? `<img class="photo" src="${escapeHtmlSec(photoUrl)}" alt="Foto de ${escapeHtmlSec(m.name)}" />`
        : `<div class="photo empty">FOTO 3x4</div>`;

      return `<article class="ficha">
        <header>
          <div class="hdr-left">
            <div class="church">${escapeHtmlSec(params.churchName)}</div>
            <h2>FICHA CADASTRAL</h2>
            <div class="sub">Situação: ${escapeHtmlSec(m.status)}${m.statusReason ? ` — ${escapeHtmlSec(m.statusReason)}` : ""}</div>
          </div>
          <div class="hdr-right">
            <div><span>Nº Matrícula:</span><strong>${escapeHtmlSec(m.matricula ?? "-")}</strong></div>
            <div><span>Data Cadastro:</span><strong>${escapeHtmlSec(formatIsoDateBr(m.createdAt))}</strong></div>
            ${photo}
          </div>
        </header>
        ${section(
          "DADOS PESSOAIS",
          [
            cell("Nome", m.name, 6),
            cell("Nome do Pai", m.fatherName, 3),
            cell("Nome da Mãe", m.motherName, 3),
            cell("Data de Nascimento", m.birthDate ? formatIsoDateBr(m.birthDate) : "", 2),
            cell("Idade", ageOf(m.birthDate), 2),
            cell("Sexo", m.gender === "M" ? "Masculino" : m.gender === "F" ? "Feminino" : "", 2),
            cell("Estado Civil", m.maritalStatus, 2),
            cell("Naturalidade", [m.birthplace, m.birthState].filter(Boolean).join(" / "), 2),
            cell("Nacionalidade", m.nationality || m.originCountry, 2),
            cell("CPF", m.cpf, 2),
            cell("RG", m.rg, 2),
            cell("Órgão Expedidor", m.rgIssuer, 2),
            cell("Profissão", m.profession, 3),
            cell("Escolaridade", m.educationLevel || m.academicFormation, 3),
            cell("Tipo Sanguíneo", m.bloodType, 2),
            cell("Título de Eleitor", m.voterTitle, 2),
            cell("Zona / Seção", [m.voterZone, m.voterSection].filter(Boolean).join(" / "), 2),
          ].join("")
        )}
        ${section(
          "DADOS ECLESIÁSTICOS",
          [
            cell("Cargo / Função", m.role, 3),
            cell("Data de Admissão", m.memberSince ? formatIsoDateBr(m.memberSince) : "", 3),
            cell("Igreja / Congregação", m.congregation, 6),
            cell("Data de Batismo", m.baptismDate ? formatIsoDateBr(m.baptismDate) : "", 3),
            cell("Local de Batismo", baptismOccurrence?.locality, 3),
            cell("Data de Conversão", conversionOccurrence ? formatIsoDateBr(conversionOccurrence.date) : "", 3),
            cell("Religião Anterior", m.religiousOrigin, 3),
          ].join("")
        )}
        ${section(
          "ENDEREÇO",
          [
            cell("CEP", m.cep, 2),
            cell("Logradouro", m.address, 3),
            cell("Nº", m.addressNumber, 1),
            cell("Complemento", m.complement, 3),
            cell("Bairro", m.neighborhood, 3),
            cell("Cidade", m.city, 3),
            cell("UF", m.state, 1),
            cell("País", m.country, 2),
          ].join("")
        )}
        ${section(
          "CONTATO",
          [cell("Telefone / Celular", phones || m.phone, 4), cell("E-mail", m.email, 2)].join("")
        )}
        ${section(
          "FAMÍLIA",
          [
            cell("Cônjuge", m.spouseName, 4),
            cell("Data de Casamento", m.marriageDate ? formatIsoDateBr(m.marriageDate) : "", 2),
            cell("Filhos", children, 6),
          ].join("")
        )}
        ${section("OBSERVAÇÕES", cell("", m.notes, 6))}
        <footer>
          <div class="sig">Assinatura do Membro</div>
          <div class="sig">Assinatura do Pastor/Secretário</div>
        </footer>
        <div class="date">Data: ____/____/________</div>
        <div class="gen">Ficha Cadastral Resumida emitida em ${escapeHtmlSec(issuedBr)} pela Secretaria</div>
      </article>`;
    })
    .join("");

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8" /><title>Ficha Cadastral — ${escapeHtmlSec(params.churchName)}</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  body { font-family: Arial, sans-serif; color: #111; margin: 0; }
  .ficha { page-break-after: always; }
  .ficha:last-child { page-break-after: auto; }
  header { display: flex; justify-content: space-between; border-bottom: 2px solid #111; padding-bottom: 8px; margin-bottom: 10px; }
  .church { font-size: 11px; }
  header h2 { font-size: 17px; margin: 2px 0; letter-spacing: .04em; }
  .sub { font-size: 11px; color: #334155; }
  .hdr-right { text-align: right; font-size: 11px; }
  .hdr-right span { color: #475569; margin-right: 4px; }
  .hdr-right strong { border-bottom: 1px solid #111; padding: 0 10px; }
  .photo { width: 30mm; height: 40mm; object-fit: cover; border: 1px solid #64748b; margin-top: 6px; }
  .photo.empty { display: inline-flex; align-items: center; justify-content: center; color: #64748b; font-size: 9px; border-style: dashed; }
  h3 { font-size: 12px; margin: 12px 0 6px; border-bottom: 1px solid #94a3b8; padding-bottom: 2px; }
  .grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px 12px; }
  .c span { display: block; font-size: 8.5px; text-transform: uppercase; color: #475569; }
  .c strong { display: block; font-size: 12px; font-weight: 600; border-bottom: 1px solid #cbd5e1; min-height: 16px; padding-bottom: 2px; }
  footer { display: flex; justify-content: space-between; gap: 40px; margin-top: 34px; }
  .sig { flex: 1; border-top: 1px solid #111; padding-top: 4px; text-align: center; font-size: 11px; }
  .date { text-align: center; font-size: 11px; margin-top: 14px; }
  .gen { text-align: right; font-size: 9px; color: #64748b; margin-top: 10px; }
</style></head><body>
  ${cards || "<p>Nenhuma pessoa para os filtros selecionados.</p>"}
  <script>window.print()</script>
</body></html>`;
}
