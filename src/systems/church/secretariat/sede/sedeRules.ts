/** Regras puras das áreas exclusivas da Igreja Sede (sem React nem Supabase). */
export type SedeArea = "certificados" | "atas" | "patrimonio" | "ibe" | "jornais" | "revistas" | "caravanas" | "departamentos" | "estoque";

const TAG = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

/** Lista as marcações {{assim}} de um texto, sem repetir e na ordem em que aparecem. */
export function templateTags(text: string): string[] {
  const seen: string[] = [];
  for (const m of (text ?? "").matchAll(TAG)) if (!seen.includes(m[1])) seen.push(m[1]);
  return seen;
}

/** Troca cada {{marcação}} pelo valor informado; marcação sem valor fica em branco. */
export function renderTemplate(text: string, vars: Record<string, string | number | undefined | null>): string {
  return (text ?? "").replace(TAG, (_, key: string) => String(vars[key] ?? "").trim());
}

export function missingTags(text: string, vars: Record<string, unknown>): string[] {
  return templateTags(text).filter((t) => !String(vars[t] ?? "").trim());
}

const num = (v: unknown) => { const n = Number(String(v ?? "").replace(",", ".")); return Number.isFinite(n) ? n : 0; };
export const toNumber = num;
const cents = (v: number) => Math.round(v * 100) / 100;

/** Jornais e revistas: o que foi pedido, retirado e pago por congregação. */
export function consignmentSummary(d: { quantity?: unknown; unitPrice?: unknown; pickedUp?: unknown; paid?: unknown }) {
  const quantity = num(d.quantity), pickedUp = num(d.pickedUp), paid = num(d.paid);
  const total = cents(quantity * num(d.unitPrice));
  const balance = cents(total - paid);
  const payment = total > 0 && balance <= 0 ? "Quitado" : paid > 0 ? "Parcial" : "Pendente";
  const pickup = quantity > 0 && pickedUp >= quantity ? "Retirado" : pickedUp > 0 ? "Parcial" : "Não retirado";
  return { quantity, pickedUp, paid, total, balance: Math.max(balance, 0), payment, pickup };
}

/** Estoque: repor quando a quantidade chega ao mínimo definido. */
export function needsRestock(d: { quantity?: unknown; minimum?: unknown }) {
  return num(d.minimum) > 0 && num(d.quantity) <= num(d.minimum);
}

/** Tesouraria de departamento: entradas menos saídas. */
export function ledgerBalance(entries: Array<{ type?: string; amount?: unknown }>) {
  const income = cents(entries.filter((e) => e.type === "Entrada").reduce((s, e) => s + num(e.amount), 0));
  const expense = cents(entries.filter((e) => e.type !== "Entrada").reduce((s, e) => s + num(e.amount), 0));
  return { income, expense, balance: cents(income - expense) };
}

/** Caravana: só inscrição confirmada pela Secretaria ocupa vaga; pendentes formam fila; 0 vagas = sem limite. */
export function seatsLeft(seats: unknown, statuses: string[]): number | null {
  const total = Math.floor(num(seats));
  if (total <= 0) return null;
  return Math.max(total - statuses.filter((s) => s === "confirmada").length, 0);
}

/** Idade completa em uma data de referência (AAAA-MM-DD); null se a data for inválida. */
export function ageOn(birthDate: string, refDate: string): number | null {
  const [by, bm, bd] = (birthDate ?? "").split("-").map(Number);
  const [y, m, d] = (refDate ?? "").split("-").map(Number);
  if (!by || !bm || !bd || !y || !m || !d || birthDate > refDate) return null;
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

/** Menor de idade no dia da viagem precisa de autorização do responsável. */
export function isMinorOnTrip(birthDate: string, tripDate: string): boolean {
  const age = ageOn(birthDate, tripDate);
  return age !== null && age < 18;
}

/** Uma ata só pode ser lavrada com os campos formais preenchidos. */
export function ataLockProblem(d: Record<string, unknown>): string | null {
  const need: Array<[string, string]> = [["date", "data"], ["president", "presidente"], ["secretary", "secretário"], ["quorum", "quórum"], ["decisions", "deliberações"], ["text", "redação"]];
  const missing = need.filter(([k]) => !String(d[k] ?? "").trim()).map(([, label]) => label);
  return missing.length ? `Para lavrar, informe: ${missing.join(", ")}.` : null;
}

export const brl = (v: unknown) => num(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const fmtDate = (iso: unknown) => { const m = String(iso ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : ""; };
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const longDate = (iso: unknown) => { const m = String(iso ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${Number(m[3])} de ${MONTHS[Number(m[2]) - 1]} de ${m[1]}` : ""; };
export const todayBrasilia = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
export const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));

export const DEFAULT_ATA_TEXT = `ATA Nº {{numero}} — {{tipo}}

Aos {{data_extenso}}, às {{hora}}, em {{local}}, reuniu-se a {{igreja}}, sob a presidência de {{presidente}}, tendo como secretário(a) {{secretario}}. Verificado o quórum de {{quorum}}, o presidente declarou aberta a reunião.

Presentes: {{presentes}}.

Pauta: {{pauta}}.

Deliberações: {{deliberacoes}}.

{{encerramento}}

Nada mais havendo a tratar, foi encerrada a reunião, da qual eu, {{secretario}}, lavrei a presente ata, que, lida e aprovada, vai assinada por mim e pelo presidente.`;

export const DEFAULT_CERTIFICATE_TEXT = `Certificamos que {{nome}}, {{cargo}} da {{congregacao}}, {{motivo}}.

{{cidade}}, {{data}}.`;

export const DEFAULT_DEPARTMENTS = [
  { acronym: "UMADECAM", name: "União de Mocidades da Assembleia de Deus de Campos dos Goytacazes", audience: "Jovens" },
  { acronym: "CIBECAM", name: "CIBECAM", audience: "Mulheres casadas" },
  { acronym: "UMASDECAM", name: "UMASDECAM", audience: "Homens casados" },
  { acronym: "UNADECAM", name: "UNADECAM", audience: "Adolescentes" },
  { acronym: "DIADECAM", name: "DIADECAM", audience: "Crianças" },
  { acronym: "CEMADECAM", name: "CEMADECAM", audience: "Missões" },
];

export function travelAuthorizationHtml(p: { church: string; caravan: string; destination: string; departure: string; returnDate: string; child: string; childBirth: string; matricula: string | number; guardian: { name?: string; document?: string; phone?: string; relationship?: string } }): string {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Autorização de viagem</title><style>@page{size:A4;margin:25mm}body{font-family:Georgia,serif;font-size:13pt;line-height:1.7;color:#111}h1{font-size:16pt;text-align:center;margin:0 0 4mm}h2{font-size:12pt;text-align:center;font-weight:normal;margin:0 0 12mm}.s{margin-top:22mm;text-align:center}.l{border-top:1px solid #111;width:70%;margin:0 auto 2mm}</style></head><body>
<h1>TERMO DE AUTORIZAÇÃO DE VIAGEM PARA MENOR</h1><h2>${esc(p.church)}</h2>
<p>Eu, <strong>${esc(p.guardian.name)}</strong>, documento nº <strong>${esc(p.guardian.document)}</strong>, telefone ${esc(p.guardian.phone)}, na qualidade de <strong>${esc(p.guardian.relationship || "responsável legal")}</strong>, AUTORIZO o(a) menor <strong>${esc(p.child)}</strong>, matrícula ${esc(p.matricula)}, nascido(a) em ${esc(fmtDate(p.childBirth))}, a participar da caravana <strong>${esc(p.caravan)}</strong>, com destino a <strong>${esc(p.destination)}</strong>, com saída em ${esc(fmtDate(p.departure))}${p.returnDate ? ` e retorno em ${esc(fmtDate(p.returnDate))}` : ""}, sob a responsabilidade da liderança designada pela igreja.</p>
<p>Declaro estar ciente das condições da viagem e assumo a veracidade das informações prestadas.</p>
<p>_______________________, ____ de ______________ de ________.</p>
<div class="s"><div class="l"></div>${esc(p.guardian.name)}<br>Responsável legal</div>
<div class="s"><div class="l"></div>Secretaria da Igreja</div>
</body></html>`;
}
