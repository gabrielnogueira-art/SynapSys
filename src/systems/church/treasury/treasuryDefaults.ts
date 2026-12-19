import {
  TreasuryBank,
  TreasuryCatalogs,
  TreasuryChartNode,
  TreasuryCheckingAccount,
  TreasuryDefaults,
  TreasuryDepartmentItem,
  TreasuryDocTypeItem,
  TreasuryEntry,
  TreasuryFullStoreData,
  TreasurySignatures,
} from "./treasuryTypes";

const SEED_DATE = "2026-01-01T08:00:00.000Z";

export const DEFAULT_BANKS: TreasuryBank[] = [
  { id: "bnk-001", code: "001", digit: "9", name: "BANCO DO BRASIL S.A.", accentColor: "#eab308", createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "bnk-104", code: "104", digit: "0", name: "CAIXA ECONÔMICA FEDERAL", accentColor: "#2563eb", createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "bnk-237", code: "237", digit: "2", name: "BANCO BRADESCO S.A.", accentColor: "#dc2626", createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "bnk-341", code: "341", digit: "7", name: "ITAÚ UNIBANCO S.A.", accentColor: "#ea580c", createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "bnk-077", code: "077", digit: "9", name: "BANCO INTER S.A.", accentColor: "#f97316", createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "bnk-260", code: "260", digit: "0", name: "NU PAGAMENTOS S.A. (NUBANK)", accentColor: "#9333ea", createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "bnk-403", code: "403", digit: "8", name: "CORA SCFI", accentColor: "#ec4899", createdBy: "SISTEMA", createdAt: SEED_DATE },
];

export const DEFAULT_CHECKING_ACCOUNTS: TreasuryCheckingAccount[] = [
  {
    id: "acc-caixa",
    name: "CAIXA",
    accountType: "CAIXA",
    accountingCode: "1.1.01.001",
    active: true,
    emitsBoleto: false,
    generatesRemessa: false,
    initialBalance: 0,
    appVisible: false,
    createdBy: "SISTEMA",
    createdAt: SEED_DATE,
  },
  {
    id: "acc-pix",
    name: "CONTA PIX IGREJA",
    accountType: "CONTA CORRENTE",
    accountingCode: "1.1.02.001",
    active: true,
    bankId: "bnk-001",
    bankName: "001 - BANCO DO BRASIL S.A.",
    emitsBoleto: true,
    generatesRemessa: false,
    integrator: "PIX Direto (EMV BR Code)",
    initialBalance: 0,
    appVisible: true,
    createdBy: "SISTEMA",
    createdAt: SEED_DATE,
  },
  {
    id: "acc-bb",
    name: "BANCO DO BRASIL — C/C",
    accountType: "CONTA CORRENTE",
    accountingCode: "1.1.02.002",
    active: true,
    bankId: "bnk-001",
    bankName: "001 - BANCO DO BRASIL S.A.",
    emitsBoleto: true,
    generatesRemessa: true,
    initialBalance: 0,
    appVisible: false,
    createdBy: "SISTEMA",
    createdAt: SEED_DATE,
  },
];

export const DEFAULT_DEPARTMENT_ITEMS: TreasuryDepartmentItem[] = [
  { id: "dep-1", code: "1", name: "TESOURARIA", active: true, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "dep-2", code: "2", name: "ESCOLA BÍBLICA DOMINICAL", active: true, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "dep-3", code: "3", name: "MISSÕES", active: true, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "dep-4", code: "4", name: "MOCIDADE / JOVENS", active: true, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "dep-5", code: "5", name: "CÍRCULO DE ORAÇÃO", active: true, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "dep-6", code: "6", name: "AÇÃO SOCIAL", active: true, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "dep-7", code: "7", name: "OBRAS E CONSTRUÇÃO", active: true, createdBy: "SISTEMA", createdAt: SEED_DATE },
];

export const DEFAULT_DOC_TYPE_ITEMS: TreasuryDocTypeItem[] = [
  { id: "doc-rec", name: "Recibo", active: true, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "doc-pix", name: "Comprovante PIX", active: true, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "doc-esp", name: "Dinheiro em Espécie", active: true, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "doc-tal", name: "Talão", active: true, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "doc-env", name: "Envelope", active: true, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "doc-nf", name: "Nota Fiscal", active: true, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "doc-car", name: "Carnê / Boleto", active: true, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "doc-trf", name: "Transferência Bancária", active: true, createdBy: "SISTEMA", createdAt: SEED_DATE },
];

export const DEFAULT_CHART_OF_ACCOUNTS: TreasuryChartNode[] = [
  // Grupos Sintéticos
  { id: "coa-00", code: "00.", description: "SALDO INICIAL", kind: "credito", variability: "variavel", level: "sintetica", active: true, allowsBoleto: false, remittancePct: 0, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-01", code: "01.", description: "RECEITAS ECLESIÁSTICAS (DÍZIMOS E OFERTAS)", kind: "credito", variability: "variavel", level: "sintetica", active: true, allowsBoleto: false, remittancePct: 100, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-02", code: "02.", description: "RECEITAS ESPECIAIS, CAMPANHAS E ANUIDADES", kind: "credito", variability: "variavel", level: "sintetica", active: true, allowsBoleto: true, remittancePct: 50, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-03", code: "03.", description: "DESPESAS OPERACIONAIS E MANUTENÇÃO DO TEMPLO", kind: "debito", variability: "fixa", level: "sintetica", active: true, allowsBoleto: false, remittancePct: 0, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-04", code: "04.", description: "DESPESAS MINISTERIAIS E PESSOAL", kind: "debito", variability: "fixa", level: "sintetica", active: true, allowsBoleto: false, remittancePct: 0, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-05", code: "05.", description: "MISSÕES, AÇÃO SOCIAL E REPASSES", kind: "debito", variability: "variavel", level: "sintetica", active: true, allowsBoleto: false, remittancePct: 0, createdBy: "SISTEMA", createdAt: SEED_DATE },

  // Contas Analíticas de Receita (Crédito)
  { id: "coa-01010", code: "01.010", description: "DÍZIMO DE MEMBROS", kind: "credito", variability: "variavel", level: "analitica", parentCode: "01.", active: true, allowsBoleto: false, remittancePct: 100, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-01015", code: "01.015", description: "DÍZIMO DE OBREIROS", kind: "credito", variability: "variavel", level: "analitica", parentCode: "01.", active: true, allowsBoleto: false, remittancePct: 100, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-01020", code: "01.020", description: "DÍZIMO DE PASTOR", kind: "credito", variability: "variavel", level: "analitica", parentCode: "01.", active: true, allowsBoleto: false, remittancePct: 100, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-01030", code: "01.030", description: "OFERTA GERAL DE CULTO", kind: "credito", variability: "variavel", level: "analitica", parentCode: "01.", active: true, allowsBoleto: false, remittancePct: 50, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-01040", code: "01.040", description: "OFERTAS PARA MISSÕES", kind: "credito", variability: "variavel", level: "analitica", parentCode: "01.", active: true, allowsBoleto: false, remittancePct: 100, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-01050", code: "01.050", description: "OFERTA ESCOLA BÍBLICA DOMINICAL", kind: "credito", variability: "variavel", level: "analitica", parentCode: "01.", active: true, allowsBoleto: false, remittancePct: 50, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-02010", code: "02.010", description: "OFERTA DE CONSTRUÇÃO / OBRAS", kind: "credito", variability: "variavel", level: "analitica", parentCode: "02.", active: true, allowsBoleto: true, remittancePct: 0, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-02020", code: "02.020", description: "VOTOS / PRIMÍCIAS / CAMPANHAS", kind: "credito", variability: "variavel", level: "analitica", parentCode: "02.", active: true, allowsBoleto: true, remittancePct: 50, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-02030", code: "02.030", description: "ANUIDADE / CARNÊ DE CONTRIBUIÇÃO", kind: "credito", variability: "fixa", level: "analitica", parentCode: "02.", active: true, allowsBoleto: true, remittancePct: 100, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-02040", code: "02.040", description: "ENTRADAS DIVERSAS", kind: "credito", variability: "variavel", level: "analitica", parentCode: "02.", active: true, allowsBoleto: false, remittancePct: 0, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-02090", code: "02.090", description: "REPASSE RECEBIDO DE CONGREGAÇÃO", kind: "credito", variability: "variavel", level: "analitica", parentCode: "02.", active: true, allowsBoleto: false, remittancePct: 0, createdBy: "SISTEMA", createdAt: SEED_DATE },

  // Contas Analíticas de Despesa (Débito)
  { id: "coa-03010", code: "03.010", description: "ENERGIA ELÉTRICA / ÁGUA / INTERNET", kind: "debito", variability: "fixa", level: "analitica", parentCode: "03.", active: true, allowsBoleto: false, remittancePct: 0, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-03020", code: "03.020", description: "ALUGUEL E ENCARGOS DO IMÓVEL", kind: "debito", variability: "fixa", level: "analitica", parentCode: "03.", active: true, allowsBoleto: false, remittancePct: 0, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-03030", code: "03.030", description: "MANUTENÇÃO, LIMPEZA E CONSERVAÇÃO", kind: "debito", variability: "variavel", level: "analitica", parentCode: "03.", active: true, allowsBoleto: false, remittancePct: 0, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-03040", code: "03.040", description: "MATERIAL DE EXPEDIENTE / SECRETARIA", kind: "debito", variability: "variavel", level: "analitica", parentCode: "03.", active: true, allowsBoleto: false, remittancePct: 0, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-03050", code: "03.050", description: "EVENTOS, CONGRESSOS E SONORIZAÇÃO", kind: "debito", variability: "variavel", level: "analitica", parentCode: "03.", active: true, allowsBoleto: false, remittancePct: 0, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-04010", code: "04.010", description: "PREBENDA / AUXÍLIO PASTORAL", kind: "debito", variability: "fixa", level: "analitica", parentCode: "04.", active: true, allowsBoleto: false, remittancePct: 0, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-04020", code: "04.020", description: "CONTABILIDADE E TAXAS BANCÁRIAS", kind: "debito", variability: "fixa", level: "analitica", parentCode: "04.", active: true, allowsBoleto: false, remittancePct: 0, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-05010", code: "05.010", description: "MISSÕES E ASSISTÊNCIA SOCIAL", kind: "debito", variability: "variavel", level: "analitica", parentCode: "05.", active: true, allowsBoleto: false, remittancePct: 0, createdBy: "SISTEMA", createdAt: SEED_DATE },
  { id: "coa-05090", code: "05.090", description: "REPASSE FINANCEIRO PARA IGREJA SEDE", kind: "debito", variability: "variavel", level: "analitica", parentCode: "05.", active: true, allowsBoleto: false, remittancePct: 0, createdBy: "SISTEMA", createdAt: SEED_DATE },
];

export const DEFAULT_UNIFIED_CODES = [
  "01.010",
  "01.015",
  "01.020",
  "01.030",
  "01.040",
  "01.050",
  "02.010",
  "02.020",
];

export const DEFAULT_SIGNATURES: TreasurySignatures = {
  treasurerName: "",
  treasurerRole: "1º Tesoureiro(a)",
  pastorName: "",
  pastorRole: "Pastor Presidente / Dirigente",
  councilName: "",
  councilRole: "Conselho Fiscal",
};

export function formatChartLabel(node: TreasuryChartNode): string {
  return `${node.code} - ${node.description}`;
}

export function formatDepartmentLabel(dep: TreasuryDepartmentItem): string {
  return `${dep.code} - ${dep.name}`;
}

export function deriveCatalogsFromStructured(params: {
  checkingAccounts: TreasuryCheckingAccount[];
  departmentItems: TreasuryDepartmentItem[];
  documentTypeItems: TreasuryDocTypeItem[];
  chartOfAccounts: TreasuryChartNode[];
  existingCatalogs?: Partial<TreasuryCatalogs>;
}): TreasuryCatalogs {
  const activeAccounts = params.checkingAccounts.filter((a) => a.active).map((a) => a.name);
  const activeDeps = params.departmentItems.filter((d) => d.active).map(formatDepartmentLabel);
  const activeDocs = params.documentTypeItems.filter((d) => d.active).map((d) => d.name);
  const analyticCredits = params.chartOfAccounts
    .filter((c) => c.active && c.level === "analitica" && c.kind === "credito")
    .map(formatChartLabel);
  const analyticDebits = params.chartOfAccounts
    .filter((c) => c.active && c.level === "analitica" && c.kind === "debito")
    .map(formatChartLabel);

  return {
    bankAccounts: activeAccounts.length > 0 ? activeAccounts : ["CAIXA"],
    departments: activeDeps.length > 0 ? activeDeps : ["1 - TESOURARIA"],
    documentTypes: activeDocs.length > 0 ? activeDocs : ["Recibo", "Comprovante PIX", "Dinheiro em Espécie"],
    entryPurposes: analyticCredits.length > 0 ? analyticCredits : ["01.010 - DÍZIMO DE MEMBROS"],
    expenseCategories: analyticDebits.length > 0 ? analyticDebits : ["03.010 - ENERGIA ELÉTRICA / ÁGUA / INTERNET"],
    contributorRoles: params.existingCatalogs?.contributorRoles?.length
      ? params.existingCatalogs.contributorRoles
      : ["Membro", "Obreiro", "Auxiliar", "Diácono", "Presbítero", "Evangelista", "Missionário(a)", "Pastor", "Congregado", "Visitante"],
    paymentMethods: params.existingCatalogs?.paymentMethods?.length
      ? params.existingCatalogs.paymentMethods
      : ["Dinheiro", "PIX", "Cartão de Débito", "Cartão de Crédito", "Transferência Bancária", "Boleto / Carnê"],
    congregations: params.existingCatalogs?.congregations?.length
      ? params.existingCatalogs.congregations
      : ["Igreja Sede"],
  };
}

export function makeDefaultFullTreasuryData(clientName: string): TreasuryFullStoreData {
  const catalogs = deriveCatalogsFromStructured({
    checkingAccounts: DEFAULT_CHECKING_ACCOUNTS,
    departmentItems: DEFAULT_DEPARTMENT_ITEMS,
    documentTypeItems: DEFAULT_DOC_TYPE_ITEMS,
    chartOfAccounts: DEFAULT_CHART_OF_ACCOUNTS,
  });

  const defaults: TreasuryDefaults = {
    defaultBankAccount: catalogs.bankAccounts[0],
    defaultDepartment: catalogs.departments[0],
    defaultDocumentType: catalogs.documentTypes[0],
    defaultPurpose: "01.015 - DÍZIMO DE OBREIROS",
    defaultExpenseCategory: catalogs.expenseCategories[0],
    defaultContributorRole: "Membro",
    defaultPaymentMethod: "Dinheiro",
    defaultCongregation: "Igreja Sede",
    autoReferenceMonthFromDate: true,
    autoOpenReceiptOnSave: true,
    skipReceiptPrint: false,
    receiptPaperWidth: "80mm",
    churchHeader: {
      churchName: clientName,
      subtitle: "Tesouraria Eclesiástica",
      cnpj: "",
      address: "",
      phone: "",
      footerMessage: "Deus abençoe a sua vida e sua contribuição!",
    },
  };

  return {
    nextReceiptSeq: 1,
    nextLaunchNumber: 1,
    nextRemessaNumber: 1,
    entries: [],
    schedules: [],
    banks: DEFAULT_BANKS,
    checkingAccounts: DEFAULT_CHECKING_ACCOUNTS,
    departmentItems: DEFAULT_DEPARTMENT_ITEMS,
    chartOfAccounts: DEFAULT_CHART_OF_ACCOUNTS,
    documentTypeItems: DEFAULT_DOC_TYPE_ITEMS,
    closings: [],
    closingLogs: [],
    signatures: DEFAULT_SIGNATURES,
    unifiedAccountCodes: DEFAULT_UNIFIED_CODES,
    catalogs,
    defaults,
  };
}

/**
 * A tela antiga da Tesouraria conhece só parte da base. Ao salvar, o que ela
 * alterou é sobreposto ao registro gravado, preservando contas, plano de
 * contas, agendamentos, fechamentos e demais dados que ela não conhece.
 */
export function mergeLegacyTreasurySave<T extends object>(storedRaw: unknown, legacyNext: T): T {
  if (!storedRaw || typeof storedRaw !== "object" || Array.isArray(storedRaw)) return legacyNext;
  return { ...(storedRaw as object), ...legacyNext };
}

export function normalizeFullTreasuryData(raw: unknown, clientName: string): TreasuryFullStoreData {
  const base = makeDefaultFullTreasuryData(clientName);
  if (Array.isArray(raw)) {
    const entries = (raw as TreasuryEntry[]).map((e, idx) => ({
      ...e,
      launchNumber: e.launchNumber ?? idx + 1,
      documentNumber: e.documentNumber ?? e.receiptNumber ?? String(idx + 1),
    }));
    return {
      ...base,
      nextReceiptSeq: entries.length + 1,
      nextLaunchNumber: entries.length + 1,
      entries,
    };
  }

  if (!raw || typeof raw !== "object") {
    return base;
  }

  const obj = raw as Partial<TreasuryFullStoreData>;
  const rawEntries = Array.isArray(obj.entries) ? obj.entries : [];
  let maxLaunch = 0;
  const entries: TreasuryEntry[] = rawEntries.map((e, idx) => {
    const ln = e.launchNumber ?? idx + 1;
    if (ln > maxLaunch) maxLaunch = ln;
    return {
      ...e,
      launchNumber: ln,
      documentNumber: e.documentNumber ?? e.receiptNumber ?? String(ln),
    };
  });

  // Merge any legacy bankAccounts strings into checkingAccounts if checkingAccounts wasn't stored yet
  let checkingAccounts = Array.isArray(obj.checkingAccounts) && obj.checkingAccounts.length > 0
    ? obj.checkingAccounts
    : [...DEFAULT_CHECKING_ACCOUNTS];

  if (!obj.checkingAccounts && Array.isArray(obj.catalogs?.bankAccounts)) {
    for (const accName of obj.catalogs.bankAccounts) {
      if (!checkingAccounts.some((a) => a.name.toLowerCase() === accName.toLowerCase())) {
        checkingAccounts.push({
          id: `acc-${checkingAccounts.length + 1}`,
          name: accName,
          accountType: accName.toLowerCase().includes("caixa") && !accName.toLowerCase().includes("econ") ? "CAIXA" : "CONTA CORRENTE",
          active: true,
          emitsBoleto: false,
          generatesRemessa: false,
          initialBalance: 0,
          appVisible: accName.toLowerCase().includes("pix"),
          createdBy: "MIGRAÇÃO",
          createdAt: SEED_DATE,
        });
      }
    }
  }

  // Merge any legacy entryPurposes / expenseCategories into chartOfAccounts
  let chartOfAccounts = Array.isArray(obj.chartOfAccounts) && obj.chartOfAccounts.length > 0
    ? obj.chartOfAccounts
    : [...DEFAULT_CHART_OF_ACCOUNTS];

  if (!obj.chartOfAccounts) {
    for (const purp of obj.catalogs?.entryPurposes ?? []) {
      const m = purp.match(/^([0-9.]+)\s*-\s*(.+)$/);
      const code = m ? m[1] : `01.9${chartOfAccounts.length}`;
      const desc = (m ? m[2] : purp).toUpperCase();
      if (!chartOfAccounts.some((c) => c.code === code || c.description.toLowerCase() === desc.toLowerCase())) {
        chartOfAccounts.push({
          id: `coa-${code}`,
          code,
          description: desc,
          kind: "credito",
          variability: "variavel",
          level: "analitica",
          parentCode: "01.",
          active: true,
          allowsBoleto: false,
          remittancePct: desc.includes("DÍZIMO") || desc.includes("DIZIMO") ? 100 : 50,
          createdBy: "MIGRAÇÃO",
          createdAt: SEED_DATE,
        });
      }
    }
    for (const exp of obj.catalogs?.expenseCategories ?? []) {
      const m = exp.match(/^([0-9.]+)\s*-\s*(.+)$/);
      const code = m ? m[1] : `03.9${chartOfAccounts.length}`;
      const desc = (m ? m[2] : exp).toUpperCase();
      if (!chartOfAccounts.some((c) => c.code === code || c.description.toLowerCase() === desc.toLowerCase())) {
        chartOfAccounts.push({
          id: `coa-${code}`,
          code,
          description: desc,
          kind: "debito",
          variability: "variavel",
          level: "analitica",
          parentCode: "03.",
          active: true,
          allowsBoleto: false,
          remittancePct: 0,
          createdBy: "MIGRAÇÃO",
          createdAt: SEED_DATE,
        });
      }
    }
  }

  const departmentItems = Array.isArray(obj.departmentItems) && obj.departmentItems.length > 0
    ? obj.departmentItems
    : DEFAULT_DEPARTMENT_ITEMS;

  const documentTypeItems = Array.isArray(obj.documentTypeItems) && obj.documentTypeItems.length > 0
    ? obj.documentTypeItems
    : DEFAULT_DOC_TYPE_ITEMS;

  const banks = Array.isArray(obj.banks) && obj.banks.length > 0 ? obj.banks : DEFAULT_BANKS;

  const catalogs = deriveCatalogsFromStructured({
    checkingAccounts,
    departmentItems,
    documentTypeItems,
    chartOfAccounts,
    existingCatalogs: obj.catalogs,
  });

  const defaults: TreasuryDefaults = {
    ...base.defaults,
    ...(obj.defaults ?? {}),
    churchHeader: {
      ...base.defaults.churchHeader,
      ...(obj.defaults?.churchHeader ?? {}),
      churchName: obj.defaults?.churchHeader?.churchName || clientName,
    },
  };

  return {
    nextReceiptSeq:
      typeof obj.nextReceiptSeq === "number" && obj.nextReceiptSeq > 0
        ? obj.nextReceiptSeq
        : entries.length + 1,
    nextLaunchNumber:
      typeof obj.nextLaunchNumber === "number" && obj.nextLaunchNumber > maxLaunch
        ? obj.nextLaunchNumber
        : maxLaunch + 1,
    nextRemessaNumber:
      typeof obj.nextRemessaNumber === "number" && obj.nextRemessaNumber > 0
        ? obj.nextRemessaNumber
        : 1,
    entries,
    schedules: Array.isArray(obj.schedules) ? obj.schedules : [],
    banks,
    checkingAccounts,
    departmentItems,
    chartOfAccounts,
    documentTypeItems,
    closings: Array.isArray(obj.closings) ? obj.closings : [],
    closingLogs: Array.isArray(obj.closingLogs) ? obj.closingLogs : [],
    signatures: {
      ...DEFAULT_SIGNATURES,
      ...(obj.signatures ?? {}),
    },
    unifiedAccountCodes:
      Array.isArray(obj.unifiedAccountCodes) && obj.unifiedAccountCodes.length > 0
        ? obj.unifiedAccountCodes
        : DEFAULT_UNIFIED_CODES,
    catalogs,
    defaults,
  };
}
