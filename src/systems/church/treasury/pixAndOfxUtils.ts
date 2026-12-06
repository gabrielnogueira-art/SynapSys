import { TreasuryEntry, TreasuryScheduleItem } from "./treasuryTypes";

function stripAccentsUpper(s: string, maxLen: number): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 .,-]/g, "")
    .trim()
    .toUpperCase()
    .slice(0, maxLen);
}

function emvField(id: string, value: string): string {
  const len = String(value.length).padStart(2, "0");
  return `${id}${len}${value}`;
}

export function computeCrc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/**
 * Gera payload PIX Copia e Cola determinístico no padrão oficial BACEN EMV BR Code.
 * Tarifa R$ 0,00 e compatível com todos os aplicativos bancários brasileiros.
 */
export function generatePixBrCode(params: {
  pixKey: string;
  merchantName: string;
  merchantCity?: string;
  amount?: number;
  txid?: string;
}): string {
  const key = params.pixKey.trim();
  if (!key) return "";
  const name = stripAccentsUpper(params.merchantName || "IGREJA", 25) || "IGREJA";
  const city = stripAccentsUpper(params.merchantCity || "BRASIL", 15) || "BRASIL";
  const cleanTxid =
    (params.txid || "***")
      .replace(/[^A-Za-z0-9]/g, "")
      .toUpperCase()
      .slice(0, 25) || "***";

  const gui = emvField("00", "br.gov.bcb.pix");
  const keyField = emvField("01", key);
  const merchantAccountInfo = emvField("26", `${gui}${keyField}`);

  const parts = [
    emvField("00", "01"),
    merchantAccountInfo,
    emvField("52", "0000"),
    emvField("53", "986"),
  ];

  if (typeof params.amount === "number" && params.amount > 0) {
    parts.push(emvField("54", params.amount.toFixed(2)));
  }

  parts.push(
    emvField("58", "BR"),
    emvField("59", name),
    emvField("60", city),
    emvField("62", emvField("05", cleanTxid))
  );

  const withoutCrc = `${parts.join("")}6304`;
  return `${withoutCrc}${computeCrc16Ccitt(withoutCrc)}`;
}

export interface BankStatementTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number; // positive = credit, negative = debit
  type: "credito" | "debito";
  documentNumber: string;
  memo: string;
  fitId: string;
}

export interface ReconciliationMatchRow {
  tx: BankStatementTransaction;
  matchedSchedule?: TreasuryScheduleItem;
  matchedEntry?: TreasuryEntry;
  matchStatus: "baixar_titulo" | "ja_conciliado" | "novo_lancamento" | "rejeitado";
}

export interface ReconciliationSummary {
  rows: ReconciliationMatchRow[];
  registeredCount: number;
  changedCount: number;
  confirmedSettlements: number;
  paidCount: number;
  paidTotalAmount: number;
  rejectedCount: number;
}

function parseOfxDate(raw: string): string {
  const digits = raw.trim().replace(/\D/g, "");
  if (digits.length >= 8) {
    return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
  }
  return new Date().toISOString().slice(0, 10);
}

function parseBrOrIsoDate(raw: string): string {
  const s = raw.trim();
  const br = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (br) return `${br[3]}-${br[2]}-${br[1]}`;
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const d6 = s.match(/^(\d{2})(\d{2})(\d{2})$/);
  if (d6) return `20${d6[3]}-${d6[2]}-${d6[1]}`;
  const d8 = s.match(/^(\d{2})(\d{2})(\d{4})$/);
  if (d8) return `${d8[3]}-${d8[2]}-${d8[1]}`;
  return new Date().toISOString().slice(0, 10);
}

export function parseBankStatementContent(
  fileName: string,
  content: string
): BankStatementTransaction[] {
  const lower = fileName.toLowerCase();
  const text = content.trim();
  if (!text) return [];

  // 1. Formato OFX
  if (lower.endsWith(".ofx") || /<STMTTRN>/i.test(text)) {
    const blocks = text.split(/<STMTTRN>/i).slice(1);
    const results: BankStatementTransaction[] = [];
    blocks.forEach((blk, idx) => {
      const endSplit = blk.split(/<\/STMTTRN>/i)[0] ?? blk;
      const getTag = (tag: string) => {
        const re = new RegExp(`<${tag}>([^<\\r\\n]+)`, "i");
        return endSplit.match(re)?.[1]?.trim() ?? "";
      };
      const dtRaw = getTag("DTPOSTED");
      const amtRaw = getTag("TRNAMT").replace(",", ".");
      const amt = parseFloat(amtRaw);
      if (!Number.isFinite(amt)) return;
      const fitId = getTag("FITID") || `ofx-${idx + 1}`;
      const doc = getTag("CHECKNUM") || getTag("REFNUM") || fitId;
      const memo = getTag("MEMO") || getTag("NAME") || "Movimento Bancário OFX";
      results.push({
        id: `tx-${idx + 1}-${fitId}`,
        date: parseOfxDate(dtRaw),
        amount: Math.round(amt * 100) / 100,
        type: amt >= 0 ? "credito" : "debito",
        documentNumber: doc,
        memo,
        fitId,
      });
    });
    return results;
  }

  // 2. Formato Retorno CNAB 400 / 240 (.RET / .CRT)
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (
    lower.endsWith(".ret") ||
    lower.endsWith(".crt") ||
    (lines[0] && (lines[0].length === 400 || lines[0].length === 240))
  ) {
    const results: BankStatementTransaction[] = [];
    lines.forEach((line, idx) => {
      if (line.length >= 240 && line[7] === "3" && line[13] === "T") {
        // CNAB 240 segmento T + U
        const nextU = lines[idx + 1] ?? "";
        const docNum = line.slice(58, 73).trim();
        const payer = line.slice(148, 188).trim() || "Título CNAB 240";
        const paidCents = nextU[13] === "U" ? parseInt(nextU.slice(77, 92), 10) : parseInt(line.slice(81, 96), 10);
        const dtRaw = nextU[13] === "U" ? nextU.slice(137, 145) : line.slice(73, 81);
        const val = Number.isFinite(paidCents) ? paidCents / 100 : 0;
        if (val > 0) {
          results.push({
            id: `cnab240-${idx}`,
            date: parseBrOrIsoDate(dtRaw),
            amount: val,
            type: "credito",
            documentNumber: docNum || String(idx),
            memo: payer,
            fitId: `cnab240-${docNum}-${idx}`,
          });
        }
      } else if (line.length >= 394 && line[0] === "1") {
        // CNAB 400 detalhe tipo 1
        const docNum = line.slice(116, 126).trim() || line.slice(62, 70).trim();
        const dtRaw = line.slice(110, 116).trim();
        const paidCents = parseInt(line.slice(253, 266), 10);
        const origCents = parseInt(line.slice(152, 165), 10);
        const val = (Number.isFinite(paidCents) && paidCents > 0 ? paidCents : origCents) / 100;
        if (Number.isFinite(val) && val > 0) {
          results.push({
            id: `cnab400-${idx}`,
            date: parseBrOrIsoDate(dtRaw),
            amount: val,
            type: "credito",
            documentNumber: docNum || String(idx),
            memo: `Baixa Retorno Bancário Doc ${docNum}`,
            fitId: `cnab400-${docNum}-${idx}`,
          });
        }
      }
    });
    if (results.length > 0) return results;
  }

  // 3. Formato CSV / TXT delimitado (; ou ,)
  const csvResults: BankStatementTransaction[] = [];
  lines.forEach((line, idx) => {
    const sep = line.includes(";") ? ";" : ",";
    const cols = line.split(sep).map((c) => c.replace(/^"|"$/g, "").trim());
    if (cols.length < 2) return;
    // Skip header line
    if (idx === 0 && /data|date|valor|hist/i.test(line)) return;

    const dateCol = cols.find((c) => /^\d{2}\/\d{2}\/\d{4}$|^\d{4}-\d{2}-\d{2}/.test(c)) ?? cols[0];
    // Find numeric value column (typically last or second-to-last)
    let parsedAmt = NaN;
    for (let i = cols.length - 1; i >= 1; i--) {
      const cleaned = cols[i]
        .replace(/[R$\s]/g, "")
        .replace(/\.(?=\d{3}(?:[.,]|$))/g, "")
        .replace(",", ".");
      if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
        parsedAmt = parseFloat(cleaned);
        break;
      }
    }
    if (!Number.isFinite(parsedAmt) || parsedAmt === 0) return;
    const memo = cols.find((c) => c !== dateCol && /[A-Za-z]{3,}/.test(c)) || `Linha Extrato ${idx}`;
    const doc = cols.find((c) => /^\d{3,15}$/.test(c)) || `CSV-${idx}`;
    csvResults.push({
      id: `csv-${idx}`,
      date: parseBrOrIsoDate(dateCol),
      amount: Math.round(parsedAmt * 100) / 100,
      type: parsedAmt >= 0 ? "credito" : "debito",
      documentNumber: doc,
      memo,
      fitId: `csv-${idx}-${doc}`,
    });
  });

  return csvResults;
}

export function reconcileTransactions(
  transactions: BankStatementTransaction[],
  openSchedules: TreasuryScheduleItem[],
  existingEntries: TreasuryEntry[]
): ReconciliationSummary {
  const usedScheduleIds = new Set<string>();
  const rows: ReconciliationMatchRow[] = [];

  let confirmedSettlements = 0;
  let paidCount = 0;
  let paidTotalAmount = 0;
  let rejectedCount = 0;
  let changedCount = 0;

  for (const tx of transactions) {
    const absAmount = Math.abs(tx.amount);

    // 1. Check if already in existingEntries
    const existing = existingEntries.find(
      (e) =>
        (e.documentNumber && e.documentNumber === tx.documentNumber) ||
        (Math.abs(e.amount - absAmount) < 0.01 &&
          e.date === tx.date &&
          ((tx.type === "credito" && e.type === "entrada") ||
            (tx.type === "debito" && e.type === "saida")))
    );

    if (existing) {
      rows.push({
        tx,
        matchedEntry: existing,
        matchStatus: "ja_conciliado",
      });
      continue;
    }

    // 2. Match against open schedule items (Carnês / Boletos / Contas a Pagar)
    const scheduleMatch = openSchedules.find((s) => {
      if (usedScheduleIds.has(s.id) || s.status !== "aberto") return false;
      const sameDir =
        (tx.type === "credito" && s.type === "receber") ||
        (tx.type === "debito" && s.type === "pagar");
      if (!sameDir) return false;
      if (
        s.documentNumber &&
        tx.documentNumber &&
        (s.documentNumber === tx.documentNumber ||
          tx.memo.includes(s.documentNumber))
      ) {
        return true;
      }
      return Math.abs(s.originalAmount - absAmount) < 0.01;
    });

    if (scheduleMatch) {
      usedScheduleIds.add(scheduleMatch.id);
      confirmedSettlements += 1;
      paidCount += 1;
      paidTotalAmount += absAmount;
      if (Math.abs(scheduleMatch.originalAmount - absAmount) >= 0.01) {
        changedCount += 1;
      }
      rows.push({
        tx,
        matchedSchedule: scheduleMatch,
        matchStatus: "baixar_titulo",
      });
      continue;
    }

    if (absAmount <= 0) {
      rejectedCount += 1;
      rows.push({ tx, matchStatus: "rejeitado" });
      continue;
    }

    paidCount += 1;
    paidTotalAmount += absAmount;
    rows.push({
      tx,
      matchStatus: "novo_lancamento",
    });
  }

  return {
    rows,
    registeredCount: transactions.length,
    changedCount,
    confirmedSettlements,
    paidCount,
    paidTotalAmount: Math.round(paidTotalAmount * 100) / 100,
    rejectedCount,
  };
}
