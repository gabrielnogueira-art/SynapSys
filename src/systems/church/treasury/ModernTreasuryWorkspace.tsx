import { useState } from "react";
import {
  Archive,
  ArrowLeftRight,
  Building2,
  ClipboardList,
  DollarSign,
  FileSpreadsheet,
  Landmark,
  Layers,
  ListChecks,
  Printer,
  QrCode,
  RotateCcw,
  Settings2,
  Ticket,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ChurchTreasuryPreview, TreasurySection } from "@/systems/church/ChurchTreasuryPreview";
import { FINANCIAL_REPORT_TITLES, FinancialReportNumber, TreasuryModalKind } from "./treasuryTypes";
import { ChurchTreasuryProvider, useChurchTreasury } from "./useChurchTreasuryStore";
import {
  BanksModal,
  ChartOfAccountsTab,
  CheckingAccountsTab,
  DepartmentsModal,
  DocTypesModal,
} from "./screens/CadastrosModalsAndTabs";
import { FinancialLedgerTab } from "./screens/launches/FinancialLedgerTab";
import { FinancialScheduleTab } from "./screens/launches/FinancialScheduleTab";
import { SimplifiedLaunchTab } from "./screens/launches/SimplifiedLaunchTab";
import { UnifiedLaunchTab } from "./screens/launches/UnifiedLaunchTab";
import { BatchLaunchTab } from "./screens/launches/BatchLaunchTab";
import { CongregationRemittanceTab } from "./screens/launches/CongregationRemittanceTab";
import {
  BankReconciliationTab,
  BankStatementModal,
} from "./screens/banking/BankStatementAndReconciliation";
import {
  CarneReceiptModal,
  GenerateChargesTab,
  GenerateRemessaTab,
  PrintChargesTab,
} from "./screens/banking/ChargeAndCarneScreens";
import {
  FinancialClosingModal,
  ReverseClosingModal,
} from "./screens/closing/CashClosingModals";
import {
  FinancialRankingTab,
  FinancialReportTab,
  OfferingCountModal,
  QuarterlyAnalysisTab,
} from "./screens/reports/FinancialReportsScreens";

export type ModernTreasuryArea =
  | TreasurySection
  | "unificado"
  | "lote"
  | "programacao"
  | "repasse"
  | "bancario"
  | "cadastros"
  | "relatorios18";

const ModernTreasuryInner = ({
  contractId,
  clientName,
  activeSection,
  onChangeSection,
  moduleLevel,
}: {
  contractId: string;
  clientName: string;
  activeSection: ModernTreasuryArea;
  onChangeSection: (s: ModernTreasuryArea) => void;
  moduleLevel?: string | null;
}) => {
  const { loading, error } = useChurchTreasury();
  const [modal, setModal] = useState<TreasuryModalKind>(null);
  const [launchTab, setLaunchTab] = useState<
    "simplificado" | "financeiros" | "programacao" | "unificados" | "lote" | "repasse"
  >("simplificado");
  const [bankingTab, setBankingTab] = useState<
    "gerar" | "remessa" | "conciliacao" | "imprimir"
  >("gerar");
  const [cadastroTab, setCadastroTab] = useState<"contas" | "plano">("contas");
  const [selectedReport, setSelectedReport] = useState<FinancialReportNumber>(1);

  if (loading) {
    return <div className="p-6 text-sm text-muted-foreground">Carregando módulo de Tesouraria...</div>;
  }
  if (error) {
    return <div className="p-6 text-sm text-destructive">{error}</div>;
  }

  // Fallback for "predefinicoes" or "conferencia" to existing rich settings & thermal header config
  if (activeSection === "predefinicoes" || activeSection === "conferencia") {
    return (
      <ChurchTreasuryPreview
        contractId={contractId}
        clientName={clientName}
        activeSection={activeSection}
        onChangeSection={(s) => onChangeSection(s)}
        moduleLevel={moduleLevel}
      />
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-[1440px] mx-auto">
      {/* Barra de Atalhos Modulares no Modo Moderno */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border rounded-xl p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant={activeSection === "lancamento" || activeSection === "entradas" || activeSection === "saidas" || activeSection === "unificado" || activeSection === "lote" || activeSection === "programacao" || activeSection === "repasse" ? "default" : "outline"}
            onClick={() => onChangeSection("lancamento")}
          >
            <DollarSign className="h-3.5 w-3.5 mr-1.5" /> Lançamentos (6 Modos)
          </Button>
          <Button
            size="sm"
            variant={activeSection === "bancario" ? "default" : "outline"}
            onClick={() => onChangeSection("bancario")}
          >
            <Landmark className="h-3.5 w-3.5 mr-1.5" /> Bancos, OFX & Carnês PIX
          </Button>
          <Button
            size="sm"
            variant={activeSection === "cadastros" ? "default" : "outline"}
            onClick={() => onChangeSection("cadastros")}
          >
            <ListChecks className="h-3.5 w-3.5 mr-1.5" /> Plano de Contas & Cadastros
          </Button>
          <Button
            size="sm"
            variant={activeSection === "relatorios" || activeSection === "relatorios18" ? "default" : "outline"}
            onClick={() => onChangeSection("relatorios18")}
          >
            <Printer className="h-3.5 w-3.5 mr-1.5" /> Central dos 18 Relatórios
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant="outline" onClick={() => setModal("extrato-bancario")}>
            <FileSpreadsheet className="h-3.5 w-3.5 mr-1" /> Extrato .OFX
          </Button>
          <Button size="sm" variant="outline" onClick={() => setModal("recebimento-carne")}>
            <Ticket className="h-3.5 w-3.5 mr-1" /> Baixa Carnê
          </Button>
          <Button size="sm" variant="outline" onClick={() => setModal("contagem-ofertas")}>
            <ClipboardList className="h-3.5 w-3.5 mr-1" /> Contagem Ofertas
          </Button>
          <Button size="sm" variant="outline" onClick={() => setModal("encerramento-financeiro")}>
            <Archive className="h-3.5 w-3.5 mr-1" /> Encerrar Caixa
          </Button>
        </div>
      </div>

      {/* Área 1: Livro-Caixa / Dashboard */}
      {activeSection === "dashboard" && (
        <Card className="overflow-hidden">
          <CardHeader className="py-3 px-4 border-b bg-slate-50 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Painel Financeiro & Livro-Caixa</CardTitle>
              <CardDescription className="text-xs">
                Saldos por conta corrente, fluxo de caixa realizado e previsto e lançamentos recentes.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <FinancialLedgerTab />
          </CardContent>
        </Card>
      )}

      {/* Área 2: As 6 Telas de Lançamentos */}
      {(activeSection === "lancamento" ||
        activeSection === "entradas" ||
        activeSection === "saidas" ||
        activeSection === "unificado" ||
        activeSection === "lote" ||
        activeSection === "programacao" ||
        activeSection === "repasse") && (
        <Tabs
          value={
            activeSection === "entradas" || activeSection === "saidas"
              ? "financeiros"
              : activeSection === "unificado"
              ? "unificados"
              : activeSection === "lote"
              ? "lote"
              : activeSection === "programacao"
              ? "programacao"
              : activeSection === "repasse"
              ? "repasse"
              : launchTab
          }
          onValueChange={(v) => {
            setLaunchTab(v as typeof launchTab);
            if (activeSection !== "lancamento") onChangeSection("lancamento");
          }}
          className="space-y-3"
        >
          <TabsList className="flex flex-wrap h-auto gap-1 bg-slate-100 p-1">
            <TabsTrigger value="simplificado" className="text-xs">Lançamento Simplificado</TabsTrigger>
            <TabsTrigger value="financeiros" className="text-xs">Lançamentos Financeiros</TabsTrigger>
            <TabsTrigger value="unificados" className="text-xs">Lançamentos Unificados</TabsTrigger>
            <TabsTrigger value="lote" className="text-xs">Lançamentos em Lote</TabsTrigger>
            <TabsTrigger value="programacao" className="text-xs">Programação Financeira</TabsTrigger>
            <TabsTrigger value="repasse" className="text-xs">Repasse de Congregação</TabsTrigger>
          </TabsList>

          <TabsContent value="simplificado" className="border rounded-lg overflow-hidden"><SimplifiedLaunchTab /></TabsContent>
          <TabsContent value="financeiros" className="border rounded-lg overflow-hidden"><FinancialLedgerTab /></TabsContent>
          <TabsContent value="unificados" className="border rounded-lg overflow-hidden"><UnifiedLaunchTab /></TabsContent>
          <TabsContent value="lote" className="border rounded-lg overflow-hidden"><BatchLaunchTab /></TabsContent>
          <TabsContent value="programacao" className="border rounded-lg overflow-hidden"><FinancialScheduleTab /></TabsContent>
          <TabsContent value="repasse" className="border rounded-lg overflow-hidden"><CongregationRemittanceTab /></TabsContent>
        </Tabs>
      )}

      {/* Área 3: Bancário, Carnês PIX & Conciliação */}
      {activeSection === "bancario" && (
        <Tabs
          value={bankingTab}
          onValueChange={(v) => setBankingTab(v as typeof bankingTab)}
          className="space-y-3"
        >
          <TabsList className="flex flex-wrap h-auto gap-1 bg-slate-100 p-1">
            <TabsTrigger value="gerar" className="text-xs"><QrCode className="h-3.5 w-3.5 mr-1" /> Gerar Carnês / Boletos PIX</TabsTrigger>
            <TabsTrigger value="imprimir" className="text-xs"><Printer className="h-3.5 w-3.5 mr-1" /> Imprimir / Enviar WhatsApp</TabsTrigger>
            <TabsTrigger value="remessa" className="text-xs"><ArrowLeftRight className="h-3.5 w-3.5 mr-1" /> Gerar Remessa</TabsTrigger>
            <TabsTrigger value="conciliacao" className="text-xs"><Landmark className="h-3.5 w-3.5 mr-1" /> Conciliação Bancária (.OFX / .RET)</TabsTrigger>
          </TabsList>
          <TabsContent value="gerar" className="border rounded-lg overflow-hidden"><GenerateChargesTab onOpenPrintTab={() => setBankingTab("imprimir")} /></TabsContent>
          <TabsContent value="imprimir" className="border rounded-lg overflow-hidden"><PrintChargesTab /></TabsContent>
          <TabsContent value="remessa" className="border rounded-lg overflow-hidden"><GenerateRemessaTab /></TabsContent>
          <TabsContent value="conciliacao" className="border rounded-lg overflow-hidden"><BankReconciliationTab /></TabsContent>
        </Tabs>
      )}

      {/* Área 4: Cadastros Financeiros */}
      {activeSection === "cadastros" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setModal("bancos")}>
              <Building2 className="h-3.5 w-3.5 mr-1.5" /> Bancos
            </Button>
            <Button size="sm" variant="outline" onClick={() => setModal("departamentos")}>
              <Layers className="h-3.5 w-3.5 mr-1.5" /> Departamentos
            </Button>
            <Button size="sm" variant="outline" onClick={() => setModal("tipos-documento")}>
              <ClipboardList className="h-3.5 w-3.5 mr-1.5" /> Tipos de Documento
            </Button>
            <Button size="sm" variant="outline" onClick={() => setModal("encerramento-financeiro")}>
              <Archive className="h-3.5 w-3.5 mr-1.5" /> Encerramento Financeiro
            </Button>
            <Button size="sm" variant="outline" onClick={() => setModal("estorno-fechamento")}>
              <RotateCcw className="h-3.5 w-3.5 mr-1.5" /> Estorno de Fechamento
            </Button>
            <Button size="sm" variant="outline" onClick={() => onChangeSection("predefinicoes")}>
              <Settings2 className="h-3.5 w-3.5 mr-1.5" /> Recibo Térmico & Predefinições
            </Button>
          </div>
          <Tabs value={cadastroTab} onValueChange={(v) => setCadastroTab(v as typeof cadastroTab)}>
            <TabsList>
              <TabsTrigger value="contas">Contas Correntes</TabsTrigger>
              <TabsTrigger value="plano">Plano de Contas (Sintético / Analítico)</TabsTrigger>
            </TabsList>
            <TabsContent value="contas" className="border rounded-lg overflow-hidden">
              <CheckingAccountsTab onOpenBanksModal={() => setModal("bancos")} />
            </TabsContent>
            <TabsContent value="plano" className="border rounded-lg overflow-hidden">
              <ChartOfAccountsTab />
            </TabsContent>
          </Tabs>
        </div>
      )}

      {/* Área 5: Os 18 Relatórios Financeiros */}
      {(activeSection === "relatorios" || activeSection === "relatorios18") && (
        <div className="space-y-3">
          <div className="bg-white border rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-[260px]">
              <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
                Relatório Financeiro:
              </span>
              <Select
                value={String(selectedReport)}
                onValueChange={(v) => {
                  const num = Number(v) as FinancialReportNumber;
                  if (num === 16) setModal("contagem-ofertas");
                  else setSelectedReport(num);
                }}
              >
                <SelectTrigger className="h-9 text-xs max-w-md"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(FINANCIAL_REPORT_TITLES) as unknown as FinancialReportNumber[]).map((num) => (
                    <SelectItem key={num} value={String(num)}>
                      {FINANCIAL_REPORT_TITLES[num].menuLabel}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button size="sm" variant="outline" onClick={() => setModal("contagem-ofertas")}>
              <Printer className="h-3.5 w-3.5 mr-1.5" /> 16 - Contagem de Ofertas
            </Button>
          </div>

          <div className="border rounded-lg overflow-hidden">
            {selectedReport === 17 ? (
              <FinancialRankingTab />
            ) : selectedReport === 18 ? (
              <QuarterlyAnalysisTab />
            ) : (
              <FinancialReportTab reportNumber={selectedReport} />
            )}
          </div>
        </div>
      )}

      {/* Modais auxiliares */}
      {modal === "bancos" && <BanksModal onClose={() => setModal(null)} />}
      {modal === "departamentos" && <DepartmentsModal onClose={() => setModal(null)} />}
      {modal === "tipos-documento" && <DocTypesModal onClose={() => setModal(null)} />}
      {modal === "extrato-bancario" && <BankStatementModal onClose={() => setModal(null)} />}
      {modal === "recebimento-carne" && <CarneReceiptModal onClose={() => setModal(null)} />}
      {modal === "encerramento-financeiro" && <FinancialClosingModal onClose={() => setModal(null)} />}
      {modal === "estorno-fechamento" && <ReverseClosingModal onClose={() => setModal(null)} />}
      {modal === "contagem-ofertas" && <OfferingCountModal onClose={() => setModal(null)} />}
    </div>
  );
};

export const ModernTreasuryWorkspace = ({
  contractId,
  clientName,
  activeSection,
  onChangeSection,
  moduleLevel,
}: {
  contractId: string;
  clientName: string;
  activeSection: ModernTreasuryArea;
  onChangeSection: (s: ModernTreasuryArea) => void;
  moduleLevel?: string | null;
}) => (
  <ChurchTreasuryProvider contractId={contractId} clientName={clientName} moduleLevel={moduleLevel}>
    <ModernTreasuryInner
      contractId={contractId}
      clientName={clientName}
      activeSection={activeSection}
      onChangeSection={onChangeSection}
      moduleLevel={moduleLevel}
    />
  </ChurchTreasuryProvider>
);
