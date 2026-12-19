import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_CHART_OF_ACCOUNTS,
  DEFAULT_CHECKING_ACCOUNTS,
  makeDefaultFullTreasuryData,
  mergeLegacyTreasurySave,
  normalizeFullTreasuryData,
} from "./treasuryDefaults";
import {
  computeCongregationRemittance,
  computeFinancialRanking,
  computeHierarchicalTrialBalance,
  computeLedgerTopSummary,
  computeQuarterlyAnalysis,
  computeTitheAndNonTitheMembers,
  isDateLockedByClosing,
} from "./treasuryEngine";
import {
  generatePixBrCode,
  parseBankStatementContent,
  reconcileTransactions,
} from "./pixAndOfxUtils";
import type { TreasuryEntry, TreasuryScheduleItem } from "./treasuryTypes";

describe("Treasury closing lock & normalization", () => {
  it("normalizes legacy entry arrays and enforces congregation closing dates", () => {
    const legacyArray: Partial<TreasuryEntry>[] = [
      {
        id: "e1",
        date: "2026-11-10",
        type: "entrada",
        category: "01.010 - DÍZIMO DE MEMBROS",
        description: "Membro Teste",
        congregation: "Igreja Sede",
        amount: 250,
      },
    ];
    const store = normalizeFullTreasuryData(legacyArray, "AD Teste");
    assert.equal(store.entries.length, 1);
    assert.equal(store.entries[0].launchNumber, 1);
    assert.ok(store.chartOfAccounts.length > 5);

    const closings = [
      {
        congregation: "Igreja Sede",
        closedUntilDate: "2026-11-30",
        updatedBy: "Admin",
        updatedAt: "2026-12-01T10:00:00Z",
      },
    ];
    assert.equal(isDateLockedByClosing(closings, "Igreja Sede", "2026-11-30").locked, true);
    assert.equal(isDateLockedByClosing(closings, "Igreja Sede", "2026-12-01").locked, false);
    assert.equal(isDateLockedByClosing(closings, "Congregação Norte", "2026-11-15").locked, false);
  });
});

describe("Hierarchical trial balance, remittance & ledger summary", () => {
  const sampleEntries: TreasuryEntry[] = [
    {
      id: "1",
      launchNumber: 1,
      date: "2026-12-01",
      referenceMonth: "12/2026",
      type: "entrada",
      accountPlanCode: "01.015",
      category: "01.015 - DÍZIMO DE OBREIROS",
      bankAccount: "CAIXA",
      congregation: "Congregação A",
      contributorMemberId: "m1",
      contributorMatricula: 101,
      contributorName: "João Obreiro",
      contributorRole: "Diácono",
      description: "João Obreiro",
      amount: 1000,
    },
    {
      id: "2",
      launchNumber: 2,
      date: "2026-12-02",
      referenceMonth: "12/2026",
      type: "entrada",
      accountPlanCode: "01.030",
      category: "01.030 - OFERTA GERAL DE CULTO",
      bankAccount: "BANCO DO BRASIL — C/C",
      congregation: "Congregação A",
      description: "Culto domingo",
      amount: 400,
    },
    {
      id: "3",
      launchNumber: 3,
      date: "2026-12-03",
      type: "saida",
      accountPlanCode: "03.010",
      category: "03.010 - ENERGIA ELÉTRICA / ÁGUA / INTERNET",
      bankAccount: "CAIXA",
      congregation: "Congregação A",
      description: "Conta de Luz",
      amount: 300,
    },
  ];

  it("computes synthetic parent totals and congregation remittance split", () => {
    const trial = computeHierarchicalTrialBalance(sampleEntries, DEFAULT_CHART_OF_ACCOUNTS);
    const syn01 = trial.find((r) => r.code === "01.");
    assert.ok(syn01);
    assert.equal(syn01.income, 1400);
    assert.equal(syn01.count, 2);

    const rem = computeCongregationRemittance({
      entries: sampleEntries,
      chartOfAccounts: DEFAULT_CHART_OF_ACCOUNTS,
      congregation: "Congregação A",
      startDate: "2026-12-01",
      endDate: "2026-12-31",
    });
    // 01.015 (100% of 1000) + 01.030 (50% of 400) = 1200 remittance
    assert.equal(rem.totalIncome, 1400);
    assert.equal(rem.totalExpense, 300);
    assert.equal(rem.remittanceTotal, 1200);

    const top = computeLedgerTopSummary({
      accounts: DEFAULT_CHECKING_ACCOUNTS,
      entries: sampleEntries,
      schedules: [],
      periodStart: "2026-12-01",
      periodEnd: "2026-12-31",
    });
    assert.equal(top.cashTotal, 700); // 1000 - 300
    assert.equal(top.bankTotal, 400);
    assert.equal(top.availableTotal, 1100);
  });

  it("crosses tithers vs non-tithers and ranks congregations", () => {
    const members = [
      { id: "m1", matricula: 101, name: "João Obreiro", role: "Diácono", congregation: "Congregação A", status: "Ativo", phone: "" },
      { id: "m2", matricula: 102, name: "Pedro Auxiliar", role: "Auxiliar", congregation: "Congregação A", status: "Ativo", phone: "" },
    ];
    const { tithers, nonTithers } = computeTitheAndNonTitheMembers({
      members,
      entries: sampleEntries,
      refStartMmYyyy: "12/2026",
      refEndMmYyyy: "12/2026",
    });
    assert.equal(tithers.length, 1);
    assert.equal(nonTithers.length, 1);
    assert.equal(nonTithers[0].name, "Pedro Auxiliar");

    const ranking = computeFinancialRanking({
      entries: sampleEntries,
      congregations: ["Igreja Sede", "Congregação A"],
      kind: "credito",
      startDate: "2026-12-01",
      endDate: "2026-12-31",
    });
    assert.equal(ranking.rows[0].congregation, "Congregação A");
    assert.equal(ranking.rows[0].amount, 1400);

    const qtr = computeQuarterlyAnalysis({
      entries: sampleEntries,
      congregations: ["Congregação A"],
      baseMonth: 10,
      year: 2026,
    });
    assert.equal(qtr.monthLabels[2], "Dezembro/2026");
    assert.equal(qtr.rows[0].months[2].income, 1400);
    assert.equal(qtr.rows[0].months[2].expense, 300);
  });
});

describe("PIX EMV BR Code & OFX/CSV bank reconciliation", () => {
  it("generates deterministic PIX BR Code and reconciles OFX against open schedules", () => {
    const br = generatePixBrCode({
      pixKey: "12345678000190",
      merchantName: "AD Madureira Sede",
      amount: 150.5,
      txid: "CAR000101",
    });
    assert.ok(br.startsWith("00020126"));
    assert.ok(br.includes("br.gov.bcb.pix"));
    assert.ok(br.includes("5406150.50"));
    assert.match(br.slice(-4), /^[0-9A-F]{4}$/);

    const ofxSample = `
      <OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
      <STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261205120000<TRNAMT>150.50<FITID>FIT01<CHECKNUM>000101<MEMO>PIX RECEBIDO</STMTTRN>
      </BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>
    `;
    const parsed = parseBankStatementContent("extrato.ofx", ofxSample);
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].amount, 150.5);

    const openSched: TreasuryScheduleItem[] = [
      {
        id: "s1",
        launchNumber: 1,
        documentNumber: "000101",
        issueDate: "2026-12-01",
        dueDate: "2026-12-10",
        type: "receber",
        congregation: "Igreja Sede",
        bankAccount: "CONTA PIX IGREJA",
        department: "1 - TESOURARIA",
        category: "02.030 - ANUIDADE / CARNÊ DE CONTRIBUIÇÃO",
        documentType: "Carnê / Boleto",
        personType: "Pessoa",
        personName: "Maria Teste",
        description: "Carnê 1/12",
        originalAmount: 150.5,
        status: "aberto",
        createdAtIso: "2026-12-01T10:00:00Z",
      },
    ];
    const store = makeDefaultFullTreasuryData("AD Teste");
    const rec = reconcileTransactions(parsed, openSched, store.entries);
    assert.equal(rec.confirmedSettlements, 1);
    assert.equal(rec.rows[0].matchStatus, "baixar_titulo");
  });
});

describe("Salvar pela tela antiga da Tesouraria", () => {
  it("preserva contas, plano de contas, agendamentos e fechamentos gravados", () => {
    const stored = {
      ...makeDefaultFullTreasuryData("AD Teste"),
      schedules: [{ id: "s1" }],
      closings: [{ congregation: "Igreja Sede", closedUntilDate: "2026-10-31" }],
      nextLaunchNumber: 57,
    };
    const legacyNext = { nextReceiptSeq: 9, entries: [], catalogs: stored.catalogs, defaults: { ...stored.defaults, operatorName: "Novo" } };
    const saved = mergeLegacyTreasurySave(stored, legacyNext) as unknown as typeof stored;
    assert.deepEqual(saved.schedules, [{ id: "s1" }]);
    assert.deepEqual(saved.closings, stored.closings);
    assert.equal(saved.nextLaunchNumber, 57);
    assert.deepEqual(saved.checkingAccounts, stored.checkingAccounts);
    assert.equal(saved.nextReceiptSeq, 9);
    assert.deepEqual(saved.entries, []);
    const reloaded = normalizeFullTreasuryData(saved, "AD Teste");
    assert.equal(reloaded.closings.length, 1);
    assert.equal(reloaded.nextLaunchNumber, 57);
  });
  it("base antiga em lista é substituída pelo formato novo", () => {
    const next = { nextReceiptSeq: 2, entries: [] };
    assert.equal(mergeLegacyTreasurySave([{ id: "e1" }], next), next);
  });
});
