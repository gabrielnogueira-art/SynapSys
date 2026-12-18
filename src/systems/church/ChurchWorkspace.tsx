import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BookOpen,
  Building2,
  CalendarDays,
  FileBadge2,
  FileText,
  HandHeart,
  Home,
  Landmark,
  LayoutDashboard,
  Music4,
  PlusCircle,
  Settings2,
  ShieldAlert,
  UserCheck,
  UserCog,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChurchModuleId, ContractOverrides, ModuleId, PlatformContract } from "@/platform/types";
import { EbdPortal } from "@/systems/ebd/EbdPortal";
import { ModernTreasuryArea, ModernTreasuryWorkspace } from "@/systems/church/treasury/ModernTreasuryWorkspace";
import {
  ModernSecretariatSuite,
  SECRETARIAT_GROUPS,
  SecretariatGroupId,
} from "@/systems/church/secretariat/SecretariatSuite";
import { ChurchOverviewPanel } from "@/systems/church/ChurchOverviewPanel";
import { ChurchLegacyShell } from "@/systems/church/ChurchLegacyShell";
import {
  ChurchCantinaContractView,
  ChurchLivrariaContractView,
  ChurchMembroContractView,
  ChurchSocialContractView,
} from "@/systems/church/modules/ChurchLabContractAdapters";
import { ContractBanner } from "@/platform/components/ContractBanner";
import { ContractAdminPanel, canOpenContractAdmin } from "@/components/ContractAdminPanel";
import { AreaKey, ClientShell, ShellSidebarItem } from "@/platform/components/ClientShell";
import { getModuleById } from "@/platform/catalog";
import { isModuleAllowed } from "@/platform/contractLinks";
import { useContractAccess } from "@/platform/useContractAccess";
import { useUserRole } from "@/hooks/useUserRole";
import { switchToOwnerMode, useViewerSession } from "@/platform/session";
import { supabase } from "@/integrations/supabase/client";
import { useSecretariatAccess } from "./secretariat/useSecretariatAccess";
import { SecretariatIntakeScreen } from "./secretariat/screens/SecretariatIntakeScreen";

interface ChurchWorkspaceProps {
  contract: PlatformContract;
  overrides?: ContractOverrides;
  initialArea?: ModuleId;
}

/**
 * Workspace modular do segmento Igreja (Painel Geral + EBD, Tesouraria, Secretaria).
 * Exibe apenas os módulos liberados para o usuário autenticado (ou simulado)
 * e vai direto para a área quando o usuário possui acesso a um único módulo.
 */
export const ChurchWorkspace = ({ contract, overrides, initialArea }: ChurchWorkspaceProps) => {
  const navigate = useNavigate();
  const session = useViewerSession();
  const access = useContractAccess(contract.id);
  const role = useUserRole();
  const secretariatAccess = useSecretariatAccess(contract.id);

  const effectiveAllowed =
    session.mode === "client"
      ? session.allowedModules && session.allowedModules.length > 0
        ? session.allowedModules
        : null
      : role.role === "master"
      ? null
      : access.allowedModules;

  const effectiveLevels =
    session.mode === "client"
      ? session.moduleLevels ?? null
      : role.role === "master"
      ? null
      : access.moduleLevels;

  const treasuryLevel = effectiveLevels?.igreja_tesouraria ?? "admin";
  const secretariatLevel = secretariatAccess.access.canWrite ? (effectiveLevels?.igreja_secretaria ?? "admin") : "consulta";

  const enabledChurchModules = useMemo(
    () =>
      contract.activeModules.filter(
        (m): m is ChurchModuleId => m.startsWith("igreja_") &&
          (m === "igreja_secretaria" ? secretariatAccess.access.scope !== "none" : isModuleAllowed(effectiveAllowed, m))
      ),
    [contract.activeModules, effectiveAllowed, secretariatAccess.access.scope]
  );

  const showOverview = enabledChurchModules.length > 1;

  const defaultArea: AreaKey =
    initialArea && enabledChurchModules.includes(initialArea as ChurchModuleId)
      ? initialArea
      : showOverview
      ? "painel_geral"
      : enabledChurchModules[0] ?? "igreja_ebd";

  const [activeArea, setActiveArea] = useState<AreaKey>(defaultArea);
  const [secGroup, setSecGroup] = useState<SecretariatGroupId>("dashboard");
  const [treasurySection, setTreasurySection] = useState<ModernTreasuryArea>("lancamento");
  const [layoutMode, setLayoutMode] = useState<"moderno" | "legado">(() => {
    try {
      const saved = localStorage.getItem("synapsys_church_layout_mode_v1");
      return saved === "legado" ? "legado" : "moderno";
    } catch {
      return "moderno";
    }
  });

  const handleChangeLayoutMode = (nextMode: "moderno" | "legado") => {
    setLayoutMode(nextMode);
    try {
      localStorage.setItem("synapsys_church_layout_mode_v1", nextMode);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    if (initialArea && enabledChurchModules.includes(initialArea as ChurchModuleId)) {
      setActiveArea(initialArea);
    }
  }, [initialArea, enabledChurchModules]);

  const canAdminContract = session.mode !== "client" && canOpenContractAdmin(role.role);

  const effectiveArea: AreaKey =
    (activeArea === "administracao" && canAdminContract) ||
    (activeArea === "painel_geral" && showOverview) ||
    enabledChurchModules.includes(activeArea as ChurchModuleId)
      ? activeArea
      : defaultArea;

  const isAuthenticated = access.signedIn || Boolean(role.role);
  const isProfessor = role.role === "professor_classe";

  const sidebarItems = useMemo<ShellSidebarItem[]>(() => {
    const items: ShellSidebarItem[] = [];
    if (showOverview) {
      items.push({
        id: "menu-inicial",
        label: "Menu Inicial (Painel Geral)",
        icon: <Home className="h-4 w-4" />,
        active: effectiveArea === "painel_geral",
        onClick: () => setActiveArea("painel_geral"),
      });
    }

    if (canAdminContract) {
      items.push({
        id: "administracao",
        label: "Administração do contrato",
        icon: <Settings2 className="h-4 w-4" />,
        active: effectiveArea === "administracao",
        onClick: () => setActiveArea("administracao"),
      });
    }

    if (effectiveArea === "administracao") return items;

    if (effectiveArea === "painel_geral") {
      return [
        ...items,
        ...enabledChurchModules.map((modId) => {
          const mod = getModuleById(modId);
          const icon =
            modId === "igreja_ebd" || modId === "igreja_livraria" ? (
              <BookOpen className="h-4 w-4" />
            ) : modId === "igreja_tesouraria" ? (
              <Landmark className="h-4 w-4" />
            ) : modId === "igreja_cantina" ? (
              <UtensilsCrossed className="h-4 w-4" />
            ) : modId === "igreja_social" ? (
              <HandHeart className="h-4 w-4" />
            ) : modId === "igreja_membro" ? (
              <UserCheck className="h-4 w-4" />
            ) : (
              <Building2 className="h-4 w-4" />
            );
          return {
            id: modId,
            label: mod?.shortName ?? modId,
            icon,
            active: false,
            onClick: () => setActiveArea(modId),
          };
        }),
      ];
    }

    if (
      effectiveArea === "igreja_cantina" ||
      effectiveArea === "igreja_livraria" ||
      effectiveArea === "igreja_social" ||
      effectiveArea === "igreja_membro"
    ) {
      const mod = getModuleById(effectiveArea);
      const icon =
        effectiveArea === "igreja_cantina" ? (
          <UtensilsCrossed className="h-4 w-4" />
        ) : effectiveArea === "igreja_livraria" ? (
          <BookOpen className="h-4 w-4" />
        ) : effectiveArea === "igreja_social" ? (
          <HandHeart className="h-4 w-4" />
        ) : (
          <UserCheck className="h-4 w-4" />
        );
      return [
        ...items,
        {
          id: `area-${effectiveArea}`,
          label: mod?.shortName ?? effectiveArea,
          icon,
          active: true,
          onClick: () => setActiveArea(effectiveArea),
        },
      ];
    }

    if (effectiveArea === "igreja_secretaria") {
      return [
        ...items,
        ...SECRETARIAT_GROUPS.map((g) => {
          const Icon = g.icon;
          return {
            id: `sec-group-${g.id}`,
            label: g.label,
            icon: <Icon className="h-4 w-4" />,
            active: secGroup === g.id,
            onClick: () => setSecGroup(g.id),
          };
        }),
      ];
    }

    if (effectiveArea === "igreja_tesouraria") {
      return [
        ...items,
        {
          id: "tr-dash",
          label: "Livro-Caixa & Saldos",
          icon: <LayoutDashboard className="h-4 w-4" />,
          active: treasurySection === "dashboard",
          onClick: () => setTreasurySection("dashboard"),
        },
        ...(treasuryLevel !== "consulta"
          ? [
              {
                id: "tr-launch",
                label: "Lançamentos (6 Modos)",
                icon: <PlusCircle className="h-4 w-4" />,
                active:
                  treasurySection === "lancamento" ||
                  treasurySection === "entradas" ||
                  treasurySection === "saidas" ||
                  treasurySection === "unificado" ||
                  treasurySection === "lote" ||
                  treasurySection === "programacao" ||
                  treasurySection === "repasse",
                onClick: () => setTreasurySection("lancamento"),
              },
            ]
          : []),
        {
          id: "tr-bank",
          label: "Bancos, OFX & Carnês PIX",
          icon: <Landmark className="h-4 w-4" />,
          active: treasurySection === "bancario",
          onClick: () => setTreasurySection("bancario"),
        },
        {
          id: "tr-cad",
          label: "Cadastros & Plano Contas",
          icon: <ArrowUpCircle className="h-4 w-4" />,
          active: treasurySection === "cadastros",
          onClick: () => setTreasurySection("cadastros"),
        },
        {
          id: "tr-conf",
          label: "Conferência por Operador",
          icon: <UserCheck className="h-4 w-4" />,
          active: treasurySection === "conferencia",
          onClick: () => setTreasurySection("conferencia"),
        },
        {
          id: "tr-rel",
          label: "Central dos 18 Relatórios",
          icon: <FileText className="h-4 w-4" />,
          active: treasurySection === "relatorios" || treasurySection === "relatorios18",
          onClick: () => setTreasurySection("relatorios18"),
        },
        ...(treasuryLevel === "admin"
          ? [
              {
                id: "tr-pref",
                label: "Predefinições & Térmica",
                icon: <Settings2 className="h-4 w-4" />,
                active: treasurySection === "predefinicoes",
                onClick: () => setTreasurySection("predefinicoes"),
              },
            ]
          : []),
      ];
    }

    // EBD
    return [
      ...items,
      {
        id: "ebd-portal",
        label: "Portal EBD",
        icon: <BookOpen className="h-4 w-4" />,
        active: true,
        onClick: () => setActiveArea("igreja_ebd"),
      },
      {
        id: "ebd-form",
        label: "Formulário de Aula",
        icon: <FileText className="h-4 w-4" />,
        onClick: () => navigate(`${contract.entryPath}/form`),
      },
      {
        id: "ebd-choir",
        label: "Hinos (Coristas)",
        icon: <Music4 className="h-4 w-4" />,
        onClick: () => navigate(`${contract.entryPath}/coristas`),
      },
      {
        id: "ebd-login",
        label: isProfessor ? "Painel do Professor" : "Painel Administrativo",
        icon: <UserCog className="h-4 w-4" />,
        onClick: () =>
          navigate(
            isAuthenticated
              ? isProfessor
                ? `${contract.entryPath}/professor`
                : `${contract.entryPath}/admin`
              : `${contract.entryPath}/login?next=${encodeURIComponent(`${contract.entryPath}/admin`)}`
          ),
      },
    ];
  }, [
    showOverview,
    effectiveArea,
    enabledChurchModules,
    secGroup,
    treasurySection,
    treasuryLevel,
    navigate,
    contract.entryPath,
    isAuthenticated,
    isProfessor,
  ]);

  // A tela de carregamento de acesso só aparece na primeira entrada: uma
  // reverificação em segundo plano nunca desmonta a área de trabalho
  // (isso fecharia as abas abertas e recarregaria os dados da Secretaria).
  const [accessReady, setAccessReady] = useState(false);
  useEffect(() => {
    if (!secretariatAccess.loading && !access.loading) setAccessReady(true);
  }, [secretariatAccess.loading, access.loading]);

  if (!accessReady && (secretariatAccess.loading || access.loading)) {
    return <div className="p-6 text-sm text-muted-foreground">Carregando acesso às áreas da igreja…</div>;
  }

  if (secretariatAccess.error) {
    return <div className="p-6 space-y-3"><p className="text-destructive">Não foi possível verificar o acesso à Secretaria.</p><Button variant="outline" onClick={() => void secretariatAccess.reload()}>Tentar novamente</Button></div>;
  }

  if (enabledChurchModules.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50">
        <Card className="max-w-md w-full border-destructive/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="h-5 w-5" /> Nenhuma área liberada
            </CardTitle>
            <CardDescription>
              Esta conta não possui áreas habilitadas dentro do contrato {contract.code}. Solicite ao administrador do contrato.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            {session.mode === "client" && (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  switchToOwnerMode();
                  navigate("/plataforma");
                }}
              >
                Voltar à Plataforma
              </Button>
            )}
            <Button
              className="w-full"
              onClick={async () => {
                await supabase.auth.signOut();
                switchToOwnerMode();
                navigate(`${contract.entryPath}/login`);
              }}
            >
              Sair
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (secretariatAccess.access.scope === "congregacao") {
    const localModules = enabledChurchModules.filter(m => m === "igreja_secretaria" || m === "igreja_ebd");
    const localArea = effectiveArea === "igreja_ebd" && localModules.includes("igreja_ebd") ? "igreja_ebd" : "igreja_secretaria";
    return <div className="min-h-screen flex flex-col bg-background">
      <ContractBanner contract={contract} activeModule={localArea} onSelectModule={m => setActiveArea(m)} />
      <ClientShell contract={contract} activeArea={localArea} onSelectArea={setActiveArea} visibleModules={localModules} showOverview={false} customInstitutionTitle={overrides?.customBrandTitle} layoutMode={layoutMode} onChangeLayoutMode={handleChangeLayoutMode} sidebarItems={localModules.map(m => ({ id: m, label: m === "igreja_secretaria" ? "Secretaria da congregação" : "Portal EBD", icon: m === "igreja_secretaria" ? <Users className="h-4 w-4" /> : <BookOpen className="h-4 w-4" />, active: localArea === m, onClick: () => setActiveArea(m) }))}>
        {localArea === "igreja_secretaria" ? <div className="p-3 sm:p-6"><SecretariatIntakeScreen contractId={contract.id} access={secretariatAccess.access} /></div> : <EbdPortal contract={contract} overrides={overrides} basePath={contract.entryPath} />}
      </ClientShell>
    </div>;
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <ContractBanner
        contract={contract}
        activeModule={
          effectiveArea === "painel_geral" || effectiveArea === "administracao"
            ? enabledChurchModules[0]
            : (effectiveArea as ChurchModuleId)
        }
        onSelectModule={(m) => setActiveArea(m as ChurchModuleId)}
      />

      {layoutMode === "legado" ? (
        <ChurchLegacyShell
          contract={contract}
          overrides={overrides}
          enabledChurchModules={enabledChurchModules}
          effectiveLevels={effectiveLevels}
          layoutMode={layoutMode}
          onChangeLayoutMode={handleChangeLayoutMode}
        />
      ) : (
        <ClientShell
          contract={contract}
          activeArea={effectiveArea}
          onSelectArea={setActiveArea}
          sidebarItems={sidebarItems}
          visibleModules={enabledChurchModules}
          showOverview={showOverview}
          customInstitutionTitle={overrides?.customBrandTitle}
          layoutMode={layoutMode}
          onChangeLayoutMode={handleChangeLayoutMode}
        >
          {effectiveArea === "painel_geral" && showOverview && (
            <ChurchOverviewPanel
              contract={contract}
              enabledModules={enabledChurchModules}
              onOpenArea={(area) => setActiveArea(area)}
            />
          )}
          {effectiveArea === "administracao" && <ContractAdminPanel />}
          {effectiveArea === "igreja_ebd" && (
            <EbdPortal
              contract={contract}
              overrides={overrides}
              basePath={contract.entryPath}
            />
          )}
          {effectiveArea === "igreja_tesouraria" && (
            <ModernTreasuryWorkspace
              contractId={contract.id}
              clientName={contract.clientName}
              activeSection={treasurySection}
              onChangeSection={setTreasurySection}
              moduleLevel={treasuryLevel}
            />
          )}
          {effectiveArea === "igreja_secretaria" && (
<ModernSecretariatSuite
              contractId={contract.id}
              clientName={contract.clientName}
              activeGroup={secGroup}
              onChangeGroup={setSecGroup}
              moduleLevel={secretariatLevel}
            />
          )}
          {effectiveArea === "igreja_cantina" && (
            <ChurchCantinaContractView
              contractId={contract.id}
              moduleLevel={effectiveLevels?.igreja_cantina}
            />
          )}
          {effectiveArea === "igreja_livraria" && (
            <ChurchLivrariaContractView
              contractId={contract.id}
              moduleLevel={effectiveLevels?.igreja_livraria}
            />
          )}
          {effectiveArea === "igreja_social" && (
            <ChurchSocialContractView
              contractId={contract.id}
              moduleLevel={effectiveLevels?.igreja_social}
            />
          )}
          {effectiveArea === "igreja_membro" && (
            <ChurchMembroContractView
              contractId={contract.id}
              moduleLevel={effectiveLevels?.igreja_membro}
            />
          )}
        </ClientShell>
      )}
    </div>
  );
};
