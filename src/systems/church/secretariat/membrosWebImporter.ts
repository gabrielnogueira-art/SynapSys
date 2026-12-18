import type {
  AuxCatalogItem,
  AuxCatalogKey,
  FullChurchUnit,
  FullSecretariatMember,
} from "./secretariatTypes";

export interface ParsedMembrosWebRow {
  matricula?: number;
  name: string;
  phone?: string;
  birthDate?: string;
  congregation?: string;
  role?: string;
  address?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  cep?: string;
  cpf?: string;
  rg?: string;
  email?: string;
  maritalStatus?: string;
  memberSince?: string;
  baptismDate?: string;
  marriageDate?: string;
  spouseName?: string;
  profession?: string;
  gender?: "M" | "F";
  status?: string;
  educationLevel?: string;
  fatherName?: string;
  motherName?: string;
  personType?: string;
  notes?: string;
}

export type MembrosWebMemberField = keyof ParsedMembrosWebRow;

export interface MembrosWebColumnAudit {
  header: string;
  field: MembrosWebMemberField | null;
  fieldLabel: string;
  nonEmptyRows: number;
}

export interface ParseMembrosWebMembersResult {
  delimiter: string;
  headers: string[];
  rows: ParsedMembrosWebRow[];
  skippedRows: number;
  columnAudits: MembrosWebColumnAudit[];
  blockingProblems: string[];
  warnings: string[];
}

export interface ParsedChurchesRow {
  code: string;
  name: string;
  sectorRegional?: string;
  hierarchy?: string;
  city?: string;
  state?: string;
  status?: string;
  address?: string;
  neighborhood?: string;
  cep?: string;
  cnpj?: string;
  phone1Number?: string;
  email?: string;
}

export interface CsvDecodeResult {
  text: string;
  encoding: "utf-8" | "windows-1252";
  isBinaryOle2: boolean;
  isZipXlsx: boolean;
}

export function decodeFileBufferSmart(buffer: ArrayBuffer): CsvDecodeResult {
  const bytes = new Uint8Array(buffer);
  const isBinaryOle2 =
    bytes.length >= 4 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0;
  const isZipXlsx =
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04;

  if (isBinaryOle2 || isZipXlsx) {
    return { text: "", encoding: "utf-8", isBinaryOle2, isZipXlsx };
  }

  let utf8 = "";
  try {
    utf8 = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  } catch {
    utf8 = "";
  }
  const hasReplacement = utf8.includes("\uFFFD");
  if (!hasReplacement && utf8.length > 0) {
    return { text: utf8.replace(/^\uFEFF/, ""), encoding: "utf-8", isBinaryOle2: false, isZipXlsx: false };
  }
  let win1252 = "";
  try {
    win1252 = new TextDecoder("windows-1252").decode(bytes);
  } catch {
    // Fallback manual latin1 decode
    const parts: string[] = [];
    for (let i = 0; i < bytes.length; i++) parts.push(String.fromCharCode(bytes[i]));
    win1252 = parts.join("");
  }
  return { text: win1252.replace(/^\uFEFF/, ""), encoding: "windows-1252", isBinaryOle2: false, isZipXlsx: false };
}

function normalizeHeaderKey(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

const MEMBER_FIELD_DEFINITIONS: Array<{
  field: MembrosWebMemberField;
  label: string;
  aliases: string[];
}> = [
  { field: "matricula", label: "Matrícula", aliases: ["id", "matricula", "cod", "codigo", "matriculadapessoa"] },
  { field: "name", label: "Nome", aliases: ["nome", "name", "nomedapessoa", "pessoa", "membro"] },
  { field: "phone", label: "Telefone", aliases: ["fone", "telefone", "celular", "whatsapp", "contato"] },
  { field: "birthDate", label: "Data de nascimento", aliases: ["dtnascimento", "datanascimento", "nascimento", "dtnasc"] },
  { field: "congregation", label: "Igreja / congregação", aliases: ["igreja", "congregacao", "unidade", "nomeigreja"] },
  { field: "role", label: "Cargo", aliases: ["cargo", "cargoeclesiastico", "funcao"] },
  { field: "address", label: "Endereço", aliases: ["endereco", "logradouro", "rua"] },
  { field: "neighborhood", label: "Bairro", aliases: ["bairro"] },
  { field: "city", label: "Cidade", aliases: ["cidade", "municipio"] },
  { field: "state", label: "UF", aliases: ["estado", "uf"] },
  { field: "cep", label: "CEP", aliases: ["cep"] },
  { field: "cpf", label: "CPF", aliases: ["cpf", "documento", "cpfcnpj"] },
  { field: "rg", label: "RG / identidade", aliases: ["identidade", "rg"] },
  { field: "email", label: "E-mail", aliases: ["email", "correioeletronico"] },
  { field: "maritalStatus", label: "Estado civil", aliases: ["estadocivil", "civil"] },
  { field: "memberSince", label: "Data de cadastro / admissão", aliases: ["dtcadastro", "datacadastro", "dtadmissao", "admissao"] },
  { field: "baptismDate", label: "Data de batismo", aliases: ["dtbatismo", "databatismo", "batismo"] },
  { field: "marriageDate", label: "Data de casamento", aliases: ["dtcasamento", "datacasamento", "casamento"] },
  { field: "spouseName", label: "Cônjuge", aliases: ["conjuge", "esposo", "esposa"] },
  { field: "profession", label: "Profissão", aliases: ["profissao", "ocupacao"] },
  { field: "gender", label: "Sexo", aliases: ["sexo", "genero"] },
  { field: "status", label: "Situação do membro", aliases: ["situacao", "status", "situacaodomembro"] },
  { field: "educationLevel", label: "Escolaridade", aliases: ["graudeinstrucao", "escolaridade", "instrucao"] },
  { field: "fatherName", label: "Nome do pai", aliases: ["pai", "nomepai", "nomedopai"] },
  { field: "motherName", label: "Nome da mãe", aliases: ["mae", "nomemae", "nomedamae"] },
  { field: "personType", label: "Tipo de pessoa", aliases: ["tipopessoa", "tipodepessoa", "tipo"] },
  { field: "notes", label: "Observações", aliases: ["observacao", "observacoes", "historico"] },
];

const MEMBER_FIELD_BY_ALIAS = new Map<string, (typeof MEMBER_FIELD_DEFINITIONS)[number]>();
MEMBER_FIELD_DEFINITIONS.forEach((definition) => {
  definition.aliases.forEach((alias) => MEMBER_FIELD_BY_ALIAS.set(alias, definition));
});

export function detectCsvDelimiter(headerLine: string): string {
  const semi = (headerLine.match(/;/g) || []).length;
  const comma = (headerLine.match(/,/g) || []).length;
  const tab = (headerLine.match(/\t/g) || []).length;
  if (semi >= comma && semi >= tab && semi > 0) return ";";
  if (comma >= tab && comma > 0) return ",";
  if (tab > 0) return "\t";
  return ";";
}

/**
 * Lê a matriz do CSV. O Membros Web só coloca aspas em volta do campo quando ele
 * contém o separador, e deixa aspas soltas no meio do texto (ex.: RUA "A", SANT" ANNA).
 * Por isso uma aspa só abre um campo quando é o primeiro caractere dele e só o fecha
 * quando vem seguida de separador ou fim de linha; qualquer outra aspa é texto.
 */
function parseCsvCells(clean: string, delimiter: string, honorQuotes: boolean): string[][] {
  const matrix: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  const endsCell = (ch: string | undefined) => ch === undefined || ch === delimiter || ch === "\n";
  const pushRow = () => {
    row.push(cell.trim());
    if (row.some((v) => v.length > 0)) matrix.push(row);
    row = [];
    cell = "";
  };

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i++;
        } else if (endsCell(clean[i + 1])) {
          inQuotes = false;
        } else {
          cell += ch;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"' && honorQuotes && cell.trim() === "") {
      inQuotes = true;
      cell = "";
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n") {
      pushRow();
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) pushRow();
  return matrix;
}

/** Um campo maior que isto indica aspa sem fechamento engolindo linhas inteiras. */
const MAX_SANE_CELL_LENGTH = 4000;

export function parseCsvMatrix(text: string): { delimiter: string; headers: string[]; rows: string[][] } {
  const clean = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const firstNl = clean.indexOf("\n");
  const firstLine = firstNl >= 0 ? clean.slice(0, firstNl) : clean;
  const delimiter = detectCsvDelimiter(firstLine);

  let matrix = parseCsvCells(clean, delimiter, true);
  if (matrix.some((r) => r.some((c) => c.length > MAX_SANE_CELL_LENGTH))) {
    // Uma aspa sem fechamento não pode desativar as aspas válidas do arquivo inteiro.
    // Recupera cada linha isoladamente e só ignora as aspas da linha realmente quebrada.
    const expectedColumns = parseCsvCells(firstLine, delimiter, false)[0]?.length ?? 0;
    matrix = clean.split("\n").flatMap((line) => {
      const quoted = parseCsvCells(line, delimiter, true)[0];
      if (!quoted) return [];
      if (quoted.length === expectedColumns) return [quoted];
      const withoutQuotes = parseCsvCells(line, delimiter, false)[0];
      return [withoutQuotes && withoutQuotes.length === expectedColumns ? withoutQuotes : quoted];
    });
  }

  if (matrix.length === 0) {
    return { delimiter, headers: [], rows: [] };
  }
  const [headers, ...rows] = matrix;
  return { delimiter, headers, rows };
}

export function parseFlexibleBrDate(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const s = raw.trim().split(" ")[0];
  if (!s) return undefined;

  let dd: string;
  let mm: string;
  let yyyy: string;
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const br = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (iso) {
    yyyy = iso[1];
    mm = iso[2];
    dd = iso[3];
  } else if (br) {
    dd = br[1].padStart(2, "0");
    mm = br[2].padStart(2, "0");
    yyyy = br[3];
    if (yyyy.length === 2) {
      const n = Number(yyyy);
      yyyy = n >= 30 ? `19${yyyy}` : `20${yyyy}`;
    }
  } else {
    return undefined;
  }

  const day = Number(dd);
  const mon = Number(mm);
  const yr = Number(yyyy);
  if (mon < 1 || mon > 12 || day < 1 || yr < 1880 || yr > 2100) return undefined;
  const lastDay = new Date(Date.UTC(yr, mon, 0)).getUTCDate();
  if (day > lastDay) return undefined;
  return `${yyyy}-${mm}-${dd}`;
}

function parseGenderValue(raw: string | undefined): "M" | "F" | undefined {
  if (!raw) return undefined;
  const up = raw.trim().toUpperCase();
  if (up === "M" || up.startsWith("MASC")) return "M";
  if (up === "F" || up.startsWith("FEM")) return "F";
  return undefined;
}

function cleanTextValue(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const v = raw.trim();
  if (!v || v === "-" || v === "--" || v.toLowerCase() === "null" || v.toLowerCase() === "não consta") {
    return undefined;
  }
  return v;
}

export function parseMembrosWebMembersCsv(text: string): ParseMembrosWebMembersResult {
  const { delimiter, headers, rows } = parseCsvMatrix(text);
  if (headers.length === 0) {
    return {
      delimiter,
      headers: [],
      rows: [],
      skippedRows: 0,
      columnAudits: [],
      blockingProblems: ["O arquivo não possui cabeçalho."],
      warnings: [],
    };
  }

  const colIndex = new Map<string, number>();
  const columnAudits: MembrosWebColumnAudit[] = headers.map((header, index) => {
    const normalized = normalizeHeaderKey(header);
    colIndex.set(normalized, index);
    const definition = MEMBER_FIELD_BY_ALIAS.get(normalized);
    return {
      header,
      field: definition?.field ?? null,
      fieldLabel: definition?.label ?? "Não importada",
      nonEmptyRows: 0,
    };
  });

  const columnsByField = new Map<MembrosWebMemberField, string[]>();
  columnAudits.forEach((audit) => {
    if (!audit.field) return;
    const columns = columnsByField.get(audit.field) ?? [];
    columns.push(audit.header);
    columnsByField.set(audit.field, columns);
  });

  const pick = (r: string[], field: MembrosWebMemberField): string | undefined => {
    const definition = MEMBER_FIELD_DEFINITIONS.find((candidate) => candidate.field === field);
    for (const alias of definition?.aliases ?? []) {
      const idx = colIndex.get(alias);
      if (idx !== undefined && r[idx] !== undefined && r[idx].trim() !== "") return r[idx].trim();
    }
    return undefined;
  };

  type Issue = { count: number; examples: number[] };
  const issue = (): Issue => ({ count: 0, examples: [] });
  const track = (target: Issue, recordNumber: number) => {
    target.count++;
    if (target.examples.length < 5) target.examples.push(recordNumber);
  };
  const describe = (label: string, target: Issue) =>
    `${label}: ${target.count} registro(s)${target.examples.length ? ` (ex.: registros ${target.examples.join(", ")})` : ""}.`;

  const invalidMatriculas = issue();
  const extraColumns = issue();
  const duplicateMatriculas = issue();
  const missingNames = issue();
  const missingMatriculas = issue();
  const invalidDates: Array<{ field: MembrosWebMemberField; label: string; issue: Issue }> = [
    { field: "birthDate", label: "Data de nascimento inválida", issue: issue() },
    { field: "memberSince", label: "Data de cadastro inválida", issue: issue() },
    { field: "baptismDate", label: "Data de batismo inválida", issue: issue() },
    { field: "marriageDate", label: "Data de casamento inválida", issue: issue() },
  ];
  const seenMatriculas = new Set<number>();

  const parsed: ParsedMembrosWebRow[] = [];
  let skippedRows = 0;

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    const r = rows[rowIndex];
    const recordNumber = rowIndex + 1;
    if (r.length > headers.length) track(extraColumns, recordNumber);
    columnAudits.forEach((audit, index) => {
      if (r[index]?.trim()) audit.nonEmptyRows++;
    });

    const rawName = cleanTextValue(pick(r, "name"));
    const rawId = pick(r, "matricula");
    const normalizedId = rawId?.replace(/[.\s]/g, "") ?? "";
    const matriculaNum = /^\d+$/.test(normalizedId) ? Number(normalizedId) : NaN;
    const matricula = Number.isSafeInteger(matriculaNum) && matriculaNum > 0 ? matriculaNum : undefined;
    if (rawId && !matricula) track(invalidMatriculas, recordNumber);
    if (matricula) {
      if (seenMatriculas.has(matricula)) track(duplicateMatriculas, recordNumber);
      seenMatriculas.add(matricula);
    } else {
      track(missingMatriculas, recordNumber);
    }
    if (!rawName) track(missingNames, recordNumber);

    if (!rawName && !matricula) {
      skippedRows++;
      continue;
    }

    const address = cleanTextValue(pick(r, "address"));
    let cep = cleanTextValue(pick(r, "cep"));
    if (!cep && address) {
      const cepMatch = address.match(/\b(\d{5}-?\d{3})\b/);
      if (cepMatch) cep = cepMatch[1];
    }

    const dateValue = (field: MembrosWebMemberField): string | undefined => {
      const raw = cleanTextValue(pick(r, field));
      const value = parseFlexibleBrDate(raw);
      if (raw && !value) {
        const target = invalidDates.find((candidate) => candidate.field === field);
        if (target) track(target.issue, recordNumber);
      }
      return value;
    };

    const item: ParsedMembrosWebRow = {
      matricula,
      name: rawName || `Membro #${matricula}`,
      phone: cleanTextValue(pick(r, "phone")),
      birthDate: dateValue("birthDate"),
      // Espaços repetidos no nome da igreja criariam uma congregação duplicada.
      congregation: cleanTextValue(pick(r, "congregation"))?.replace(/\s+/g, " "),
      role: cleanTextValue(pick(r, "role")),
      address,
      neighborhood: cleanTextValue(pick(r, "neighborhood")),
      city: cleanTextValue(pick(r, "city")),
      state: cleanTextValue(pick(r, "state")),
      cep,
      cpf: cleanTextValue(pick(r, "cpf")),
      rg: cleanTextValue(pick(r, "rg")),
      email: cleanTextValue(pick(r, "email")),
      maritalStatus: cleanTextValue(pick(r, "maritalStatus")),
      memberSince: dateValue("memberSince"),
      baptismDate: dateValue("baptismDate"),
      marriageDate: dateValue("marriageDate"),
      spouseName: cleanTextValue(pick(r, "spouseName")),
      profession: cleanTextValue(pick(r, "profession")),
      gender: parseGenderValue(pick(r, "gender")),
      status: cleanTextValue(pick(r, "status")),
      educationLevel: cleanTextValue(pick(r, "educationLevel")),
      fatherName: cleanTextValue(pick(r, "fatherName")),
      motherName: cleanTextValue(pick(r, "motherName")),
      personType: cleanTextValue(pick(r, "personType")),
      notes: cleanTextValue(pick(r, "notes")),
    };

    parsed.push(item);
  }

  const blockingProblems: string[] = [];
  columnsByField.forEach((columns, field) => {
    if (columns.length > 1) {
      const label = MEMBER_FIELD_DEFINITIONS.find((definition) => definition.field === field)?.label ?? field;
      blockingProblems.push(`Mais de uma coluna aponta para ${label}: ${columns.join(", ")}.`);
    }
  });
  if (invalidMatriculas.count) blockingProblems.push(describe("Matrícula inválida", invalidMatriculas));
  if (extraColumns.count) {
    blockingProblems.push(describe("Colunas extras; possível deslocamento de dados", extraColumns));
  }
  if (duplicateMatriculas.count) blockingProblems.push(describe("Matrícula duplicada no mesmo arquivo", duplicateMatriculas));
  if (missingNames.count) blockingProblems.push(describe("Nome ausente", missingNames));
  invalidDates.forEach(({ label, issue: target }) => {
    if (target.count) blockingProblems.push(describe(label, target));
  });
  if (skippedRows) blockingProblems.push(`${skippedRows} registro(s) sem nome e matrícula válidos.`);
  if (!columnsByField.has("name") && !columnsByField.has("matricula")) {
    blockingProblems.push("O cabeçalho precisa ter uma coluna de nome ou matrícula reconhecida.");
  }

  const warnings: string[] = [];
  if (missingMatriculas.count) {
    warnings.push(describe("Registros sem matrícula; a mesclagem por CPF será tentada", missingMatriculas));
  }
  const ignoredWithValues = columnAudits.filter((audit) => !audit.field && audit.nonEmptyRows > 0);
  if (ignoredWithValues.length) {
    warnings.push(
      `Colunas não importadas: ${ignoredWithValues.map((audit) => audit.header).join(", ")}. Confira se alguma métrica depende delas.`
    );
  }

  return { delimiter, headers, rows: parsed, skippedRows, columnAudits, blockingProblems, warnings };
}

export function parseMembrosWebChurchesCsv(text: string): {
  delimiter: string;
  headers: string[];
  rows: ParsedChurchesRow[];
} {
  const { delimiter, headers, rows } = parseCsvMatrix(text);
  if (headers.length === 0) return { delimiter, headers: [], rows: [] };

  const colIndex = new Map<string, number>();
  headers.forEach((h, i) => colIndex.set(normalizeHeaderKey(h), i));
  const pick = (r: string[], aliases: string[]): string | undefined => {
    for (const a of aliases) {
      const idx = colIndex.get(a);
      if (idx !== undefined && r[idx] && r[idx].trim()) return r[idx].trim();
    }
    return undefined;
  };

  const out: ParsedChurchesRow[] = [];
  rows.forEach((r, idx) => {
    const name = cleanTextValue(pick(r, ["nome", "igreja", "congregacao", "nomeigreja", "razaosocial"]));
    if (!name) return;
    out.push({
      code: cleanTextValue(pick(r, ["codigo", "cod", "id", "codigoigreja"])) || String(idx + 1),
      name,
      sectorRegional: cleanTextValue(pick(r, ["setor", "regional", "setorregional"])) || "NÃO DECLARADO",
      hierarchy: cleanTextValue(pick(r, ["hierarquia", "tipo"])) || "CONGREGACAO",
      city: cleanTextValue(pick(r, ["cidade", "municipio"])) || "-",
      state: cleanTextValue(pick(r, ["estado", "uf"])),
      status: cleanTextValue(pick(r, ["situacao", "status"])) || "Ativa",
      address: cleanTextValue(pick(r, ["endereco", "logradouro"])),
      neighborhood: cleanTextValue(pick(r, ["bairro"])),
      cep: cleanTextValue(pick(r, ["cep"])),
      cnpj: cleanTextValue(pick(r, ["cnpj"])),
      phone1Number: cleanTextValue(pick(r, ["fone", "telefone", "celular"])),
      email: cleanTextValue(pick(r, ["email"])),
    });
  });
  return { delimiter, headers, rows: out };
}

function compactMember(m: FullSecretariatMember): FullSecretariatMember {
  const out: Record<string, unknown> = {};
  (Object.keys(m) as Array<keyof FullSecretariatMember>).forEach((k) => {
    const v = m[k];
    if (v !== undefined && v !== "") {
      out[k] = v;
    }
  });
  return out as unknown as FullSecretariatMember;
}

export interface MergeMembersBatchResult {
  members: FullSecretariatMember[];
  nextMatricula: number;
  createdCount: number;
  updatedCount: number;
  detectedCongregations: string[];
  detectedRoles: string[];
  detectedProfessions: string[];
  detectedNeighborhoods: string[];
  detectedCities: string[];
}

/**
 * Mescla deterministicamente um lote importado do Membros Web com a base atual.
 * - Match primário por `matricula` (Id do Membros Web).
 * - Match secundário por `cpf` (apenas dígitos, 11 chars) quando matrícula não vier.
 * - Nunca apaga campos já preenchidos quando a coluna no novo arquivo estiver vazia
 *   (permitindo mesclar vários arquivos CSV diferentes sobre a mesma base!).
 */
export function mergeImportedMembersBatch(
  existingMembers: FullSecretariatMember[],
  incomingRows: ParsedMembrosWebRow[],
  options?: {
    defaultCongregation?: string;
    defaultStatus?: string;
    overwriteExistingFields?: boolean;
  }
): MergeMembersBatchResult {
  const defaultCong = options?.defaultCongregation || "Igreja Sede";
  const defaultStatus = options?.defaultStatus || "Não informado";
  const overwrite = options?.overwriteExistingFields === true;

  const byMatricula = new Map<number, number>();
  const byCpf = new Map<string, number>();
  const result: FullSecretariatMember[] = existingMembers.map((m, idx) => {
    if (m.matricula && m.matricula > 0) byMatricula.set(m.matricula, idx);
    const digits = (m.cpf || "").replace(/\D/g, "");
    if (digits.length === 11) byCpf.set(digits, idx);
    // Mantém a referência: só pessoas realmente alteradas são regravadas na camada relacional.
    return m;
  });

  let maxMatricula = result.reduce((mx, m) => Math.max(mx, m.matricula || 0), 0);
  let createdCount = 0;
  let updatedCount = 0;

  const congSet = new Set<string>();
  const roleSet = new Set<string>();
  const profSet = new Set<string>();
  const bairroSet = new Set<string>();
  const citySet = new Set<string>();

  const nowIso = new Date().toISOString();

  for (let i = 0; i < incomingRows.length; i++) {
    const row = incomingRows[i];
    if (row.congregation) congSet.add(row.congregation);
    if (row.role) roleSet.add(row.role);
    if (row.profession) profSet.add(row.profession);
    if (row.neighborhood) bairroSet.add(row.neighborhood);
    if (row.city) citySet.add(row.city);

    const cpfDigits = (row.cpf || "").replace(/\D/g, "");
    let matchIdx: number | undefined;
    if (row.matricula && byMatricula.has(row.matricula)) {
      matchIdx = byMatricula.get(row.matricula);
    } else if (!row.matricula && cpfDigits.length === 11 && byCpf.has(cpfDigits)) {
      // Só casa por CPF quando o arquivo não traz matrícula: no Membros Web há pessoas
      // distintas com o mesmo CPF (dependentes, CPF genérico) e elas não podem ser fundidas.
      matchIdx = byCpf.get(cpfDigits);
    }

    if (matchIdx !== undefined) {
      const prev = result[matchIdx];
      const pickField = <T,>(incoming: T | undefined, current: T | undefined): T | undefined => {
        if (incoming === undefined || incoming === "") return current;
        if (overwrite) return incoming;
        return current !== undefined && current !== "" ? current : incoming;
      };

      const merged: FullSecretariatMember = compactMember({
        ...prev,
        matricula: prev.matricula ?? row.matricula,
        name: pickField(row.name, prev.name) || prev.name,
        phone: pickField(row.phone, prev.phone) || prev.phone || "",
        birthDate: pickField(row.birthDate, prev.birthDate),
        congregation: pickField(row.congregation, prev.congregation) || prev.congregation,
        role: pickField(row.role, prev.role) || prev.role,
        address: pickField(row.address, prev.address),
        neighborhood: pickField(row.neighborhood, prev.neighborhood),
        city: pickField(row.city, prev.city),
        state: pickField(row.state, prev.state),
        cep: pickField(row.cep, prev.cep),
        cpf: pickField(row.cpf, prev.cpf),
        rg: pickField(row.rg, prev.rg),
        email: pickField(row.email, prev.email),
        maritalStatus: pickField(row.maritalStatus, prev.maritalStatus),
        memberSince: pickField(row.memberSince, prev.memberSince),
        baptismDate: pickField(row.baptismDate, prev.baptismDate),
        marriageDate: pickField(row.marriageDate, prev.marriageDate),
        spouseName: pickField(row.spouseName, prev.spouseName),
        profession: pickField(row.profession, prev.profession),
        gender: pickField(row.gender, prev.gender),
        status: pickField(row.status, prev.status) || prev.status,
        educationLevel: pickField(row.educationLevel, prev.educationLevel),
        fatherName: pickField(row.fatherName, prev.fatherName),
        motherName: pickField(row.motherName, prev.motherName),
        personType: pickField(row.personType, prev.personType),
        notes: pickField(row.notes, prev.notes),
        updatedAt: nowIso,
      });

      result[matchIdx] = merged;
      if (merged.matricula) maxMatricula = Math.max(maxMatricula, merged.matricula);
      updatedCount++;
    } else {
      const assignedMatricula = row.matricula ?? ++maxMatricula;
      if (assignedMatricula > maxMatricula) maxMatricula = assignedMatricula;

      const created: FullSecretariatMember = compactMember({
        id: `smw-${assignedMatricula}-${i}`,
        matricula: assignedMatricula,
        personCategory:
          row.personType?.toUpperCase() === "CONGREGADO" || row.role?.toUpperCase() === "CONGREGADO"
            ? "outro"
            : "membro",
        name: row.name,
        role: row.role || "MEMBRO",
        congregation: row.congregation || defaultCong,
        status: row.status || defaultStatus,
        phone: row.phone || "",
        birthDate: row.birthDate,
        address: row.address,
        neighborhood: row.neighborhood,
        city: row.city,
        state: row.state,
        cep: row.cep,
        cpf: row.cpf,
        rg: row.rg,
        email: row.email,
        maritalStatus: row.maritalStatus,
        memberSince: row.memberSince,
        baptismDate: row.baptismDate,
        marriageDate: row.marriageDate,
        spouseName: row.spouseName,
        profession: row.profession,
        gender: row.gender,
        educationLevel: row.educationLevel,
        fatherName: row.fatherName,
        motherName: row.motherName,
        personType: row.personType,
        notes: row.notes,
        createdAt: row.memberSince ? `${row.memberSince}T12:00:00.000Z` : nowIso,
        updatedAt: nowIso,
        createdBy: "IMPORTADOR_SMW",
      });

      const nextIdx = result.length;
      result.push(created);
      byMatricula.set(assignedMatricula, nextIdx);
      if (cpfDigits.length === 11) byCpf.set(cpfDigits, nextIdx);
      createdCount++;
    }
  }

  return {
    members: result,
    nextMatricula: maxMatricula + 1,
    createdCount,
    updatedCount,
    detectedCongregations: [...congSet].sort((a, b) => a.localeCompare(b, "pt-BR")),
    detectedRoles: [...roleSet].sort((a, b) => a.localeCompare(b, "pt-BR")),
    detectedProfessions: [...profSet].sort((a, b) => a.localeCompare(b, "pt-BR")),
    detectedNeighborhoods: [...bairroSet].sort((a, b) => a.localeCompare(b, "pt-BR")),
    detectedCities: [...citySet].sort((a, b) => a.localeCompare(b, "pt-BR")),
  };
}

export function mergeImportedUnitsBatch(
  existingUnits: FullChurchUnit[],
  incoming: ParsedChurchesRow[]
): { units: FullChurchUnit[]; createdCount: number; updatedCount: number } {
  const byKey = new Map<string, number>();
  const out: FullChurchUnit[] = existingUnits.map((u, idx) => {
    byKey.set(u.name.trim().toLowerCase(), idx);
    if (u.code?.trim()) byKey.set(`code:${u.code.trim().toLowerCase()}`, idx);
    return { ...u };
  });

  let createdCount = 0;
  let updatedCount = 0;

  for (let i = 0; i < incoming.length; i++) {
    const row = incoming[i];
    const nameKey = row.name.trim().toLowerCase();
    const codeKey = `code:${row.code.trim().toLowerCase()}`;
    const existingIdx = byKey.get(codeKey) ?? byKey.get(nameKey);

    if (existingIdx !== undefined) {
      const prev = out[existingIdx];
      out[existingIdx] = {
        ...prev,
        code: row.code || prev.code,
        name: row.name || prev.name,
        sectorRegional: row.sectorRegional || prev.sectorRegional,
        hierarchy: row.hierarchy || prev.hierarchy,
        city: row.city && row.city !== "-" ? row.city : prev.city,
        state: row.state || prev.state,
        status: row.status || prev.status,
        address: row.address || prev.address,
        neighborhood: row.neighborhood || prev.neighborhood,
        cep: row.cep || prev.cep,
        cnpj: row.cnpj || prev.cnpj,
        phone1Number: row.phone1Number || prev.phone1Number,
        email: row.email || prev.email,
      };
      updatedCount++;
    } else {
      const created: FullChurchUnit = {
        id: `un-smw-${Date.now()}-${i}`,
        code: row.code,
        name: row.name,
        sectorRegional: row.sectorRegional || "NÃO DECLARADO",
        hierarchy: row.hierarchy || "CONGREGACAO",
        city: row.city || "-",
        state: row.state,
        status: row.status || "Ativa",
        address: row.address,
        neighborhood: row.neighborhood,
        cep: row.cep,
        cnpj: row.cnpj,
        phone1Number: row.phone1Number,
        email: row.email,
        serviceSchedules: [],
        contacts: [],
        createdBy: "IMPORTADOR_SMW",
        createdAt: new Date().toISOString(),
      };
      const idx = out.length;
      out.push(created);
      byKey.set(nameKey, idx);
      byKey.set(codeKey, idx);
      createdCount++;
    }
  }

  return { units: out, createdCount, updatedCount };
}

export function enrichAuxCatalogsFromImport(
  auxCatalogs: Record<AuxCatalogKey, AuxCatalogItem[]>,
  detected: {
    roles?: string[];
    professions?: string[];
    neighborhoods?: string[];
    cities?: string[];
  }
): Record<AuxCatalogKey, AuxCatalogItem[]> {
  const next: Record<AuxCatalogKey, AuxCatalogItem[]> = { ...auxCatalogs };
  const nowIso = new Date().toISOString();

  const appendMissing = (key: AuxCatalogKey, values?: string[]) => {
    if (!values || values.length === 0) return;
    const list = [...(next[key] ?? [])];
    const existing = new Set(list.map((i) => i.name.trim().toLowerCase()));
    let changed = false;
    for (const v of values) {
      const clean = v.trim();
      if (!clean || existing.has(clean.toLowerCase())) continue;
      existing.add(clean.toLowerCase());
      list.push({
        id: `${key}-imp-${list.length + 1}-${Math.random().toString(36).slice(2, 6)}`,
        code: String(list.length + 1),
        name: clean,
        active: true,
        createdBy: "IMPORTADOR_SMW",
        createdAt: nowIso,
      });
      changed = true;
    }
    if (changed) next[key] = list;
  };

  appendMissing("cargosEclesiasticos", detected.roles);
  appendMissing("profissoes", detected.professions);
  appendMissing("bairros", detected.neighborhoods);
  appendMissing("cidades", detected.cities);

  return next;
}
