import { ReactNode, useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Archive,
  Barcode,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Church,
  ClipboardList,
  DollarSign,
  FileBadge2,
  FileSpreadsheet,
  FileText,
  Filter,
  FolderKanban,
  Grip,
  HandHeart,
  Home,
  Landmark,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  PiggyBank,
  Printer,
  QrCode,
  Receipt,
  RotateCcw,
  Settings2,
  Shield,
  Shuffle,
  Smartphone,
  Ticket,
  User,
  UserCheck,
  Users,
  UtensilsCrossed,
  Wallet,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ChurchModuleId, ContractOverrides, ModuleId, PlatformContract } from "@/platform/types";
import { useContractAccess } from "@/platform/useContractAccess";
import { useUserRole } from "@/hooks/useUserRole";
import { switchToOwnerMode, useViewerSession } from "@/platform/session";
import { supabase } from "@/integrations/supabase/client";
import { ContractAdminPanel, canOpenContractAdmin } from "@/components/ContractAdminPanel";
import { ChurchSecretariatProvider } from "@/systems/church/secretariat/useChurchSecretariatStore";
import {
  getSecretariatScreen,
  screensOfGroup,
  SECRETARIAT_GROUPS,
  SECRETARIAT_SCREENS,
  SecretariatGroupId,
  SecretariatScreenHost,
} from "@/systems/church/secretariat/SecretariatSuite";
import { ChurchTreasuryPreview } from "@/systems/church/ChurchTreasuryPreview";
import { EbdPortal } from "@/systems/ebd/EbdPortal";
import {
  ChurchCantinaContractView,
  ChurchLivrariaContractView,
  ChurchMembroContractView,
  ChurchSocialContractView,
} from "@/systems/church/modules/ChurchLabContractAdapters";
import { ChurchTreasuryProvider } from "@/systems/church/treasury/useChurchTreasuryStore";
import {
  FINANCIAL_REPORT_TITLES,
  FinancialReportNumber,
  TreasuryModalKind,
} from "@/systems/church/treasury/treasuryTypes";
import {
  BanksModal,
  ChartOfAccountsTab,
  CheckingAccountsTab,
  DepartmentsModal,
  DocTypesModal,
} from "@/systems/church/treasury/screens/CadastrosModalsAndTabs";
import {
  BirthdaysFilterReportTab,
  BirthdaysOfDayTab,
} from "@/systems/church/treasury/screens/SecretariatBirthdayReportTabs";
import { FinancialLedgerTab } from "@/systems/church/treasury/screens/launches/FinancialLedgerTab";
import { FinancialScheduleTab } from "@/systems/church/treasury/screens/launches/FinancialScheduleTab";
import { SimplifiedLaunchTab } from "@/systems/church/treasury/screens/launches/SimplifiedLaunchTab";
import { UnifiedLaunchTab } from "@/systems/church/treasury/screens/launches/UnifiedLaunchTab";
import { BatchLaunchTab } from "@/systems/church/treasury/screens/launches/BatchLaunchTab";
import { CongregationRemittanceTab } from "@/systems/church/treasury/screens/launches/CongregationRemittanceTab";
import {
  BankReconciliationTab,
  BankStatementModal,
} from "@/systems/church/treasury/screens/banking/BankStatementAndReconciliation";
import {
  CarneReceiptModal,
  GenerateChargesTab,
  GenerateRemessaTab,
  PrintChargesTab,
} from "@/systems/church/treasury/screens/banking/ChargeAndCarneScreens";
import {
  FinancialClosingModal,
  ReverseClosingModal,
} from "@/systems/church/treasury/screens/closing/CashClosingModals";
import {
  FinancialRankingTab,
  FinancialReportTab,
  OfferingCountModal,
  QuarterlyAnalysisTab,
} from "@/systems/church/treasury/screens/reports/FinancialReportsScreens";

export type LegacyTabId =
  | `sec-${string}`
  | "sec-rel-aniversariantes"
  | "sec-rel-aniv-dia"
  | "tr-contas-correntes"
  | "tr-plano-contas"
  | "tr-predefinicoes"
  | "tr-lancamentos-financeiros"
  | "tr-programacao-financeira"
  | "tr-lancamento-simplificado"
  | "tr-lancamentos-unificados"
  | "tr-lancamentos-lote"
  | "tr-repasse-congregacao"
  | "tr-gerar-boletos"
  | "tr-gerar-remessa"
  | "tr-conciliacao-bancaria"
  | "tr-imprimir-boletos"
  | "tr-rel-1"
  | "tr-rel-2"
  | "tr-rel-3"
  | "tr-rel-4"
  | "tr-rel-5"
  | "tr-rel-6"
  | "tr-rel-7"
  | "tr-rel-8"
  | "tr-rel-9"
  | "tr-rel-10"
  | "tr-rel-11"
  | "tr-rel-12"
  | "tr-rel-13"
  | "tr-rel-14"
  | "tr-rel-15"
  | "tr-rel-17"
  | "tr-rel-18"
  | "ebd-portal"
  | "admin-contrato"
  | "extra-cantina"
  | "extra-livraria"
  | "extra-social"
  | "extra-membro";

interface TabCatalogEntry {
  id: LegacyTabId;
  title: string;
  module: ChurchModuleId;
}

const LEGACY_TAB_CATALOG: Record<LegacyTabId, TabCatalogEntry> = {
  ...Object.fromEntries(
    SECRETARIAT_SCREENS.map((sc) => [
      sc.id,
      { id: sc.id, title: sc.title, module: "igreja_secretaria" as const },
    ])
  ),
  "sec-rel-aniversariantes": { id: "sec-rel-aniversariantes", title: "Aniversariantes", module: "igreja_secretaria" },
  "sec-rel-aniv-dia": { id: "sec-rel-aniv-dia", title: "Aniversariantes do Dia", module: "igreja_secretaria" },

  "tr-contas-correntes": { id: "tr-contas-correntes", title: "Contas Correntes", module: "igreja_tesouraria" },
  "tr-plano-contas": { id: "tr-plano-contas", title: "Plano de Contas", module: "igreja_tesouraria" },
  "tr-predefinicoes": { id: "tr-predefinicoes", title: "Config. Cabeçalho & Térmica", module: "igreja_tesouraria" },
  "tr-lancamentos-financeiros": { id: "tr-lancamentos-financeiros", title: "Lançamentos Financeiros", module: "igreja_tesouraria" },
  "tr-programacao-financeira": { id: "tr-programacao-financeira", title: "Programação Financeira", module: "igreja_tesouraria" },
  "tr-lancamento-simplificado": { id: "tr-lancamento-simplificado", title: "Lançamento Simplificado", module: "igreja_tesouraria" },
  "tr-lancamentos-unificados": { id: "tr-lancamentos-unificados", title: "Lançamentos Unificados", module: "igreja_tesouraria" },
  "tr-lancamentos-lote": { id: "tr-lancamentos-lote", title: "Lançamentos em Lote", module: "igreja_tesouraria" },
  "tr-repasse-congregacao": { id: "tr-repasse-congregacao", title: "Repasse de Congregação", module: "igreja_tesouraria" },
  "tr-gerar-boletos": { id: "tr-gerar-boletos", title: "Gerar Boletos", module: "igreja_tesouraria" },
  "tr-gerar-remessa": { id: "tr-gerar-remessa", title: "Gerar Remessa", module: "igreja_tesouraria" },
  "tr-conciliacao-bancaria": { id: "tr-conciliacao-bancaria", title: "Conciliação Bancária", module: "igreja_tesouraria" },
  "tr-imprimir-boletos": { id: "tr-imprimir-boletos", title: "Imprimir Boletos", module: "igreja_tesouraria" },

  "tr-rel-1": { id: "tr-rel-1", title: FINANCIAL_REPORT_TITLES[1].tabTitle, module: "igreja_tesouraria" },
  "tr-rel-2": { id: "tr-rel-2", title: FINANCIAL_REPORT_TITLES[2].tabTitle, module: "igreja_tesouraria" },
  "tr-rel-3": { id: "tr-rel-3", title: FINANCIAL_REPORT_TITLES[3].tabTitle, module: "igreja_tesouraria" },
  "tr-rel-4": { id: "tr-rel-4", title: FINANCIAL_REPORT_TITLES[4].tabTitle, module: "igreja_tesouraria" },
  "tr-rel-5": { id: "tr-rel-5", title: FINANCIAL_REPORT_TITLES[5].tabTitle, module: "igreja_tesouraria" },
  "tr-rel-6": { id: "tr-rel-6", title: FINANCIAL_REPORT_TITLES[6].tabTitle, module: "igreja_tesouraria" },
  "tr-rel-7": { id: "tr-rel-7", title: FINANCIAL_REPORT_TITLES[7].tabTitle, module: "igreja_tesouraria" },
  "tr-rel-8": { id: "tr-rel-8", title: FINANCIAL_REPORT_TITLES[8].tabTitle, module: "igreja_tesouraria" },
  "tr-rel-9": { id: "tr-rel-9", title: FINANCIAL_REPORT_TITLES[9].tabTitle, module: "igreja_tesouraria" },
  "tr-rel-10": { id: "tr-rel-10", title: FINANCIAL_REPORT_TITLES[10].tabTitle, module: "igreja_tesouraria" },
  "tr-rel-11": { id: "tr-rel-11", title: FINANCIAL_REPORT_TITLES[11].tabTitle, module: "igreja_tesouraria" },
  "tr-rel-12": { id: "tr-rel-12", title: FINANCIAL_REPORT_TITLES[12].tabTitle, module: "igreja_tesouraria" },
  "tr-rel-13": { id: "tr-rel-13", title: FINANCIAL_REPORT_TITLES[13].tabTitle, module: "igreja_tesouraria" },
  "tr-rel-14": { id: "tr-rel-14", title: FINANCIAL_REPORT_TITLES[14].tabTitle, module: "igreja_tesouraria" },
  "tr-rel-15": { id: "tr-rel-15", title: FINANCIAL_REPORT_TITLES[15].tabTitle, module: "igreja_tesouraria" },
  "tr-rel-17": { id: "tr-rel-17", title: FINANCIAL_REPORT_TITLES[17].tabTitle, module: "igreja_tesouraria" },
  "tr-rel-18": { id: "tr-rel-18", title: FINANCIAL_REPORT_TITLES[18].tabTitle, module: "igreja_tesouraria" },

  "ebd-portal": { id: "ebd-portal", title: "Portal EBD", module: "igreja_ebd" },
  // Administração é do contrato, não de um módulo; a permissão é checada em isTabAllowed.
  "admin-contrato": { id: "admin-contrato", title: "Administração", module: "igreja_ebd" },
  "extra-cantina": { id: "extra-cantina", title: "Cantina & Eventos", module: "igreja_cantina" },
  "extra-livraria": { id: "extra-livraria", title: "Livraria EBD", module: "igreja_livraria" },
  "extra-social": { id: "extra-social", title: "Ação Social & Cestas", module: "igreja_social" },
  "extra-membro": { id: "extra-membro", title: "Portal do Membro & PIX", module: "igreja_membro" },
};

type SidebarScope = "root" | "secretaria" | "financeiro";

type FloatingMenuKind =
  | `secg-${SecretariatGroupId}`
  | "sec-relatorios"
  | "fin-cadastros"
  | "fin-lancamentos"
  | "fin-boletos"
  | "fin-carnes"
  | "fin-encerramento"
  | "fin-relatorios"
  | "departamentos"
  | null;

interface GridTileAction {
  key: string;
  label: string;
  icon: ReactNode;
  onClick: () => void;
}

interface ReportLinkAction {
  key: string;
  label: string;
  onClick: () => void;
}

interface ChurchLegacyShellProps {
  contract: PlatformContract;
  overrides?: ContractOverrides;
  enabledChurchModules: ChurchModuleId[];
  effectiveLevels: Partial<Record<ModuleId, string>> | null;
  layoutMode: "moderno" | "legado";
  onChangeLayoutMode: (mode: "moderno" | "legado") => void;
}

const REPORT_NUMS_IN_ORDER: FinancialReportNumber[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18,
];

/** Só carrega a store da Secretaria quando o módulo está ativo no contrato. */
const SecretariatScope = ({
  enabled,
  contractId,
  clientName,
  moduleLevel,
  children,
}: {
  enabled: boolean;
  contractId: string;
  clientName: string;
  moduleLevel: string;
  children: ReactNode;
}) =>
  enabled ? (
    <ChurchSecretariatProvider contractId={contractId} clientName={clientName} moduleLevel={moduleLevel}>
      {children}
    </ChurchSecretariatProvider>
  ) : (
    <>{children}</>
  );

export const ChurchLegacyShell = ({
  contract,
  overrides,
  enabledChurchModules,
  effectiveLevels,
  layoutMode,
  onChangeLayoutMode,
}: ChurchLegacyShellProps) => {
  const navigate = useNavigate();
  const session = useViewerSession();
  const access = useContractAccess(contract.id);
  const role = useUserRole();

  const treasuryLevel = effectiveLevels?.igreja_tesouraria ?? "admin";
  const secretariatLevel = effectiveLevels?.igreja_secretaria ?? "admin";
  const hasSecretariat = enabledChurchModules.includes("igreja_secretaria");
  const hasTreasury = enabledChurchModules.includes("igreja_tesouraria");
  const hasEbd = enabledChurchModules.includes("igreja_ebd");
  const extraModules = useMemo(
    () =>
      enabledChurchModules.filter(
        (m) =>
          m === "igreja_cantina" ||
          m === "igreja_livraria" ||
          m === "igreja_social" ||
          m === "igreja_membro"
      ),
    [enabledChurchModules]
  );

  const canManageContract =
    session.mode === "client"
      ? session.accessLevel === "gestor_contrato"
      : access.manager;

  const isTabAllowed = useMemo(() => {
    return (tabId: LegacyTabId): boolean => {
      if (tabId === "admin-contrato") return session.mode !== "client" && canOpenContractAdmin(role.role);
      const meta = LEGACY_TAB_CATALOG[tabId];
      if (!enabledChurchModules.includes(meta.module)) return false;
      if (
        (tabId === "tr-lancamento-simplificado" ||
          tabId === "tr-lancamentos-unificados" ||
          tabId === "tr-lancamentos-lote") &&
        treasuryLevel === "consulta"
      ) {
        return false;
      }
      if (tabId === "tr-predefinicoes" && treasuryLevel !== "admin") return false;
      return true;
    };
  }, [enabledChurchModules, treasuryLevel, session.mode, role.role]);

  const initialTabId = useMemo<LegacyTabId | null>(() => {
    if (hasSecretariat) return "sec-dashboard";
    if (hasTreasury) {
      return treasuryLevel !== "consulta"
        ? "tr-lancamento-simplificado"
        : "tr-lancamentos-financeiros";
    }
    if (hasEbd) return "ebd-portal";
    if (extraModules[0] === "igreja_cantina") return "extra-cantina";
    if (extraModules[0] === "igreja_livraria") return "extra-livraria";
    if (extraModules[0] === "igreja_social") return "extra-social";
    if (extraModules[0] === "igreja_membro") return "extra-membro";
    return null;
  }, [hasSecretariat, hasTreasury, hasEbd, extraModules, treasuryLevel]);

  const [sidebarScope, setSidebarScope] = useState<SidebarScope>(() =>
    hasTreasury && !hasSecretariat ? "financeiro" : hasSecretariat ? "secretaria" : "root"
  );
  const [openTabs, setOpenTabs] = useState<LegacyTabId[]>(() =>
    initialTabId ? [initialTabId] : []
  );
  const [activeTabId, setActiveTabId] = useState<LegacyTabId | null>(initialTabId);
  const [tabContextMenu, setTabContextMenu] = useState<{
    tabId: LegacyTabId;
    x: number;
    y: number;
  } | null>(null);

  const [mountedModules, setMountedModules] = useState<{
    sec: boolean;
    trPredef: boolean;
    ebd: boolean;
    cantina: boolean;
    livraria: boolean;
    social: boolean;
    membro: boolean;
  }>(() => ({
    sec: false,
    trPredef: initialTabId === "tr-predefinicoes",
    ebd: initialTabId === "ebd-portal",
    cantina: initialTabId === "extra-cantina",
    livraria: initialTabId === "extra-livraria",
    social: initialTabId === "extra-social",
    membro: initialTabId === "extra-membro",
  }));

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [floatingMenu, setFloatingMenu] = useState<FloatingMenuKind>(null);
  const [activeModal, setActiveModal] = useState<TreasuryModalKind>(null);
  const [switcherOpen, setSwitcherOpen] = useState(false);

  const openOrFocusTab = useCallback(
    (tabId: LegacyTabId) => {
      if (!isTabAllowed(tabId)) return;
      setOpenTabs((prev) => (prev.includes(tabId) ? prev : [...prev, tabId]));
      setActiveTabId(tabId);
      setFloatingMenu(null);
      setMobileOpen(false);
      setTabContextMenu(null);

      setMountedModules((prev) => ({
        sec: prev.sec,
        trPredef: prev.trPredef || tabId === "tr-predefinicoes",
        ebd: prev.ebd || tabId === "ebd-portal",
        cantina: prev.cantina || tabId === "extra-cantina",
        livraria: prev.livraria || tabId === "extra-livraria",
        social: prev.social || tabId === "extra-social",
        membro: prev.membro || tabId === "extra-membro",
      }));
    },
    [isTabAllowed]
  );

  const closeTab = (tabId: LegacyTabId) => {
    setTabContextMenu(null);
    setOpenTabs((prev) => {
      const idx = prev.indexOf(tabId);
      const next = prev.filter((t) => t !== tabId);
      if (activeTabId === tabId) {
        const fallback = next[idx] ?? next[idx - 1] ?? null;
        setActiveTabId(fallback);
      }
      return next;
    });
  };

  const openModalFromMenu = (kind: TreasuryModalKind) => {
    setFloatingMenu(null);
    setMobileOpen(false);
    setActiveModal(kind);
  };

  const institutionHeader = (
    overrides?.customBrandTitle ||
    [contract.clientName, contract.city].filter(Boolean).join(" — ")
  ).toUpperCase();

  const leaderSub =
    contract.branding?.presidentPastor ||
    (contract.responsibleName
      ? contract.responsibleName.toUpperCase()
      : "PASTOR / GESTÃO ECLESIÁSTICA");

  const userDisplay =
    session.mode === "client"
      ? {
          name: session.userName,
          role: session.roleLabel,
          email: session.userEmail,
          congregation: session.assignedCongregation,
        }
      : access.signedIn
      ? {
          name: access.userName || access.userEmail || "Usuário",
          role: access.roleLabel || "Acesso Autenticado",
          email: access.userEmail || "",
          congregation: access.assignedCongregation ?? undefined,
        }
      : {
          name: contract.responsibleName || "Administrador",
          role: "Acesso Preview (Empreendedor)",
          email: contract.responsibleEmail || "admin@sistema.local",
          congregation: undefined,
        };

  // ==================== Floating Submenus (Idênticos ao Vídeo) ====================

  const finCadastrosTiles: GridTileAction[] = [
    {
      key: "bancos",
      label: "Bancos",
      icon: <Landmark className="h-7 w-7 text-slate-700" />,
      onClick: () => openModalFromMenu("bancos"),
    },
    {
      key: "contas",
      label: "Contas Correntes",
      icon: <PiggyBank className="h-7 w-7 text-slate-700" />,
      onClick: () => openOrFocusTab("tr-contas-correntes"),
    },
    {
      key: "deptos",
      label: "Departamentos",
      icon: <Shield className="h-7 w-7 text-slate-700" />,
      onClick: () => openModalFromMenu("departamentos"),
    },
    {
      key: "plano",
      label: "Plano de Contas",
      icon: <Layers className="h-7 w-7 text-slate-700" />,
      onClick: () => openOrFocusTab("tr-plano-contas"),
    },
    {
      key: "tipos-doc",
      label: "Tipo de Documento",
      icon: <FileText className="h-7 w-7 text-slate-700" />,
      onClick: () => openModalFromMenu("tipos-documento"),
    },
    ...(treasuryLevel === "admin"
      ? [
          {
            key: "predef",
            label: "Recibo Térmico / Cabeçalho",
            icon: <Settings2 className="h-7 w-7 text-slate-700" />,
            onClick: () => openOrFocusTab("tr-predefinicoes"),
          },
        ]
      : []),
  ];

  const finLancamentosTiles: GridTileAction[] = [
    {
      key: "tr-lancamentos-financeiros",
      label: "Lançamentos Financeiros",
      icon: <FileSpreadsheet className="h-7 w-7 text-slate-700" />,
      onClick: () => openOrFocusTab("tr-lancamentos-financeiros"),
    },
    {
      key: "tr-programacao-financeira",
      label: "Programação Financeira",
      icon: <CalendarDays className="h-7 w-7 text-slate-700" />,
      onClick: () => openOrFocusTab("tr-programacao-financeira"),
    },
    ...(treasuryLevel !== "consulta"
      ? [
          {
            key: "tr-lancamento-simplificado",
            label: "Lançamento Simplificado",
            icon: <DollarSign className="h-7 w-7 text-slate-700" />,
            onClick: () => openOrFocusTab("tr-lancamento-simplificado"),
          },
          {
            key: "tr-lancamentos-unificados",
            label: "Lançamentos Unificados",
            icon: <Filter className="h-7 w-7 text-slate-700" />,
            onClick: () => openOrFocusTab("tr-lancamentos-unificados"),
          },
          {
            key: "tr-lancamentos-lote",
            label: "Lançamentos em Lote",
            icon: <Layers className="h-7 w-7 text-slate-700" />,
            onClick: () => openOrFocusTab("tr-lancamentos-lote"),
          },
        ]
      : []),
    {
      key: "tr-repasse-congregacao",
      label: "Repasse de Congregação",
      icon: <Building2 className="h-7 w-7 text-slate-700" />,
      onClick: () => openOrFocusTab("tr-repasse-congregacao"),
    },
  ];

  const finBoletosTiles: GridTileAction[] = [
    {
      key: "tr-gerar-boletos",
      label: "Gerar Boletos",
      icon: <QrCode className="h-7 w-7 text-slate-700" />,
      onClick: () => openOrFocusTab("tr-gerar-boletos"),
    },
    {
      key: "tr-gerar-remessa",
      label: "Gerar Remessa",
      icon: <FileText className="h-7 w-7 text-slate-700" />,
      onClick: () => openOrFocusTab("tr-gerar-remessa"),
    },
    {
      key: "tr-conciliacao-bancaria",
      label: "Conciliação Bancária",
      icon: <Shuffle className="h-7 w-7 text-slate-700" />,
      onClick: () => openOrFocusTab("tr-conciliacao-bancaria"),
    },
    {
      key: "tr-imprimir-boletos",
      label: "Imprimir Boletos",
      icon: <Printer className="h-7 w-7 text-slate-700" />,
      onClick: () => openOrFocusTab("tr-imprimir-boletos"),
    },
  ];

  const finCarnesTiles: GridTileAction[] = [
    {
      key: "recebimento-carne",
      label: "Recebimento de Carnê",
      icon: <Ticket className="h-7 w-7 text-slate-700" />,
      onClick: () => openModalFromMenu("recebimento-carne"),
    },
  ];

  const finEncerramentoTiles: GridTileAction[] = [
    {
      key: "encerramento-financeiro",
      label: "Encerramento Financeiro",
      icon: <Archive className="h-7 w-7 text-slate-700" />,
      onClick: () => openModalFromMenu("encerramento-financeiro"),
    },
    {
      key: "estorno-fechamento",
      label: "Estorno de Encerramento",
      icon: <RotateCcw className="h-7 w-7 text-slate-700" />,
      onClick: () => openModalFromMenu("estorno-fechamento"),
    },
  ];

  const finReportLinks: ReportLinkAction[] = REPORT_NUMS_IN_ORDER.map((num) => ({
    key: `rep-${num}`,
    label: FINANCIAL_REPORT_TITLES[num].menuLabel,
    onClick: () => {
      if (num === 16) {
        openModalFromMenu("contagem-ofertas");
      } else {
        openOrFocusTab(`tr-rel-${num}` as LegacyTabId);
      }
    },
  }));

  const activeSecGroup: SecretariatGroupId | null =
    floatingMenu && floatingMenu.startsWith("secg-")
      ? (floatingMenu.slice(5) as SecretariatGroupId)
      : null;
  const activeSecGroupMeta = SECRETARIAT_GROUPS.find((g) => g.id === activeSecGroup);

  const secCadastrosTiles: GridTileAction[] = activeSecGroup
    ? screensOfGroup(activeSecGroup).map((sc) => {
        const Icon = activeSecGroupMeta?.icon ?? FolderKanban;
        return {
          key: sc.id,
          label: sc.menuLabel,
          icon: <Icon className="h-7 w-7 text-slate-700" />,
          onClick: () => openOrFocusTab(sc.id),
        };
      })
    : [];

  const secReportLinks: ReportLinkAction[] = screensOfGroup("relatorios").map((sc) => ({
    key: sc.id,
    label: sc.menuLabel,
    onClick: () => openOrFocusTab(sc.id),
  }));

  const departmentTiles: GridTileAction[] = [
    ...(enabledChurchModules.includes("igreja_cantina")
      ? [
          {
            key: "extra-cantina",
            label: "Cantina & Eventos",
            icon: <UtensilsCrossed className="h-7 w-7 text-slate-700" />,
            onClick: () => openOrFocusTab("extra-cantina"),
          },
        ]
      : []),
    ...(enabledChurchModules.includes("igreja_livraria")
      ? [
          {
            key: "extra-livraria",
            label: "Livraria EBD",
            icon: <BookOpen className="h-7 w-7 text-slate-700" />,
            onClick: () => openOrFocusTab("extra-livraria"),
          },
        ]
      : []),
    ...(enabledChurchModules.includes("igreja_social")
      ? [
          {
            key: "extra-social",
            label: "Ação Social & Cestas",
            icon: <HandHeart className="h-7 w-7 text-slate-700" />,
            onClick: () => openOrFocusTab("extra-social"),
          },
        ]
      : []),
    ...(enabledChurchModules.includes("igreja_membro")
      ? [
          {
            key: "extra-membro",
            label: "Portal do Membro & PIX",
            icon: <Smartphone className="h-7 w-7 text-slate-700" />,
            onClick: () => openOrFocusTab("extra-membro"),
          },
        ]
      : []),
  ];

  const sidebarTitle =
    sidebarScope === "financeiro"
      ? "FINANCEIRO"
      : sidebarScope === "secretaria"
      ? "SECRETARIA"
      : "MENU INICIAL";

  return (
    <div
      className="min-h-screen flex bg-[#eef2f6] text-slate-900"
      onClick={() => tabContextMenu && setTabContextMenu(null)}
    >
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/45 z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar Vertical Esquerda em 2 Níveis (Idêntica ao Vídeo Membros Web) */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 flex flex-col bg-[#22282e] text-slate-200 transition-all duration-200 shrink-0 border-r border-slate-700/60 ${
          collapsed ? "w-14" : "w-52"
        } ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className="h-14 px-3 flex items-center justify-between bg-[#1b2228] border-b border-slate-700/60">
          {!collapsed && (
            <span
              className={`font-bold tracking-wider text-xs truncate ${
                sidebarScope === "financeiro" || sidebarScope === "secretaria"
                  ? "text-rose-400"
                  : "text-white"
              }`}
            >
              {sidebarTitle}
            </span>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCollapsed((c) => !c)}
            className="h-7 w-7 text-slate-300 hover:text-white hover:bg-white/10 ml-auto hidden lg:flex"
            title={collapsed ? "Expandir menu" : "Recolher menu"}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        </div>

        <nav className="flex-1 py-2 px-1.5 space-y-0.5 overflow-y-auto text-[13px]">
          {sidebarScope === "root" && (
            <>
              {hasSecretariat && (
                <button
                  type="button"
                  onClick={() => {
                    setSidebarScope("secretaria");
                    setMobileOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-slate-300 hover:bg-white/10 hover:text-white transition-colors text-left"
                >
                  <Building2 className="h-4 w-4 shrink-0 text-amber-300" />
                  {!collapsed && <span className="truncate">Secretaria</span>}
                </button>
              )}

              {hasTreasury && (
                <button
                  type="button"
                  onClick={() => {
                    setSidebarScope("financeiro");
                    setMobileOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-slate-300 hover:bg-white/10 hover:text-white transition-colors text-left"
                >
                  <DollarSign className="h-4 w-4 shrink-0 text-emerald-400" />
                  {!collapsed && <span className="truncate">Financeiro</span>}
                </button>
              )}

              {enabledChurchModules.includes("igreja_membro") && (
                <button
                  type="button"
                  onClick={() => openOrFocusTab("extra-membro")}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-slate-300 hover:bg-white/10 hover:text-white transition-colors text-left"
                >
                  <Smartphone className="h-4 w-4 shrink-0 text-cyan-300" />
                  {!collapsed && <span className="truncate">APP / Portal Membro</span>}
                </button>
              )}

              {isTabAllowed("admin-contrato") && (
                <button
                  type="button"
                  onClick={() => openOrFocusTab("admin-contrato")}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-slate-300 hover:bg-white/10 hover:text-white transition-colors text-left"
                >
                  <Settings2 className="h-4 w-4 shrink-0 text-amber-300" />
                  {!collapsed && <span className="truncate">Administração</span>}
                </button>
              )}

              {hasEbd && (
                <button
                  type="button"
                  onClick={() => openOrFocusTab("ebd-portal")}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-slate-300 hover:bg-white/10 hover:text-white transition-colors text-left"
                >
                  <BookOpen className="h-4 w-4 shrink-0 text-sky-300" />
                  {!collapsed && <span className="truncate">Escola Bíblica</span>}
                </button>
              )}

              {departmentTiles.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setFloatingMenu("departamentos");
                    setMobileOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-slate-300 hover:bg-white/10 hover:text-white transition-colors text-left"
                >
                  <LayoutDashboard className="h-4 w-4 shrink-0" />
                  {!collapsed && <span className="truncate">Departamentos</span>}
                </button>
              )}

              {canManageContract && (
                <div className="pt-2 mt-2 border-t border-slate-700/60 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => navigate(`${contract.entryPath}/users`)}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-slate-300 hover:bg-white/10 hover:text-white transition-colors text-left"
                  >
                    <Users className="h-4 w-4 shrink-0" />
                    {!collapsed && <span className="truncate">Ferramentas / Usuários</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`${contract.entryPath}/settings`)}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-slate-300 hover:bg-white/10 hover:text-white transition-colors text-left"
                  >
                    <Settings2 className="h-4 w-4 shrink-0" />
                    {!collapsed && <span className="truncate">Configurações</span>}
                  </button>
                </div>
              )}
            </>
          )}

          {sidebarScope === "secretaria" && (
            <>
              <button
                type="button"
                onClick={() => setSidebarScope("root")}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-slate-300 hover:bg-white/10 hover:text-white transition-colors text-left"
              >
                <Home className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">Menu Inicial</span>}
              </button>
              <button
                type="button"
                onClick={() => openOrFocusTab("sec-dashboard")}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded transition-colors text-left ${
                  activeTabId === "sec-dashboard"
                    ? "bg-[#32465a] text-white font-medium"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <LayoutDashboard className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">Dashboard</span>}
              </button>
              {SECRETARIAT_GROUPS.filter((g) => g.id !== "dashboard" && g.id !== "relatorios").map((g) => {
                const Icon = g.icon;
                const groupScreens = screensOfGroup(g.id);
                const single = groupScreens.length === 1 ? groupScreens[0] : null;
                const isOn = single ? activeTabId === single.id : floatingMenu === `secg-${g.id}`;
                return (
                  <button
                    key={g.id}
                    type="button"
                    title={g.label}
                    onClick={() => (single ? openOrFocusTab(single.id) : setFloatingMenu(`secg-${g.id}`))}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded transition-colors text-left ${
                      isOn
                        ? "bg-[#32465a] text-white font-medium"
                        : "text-slate-300 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed && <span className="truncate">{g.label}</span>}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setFloatingMenu("sec-relatorios")}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded transition-colors text-left ${
                  floatingMenu === "sec-relatorios"
                    ? "bg-[#32465a] text-white font-medium"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Printer className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">Relatórios</span>}
              </button>
            </>
          )}

          {sidebarScope === "financeiro" && (
            <>
              <button
                type="button"
                onClick={() => setSidebarScope("root")}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-slate-300 hover:bg-white/10 hover:text-white transition-colors text-left"
              >
                <Home className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">Menu Inicial</span>}
              </button>
              <button
                type="button"
                onClick={() => setFloatingMenu("fin-cadastros")}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded transition-colors text-left ${
                  floatingMenu === "fin-cadastros"
                    ? "bg-[#32465a] text-white font-medium"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <FolderKanban className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">Cadastros</span>}
              </button>
              <button
                type="button"
                onClick={() => setFloatingMenu("fin-lancamentos")}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded transition-colors text-left ${
                  floatingMenu === "fin-lancamentos"
                    ? "bg-[#32465a] text-white font-medium"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Wallet className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">Lançamentos</span>}
              </button>
              <button
                type="button"
                onClick={() => openModalFromMenu("extrato-bancario")}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-slate-300 hover:bg-white/10 hover:text-white transition-colors text-left"
              >
                <Landmark className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">Extrato Bancário</span>}
              </button>
              <button
                type="button"
                onClick={() => setFloatingMenu("fin-boletos")}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded transition-colors text-left ${
                  floatingMenu === "fin-boletos"
                    ? "bg-[#32465a] text-white font-medium"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Barcode className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">Boletos</span>}
              </button>
              <button
                type="button"
                onClick={() => setFloatingMenu("fin-carnes")}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded transition-colors text-left ${
                  floatingMenu === "fin-carnes"
                    ? "bg-[#32465a] text-white font-medium"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Ticket className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">Carnês</span>}
              </button>
              <button
                type="button"
                onClick={() => setFloatingMenu("fin-encerramento")}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded transition-colors text-left ${
                  floatingMenu === "fin-encerramento"
                    ? "bg-[#32465a] text-white font-medium"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Archive className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">Encerramento do Caixa</span>}
              </button>
              <button
                type="button"
                onClick={() => setFloatingMenu("fin-relatorios")}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded transition-colors text-left ${
                  floatingMenu === "fin-relatorios"
                    ? "bg-[#32465a] text-white font-medium"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Printer className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">Relatórios</span>}
              </button>
            </>
          )}
        </nav>

        {!collapsed && (
          <div className="p-2.5 border-t border-slate-700/60 text-[10px] text-slate-400 flex items-center gap-1.5">
            <Church className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span className="truncate">Modo Legado (MDI)</span>
          </div>
        )}
      </aside>

      {/* Coluna Principal */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar institucional estilo Membros Web */}
        <header className="h-14 bg-[#32465a] text-white px-3 sm:px-4 flex items-center justify-between gap-2 border-b border-slate-700 sticky top-0 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden h-8 w-8 text-slate-200 hover:bg-white/10"
            >
              <Menu className="h-5 w-5" />
            </Button>
            {contract.branding?.logoUrl && (
              <img
                src={contract.branding.logoUrl}
                alt={contract.clientName}
                className="h-8 w-8 object-contain shrink-0"
              />
            )}
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold tracking-wide truncate text-white">
                {institutionHeader}
              </div>
              <div className="text-[10px] sm:text-xs text-slate-300 truncate">
                {leaderSub}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              className="inline-flex items-center rounded-md bg-black/25 p-0.5 border border-white/15 text-[11px]"
              role="group"
              aria-label="Alternar modo de layout"
            >
              <button
                type="button"
                onClick={() => onChangeLayoutMode("moderno")}
                className={`px-2 py-1 rounded transition-colors ${
                  layoutMode === "moderno"
                    ? "bg-amber-400 text-slate-950 font-semibold shadow-sm"
                    : "text-slate-200 hover:text-white"
                }`}
              >
                <span className="hidden sm:inline">Modo </span>Moderno
              </button>
              <button
                type="button"
                onClick={() => onChangeLayoutMode("legado")}
                className={`px-2 py-1 rounded transition-colors ${
                  layoutMode === "legado"
                    ? "bg-amber-400 text-slate-950 font-semibold shadow-sm"
                    : "text-slate-200 hover:text-white"
                }`}
              >
                <span className="hidden sm:inline">Modo </span>Legado
              </button>
            </div>

            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-slate-200 hover:text-white hover:bg-white/10 relative"
                  title="Avisos do sistema"
                >
                  <Bell className="h-4 w-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 text-sm">
                <div className="font-semibold mb-1">Modo Legado ativo</div>
                <p className="text-xs text-muted-foreground">
                  Use <strong>Menu Inicial</strong> à esquerda para alternar entre Secretaria e Financeiro mantendo suas abas abertas preservadas no topo.
                </p>
              </PopoverContent>
            </Popover>

            <Popover open={switcherOpen} onOpenChange={setSwitcherOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2 text-slate-100 hover:text-white hover:bg-white/10 gap-1"
                  title="Abrir janela rápida"
                >
                  <Grip className="h-4 w-4 text-amber-400" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 p-2.5 space-y-1.5 text-xs">
                <div className="font-semibold text-muted-foreground uppercase text-[10px] px-1">
                  Acesso Rápido
                </div>
                {hasSecretariat && (
                  <button
                    type="button"
                    onClick={() => {
                      setSidebarScope("secretaria");
                      openOrFocusTab("sec-dashboard");
                      setSwitcherOpen(false);
                    }}
                    className="w-full text-left px-2 py-1.5 rounded hover:bg-muted"
                  >
                    Dashboard Secretaria
                  </button>
                )}
                {hasTreasury &&
                  finLancamentosTiles.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => {
                        setSidebarScope("financeiro");
                        t.onClick();
                        setSwitcherOpen(false);
                      }}
                      className="w-full text-left px-2 py-1.5 rounded hover:bg-muted"
                    >
                      {t.label}
                    </button>
                  ))}
              </PopoverContent>
            </Popover>

            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2 text-slate-200 hover:text-white hover:bg-white/10 gap-1.5"
                >
                  <div className="h-6 w-6 rounded-full bg-amber-400/20 border border-amber-400/50 flex items-center justify-center text-amber-300">
                    <User className="h-3.5 w-3.5" />
                  </div>
                  <div className="hidden md:flex flex-col items-start text-left max-w-[120px]">
                    <span className="text-[11px] truncate w-full leading-tight">
                      {userDisplay.name}
                    </span>
                    {userDisplay.congregation && (
                      <span className="text-[9px] text-amber-300 truncate w-full leading-tight">
                        {userDisplay.congregation}
                      </span>
                    )}
                  </div>
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-64 space-y-3">
                <div className="space-y-0.5">
                  <div className="text-sm font-semibold">{userDisplay.name}</div>
                  <div className="text-xs text-muted-foreground">{userDisplay.email}</div>
                  <div className="flex flex-wrap gap-1 mt-1">
                    <Badge variant="secondary" className="text-[10px]">
                      {userDisplay.role}
                    </Badge>
                    {userDisplay.congregation && (
                      <Badge variant="outline" className="text-[10px]">
                        {userDisplay.congregation}
                      </Badge>
                    )}
                  </div>
                </div>
                <div className="pt-2 border-t flex flex-col gap-1.5">
                  {session.mode === "client" && (!role.role || role.role === "master") && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="w-full justify-start text-rose-600 hover:text-rose-700"
                      onClick={() => {
                        switchToOwnerMode();
                        navigate("/plataforma");
                      }}
                    >
                      <LogOut className="h-3.5 w-3.5 mr-2" /> Encerrar sessão do cliente
                    </Button>
                  )}
                  {access.signedIn || role.role ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await supabase.auth.signOut();
                        switchToOwnerMode();
                        navigate(`${contract.entryPath}/login`);
                      }}
                    >
                      <LogOut className="h-3.5 w-3.5 mr-2" /> Sair
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => navigate(`${contract.entryPath}/login`)}
                    >
                      <LogOut className="h-3.5 w-3.5 mr-2" /> Login Admin
                    </Button>
                  )}
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </header>

        {/* Barra Horizontal de Abas MDI Multi-Linha (quebra automática como no vídeo) */}
        <div className="bg-[#dde3ea] border-b border-slate-300 px-2 pt-1.5 pb-1 flex flex-wrap items-end gap-1 min-h-[38px]">
          {openTabs.length === 0 ? (
            <div className="text-xs text-slate-600 px-2 py-1">
              Nenhuma aba aberta — escolha uma opção no menu à esquerda
            </div>
          ) : (
            openTabs.map((tabId) => {
              const meta = LEGACY_TAB_CATALOG[tabId];
              const isActive = activeTabId === tabId;
              return (
                <div
                  key={tabId}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setTabContextMenu({ tabId, x: e.clientX, y: e.clientY });
                  }}
                  className={`group inline-flex items-center gap-1.5 rounded-t border px-2.5 py-1 text-xs select-none shrink-0 transition-colors ${
                    isActive
                      ? "bg-[#eef2f6] text-slate-900 font-semibold border-slate-400 shadow-[0_-2px_0_#32465a_inset]"
                      : "bg-[#cfd7e1] text-slate-700 hover:bg-[#e1e6ed] border-slate-300"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => openOrFocusTab(tabId)}
                    className="truncate max-w-[200px]"
                  >
                    {meta.title}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(tabId);
                    }}
                    title="Fechar"
                    className={`rounded-full p-0.5 transition-colors ${
                      isActive
                        ? "bg-rose-600 text-white hover:bg-rose-700"
                        : "text-slate-500 hover:text-rose-700 hover:bg-slate-200"
                    }`}
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Área de Conteúdo MDI */}
        <ChurchTreasuryProvider
          contractId={contract.id}
          clientName={contract.clientName}
          moduleLevel={treasuryLevel}
        >
          <SecretariatScope
            enabled={hasSecretariat}
            contractId={contract.id}
            clientName={contract.clientName}
            moduleLevel={secretariatLevel}
          >
          <main className="flex-1 overflow-auto bg-[#eef2f6]">
            {activeTabId === null && (
              <div className="p-6 max-w-4xl mx-auto space-y-4">
                <div className="rounded-lg border border-slate-300 bg-white p-6 space-y-4 shadow-sm">
                  <div>
                    <h2 className="text-base font-bold text-slate-800">
                      Área de Trabalho — {contract.clientName}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Clique em qualquer atalho abaixo ou use o menu lateral esquerdo para abrir abas.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {hasSecretariat && (
                      <Button size="sm" onClick={() => openOrFocusTab("sec-dashboard")}>
                        Abrir Dashboard Secretaria
                      </Button>
                    )}
                    {hasTreasury && treasuryLevel !== "consulta" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openOrFocusTab("tr-lancamento-simplificado")}
                      >
                        Abrir Lançamento Simplificado
                      </Button>
                    )}
                    {hasTreasury && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openOrFocusTab("tr-lancamentos-financeiros")}
                      >
                        Abrir Lançamentos Financeiros
                      </Button>
                    )}
                    {hasEbd && (
                      <Button size="sm" variant="outline" onClick={() => openOrFocusTab("ebd-portal")}>
                        Portal EBD
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Secretaria — suíte completa (cada tela abre como aba MDI) */}
            {hasSecretariat &&
              openTabs
                .filter((tabId) => Boolean(getSecretariatScreen(tabId)))
                .map((tabId) => (
                  <div key={tabId} className={activeTabId === tabId ? "block" : "hidden"}>
                    <SecretariatScreenHost
                      screenId={tabId}
                      onOpenScreen={(id) => openOrFocusTab(id as LegacyTabId)}
                    />
                  </div>
                ))}

            {/* Secretaria Relatórios */}
            {openTabs.includes("sec-rel-aniversariantes") && (
              <div className={activeTabId === "sec-rel-aniversariantes" ? "block" : "hidden"}>
                <BirthdaysFilterReportTab onCloseTab={() => closeTab("sec-rel-aniversariantes")} />
              </div>
            )}
            {openTabs.includes("sec-rel-aniv-dia") && (
              <div className={activeTabId === "sec-rel-aniv-dia" ? "block" : "hidden"}>
                <BirthdaysOfDayTab />
              </div>
            )}

            {/* Financeiro Cadastros */}
            {openTabs.includes("tr-contas-correntes") && (
              <div className={activeTabId === "tr-contas-correntes" ? "block" : "hidden"}>
                <CheckingAccountsTab
                  onCloseTab={() => closeTab("tr-contas-correntes")}
                  onOpenBanksModal={() => setActiveModal("bancos")}
                />
              </div>
            )}
            {openTabs.includes("tr-plano-contas") && (
              <div className={activeTabId === "tr-plano-contas" ? "block" : "hidden"}>
                <ChartOfAccountsTab onCloseTab={() => closeTab("tr-plano-contas")} />
              </div>
            )}
            {mountedModules.trPredef && hasTreasury && (
              <div className={activeTabId === "tr-predefinicoes" ? "block" : "hidden"}>
                <ChurchTreasuryPreview
                  embedded
                  contractId={contract.id}
                  clientName={contract.clientName}
                  activeSection="predefinicoes"
                  onChangeSection={() => openOrFocusTab("tr-lancamento-simplificado")}
                  moduleLevel={treasuryLevel}
                />
              </div>
            )}

            {/* Financeiro Lançamentos (6 Telas) */}
            {openTabs.includes("tr-lancamentos-financeiros") && (
              <div className={activeTabId === "tr-lancamentos-financeiros" ? "block" : "hidden"}>
                <FinancialLedgerTab />
              </div>
            )}
            {openTabs.includes("tr-programacao-financeira") && (
              <div className={activeTabId === "tr-programacao-financeira" ? "block" : "hidden"}>
                <FinancialScheduleTab />
              </div>
            )}
            {openTabs.includes("tr-lancamento-simplificado") && (
              <div className={activeTabId === "tr-lancamento-simplificado" ? "block" : "hidden"}>
                <SimplifiedLaunchTab onCloseTab={() => closeTab("tr-lancamento-simplificado")} />
              </div>
            )}
            {openTabs.includes("tr-lancamentos-unificados") && (
              <div className={activeTabId === "tr-lancamentos-unificados" ? "block" : "hidden"}>
                <UnifiedLaunchTab />
              </div>
            )}
            {openTabs.includes("tr-lancamentos-lote") && (
              <div className={activeTabId === "tr-lancamentos-lote" ? "block" : "hidden"}>
                <BatchLaunchTab />
              </div>
            )}
            {openTabs.includes("tr-repasse-congregacao") && (
              <div className={activeTabId === "tr-repasse-congregacao" ? "block" : "hidden"}>
                <CongregationRemittanceTab />
              </div>
            )}

            {/* Financeiro Boletos & Conciliação */}
            {openTabs.includes("tr-gerar-boletos") && (
              <div className={activeTabId === "tr-gerar-boletos" ? "block" : "hidden"}>
                <GenerateChargesTab onOpenPrintTab={() => openOrFocusTab("tr-imprimir-boletos")} />
              </div>
            )}
            {openTabs.includes("tr-gerar-remessa") && (
              <div className={activeTabId === "tr-gerar-remessa" ? "block" : "hidden"}>
                <GenerateRemessaTab />
              </div>
            )}
            {openTabs.includes("tr-conciliacao-bancaria") && (
              <div className={activeTabId === "tr-conciliacao-bancaria" ? "block" : "hidden"}>
                <BankReconciliationTab />
              </div>
            )}
            {openTabs.includes("tr-imprimir-boletos") && (
              <div className={activeTabId === "tr-imprimir-boletos" ? "block" : "hidden"}>
                <PrintChargesTab />
              </div>
            )}

            {/* Financeiro Relatórios (1..15, 17, 18) */}
            {REPORT_NUMS_IN_ORDER.filter((n) => n !== 16).map((num) => {
              const tabKey = `tr-rel-${num}` as LegacyTabId;
              if (!openTabs.includes(tabKey)) return null;
              return (
                <div key={tabKey} className={activeTabId === tabKey ? "block" : "hidden"}>
                  {num === 17 ? (
                    <FinancialRankingTab onCloseTab={() => closeTab(tabKey)} />
                  ) : num === 18 ? (
                    <QuarterlyAnalysisTab onCloseTab={() => closeTab(tabKey)} />
                  ) : (
                    <FinancialReportTab
                      reportNumber={num}
                      onCloseTab={() => closeTab(tabKey)}
                    />
                  )}
                </div>
              );
            })}

            {activeTabId === "admin-contrato" && isTabAllowed("admin-contrato") && <ContractAdminPanel />}

            {/* EBD & Departamentos */}
            {mountedModules.ebd && hasEbd && (
              <div className={activeTabId === "ebd-portal" ? "block" : "hidden"}>
                <EbdPortal
                  contract={contract}
                  overrides={overrides}
                  basePath={contract.entryPath}
                />
              </div>
            )}
            {mountedModules.cantina && enabledChurchModules.includes("igreja_cantina") && (
              <div className={activeTabId === "extra-cantina" ? "block" : "hidden"}>
                <ChurchCantinaContractView
                  contractId={contract.id}
                  moduleLevel={effectiveLevels?.igreja_cantina}
                />
              </div>
            )}
            {mountedModules.livraria && enabledChurchModules.includes("igreja_livraria") && (
              <div className={activeTabId === "extra-livraria" ? "block" : "hidden"}>
                <ChurchLivrariaContractView
                  contractId={contract.id}
                  moduleLevel={effectiveLevels?.igreja_livraria}
                />
              </div>
            )}
            {mountedModules.social && enabledChurchModules.includes("igreja_social") && (
              <div className={activeTabId === "extra-social" ? "block" : "hidden"}>
                <ChurchSocialContractView
                  contractId={contract.id}
                  moduleLevel={effectiveLevels?.igreja_social}
                />
              </div>
            )}
            {mountedModules.membro && enabledChurchModules.includes("igreja_membro") && (
              <div className={activeTabId === "extra-membro" ? "block" : "hidden"}>
                <ChurchMembroContractView
                  contractId={contract.id}
                  moduleLevel={effectiveLevels?.igreja_membro}
                />
              </div>
            )}
          </main>
          </SecretariatScope>

          {/* Camada de Modais Flutuantes (Bancos, Departamentos, Documentos, Extrato, Carnê, Encerramento, Estorno, Contagem Ofertas) */}
          {activeModal === "bancos" && <BanksModal onClose={() => setActiveModal(null)} />}
          {activeModal === "departamentos" && <DepartmentsModal onClose={() => setActiveModal(null)} />}
          {activeModal === "tipos-documento" && <DocTypesModal onClose={() => setActiveModal(null)} />}
          {activeModal === "extrato-bancario" && <BankStatementModal onClose={() => setActiveModal(null)} />}
          {activeModal === "recebimento-carne" && <CarneReceiptModal onClose={() => setActiveModal(null)} />}
          {activeModal === "encerramento-financeiro" && <FinancialClosingModal onClose={() => setActiveModal(null)} />}
          {activeModal === "estorno-fechamento" && <ReverseClosingModal onClose={() => setActiveModal(null)} />}
          {activeModal === "contagem-ofertas" && <OfferingCountModal onClose={() => setActiveModal(null)} />}
        </ChurchTreasuryProvider>
      </div>

      {/* Menu de Contexto da Barra de Abas */}
      {tabContextMenu && (
        <div
          style={{ left: tabContextMenu.x, top: tabContextMenu.y }}
          className="fixed z-50 bg-white border border-slate-300 shadow-lg rounded py-1 w-44 text-xs"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="w-full text-left px-3 py-1.5 hover:bg-slate-100"
            onClick={() => closeTab(tabContextMenu.tabId)}
          >
            Fechar aba
          </button>
          <button
            type="button"
            className="w-full text-left px-3 py-1.5 hover:bg-slate-100"
            onClick={() => {
              const keep = tabContextMenu.tabId;
              setOpenTabs([keep]);
              setActiveTabId(keep);
              setTabContextMenu(null);
            }}
          >
            Fechar outras abas
          </button>
          <button
            type="button"
            className="w-full text-left px-3 py-1.5 hover:bg-rose-50 text-rose-700"
            onClick={() => {
              setOpenTabs([]);
              setActiveTabId(null);
              setTabContextMenu(null);
            }}
          >
            Fechar todas as abas
          </button>
        </div>
      )}

      {/* Janela Flutuante de Submenu (Estilo Desktop / Membros Web) */}
      {floatingMenu && (
        <div
          className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4"
          onClick={() => setFloatingMenu(null)}
        >
          <div
            className="w-full max-w-2xl bg-white text-slate-800 border border-slate-400 shadow-2xl rounded-sm overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#e5e9ef] border-b border-slate-300 px-3 py-2 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                {activeSecGroup
                  ? `Secretaria / ${activeSecGroupMeta?.label ?? "Cadastros"}`
                  : floatingMenu === "sec-relatorios"
                  ? "Secretaria / Relatórios"
                  : floatingMenu === "fin-cadastros"
                  ? "Financeiro / Cadastros"
                  : floatingMenu === "fin-lancamentos"
                  ? "Financeiro / Lançamentos"
                  : floatingMenu === "fin-boletos"
                  ? "Financeiro / Boletos"
                  : floatingMenu === "fin-carnes"
                  ? "Financeiro / Carnês"
                  : floatingMenu === "fin-encerramento"
                  ? "Financeiro / Encerramento do Caixa"
                  : floatingMenu === "fin-relatorios"
                  ? "Financeiro / Relatórios"
                  : "Departamentos & Módulos"}
              </span>
              <button
                type="button"
                onClick={() => setFloatingMenu(null)}
                className="text-slate-600 hover:text-slate-950 p-0.5 rounded hover:bg-slate-300/60"
                title="Fechar janela"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {floatingMenu === "fin-relatorios" || floatingMenu === "sec-relatorios" ? (
              <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 bg-white max-h-[75vh] overflow-y-auto">
                {(floatingMenu === "fin-relatorios" ? finReportLinks : secReportLinks).map((rep) => (
                  <button
                    key={rep.key}
                    type="button"
                    onClick={rep.onClick}
                    className="text-left text-xs text-sky-700 hover:text-sky-900 underline underline-offset-2 py-1"
                  >
                    {rep.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="p-6 grid grid-cols-2 sm:grid-cols-4 gap-4 bg-white max-h-[75vh] overflow-y-auto">
                {(activeSecGroup
                  ? secCadastrosTiles
                  : floatingMenu === "fin-cadastros"
                  ? finCadastrosTiles
                  : floatingMenu === "fin-lancamentos"
                  ? finLancamentosTiles
                  : floatingMenu === "fin-boletos"
                  ? finBoletosTiles
                  : floatingMenu === "fin-carnes"
                  ? finCarnesTiles
                  : floatingMenu === "fin-encerramento"
                  ? finEncerramentoTiles
                  : departmentTiles
                ).map((tile) => (
                  <button
                    key={tile.key}
                    type="button"
                    onClick={tile.onClick}
                    className="flex flex-col items-center justify-start gap-2 p-3 rounded border border-transparent hover:border-slate-300 hover:bg-slate-100 text-center transition-colors"
                  >
                    <div className="flex items-center justify-center">{tile.icon}</div>
                    <span className="text-xs font-medium text-slate-700 leading-tight">
                      {tile.label}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
