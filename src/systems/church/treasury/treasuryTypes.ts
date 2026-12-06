export interface ThermalChurchHeader {
  churchName: string;
  subtitle?: string;
  cnpj?: string;
  address?: string;
  phone?: string;
  footerMessage?: string;
}

export interface TreasuryBank {
  id: string;
  code: string;
  digit?: string;
  name: string;
  accentColor?: string;
  createdBy: string;
  createdAt: string;
}

export type CheckingAccountType =
  | "CAIXA"
  | "CONTA CORRENTE"
  | "POUPANÇA"
  | "APLICAÇÃO";

export interface TreasuryCheckingAccount {
  id: string;
  name: string;
  accountType: CheckingAccountType;
  accountingCode?: string;
  active: boolean;
  bankId?: string;
  bankName?: string;
  emitsBoleto: boolean;
  generatesRemessa: boolean;
  integrator?: string;
  agency?: string;
  agencyDigit?: string;
  accountNumber?: string;
  accountDigit?: string;
  initialBalance: number;
  openingDate?: string;
  pixKey?: string;
  appVisible: boolean;
  congregationScope?: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export interface TreasuryDepartmentItem {
  id: string;
  code: string;
  name: string;
  active: boolean;
  createdBy: string;
  createdAt: string;
}

export type ChartNodeKind = "credito" | "debito";
export type ChartNodeVariability = "fixa" | "variavel";
export type ChartNodeLevel = "sintetica" | "analitica";

export interface TreasuryChartNode {
  id: string;
  code: string;
  description: string;
  kind: ChartNodeKind;
  variability: ChartNodeVariability;
  level: ChartNodeLevel;
  parentCode?: string;
  accountingCode?: string;
  active: boolean;
  allowsBoleto: boolean;
  remittancePct: number;
  createdBy: string;
  createdAt: string;
}

export interface TreasuryDocTypeItem {
  id: string;
  name: string;
  active: boolean;
  createdBy: string;
  createdAt: string;
}

export type TreasuryEntryOrigin =
  | "manual"
  | "simplificado"
  | "unificado"
  | "lote_talao"
  | "lote_envelope"
  | "programacao"
  | "repasse"
  | "carne"
  | "transferencia"
  | "deposito"
  | "conciliacao";

export interface TreasuryEntry {
  id: string;
  launchNumber?: number;
  receiptNumber?: string;
  documentNumber?: string;
  date: string;
  referenceMonth?: string;
  type: "entrada" | "saida";
  accountPlanCode?: string;
  category: string;
  department?: string;
  documentType?: string;
  bankAccount?: string;
  paymentMethod?: string;
  contributorName?: string;
  contributorMemberId?: string;
  contributorMatricula?: number;
  contributorRole?: string;
  supplierName?: string;
  pixE2E?: string;
  attachmentName?: string;
  attachmentHash?: string;
  attachmentUrl?: string;
  description: string;
  notes?: string;
  congregation: string;
  amount: number;
  origin?: TreasuryEntryOrigin;
  unifiedGroupId?: string;
  batchId?: string;
  transferPairId?: string;
  reconciledAt?: string;
  createdAtIso?: string;
  createdByName?: string;
  createdByEmail?: string;
}

export type ScheduleItemStatus = "aberto" | "baixado" | "cancelado";

export interface TreasuryScheduleItem {
  id: string;
  launchNumber: number;
  documentNumber: string;
  issueDate: string;
  dueDate: string;
  referenceMonth?: string;
  type: "receber" | "pagar";
  congregation: string;
  bankAccount: string;
  department: string;
  accountPlanCode?: string;
  category: string;
  documentType: string;
  paymentMethod?: string;
  personType: "Pessoa" | "Fornecedor";
  memberId?: string;
  memberMatricula?: number;
  personName: string;
  personRole?: string;
  personCpf?: string;
  personAddress?: string;
  personPhone?: string;
  personEmail?: string;
  description: string;
  originalAmount: number;
  paidAmount?: number;
  paidDate?: string;
  status: ScheduleItemStatus;
  remessaNumber?: number;
  remessaDate?: string;
  integrator?: string;
  installmentLabel?: string;
  occurrence1?: string;
  occurrence2?: string;
  pixPayload?: string;
  settledEntryId?: string;
  createdByName?: string;
  createdAtIso: string;
}

export interface TreasuryClosingLock {
  congregation: string;
  closedUntilDate: string;
  updatedBy: string;
  updatedAt: string;
}

export interface TreasuryClosingLog {
  id: string;
  action: "encerramento" | "estorno";
  congregation: string;
  previousClosedUntil?: string;
  newClosedUntil?: string;
  performedBy: string;
  performedAt: string;
}

export interface TreasurySignatures {
  treasurerName: string;
  treasurerRole: string;
  pastorName: string;
  pastorRole: string;
  councilName: string;
  councilRole: string;
}

export interface TreasuryCatalogs {
  bankAccounts: string[];
  departments: string[];
  documentTypes: string[];
  entryPurposes: string[];
  expenseCategories: string[];
  contributorRoles: string[];
  paymentMethods: string[];
  congregations: string[];
}

export interface TreasuryDefaults {
  defaultBankAccount: string;
  defaultDepartment: string;
  defaultDocumentType: string;
  defaultPurpose: string;
  defaultExpenseCategory: string;
  defaultContributorRole: string;
  defaultPaymentMethod: string;
  defaultCongregation: string;
  autoReferenceMonthFromDate: boolean;
  autoOpenReceiptOnSave: boolean;
  skipReceiptPrint?: boolean;
  receiptPaperWidth: "58mm" | "80mm";
  churchHeader: ThermalChurchHeader;
}

export interface TreasuryFullStoreData {
  nextReceiptSeq: number;
  nextLaunchNumber: number;
  nextRemessaNumber: number;
  entries: TreasuryEntry[];
  schedules: TreasuryScheduleItem[];
  banks: TreasuryBank[];
  checkingAccounts: TreasuryCheckingAccount[];
  departmentItems: TreasuryDepartmentItem[];
  chartOfAccounts: TreasuryChartNode[];
  documentTypeItems: TreasuryDocTypeItem[];
  closings: TreasuryClosingLock[];
  closingLogs: TreasuryClosingLog[];
  signatures: TreasurySignatures;
  unifiedAccountCodes: string[];
  catalogs: TreasuryCatalogs;
  defaults: TreasuryDefaults;
}

export type TreasuryModalKind =
  | "bancos"
  | "departamentos"
  | "tipos-documento"
  | "extrato-bancario"
  | "recebimento-carne"
  | "encerramento-financeiro"
  | "estorno-fechamento"
  | "contagem-ofertas"
  | null;

export type FinancialReportNumber =
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16
  | 17
  | 18;

export const FINANCIAL_REPORT_TITLES: Record<FinancialReportNumber, { menuLabel: string; tabTitle: string }> = {
  1: { menuLabel: "1 - Livro de Lançamentos Financeiros", tabTitle: "Livro de Lançamentos Financeiros" },
  2: { menuLabel: "2 - Extrato de Conta Corrente", tabTitle: "Extrato de Conta Corrente" },
  3: { menuLabel: "3 - Programação Financeira", tabTitle: "Rel. Programação Financeira" },
  4: { menuLabel: "4 - Balancete Analítico", tabTitle: "Balancete Analítico" },
  5: { menuLabel: "5 - Balancete Sintético", tabTitle: "Balancete Sintético" },
  6: { menuLabel: "6 - Diário de Financeiro", tabTitle: "Diário de Financeiro" },
  7: { menuLabel: "7 - Comparativo de Despesa x Receita", tabTitle: "Comparativo de Despesa x Receita" },
  8: { menuLabel: "8 - Resultado Financeiro Anual", tabTitle: "Resultado Financeiro Anual" },
  9: { menuLabel: "9 - Programação Financeira Anual", tabTitle: "Rel. Programação Financeira Anual" },
  10: { menuLabel: "10 - Resumo Financeiro", tabTitle: "Resumo Financeiro" },
  11: { menuLabel: "11 - Consulta de Lançamentos", tabTitle: "Consulta de Lançamentos" },
  12: { menuLabel: "12 - Dizimistas e Contribuintes", tabTitle: "Dizimistas e Contribuintes" },
  13: { menuLabel: "13 - Não Dizimistas", tabTitle: "Não Dizimistas" },
  14: { menuLabel: "14 - Extrato de Contribuintes", tabTitle: "Extrato de Contribuintes" },
  15: { menuLabel: "15 - Posição de Anuidades", tabTitle: "Posição de Anuidades" },
  16: { menuLabel: "16 - Contagem de Ofertas", tabTitle: "Contagem de Ofertas" },
  17: { menuLabel: "17 - Ranking Financeiro", tabTitle: "Ranking Financeiro" },
  18: { menuLabel: "18 - Análise Financeira Trimestral", tabTitle: "Análise - Trimestral" },
};
