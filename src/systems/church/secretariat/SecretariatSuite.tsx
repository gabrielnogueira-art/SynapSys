import { ReactNode, useMemo, useState } from "react";
import {
  Award,
  Building2,
  Bus,
  GraduationCap,
  Landmark,
  Network,
  Newspaper,
  CalendarDays,
  Cake,
  FileBadge2,
  HeartHandshake,
  LayoutDashboard,
  ListChecks,
  Loader2,
  LucideIcon,
  Printer,
  RefreshCw,
  Upload,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { computeSecretariatDashboardMetrics } from "@/systems/church/churchMetrics";
import { ChurchSecretariatProvider, useChurchSecretariat } from "./useChurchSecretariatStore";
import { MemberPhoto } from "./MemberPhoto";
import {
  AUX_CATALOG_LABELS,
  AuxCatalogKey,
  SECRETARIAT_REPORT_TITLES,
  SecretariatReportNumber,
} from "./secretariatTypes";
import { AuxCatalogManager } from "./screens/AuxCadastrosScreens";
import { ChurchesMapTab, ChurchUnitsTab, CultosScreen } from "./screens/ChurchesAndCultosScreens";
import {
  MembrosWebImporterTab,
  OccurrenceConfirmationTab,
  OccurrenceSchedulingTab,
  PeopleMaintenanceTab,
  PeopleRegistryTab,
  PersonReceiveTab,
  PersonTransferTab,
} from "./screens/PeopleAndWorkflowsScreens";
import { ExternalConfigTab, ExternalPanelTab, PastoralAgendaTab } from "./screens/ExternalAndAgendaScreens";
import {
  DocumentIssuanceTab,
  PastoralAttendanceTab,
  PrayerRequestsTab,
  SecretariatDocumentKind,
} from "./screens/DocumentsAndPastoralScreens";
import { SecretariatReportTab } from "./screens/SecretariatReportsScreens";
import { SecretariatIntakeTab } from "./screens/SecretariatIntakeScreen";
import { SecretariatKidsTab } from "./screens/SecretariatKidsScreen";
import { AtasTab, CertificatesTab } from "./screens/SedeDocumentsScreens";
import { AssetsTab, DepartmentsTab, IbeTab, MagazinesTab, NewspapersTab, StockTab } from "./screens/SedeOperationsScreens";
import { CaravansTab } from "./screens/SedeCaravansScreen";

export type SecretariatGroupId =
  | "dashboard"
  | "triagem"
  | "kids"
  | "certificados"
  | "departamentos"
  | "caravanas"
  | "materiais"
  | "patrimonio"
  | "ibe"
  | "pessoas"
  | "igrejas"
  | "documentos"
  | "agenda"
  | "pastoral"
  | "auxiliares"
  | "relatorios"
  | "importacao";

export const SECRETARIAT_GROUPS: Array<{ id: SecretariatGroupId; label: string; icon: LucideIcon }> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "triagem", label: "Pré-cadastros das congregações", icon: ListChecks },
  { id: "kids", label: "Área Kids", icon: Users },
  { id: "pessoas", label: "Pessoas & Fluxos", icon: Users },
  { id: "igrejas", label: "Igrejas & Cultos", icon: Building2 },
  { id: "documentos", label: "Emissão de Documentos", icon: FileBadge2 },
  { id: "agenda", label: "Agenda & Externo", icon: CalendarDays },
  { id: "pastoral", label: "Atendimento Pastoral", icon: HeartHandshake },
  { id: "auxiliares", label: "Cadastros Auxiliares", icon: ListChecks },
  { id: "certificados", label: "Certificados & Atas", icon: Award },
  { id: "departamentos", label: "Departamentos", icon: Network },
  { id: "caravanas", label: "Caravanas", icon: Bus },
  { id: "materiais", label: "Jornais & Revistas", icon: Newspaper },
  { id: "patrimonio", label: "Patrimônio & Estoque", icon: Landmark },
  { id: "ibe", label: "IBE", icon: GraduationCap },
  { id: "relatorios", label: "Relatórios [25]", icon: Printer },
  { id: "importacao", label: "Importação Membros Web", icon: Upload },
];

export interface SecretariatScreenDef {
  id: `sec-${string}`;
  title: string;
  menuLabel: string;
  group: SecretariatGroupId;
  render: (open: (screenId: string) => void) => ReactNode;
}

const DOC_KINDS: Array<{ kind: SecretariatDocumentKind; label: string }> = [
  { kind: "cartas", label: "Emissão de Cartas" },
  { kind: "credencial", label: "Credenciais" },
  { kind: "credencial_digital", label: "Credencial Digital (QR)" },
  { kind: "solicitacao_credencial", label: "Solicitar Credencial" },
  { kind: "certificado_batismo", label: "Certificado de Batismo" },
  { kind: "apresentacao_crianca", label: "Apresentação de Crianças" },
];

const REPORT_NUMBERS = Object.keys(SECRETARIAT_REPORT_TITLES)
  .map(Number)
  .sort((a, b) => a - b) as SecretariatReportNumber[];

export const SECRETARIAT_SCREENS: SecretariatScreenDef[] = [
  { id: "sec-triagem", title: "Pré-cadastros das Congregações", menuLabel: "Triagem de Pré-cadastros", group: "triagem", render: () => <SecretariatIntakeTab /> },
  { id: "sec-kids", title: "Área Kids", menuLabel: "Área Kids", group: "kids", render: () => <SecretariatKidsTab /> },
  { id: "sec-certificados", title: "Certificados", menuLabel: "Certificados", group: "certificados", render: () => <CertificatesTab /> },
  { id: "sec-atas", title: "Atas", menuLabel: "Atas", group: "certificados", render: () => <AtasTab /> },
  { id: "sec-departamentos", title: "Departamentos", menuLabel: "Departamentos", group: "departamentos", render: () => <DepartmentsTab /> },
  { id: "sec-caravanas", title: "Caravanas", menuLabel: "Caravanas", group: "caravanas", render: () => <CaravansTab /> },
  { id: "sec-jornais", title: "Jornais Betel", menuLabel: "Jornais Betel", group: "materiais", render: () => <NewspapersTab /> },
  { id: "sec-revistas", title: "Revistas da EBD", menuLabel: "Revistas da EBD", group: "materiais", render: () => <MagazinesTab /> },
  { id: "sec-patrimonio", title: "Bens e Patrimônio", menuLabel: "Bens e Patrimônio", group: "patrimonio", render: () => <AssetsTab /> },
  { id: "sec-estoque", title: "Estoque da Secretaria", menuLabel: "Estoque da Secretaria", group: "patrimonio", render: () => <StockTab /> },
  { id: "sec-ibe", title: "IBE — Instituto Bíblico Ebenézer", menuLabel: "IBE", group: "ibe", render: () => <IbeTab /> },
  {
    id: "sec-dashboard",
    title: "Dashboard Secretaria",
    menuLabel: "Dashboard",
    group: "dashboard",
    render: (open) => <SecretariatDashboard onOpen={open} />,
  },
  { id: "sec-pessoas", title: "Cadastro de Membros", menuLabel: "Pessoas / Membros", group: "pessoas", render: (onOpen) => <PeopleRegistryTab category="membro" onOpenScreen={onOpen} /> },
  { id: "sec-pessoas-outros", title: "Cadastro de Outros", menuLabel: "Pessoas / Outros", group: "pessoas", render: (onOpen) => <PeopleRegistryTab category="outro" onOpenScreen={onOpen} /> },
  { id: "sec-transferencia", title: "Transferência de Pessoas", menuLabel: "Transferência", group: "pessoas", render: () => <PersonTransferTab /> },
  { id: "sec-recebimento", title: "Recebimento de Pessoas", menuLabel: "Recebimento", group: "pessoas", render: () => <PersonReceiveTab /> },
  { id: "sec-recebimento-lote", title: "Recebimento em Lote", menuLabel: "Recebimento em Lote", group: "pessoas", render: () => <PersonReceiveTab batchMode /> },
  { id: "sec-ocorr-agendar", title: "Agendar Ocorrências", menuLabel: "Agendar Ocorrências", group: "pessoas", render: () => <OccurrenceSchedulingTab /> },
  { id: "sec-ocorr-confirmar", title: "Confirmar Ocorrências", menuLabel: "Confirmar Ocorrências", group: "pessoas", render: () => <OccurrenceConfirmationTab /> },
  { id: "sec-manutencao", title: "Manutenção de Pessoas", menuLabel: "Manutenção (Unificar Duplicados)", group: "pessoas", render: () => <PeopleMaintenanceTab /> },

  { id: "sec-igrejas", title: "Igrejas / Congregações", menuLabel: "Igrejas", group: "igrejas", render: () => <ChurchUnitsTab /> },
  { id: "sec-cultos", title: "Cultos", menuLabel: "Cultos", group: "igrejas", render: () => <CultosScreen /> },
  { id: "sec-mapa", title: "Igrejas no Mapa", menuLabel: "Igrejas no Mapa", group: "igrejas", render: () => <ChurchesMapTab /> },

  ...DOC_KINDS.map<SecretariatScreenDef>(({ kind, label }) => ({
    id: `sec-doc-${kind}`,
    title: label,
    menuLabel: label,
    group: "documentos",
    render: () => <DocumentIssuanceTab kind={kind} />,
  })),

  { id: "sec-agenda", title: "Agenda Pastoral", menuLabel: "Agenda Pastoral", group: "agenda", render: () => <PastoralAgendaTab /> },
  { id: "sec-externa-painel", title: "Pessoas Externa — Painel", menuLabel: "Pessoas Externa (Painel)", group: "agenda", render: () => <ExternalPanelTab /> },
  { id: "sec-externa-config", title: "Pessoas Externa — Configurar", menuLabel: "Pessoas Externa (Configurar)", group: "agenda", render: () => <ExternalConfigTab /> },

  { id: "sec-atendimento", title: "Atendimento Pastoral", menuLabel: "Atendimentos", group: "pastoral", render: () => <PastoralAttendanceTab /> },
  { id: "sec-oracao", title: "Pedidos de Oração", menuLabel: "Pedidos de Oração", group: "pastoral", render: () => <PrayerRequestsTab /> },

  ...(Object.keys(AUX_CATALOG_LABELS) as AuxCatalogKey[]).map<SecretariatScreenDef>((key) => ({
    id: `sec-aux-${key}`,
    title: AUX_CATALOG_LABELS[key],
    menuLabel: AUX_CATALOG_LABELS[key],
    group: "auxiliares",
    render: () => <AuxCatalogManager catalogKey={key} />,
  })),

  ...REPORT_NUMBERS.map<SecretariatScreenDef>((n) => ({
    id: `sec-relatorio-${n}`,
    title: SECRETARIAT_REPORT_TITLES[n].tabTitle,
    menuLabel: SECRETARIAT_REPORT_TITLES[n].menuLabel,
    group: "relatorios",
    render: () => <SecretariatReportTab reportNumber={n} />,
  })),

  { id: "sec-importador", title: "Importação Membros Web", menuLabel: "Importador Membros Web", group: "importacao", render: () => <MembrosWebImporterTab /> },
];

const SCREEN_BY_ID = new Map<string, SecretariatScreenDef>(SECRETARIAT_SCREENS.map((s) => [s.id, s]));

export function getSecretariatScreen(id: string | null | undefined): SecretariatScreenDef | undefined {
  return id ? SCREEN_BY_ID.get(id) : undefined;
}

export function screensOfGroup(group: SecretariatGroupId): SecretariatScreenDef[] {
  return SECRETARIAT_SCREENS.filter((s) => s.group === group);
}

/** Renderiza uma tela da Secretaria com os estados de carregamento, erro e progresso da store. */
export function SecretariatScreenHost({
  screenId,
  onOpenScreen,
}: {
  screenId: string;
  onOpenScreen: (screenId: string) => void;
}) {
  const { loading, error, reload, saveProgress, hasLoaded } = useChurchSecretariat();
  const screen = getSecretariatScreen(screenId);
  if (!screen) return null;

  if (loading) {
    return (
      <div className="p-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando dados da Secretaria...
      </div>
    );
  }
  // Erro na primeira carga: painel cheio. Erro em recarga silenciosa:
  // aviso inline, a tela aberta continua montada com os dados atuais.
  if (error && !hasLoaded) {
    return (
      <div className="p-6">
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm space-y-3">
          <p>Não foi possível carregar os dados da Secretaria deste contrato.</p>
          <p className="text-xs text-muted-foreground">{error}</p>
          <Button size="sm" variant="outline" onClick={() => void reload()}>
            <RefreshCw className="h-3.5 w-3.5 mr-1" /> Tentar novamente
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-3 sm:p-4 space-y-3">
      {error && hasLoaded && (
        <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs flex flex-wrap items-center gap-2">
          <span>Não foi possível atualizar os dados agora; você continua com os dados já carregados.</span>
          <Button size="sm" variant="outline" onClick={() => void reload()}>
            <RefreshCw className="h-3.5 w-3.5 mr-1" /> Tentar novamente
          </Button>
        </div>
      )}
      {saveProgress && (
        <div className="rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-xs flex items-center gap-2">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Gravando pessoas em lotes: {saveProgress.done.toLocaleString("pt-BR")} de{" "}
          {saveProgress.total.toLocaleString("pt-BR")}. Não feche esta página.
        </div>
      )}
      {screen.render(onOpenScreen)}
    </div>
  );
}

function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  );
}

function Panel({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        {action}
      </div>
      <div className="p-3">{children}</div>
    </div>
  );
}

const nf = (n: number) => n.toLocaleString("pt-BR");
const pct = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

export function SecretariatDashboard({ onOpen }: { onOpen: (screenId: string) => void }) {
  const { store, units, clientName } = useChurchSecretariat();
  const [birthdayScope, setBirthdayScope] = useState<"dia" | "semana" | "mes">("dia");
  const roleLabels = useMemo(() => {
    const map: Record<string, string> = {};
    (store.auxCatalogs?.cargosEclesiasticos ?? []).forEach((c) => {
      if (c.sigla?.trim() && c.name?.trim()) map[c.sigla.trim()] = c.name.trim();
    });
    return map;
  }, [store.auxCatalogs]);
  const metrics = useMemo(
    () => computeSecretariatDashboardMetrics(store.members, units, new Date(), { roleLabels }),
    [store.members, units, roleLabels]
  );
  const inferredGenderCount = useMemo(
    () => store.members.filter((m) => m.genderInferred).length,
    [store.members]
  );

  const birthdays =
    birthdayScope === "dia"
      ? metrics.birthdaysToday
      : birthdayScope === "semana"
      ? metrics.birthdaysWeek
      : metrics.birthdaysMonth;

  const isEmpty = metrics.totalMembers === 0 && metrics.unitsCount === 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Dashboard da Secretaria</h2>
          <p className="text-xs text-muted-foreground">{clientName}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => onOpen("sec-pessoas")}>
            <Users className="h-3.5 w-3.5 mr-1" /> Pessoas
          </Button>
          <Button size="sm" variant="outline" onClick={() => onOpen("sec-igrejas")}>
            <Building2 className="h-3.5 w-3.5 mr-1" /> Igrejas
          </Button>
        </div>
      </div>

      {isEmpty && (
        <div className="rounded-lg border border-dashed border-border bg-card p-4 text-sm flex flex-wrap items-center justify-between gap-3">
          <span>
            Este contrato ainda não tem pessoas nem igrejas cadastradas. Cadastre manualmente ou traga a base do
            Membros Web.
          </span>
          <Button size="sm" onClick={() => onOpen("sec-importador")}>
            <Upload className="h-3.5 w-3.5 mr-1" /> Abrir Importação
          </Button>
        </div>
      )}

      {(() => {
        const ref = units.reduce(
          (acc, u) => {
            const a = u.referenceActiveCount ?? 0;
            acc.active += a;
            acc.inactive += u.referenceInactiveCount ?? 0;
            if (u.status === "Ativa") acc.activeInActiveUnits += a;
            return acc;
          },
          { active: 0, inactive: 0, activeInActiveUnits: 0 }
        );
        if (ref.active + ref.inactive === 0 || metrics.inactiveCount > 0) return null;
        return (
          <div className="rounded-lg border border-amber-300 bg-amber-50 text-amber-900 p-3 text-sm">
            A situação de cada pessoa ainda não foi importada, por isso todas aparecem como ativas. Referência das
            fichas das igrejas: <strong>{nf(ref.active)}</strong> ativas ({nf(ref.activeInActiveUnits)} em igrejas
            ativas) e <strong>{nf(ref.inactive)}</strong> inativas.
          </div>
        );
      })()}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <StatCard
          label="Membros ativos"
          value={nf(metrics.activeCount)}
          hint={
            metrics.activeInInactiveUnitsCount > 0
              ? `+ ${nf(metrics.activeInInactiveUnitsCount)} ativos em igrejas inativas`
              : `${nf(metrics.totalMembers)} no total`
          }
        />
        <StatCard label="Inativas" value={nf(metrics.inactiveCount)} hint={`${nf(metrics.totalMembers)} cadastros no total`} />
        <StatCard label="Igrejas ativas" value={nf(metrics.activeUnitsCount)} hint={`${nf(metrics.unitsCount)} cadastradas`} />
        <StatCard label="Masculino" value={nf(metrics.maleCount)} hint={pct(metrics.malePct)} />
        <StatCard label="Feminino" value={nf(metrics.femaleCount)} hint={pct(metrics.femalePct)} />
      </div>

      {(inferredGenderCount > 0 || metrics.unspecifiedGenderCount > 0) && (
        <p className="text-xs text-muted-foreground">
          {inferredGenderCount > 0 &&
            "O sexo foi estimado pelo cargo e pelo primeiro nome, porque as listagens importadas não trazem esse campo. "}
          {metrics.unspecifiedGenderCount > 0 &&
            `${nf(metrics.unspecifiedGenderCount)} membro(s) ativo(s) seguem sem sexo informado. `}
          Corrija na ficha da pessoa quando necessário.
        </p>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Panel
          title="Aniversariantes"
          action={
            <div className="flex gap-1">
              {(["dia", "semana", "mes"] as const).map((s) => (
                <Button
                  key={s}
                  size="sm"
                  variant={birthdayScope === s ? "default" : "ghost"}
                  className="h-7 px-2 text-xs"
                  onClick={() => setBirthdayScope(s)}
                >
                  {s === "dia" ? "Hoje" : s === "semana" ? "Semana" : "Mês"}
                </Button>
              ))}
            </div>
          }
        >
          {birthdays.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nenhum aniversariante no período.</p>
          ) : (
            <ul className="divide-y divide-border max-h-72 overflow-auto text-sm">
              {birthdays.slice(0, 200).map((b) => (
                <li key={b.member.id} className="py-1.5 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 min-w-0">
                    <Cake className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span className="truncate">{b.member.name}</span>
                  </span>
                  <span className="text-xs text-muted-foreground shrink-0 tabular-nums">
                    {String(b.day).padStart(2, "0")}/{String(b.month).padStart(2, "0")}
                    {b.ageTurning !== null ? ` · ${b.ageTurning} anos` : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Últimos cadastros">
          {metrics.latestRegistrations.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nenhum cadastro ainda.</p>
          ) : (
            <ul className="divide-y divide-border max-h-72 overflow-auto text-sm">
              {metrics.latestRegistrations.map((m) => (
                <li key={m.id} className="py-1.5 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 min-w-0">
                    <MemberPhoto path={(m as { photoPath?: string }).photoPath} name={m.name} className="h-9 w-9" />
                    <span className="truncate">
                      {m.matricula ? `#${m.matricula} ` : ""}
                      {m.name}
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground shrink-0 truncate max-w-[45%]">
                    {m.congregation}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Faixa etária (pessoas ativas)">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-muted-foreground">
                  <th className="py-1 pr-2 font-medium">Faixa</th>
                  <th className="py-1 px-2 font-medium text-right">Masc.</th>
                  <th className="py-1 px-2 font-medium text-right">Fem.</th>
                  <th className="py-1 px-2 font-medium text-right">Total</th>
                  <th className="py-1 pl-2 font-medium text-right">%</th>
                </tr>
              </thead>
              <tbody>
                {metrics.ageBrackets.map((r) => (
                  <tr key={r.id} className="border-t border-border">
                    <td className="py-1 pr-2">{r.label}</td>
                    <td className="py-1 px-2 text-right tabular-nums">{nf(r.maleCount)}</td>
                    <td className="py-1 px-2 text-right tabular-nums">{nf(r.femaleCount)}</td>
                    <td className="py-1 px-2 text-right tabular-nums font-medium">{nf(r.total)}</td>
                    <td className="py-1 pl-2 text-right tabular-nums">{pct(r.pctOfActive)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {metrics.outsideBracketsCount > 0 && (
            <p className="text-[11px] text-muted-foreground mt-2">
              {nf(metrics.outsideBracketsCount)} pessoa(s) com data de nascimento fora das faixas (menos de 2 anos ou
              data inválida).
            </p>
          )}
          {metrics.missingBirthDateCount > 0 && (
            <p className="mt-2 text-[11px] text-muted-foreground">
              {nf(metrics.missingBirthDateCount)} pessoa(s) sem data de nascimento.
            </p>
          )}
        </Panel>

        <div className="space-y-4">
          <Panel title="Cargos eclesiásticos">
            <ShareList rows={metrics.roleDistribution} />
          </Panel>
          <Panel title="Top profissões">
            <ShareList rows={metrics.topProfessions} />
            {metrics.unspecifiedProfessionCount > 0 && (
              <p className="mt-2 text-[11px] text-muted-foreground">
                {nf(metrics.unspecifiedProfessionCount)} sem profissão informada.
              </p>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

function ShareList({ rows }: { rows: Array<{ label: string; count: number; pct: number }> }) {
  if (rows.length === 0) return <p className="text-xs text-muted-foreground">Sem dados.</p>;
  return (
    <ul className="space-y-1.5 text-xs">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex justify-between gap-2">
            <span className="truncate">{r.label}</span>
            <span className="tabular-nums text-muted-foreground shrink-0">
              {nf(r.count)} · {pct(r.pct)}
            </span>
          </div>
          <div className="h-1.5 rounded bg-muted overflow-hidden">
            <div className="h-full bg-primary" style={{ width: `${Math.min(100, Math.max(0, r.pct))}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Suíte completa da Secretaria para o Modo Moderno: grupo ativo vem da barra lateral do Workspace. */
export function ModernSecretariatSuite({
  contractId,
  clientName,
  moduleLevel,
  activeGroup,
  onChangeGroup,
}: {
  contractId: string;
  clientName: string;
  moduleLevel?: string | null;
  activeGroup: SecretariatGroupId;
  onChangeGroup: (group: SecretariatGroupId) => void;
}) {
  const [screenByGroup, setScreenByGroup] = useState<Partial<Record<SecretariatGroupId, string>>>({});
  const groupScreens = useMemo(() => screensOfGroup(activeGroup), [activeGroup]);
  const activeScreenId = screenByGroup[activeGroup] ?? groupScreens[0]?.id ?? "sec-dashboard";

  const openScreen = (screenId: string) => {
    const target = getSecretariatScreen(screenId);
    if (!target) return;
    setScreenByGroup((prev) => ({ ...prev, [target.group]: target.id }));
    if (target.group !== activeGroup) onChangeGroup(target.group);
  };

  return (
    <ChurchSecretariatProvider contractId={contractId} clientName={clientName} moduleLevel={moduleLevel}>
      {groupScreens.length > 1 && (
        <div className="px-3 sm:px-4 pt-3">
          {groupScreens.length > 9 ? (
            <div className="max-w-sm">
              <Select value={activeScreenId} onValueChange={openScreen}>
                <SelectTrigger aria-label="Escolher tela">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-80">
                  {groupScreens.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.menuLabel}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {groupScreens.map((s) => (
                <Button
                  key={s.id}
                  size="sm"
                  variant={s.id === activeScreenId ? "default" : "outline"}
                  className="h-8 text-xs"
                  onClick={() => openScreen(s.id)}
                >
                  {s.menuLabel}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}
      <SecretariatScreenHost key={activeScreenId} screenId={activeScreenId} onOpenScreen={openScreen} />
    </ChurchSecretariatProvider>
  );
}
