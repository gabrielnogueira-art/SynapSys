import { SecretariatMemberLike } from "../churchMetrics";
import {
  TreasuryChartNode,
  TreasuryCheckingAccount,
  TreasuryClosingLock,
  TreasuryEntry,
  TreasuryScheduleItem,
  TreasurySignatures,
} from "./treasuryTypes";

export function isDateLockedByClosing(
  closings: TreasuryClosingLock[],
  congregation: string,
  isoDate: string
): { locked: boolean; closedUntil?: string } {
  if (!isoDate || closings.length === 0) return { locked: false };
  const target = isoDate.slice(0, 10);
  const applicable = closings.filter(
    (c) =>
      c.congregation === "TODAS" ||
      c.congregation.toLowerCase() === (congregation || "").toLowerCase()
  );
  let maxClosed = "";
  for (const lock of applicable) {
    if (lock.closedUntilDate > maxClosed) {
      maxClosed = lock.closedUntilDate;
    }
  }
  if (maxClosed && target <= maxClosed) {
    return { locked: true, closedUntil: maxClosed };
  }
  return { locked: false };
}

export type PeriodPreset =
  | "Hoje"
  | "Esta Semana"
  | "Mês Atual"
  | "Mês Anterior"
  | "Ano Atual"
  | "Até Hoje"
  | "Personalizado";

export function resolvePeriodRange(
  preset: PeriodPreset,
  refDate = new Date(),
  customStart?: string,
  customEnd?: string
): { start: string; end: string } {
  const y = refDate.getFullYear();
  const m = String(refDate.getMonth() + 1).padStart(2, "0");
  const d = String(refDate.getDate()).padStart(2, "0");
  const today = `${y}-${m}-${d}`;

  if (preset === "Hoje") return { start: today, end: today };
  if (preset === "Até Hoje") return { start: "1900-01-01", end: today };
  if (preset === "Esta Semana") {
    const dow = refDate.getDay();
    const first = new Date(y, refDate.getMonth(), refDate.getDate() - dow);
    const last = new Date(y, refDate.getMonth(), refDate.getDate() + (6 - dow));
    const fmt = (dt: Date) =>
      `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
        dt.getDate()
      ).padStart(2, "0")}`;
    return { start: fmt(first), end: fmt(last) };
  }
  if (preset === "Mês Atual") {
    const lastDay = new Date(y, refDate.getMonth() + 1, 0).getDate();
    return { start: `${y}-${m}-01`, end: `${y}-${m}-${String(lastDay).padStart(2, "0")}` };
  }
  if (preset === "Mês Anterior") {
    const prev = new Date(y, refDate.getMonth() - 1, 1);
    const py = prev.getFullYear();
    const pm = String(prev.getMonth() + 1).padStart(2, "0");
    const lastDay = new Date(py, prev.getMonth() + 1, 0).getDate();
    return { start: `${py}-${pm}-01`, end: `${py}-${pm}-${String(lastDay).padStart(2, "0")}` };
  }
  if (preset === "Ano Atual") {
    return { start: `${y}-01-01`, end: `${y}-12-31` };
  }
  return {
    start: customStart || `${y}-${m}-01`,
    end: customEnd || today,
  };
}

export interface LedgerTopSummary {
  accountBalances: Array<{
    id: string;
    name: string;
    accountType: string;
    balance: number;
  }>;
  totalAccountsBalance: number;
  cashTotal: number;
  bankTotal: number;
  availableTotal: number;
  periodIncome: number;
  periodExpense: number;
  periodNet: number;
  periodReceivable: number;
  periodPayable: number;
  periodScheduledNet: number;
}

export function computeLedgerTopSummary(params: {
  accounts: TreasuryCheckingAccount[];
  entries: TreasuryEntry[];
  schedules: TreasuryScheduleItem[];
  periodStart: string;
  periodEnd: string;
  congregationFilter?: string;
}): LedgerTopSummary {
  const { accounts, entries, schedules, periodStart, periodEnd, congregationFilter } = params;
  const activeAccounts = accounts.filter((a) => a.active);
  const filteredEntries = congregationFilter
    ? entries.filter((e) => e.congregation === congregationFilter)
    : entries;
  const filteredSchedules = congregationFilter
    ? schedules.filter((s) => s.congregation === congregationFilter)
    : schedules;

  const balanceMap = new Map<string, number>();
  for (const acc of activeAccounts) {
    balanceMap.set(acc.name, acc.initialBalance || 0);
  }

  let periodIncome = 0;
  let periodExpense = 0;

  for (const e of filteredEntries) {
    const accName = e.bankAccount || activeAccounts[0]?.name || "CAIXA";
    const cur = balanceMap.get(accName) ?? 0;
    balanceMap.set(accName, cur + (e.type === "entrada" ? e.amount : -e.amount));

    if (e.date >= periodStart && e.date <= periodEnd) {
      if (e.type === "entrada") periodIncome += e.amount;
      else periodExpense += e.amount;
    }
  }

  let periodReceivable = 0;
  let periodPayable = 0;
  for (const s of filteredSchedules) {
    if (s.status !== "aberto") continue;
    if (s.dueDate >= periodStart && s.dueDate <= periodEnd) {
      if (s.type === "receber") periodReceivable += s.originalAmount;
      else periodPayable += s.originalAmount;
    }
  }

  const accountBalances = activeAccounts.map((acc) => ({
    id: acc.id,
    name: acc.name,
    accountType: acc.accountType,
    balance: Math.round((balanceMap.get(acc.name) ?? 0) * 100) / 100,
  }));

  // Include any ad-hoc account referenced in entries
  for (const [accName, bal] of balanceMap.entries()) {
    if (!accountBalances.some((a) => a.name === accName)) {
      accountBalances.push({
        id: `adhoc-${accName}`,
        name: accName,
        accountType: accName.toUpperCase().includes("CAIXA") ? "CAIXA" : "CONTA CORRENTE",
        balance: Math.round(bal * 100) / 100,
      });
    }
  }

  let cashTotal = 0;
  let bankTotal = 0;
  for (const ab of accountBalances) {
    if (ab.accountType === "CAIXA") cashTotal += ab.balance;
    else bankTotal += ab.balance;
  }

  cashTotal = Math.round(cashTotal * 100) / 100;
  bankTotal = Math.round(bankTotal * 100) / 100;
  const availableTotal = Math.round((cashTotal + bankTotal) * 100) / 100;

  return {
    accountBalances,
    totalAccountsBalance: availableTotal,
    cashTotal,
    bankTotal,
    availableTotal,
    periodIncome: Math.round(periodIncome * 100) / 100,
    periodExpense: Math.round(periodExpense * 100) / 100,
    periodNet: Math.round((periodIncome - periodExpense) * 100) / 100,
    periodReceivable: Math.round(periodReceivable * 100) / 100,
    periodPayable: Math.round(periodPayable * 100) / 100,
    periodScheduledNet: Math.round((periodReceivable - periodPayable) * 100) / 100,
  };
}

export interface RemittanceAccountLine {
  code: string;
  description: string;
  amount: number;
  pct: number;
  remittanceAmount: number;
}

export interface CongregationRemittanceResult {
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  remittanceTotal: number;
  retainedBalance: number;
  lines: RemittanceAccountLine[];
}

export function computeCongregationRemittance(params: {
  entries: TreasuryEntry[];
  chartOfAccounts: TreasuryChartNode[];
  congregation: string;
  startDate: string;
  endDate: string;
  pctOverrides?: Record<string, number>;
}): CongregationRemittanceResult {
  const { entries, chartOfAccounts, congregation, startDate, endDate, pctOverrides } = params;
  const slice = entries.filter(
    (e) =>
      e.congregation === congregation &&
      e.date >= startDate &&
      e.date <= endDate &&
      e.origin !== "repasse"
  );

  let totalIncome = 0;
  let totalExpense = 0;
  const byPlan = new Map<string, { code: string; desc: string; amount: number; pct: number }>();

  for (const e of slice) {
    if (e.type === "entrada") {
      totalIncome += e.amount;
      const m = e.category.match(/^([0-9.]+)\s*-\s*(.+)$/);
      const code = e.accountPlanCode || (m ? m[1] : "01.030");
      const desc = m ? m[2] : e.category;
      const chartNode = chartOfAccounts.find((c) => c.code === code);
      const defaultPct =
        pctOverrides?.[code] ??
        chartNode?.remittancePct ??
        (/dizimo|dízimo/i.test(e.category) ? 100 : 50);
      const cur = byPlan.get(code) ?? { code, desc, amount: 0, pct: defaultPct };
      cur.amount += e.amount;
      byPlan.set(code, cur);
    } else {
      totalExpense += e.amount;
    }
  }

  const lines: RemittanceAccountLine[] = [...byPlan.values()]
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((r) => {
      const rem = Math.round(((r.amount * r.pct) / 100) * 100) / 100;
      return {
        code: r.code,
        description: r.desc,
        amount: Math.round(r.amount * 100) / 100,
        pct: r.pct,
        remittanceAmount: rem,
      };
    });

  const remittanceTotal = Math.round(
    lines.reduce((acc, l) => acc + l.remittanceAmount, 0) * 100
  ) / 100;
  totalIncome = Math.round(totalIncome * 100) / 100;
  totalExpense = Math.round(totalExpense * 100) / 100;
  const netBalance = Math.round((totalIncome - totalExpense) * 100) / 100;
  const retainedBalance = Math.round((netBalance - remittanceTotal) * 100) / 100;

  return {
    totalIncome,
    totalExpense,
    netBalance,
    remittanceTotal,
    retainedBalance,
    lines,
  };
}

export function extractPlanCode(categoryOrPlan: string, explicitCode?: string): string {
  if (explicitCode) return explicitCode;
  const m = categoryOrPlan.match(/^([0-9.]+)\s*-/);
  return m ? m[1] : "";
}

export interface SyntheticRollupRow {
  code: string;
  description: string;
  level: "sintetica" | "analitica";
  kind: "credito" | "debito";
  income: number;
  expense: number;
  net: number;
  count: number;
}

export function computeHierarchicalTrialBalance(
  entries: TreasuryEntry[],
  chartOfAccounts: TreasuryChartNode[]
): SyntheticRollupRow[] {
  const analyticTotals = new Map<string, { income: number; expense: number; count: number; fallbackDesc: string }>();

  for (const e of entries) {
    const code = extractPlanCode(e.category, e.accountPlanCode) || (e.type === "entrada" ? "01.999" : "03.999");
    const cur = analyticTotals.get(code) ?? {
      income: 0,
      expense: 0,
      count: 0,
      fallbackDesc: e.category.replace(/^[0-9.]+\s*-\s*/, ""),
    };
    if (e.type === "entrada") cur.income += e.amount;
    else cur.expense += e.amount;
    cur.count += 1;
    analyticTotals.set(code, cur);
  }

  const rows: SyntheticRollupRow[] = [];
  const synthetics = chartOfAccounts
    .filter((c) => c.level === "sintetica")
    .sort((a, b) => a.code.localeCompare(b.code));
  const analytics = chartOfAccounts
    .filter((c) => c.level === "analitica")
    .sort((a, b) => a.code.localeCompare(b.code));

  const handledCodes = new Set<string>();

  for (const syn of synthetics) {
    const children = analytics.filter(
      (a) => a.parentCode === syn.code || a.code.startsWith(syn.code)
    );
    let synIncome = 0;
    let synExpense = 0;
    let synCount = 0;
    const childRows: SyntheticRollupRow[] = [];

    for (const ch of children) {
      handledCodes.add(ch.code);
      const tot = analyticTotals.get(ch.code);
      if (!tot || tot.count === 0) continue;
      synIncome += tot.income;
      synExpense += tot.expense;
      synCount += tot.count;
      childRows.push({
        code: ch.code,
        description: ch.description,
        level: "analitica",
        kind: ch.kind,
        income: Math.round(tot.income * 100) / 100,
        expense: Math.round(tot.expense * 100) / 100,
        net: Math.round((tot.income - tot.expense) * 100) / 100,
        count: tot.count,
      });
    }

    if (synCount > 0) {
      rows.push({
        code: syn.code,
        description: syn.description,
        level: "sintetica",
        kind: syn.kind,
        income: Math.round(synIncome * 100) / 100,
        expense: Math.round(synExpense * 100) / 100,
        net: Math.round((synIncome - synExpense) * 100) / 100,
        count: synCount,
      });
      rows.push(...childRows);
    }
  }

  // Unmapped analytic entries
  for (const [code, tot] of analyticTotals.entries()) {
    if (handledCodes.has(code) || tot.count === 0) continue;
    rows.push({
      code,
      description: tot.fallbackDesc,
      level: "analitica",
      kind: tot.income >= tot.expense ? "credito" : "debito",
      income: Math.round(tot.income * 100) / 100,
      expense: Math.round(tot.expense * 100) / 100,
      net: Math.round((tot.income - tot.expense) * 100) / 100,
      count: tot.count,
    });
  }

  return rows;
}

export function computeTitheAndNonTitheMembers(params: {
  members: SecretariatMemberLike[];
  entries: TreasuryEntry[];
  refStartMmYyyy: string; // e.g. "2026-12" or "12/2026"
  refEndMmYyyy: string;
  congregation?: string;
  roleFilter?: string;
  onlyWorkers?: boolean;
}): {
  tithers: Array<{ member: SecretariatMemberLike; totalAmount: number; count: number; lastDate: string }>;
  nonTithers: SecretariatMemberLike[];
} {
  const toYm = (s: string): string => {
    const clean = s.trim();
    const m1 = clean.match(/^(\d{2})\/(\d{4})$/);
    if (m1) return `${m1[2]}-${m1[1]}`;
    const m2 = clean.match(/^(\d{4})-(\d{2})/);
    if (m2) return `${m2[1]}-${m2[2]}`;
    return clean;
  };

  const ymStart = toYm(params.refStartMmYyyy);
  const ymEnd = toYm(params.refEndMmYyyy);

  const workerKeywords = [
    "obreiro",
    "auxiliar",
    "diacono",
    "diácono",
    "diaconisa",
    "presbitero",
    "presbítero",
    "evangelista",
    "missionari",
    "pastor",
    "cooperador",
  ];

  const eligibleMembers = params.members.filter((m) => {
    if (m.status && m.status !== "Ativo") return false;
    if (params.congregation && m.congregation !== params.congregation) return false;
    if (params.roleFilter && m.role !== params.roleFilter) return false;
    if (params.onlyWorkers) {
      const rl = (m.role || "").toLowerCase();
      if (!workerKeywords.some((kw) => rl.includes(kw))) return false;
    }
    return true;
  });

  const titheByMemberKey = new Map<string, { total: number; count: number; lastDate: string }>();

  for (const e of params.entries) {
    if (e.type !== "entrada") continue;
    const isTithe = /dizimo|dízimo/i.test(e.category) || /dizimo|dízimo/i.test(e.description);
    if (!isTithe) continue;
    const entryYm = e.referenceMonth ? toYm(e.referenceMonth) : e.date.slice(0, 7);
    if (ymStart && entryYm < ymStart) continue;
    if (ymEnd && entryYm > ymEnd) continue;

    const keys: string[] = [];
    if (e.contributorMemberId) keys.push(`id:${e.contributorMemberId}`);
    if (e.contributorMatricula) keys.push(`mat:${e.contributorMatricula}`);
    if (e.contributorName) keys.push(`nm:${e.contributorName.trim().toLowerCase()}`);

    for (const k of keys) {
      const cur = titheByMemberKey.get(k) ?? { total: 0, count: 0, lastDate: "" };
      cur.total += e.amount;
      cur.count += 1;
      if (e.date > cur.lastDate) cur.lastDate = e.date;
      titheByMemberKey.set(k, cur);
    }
  }

  const tithers: Array<{ member: SecretariatMemberLike; totalAmount: number; count: number; lastDate: string }> = [];
  const nonTithers: SecretariatMemberLike[] = [];

  for (const m of eligibleMembers) {
    const found =
      titheByMemberKey.get(`id:${m.id}`) ||
      (m.matricula ? titheByMemberKey.get(`mat:${m.matricula}`) : undefined) ||
      titheByMemberKey.get(`nm:${m.name.trim().toLowerCase()}`);

    if (found && found.count > 0) {
      tithers.push({
        member: m,
        totalAmount: Math.round(found.total * 100) / 100,
        count: found.count,
        lastDate: found.lastDate,
      });
    } else {
      nonTithers.push(m);
    }
  }

  return { tithers, nonTithers };
}

export interface RankingRow {
  code: string;
  congregation: string;
  amount: number;
  pct: number;
}

export function computeFinancialRanking(params: {
  entries: TreasuryEntry[];
  congregations: string[];
  kind: "credito" | "debito";
  accountFilter?: string;
  startDate: string;
  endDate: string;
  top10Only?: boolean;
}): {
  rows: RankingRow[];
  congregationsWithEntries: number;
  totalCongregations: number;
  gridTotal: number;
  grandTotal: number;
} {
  const totals = new Map<string, number>();
  let grandTotal = 0;

  for (const e of params.entries) {
    if (e.date < params.startDate || e.date > params.endDate) continue;
    if (params.kind === "credito" && e.type !== "entrada") continue;
    if (params.kind === "debito" && e.type !== "saida") continue;
    if (params.accountFilter && !e.category.toLowerCase().includes(params.accountFilter.toLowerCase())) {
      continue;
    }
    const cong = e.congregation || "Igreja Sede";
    totals.set(cong, (totals.get(cong) ?? 0) + e.amount);
    grandTotal += e.amount;
  }

  grandTotal = Math.round(grandTotal * 100) / 100;
  const sorted = [...totals.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([congregation, val], idx) => ({
      code: String(idx + 1).padStart(3, "0"),
      congregation,
      amount: Math.round(val * 100) / 100,
      pct: grandTotal > 0 ? Math.round((val / grandTotal) * 10000) / 100 : 0,
    }));

  const rows = params.top10Only ? sorted.slice(0, 10) : sorted;
  const gridTotal = Math.round(rows.reduce((a, r) => a + r.amount, 0) * 100) / 100;
  const uniqueKnown = new Set([...params.congregations, ...totals.keys()]);

  return {
    rows,
    congregationsWithEntries: totals.size,
    totalCongregations: uniqueKnown.size,
    gridTotal,
    grandTotal,
  };
}

export interface QuarterlyMonthCell {
  income: number;
  expense: number;
  net: number;
  pct: number;
}

export interface QuarterlyAnalysisRow {
  code: string;
  congregation: string;
  months: [QuarterlyMonthCell, QuarterlyMonthCell, QuarterlyMonthCell];
}

export function computeQuarterlyAnalysis(params: {
  entries: TreasuryEntry[];
  congregations: string[];
  baseMonth: number; // 1..12
  year: number;
  congregationFilter?: string;
}): {
  monthLabels: [string, string, string];
  rows: QuarterlyAnalysisRow[];
} {
  const monthNames = [
    "Janeiro",
    "Fevereiro",
    "Março",
    "Abril",
    "Maio",
    "Junho",
    "Julho",
    "Agosto",
    "Setembro",
    "Outubro",
    "Novembro",
    "Dezembro",
  ];

  const ymKeys: [string, string, string] = ["", "", ""];
  const monthLabels: [string, string, string] = ["", "", ""];

  for (let i = 0; i < 3; i++) {
    const dt = new Date(params.year, params.baseMonth - 1 + i, 1);
    const y = dt.getFullYear();
    const m = dt.getMonth();
    ymKeys[i] = `${y}-${String(m + 1).padStart(2, "0")}`;
    monthLabels[i] = `${monthNames[m]}/${y}`;
  }

  const allCongs = new Set<string>(params.congregations);
  for (const e of params.entries) {
    if (e.congregation) allCongs.add(e.congregation);
  }

  const filteredCongs = [...allCongs]
    .filter((c) => !params.congregationFilter || c === params.congregationFilter)
    .sort((a, b) => a.localeCompare(b));

  const monthIncomeTotals = [0, 0, 0];
  const rawMap = new Map<string, Array<{ inc: number; exp: number }>>();

  for (const c of filteredCongs) {
    rawMap.set(c, [
      { inc: 0, exp: 0 },
      { inc: 0, exp: 0 },
      { inc: 0, exp: 0 },
    ]);
  }

  for (const e of params.entries) {
    if (params.congregationFilter && e.congregation !== params.congregationFilter) continue;
    const ym = e.date.slice(0, 7);
    const mIdx = ymKeys.indexOf(ym);
    if (mIdx === -1) continue;
    const bucket = rawMap.get(e.congregation || "Igreja Sede");
    if (!bucket) continue;
    if (e.type === "entrada") {
      bucket[mIdx].inc += e.amount;
      monthIncomeTotals[mIdx] += e.amount;
    } else {
      bucket[mIdx].exp += e.amount;
    }
  }

  const rows: QuarterlyAnalysisRow[] = [];
  filteredCongs.forEach((cong, idx) => {
    const b = rawMap.get(cong)!;
    const hasAny = b.some((x) => x.inc > 0 || x.exp > 0);
    if (!hasAny && !params.congregationFilter) return;

    const mkCell = (i: number): QuarterlyMonthCell => {
      const inc = Math.round(b[i].inc * 100) / 100;
      const exp = Math.round(b[i].exp * 100) / 100;
      const net = Math.round((inc - exp) * 100) / 100;
      const pct =
        monthIncomeTotals[i] > 0
          ? Math.round((inc / monthIncomeTotals[i]) * 10000) / 100
          : 0;
      return { income: inc, expense: exp, net, pct };
    };

    rows.push({
      code: String(idx + 1).padStart(3, "0"),
      congregation: cong,
      months: [mkCell(0), mkCell(1), mkCell(2)],
    });
  });

  return { monthLabels, rows };
}

export function escapeHtml(s: string): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function fmtCurrency(v: number): string {
  return (v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function fmtDateBr(iso?: string): string {
  if (!iso) return "—";
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

export function openPrintableHtmlDocument(html: string): void {
  const win = window.open("", "_blank", "width=1024,height=800");
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 250);
}

export function buildStandardPrintableReportHtml(params: {
  churchName: string;
  reportTitle: string;
  subtitleFilters: string;
  headers: string[];
  rows: string[][];
  footerSummary?: Array<{ label: string; value: string }>;
  signatures?: TreasurySignatures;
  showSignatures?: boolean;
  landscape?: boolean;
}): string {
  const sig = params.signatures;
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(params.reportTitle)} — ${escapeHtml(params.churchName)}</title>
  <style>
    @page { size: A4 ${params.landscape ? "landscape" : "portrait"}; margin: 12mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; font-size: 9pt; margin: 0; }
    .hdr { border-bottom: 2px solid #1e293b; padding-bottom: 8px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; }
    .hdr h1 { font-size: 13pt; margin: 0; text-transform: uppercase; }
    .hdr h2 { font-size: 10.5pt; margin: 3px 0 0 0; color: #334155; }
    .meta { text-align: right; font-size: 8pt; color: #475569; }
    .kpis { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 10px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 4px; padding: 6px 10px; background: #f8fafc; }
    .kpi span { display: block; font-size: 7.5pt; color: #64748b; }
    .kpi strong { font-size: 10pt; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #cbd5e1; padding: 4px 6px; font-size: 8.5pt; }
    th { background: #e2e8f0; text-align: left; font-weight: 700; }
    tr:nth-child(even) td { background: #f8fafc; }
    .signs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; margin-top: 36px; page-break-inside: avoid; }
    .signs div { border-top: 1px solid #334155; padding-top: 5px; text-align: center; font-size: 8pt; }
  </style>
</head>
<body>
  <div class="hdr">
    <div>
      <h1>${escapeHtml(params.churchName)}</h1>
      <h2>${escapeHtml(params.reportTitle)}</h2>
      <div style="font-size:8pt;color:#475569;margin-top:2px;">${escapeHtml(params.subtitleFilters)}</div>
    </div>
    <div class="meta">
      Emitido em ${escapeHtml(new Date().toLocaleString("pt-BR"))}<br/>
      SynapSys Finanças Eclesiásticas
    </div>
  </div>
  ${
    params.footerSummary && params.footerSummary.length > 0
      ? `<div class="kpis">${params.footerSummary
          .map(
            (k) =>
              `<div class="kpi"><span>${escapeHtml(k.label)}</span><strong>${escapeHtml(
                k.value
              )}</strong></div>`
          )
          .join("")}</div>`
      : ""
  }
  <table>
    <thead>
      <tr>${params.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr>
    </thead>
    <tbody>
      ${
        params.rows.length === 0
          ? `<tr><td colspan="${params.headers.length}" style="text-align:center;padding:14px;color:#64748b;">Nenhum registro encontrado para os filtros informados.</td></tr>`
          : params.rows
              .map(
                (r) =>
                  `<tr>${r
                    .map(
                      (c) =>
                        `<td${
                          /^R\$|^-?[\d.,]+%?$|^[\d.,]+$/.test(c.trim())
                            ? ' style="text-align:right;white-space:nowrap;"'
                            : ""
                        }>${escapeHtml(c)}</td>`
                    )
                    .join("")}</tr>`
              )
              .join("")
      }
    </tbody>
  </table>
  ${
    params.showSignatures && sig
      ? `<div class="signs">
          <div><strong>${escapeHtml(sig.treasurerName || "______________________")}</strong><br/>${escapeHtml(sig.treasurerRole || "Tesouraria")}</div>
          <div><strong>${escapeHtml(sig.pastorName || "______________________")}</strong><br/>${escapeHtml(sig.pastorRole || "Pastor Presidente")}</div>
          <div><strong>${escapeHtml(sig.councilName || "______________________")}</strong><br/>${escapeHtml(sig.councilRole || "Conselho Fiscal")}</div>
        </div>`
      : ""
  }
</body>
</html>`;
}

export function buildUnifiedThermalReceiptHtml(params: {
  churchName: string;
  subtitle?: string;
  cnpj?: string;
  paperWidth: "58mm" | "80mm";
  receiptNumber: string;
  date: string;
  referenceMonth?: string;
  congregation: string;
  contributorName: string;
  contributorMatricula?: number;
  contributorRole?: string;
  items: Array<{ plan: string; method: string; amount: number }>;
  operatorName: string;
  footerMessage?: string;
}): string {
  const total = params.items.reduce((a, b) => a + b.amount, 0);
  const widthCss = params.paperWidth === "58mm" ? "58mm" : "80mm";
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Recibo Unificado #${escapeHtml(params.receiptNumber)}</title>
  <style>
    @page { size: ${widthCss} auto; margin: 3mm; }
    body { width: ${widthCss}; margin: 0 auto; font-family: 'Courier New', monospace; font-size: 9pt; color: #000; }
    .c { text-align: center; }
    .hr { border-top: 1px dashed #000; margin: 6px 0; }
    .row { display: flex; justify-content: space-between; gap: 4px; margin: 2px 0; }
    .bold { font-weight: bold; }
  </style>
</head>
<body>
  <div class="c bold">${escapeHtml(params.churchName)}</div>
  ${params.subtitle ? `<div class="c">${escapeHtml(params.subtitle)}</div>` : ""}
  ${params.cnpj ? `<div class="c">CNPJ: ${escapeHtml(params.cnpj)}</div>` : ""}
  <div class="hr"></div>
  <div class="c bold">RECIBO UNIFICADO Nº ${escapeHtml(params.receiptNumber)}</div>
  <div>Igreja: ${escapeHtml(params.congregation)}</div>
  <div>Data: ${escapeHtml(fmtDateBr(params.date))} ${params.referenceMonth ? `| Ref: ${escapeHtml(params.referenceMonth)}` : ""}</div>
  <div>Contribuinte: ${params.contributorMatricula ? `#${params.contributorMatricula} - ` : ""}${escapeHtml(params.contributorName || "Não identificado")}</div>
  ${params.contributorRole ? `<div>Cargo: ${escapeHtml(params.contributorRole)}</div>` : ""}
  <div class="hr"></div>
  <div class="bold">ITENS RECEBIDOS:</div>
  ${params.items
    .map(
      (it) =>
        `<div class="row"><span>${escapeHtml(it.plan)} (${escapeHtml(it.method)})</span><span>${escapeHtml(
          fmtCurrency(it.amount)
        )}</span></div>`
    )
    .join("")}
  <div class="hr"></div>
  <div class="row bold" style="font-size:10.5pt;"><span>TOTAL RECEBIDO:</span><span>${escapeHtml(
    fmtCurrency(total)
  )}</span></div>
  <div class="hr"></div>
  <div style="font-size:8pt;">Operador: ${escapeHtml(params.operatorName)}</div>
  <div class="c" style="margin-top:8px;font-size:8pt;">${escapeHtml(
    params.footerMessage || "Deus abençoe a sua fidelidade!"
  )}</div>
</body>
</html>`;
}
