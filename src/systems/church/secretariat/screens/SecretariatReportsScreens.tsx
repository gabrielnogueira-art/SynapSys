import { useDeferredValue, useMemo, useState } from "react";
import { Download, Printer, RotateCcw, Tags } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useChurchSecretariat } from "../useChurchSecretariatStore";
import {
  buildCsvDocument,
  buildPrintableLabelsHtml,
  buildPrintableResumedMemberRecordsHtml,
  computeSecretariatReport,
  escapeHtmlSec,
  filterMembersForReport,
  PEOPLE_REPORT_TEMPLATES,
  SecretariatReportFilters,
} from "../secretariatEngine";
import { MemberPhoto, resolveMemberPhotoUrl } from "../MemberPhoto";
import { useToast } from "@/hooks/use-toast";
import { SecretariatReportNumber } from "../secretariatTypes";

const MONTH_OPTIONS = [
  ["TODOS", "Todos"],
  ["01", "Janeiro"],
  ["02", "Fevereiro"],
  ["03", "Março"],
  ["04", "Abril"],
  ["05", "Maio"],
  ["06", "Junho"],
  ["07", "Julho"],
  ["08", "Agosto"],
  ["09", "Setembro"],
  ["10", "Outubro"],
  ["11", "Novembro"],
  ["12", "Dezembro"],
] as const;

const MAX_PREVIEW_ROWS = 500;

function downloadText(fileName: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Secretaria / Relatórios — todos os 25 relatórios do Membros Web com filtros,
 * pré-visualização, impressão (PDF via navegador) e exportação CSV/XLS (com neutralização de fórmulas).
 */
const defaultReportFilters = (reportNumber: SecretariatReportNumber): SecretariatReportFilters => {
  const now = new Date();
  return {
    congregation: "TODAS",
    status: reportNumber === 7 ? "Ativos" : "TODOS",
    role: "TODOS",
    gender: "TODOS",
    month: String(now.getMonth() + 1).padStart(2, "0"),
    year: String(now.getFullYear()),
    peopleTemplate: PEOPLE_REPORT_TEMPLATES[0],
  };
};

export function SecretariatReportTab({ reportNumber }: { reportNumber: SecretariatReportNumber }) {
  const { store, units, clientName, congregationOptions } = useChurchSecretariat();
  const { toast } = useToast();
  const now = new Date();
  const [filters, setFilters] = useState<SecretariatReportFilters>(() =>
    defaultReportFilters(reportNumber)
  );
  const [printingFichas, setPrintingFichas] = useState(false);

  // O cálculo pesado roda sobre a cópia adiada dos filtros: digitar e limpar
  // a pesquisa nunca trava a tela esperando o relatório inteiro recalcular.
  const deferredFilters = useDeferredValue(filters);
  const result = useMemo(
    () => computeSecretariatReport(reportNumber, store, units, deferredFilters),
    [reportNumber, store, units, deferredFilters]
  );

  const isResumedRecord =
    reportNumber === 7 && deferredFilters.peopleTemplate === "Ficha Cadastral Resumida";
  const resumedMembers = useMemo(
    () => (isResumedRecord ? filterMembersForReport(store.members, deferredFilters) : []),
    [isResumedRecord, store.members, deferredFilters]
  );

  /** Nova pesquisa: volta aos filtros iniciais sem recarregar a página. */
  const resetSearch = () => setFilters(defaultReportFilters(reportNumber));

  const usesMemberFilters = ![1, 2, 3, 11, 15, 18, 19, 20, 22].includes(reportNumber);
  const usesMonth = [4, 6].includes(reportNumber);
  const usesYear = [12, 17, 25].includes(reportNumber);
  const usesPeriod = [3, 10, 11, 15].includes(reportNumber);
  const usesCongregation = reportNumber !== 20 && reportNumber !== 22;
  const roles = store.auxCatalogs.cargosEclesiasticos.map((r) => r.name);

  const handlePrintResumedRecords = async () => {
    if (resumedMembers.length === 0) {
      toast({ title: "Nenhuma pessoa para os filtros selecionados" });
      return;
    }
    setPrintingFichas(true);
    try {
      const records: Array<{ member: (typeof resumedMembers)[number]; photoUrl: string | null }> = [];
      for (let i = 0; i < resumedMembers.length; i += 20) {
        const batch = resumedMembers.slice(i, i + 20);
        const urls = await Promise.all(
          batch.map((m) =>
            m.photoPath ? resolveMemberPhotoUrl(m.photoPath).catch(() => null) : Promise.resolve(null)
          )
        );
        batch.forEach((member, j) => records.push({ member, photoUrl: urls[j] }));
      }
      const w = window.open("", "_blank");
      if (!w) {
        toast({
          title: "Janela bloqueada pelo navegador",
          description: "Permita janelas pop-up para gerar as fichas em PDF.",
          variant: "destructive",
        });
        return;
      }
      w.document.write(
        buildPrintableResumedMemberRecordsHtml({ churchName: clientName, records })
      );
      w.document.close();
    } finally {
      setPrintingFichas(false);
    }
  };

  const handlePrint = () => {
    if (isResumedRecord) {
      void handlePrintResumedRecords();
      return;
    }
    const head = result.columns.map((c) => `<th>${escapeHtmlSec(c)}</th>`).join("");
    const body = result.rows
      .map((r) => `<tr>${r.map((c) => `<td>${escapeHtmlSec(c)}</td>`).join("")}</tr>`)
      .join("");
    const summary = result.summary.map((s) => `<span><b>${escapeHtmlSec(s.label)}:</b> ${escapeHtmlSec(s.value)}</span>`).join(" • ");
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"/><title>${escapeHtmlSec(result.title)}</title>
<style>body{font-family:Arial,sans-serif;padding:20px;color:#0f172a}h2{margin:0}p{margin:4px 0 12px;color:#475569;font-size:12px}
table{width:100%;border-collapse:collapse;font-size:11px}th,td{border:1px solid #cbd5e1;padding:4px 6px;text-align:left}th{background:#1e2d3d;color:#fff}
.sum{font-size:12px;margin:8px 0}</style></head><body>
<h2>${escapeHtmlSec(clientName)}</h2><p>${escapeHtmlSec(result.title)} — ${escapeHtmlSec(result.subtitle)} • Emitido em ${escapeHtmlSec(
      now.toLocaleString("pt-BR")
    )}</p><div class="sum">${summary}</div>
<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table><script>window.print()</script></body></html>`;
    const w = window.open("", "_blank");
    if (w) {
      w.document.write(html);
      w.document.close();
    }
  };

  const handleCsv = () => {
    const safeName = result.title.replace(/[^\w\d-]+/g, "_").slice(0, 60);
    downloadText(`${safeName}.csv`, buildCsvDocument(result.columns, result.rows), "text/csv;charset=utf-8");
  };

  const handleLabels = () => {
    if (!result.labelsData) return;
    const w = window.open("", "_blank");
    if (w) {
      w.document.write(buildPrintableLabelsHtml(clientName, result.labelsData));
      w.document.close();
    }
  };

  const showBar = (reportNumber === 16 || reportNumber === 23 || reportNumber === 24 || reportNumber === 17) && result.chartData;
  const showLine = reportNumber === 25 && result.chartData;

  return (
    <div className="space-y-4">
      <div className="bg-card border border-border rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold">{result.title}</h3>
            <p className="text-xs text-muted-foreground">{result.subtitle}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={resetSearch}>
              <RotateCcw className="h-4 w-4 mr-1" /> Nova pesquisa
            </Button>
            {result.labelsData && (
              <Button size="sm" variant="outline" onClick={handleLabels}>
                <Tags className="h-4 w-4 mr-1" /> Imprimir Etiquetas
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={handleCsv}>
              <Download className="h-4 w-4 mr-1" /> XLS / CSV
            </Button>
            <Button size="sm" onClick={handlePrint} disabled={printingFichas}>
              <Printer className="h-4 w-4 mr-1" />
              {printingFichas ? "Gerando fichas..." : "Imprimir / PDF"}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
          {reportNumber === 7 && (
            <div className="col-span-2 md:col-span-3 space-y-1">
              <Label className="text-xs">Selecione o relatório</Label>
              <Select
                value={filters.peopleTemplate}
                onValueChange={(v) => setFilters({ ...filters, peopleTemplate: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PEOPLE_REPORT_TEMPLATES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {usesCongregation && (
            <div className="col-span-2 space-y-1">
              <Label className="text-xs">Igreja</Label>
              <Select value={filters.congregation} onValueChange={(v) => setFilters({ ...filters, congregation: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODAS">Todas</SelectItem>
                  {congregationOptions.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {usesMemberFilters && (
            <>
              <div className="space-y-1">
                <Label className="text-xs">Situação</Label>
                <Select value={filters.status} onValueChange={(v) => setFilters({ ...filters, status: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TODOS">Todos</SelectItem>
                    <SelectItem value="Ativos">Ativos</SelectItem>
                    <SelectItem value="Inativos">Inativos</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Cargo</Label>
                <Select value={filters.role} onValueChange={(v) => setFilters({ ...filters, role: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TODOS">Todos</SelectItem>
                    {roles.map((r) => (
                      <SelectItem key={r} value={r}>
                        {r}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Sexo</Label>
                <Select value={filters.gender} onValueChange={(v) => setFilters({ ...filters, gender: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TODOS">Todos</SelectItem>
                    <SelectItem value="M">Masculino</SelectItem>
                    <SelectItem value="F">Feminino</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Matrícula Inicial</Label>
                <Input
                  type="number"
                  value={filters.matriculaStart || ""}
                  onChange={(e) => setFilters({ ...filters, matriculaStart: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Matrícula Final</Label>
                <Input
                  type="number"
                  value={filters.matriculaEnd || ""}
                  onChange={(e) => setFilters({ ...filters, matriculaEnd: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Idade Inicial</Label>
                <Input
                  type="number"
                  value={filters.ageStart || ""}
                  onChange={(e) => setFilters({ ...filters, ageStart: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Idade Final</Label>
                <Input
                  type="number"
                  value={filters.ageEnd || ""}
                  onChange={(e) => setFilters({ ...filters, ageEnd: e.target.value })}
                />
              </div>
              <div className="col-span-2 space-y-1">
                <Label className="text-xs">Busca livre</Label>
                <Input
                  value={filters.search || ""}
                  onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                  placeholder="Nome, CPF, bairro..."
                />
              </div>
            </>
          )}
          {usesMonth && (
            <div className="space-y-1">
              <Label className="text-xs">Mês</Label>
              <Select value={filters.month} onValueChange={(v) => setFilters({ ...filters, month: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MONTH_OPTIONS.map(([v, l]) => (
                    <SelectItem key={v} value={v}>
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {usesYear && (
            <div className="space-y-1">
              <Label className="text-xs">Ano</Label>
              <Input
                type="number"
                value={filters.year || ""}
                onChange={(e) => setFilters({ ...filters, year: e.target.value })}
              />
            </div>
          )}
          {usesPeriod && (
            <>
              <div className="space-y-1">
                <Label className="text-xs">Data Inicial</Label>
                <Input
                  type="date"
                  value={filters.dateFrom || ""}
                  onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Data Final</Label>
                <Input
                  type="date"
                  value={filters.dateTo || ""}
                  onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
                />
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap gap-4 text-xs border-t pt-2">
          {result.summary.map((s) => (
            <span key={s.label}>
              <span className="text-muted-foreground">{s.label}:</span> <strong>{s.value}</strong>
            </span>
          ))}
        </div>
      </div>

      {(showBar || showLine) && result.chartData && result.chartData.length > 0 && (
        <div className="bg-card border border-border rounded-lg p-4 h-80">
          <ResponsiveContainer width="100%" height="100%">
            {showLine ? (
              <LineChart data={result.chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Line type="monotone" dataKey="value" name="Novos" stroke="#2563eb" strokeWidth={2} />
                <Line type="monotone" dataKey="secondary" name="Acumulado" stroke="#16a34a" strokeWidth={2} />
              </LineChart>
            ) : (
              <BarChart data={result.chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-25} textAnchor="end" height={70} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="value" name="Quantidade" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}

      {isResumedRecord ? (
        <div className="bg-card border border-border rounded-lg p-3 space-y-3">
          <p className="text-xs text-muted-foreground">
            Pré-visualização das fichas resumidas com foto ({resumedMembers.length.toLocaleString("pt-BR")} pessoa(s)).
            Use Imprimir / PDF para gerar todas.
          </p>
          <div className="grid gap-3 md:grid-cols-2 max-h-[560px] overflow-auto">
            {resumedMembers.slice(0, 24).map((m) => (
              <div key={m.id} className="flex gap-3 border border-border rounded-lg p-3">
                <MemberPhoto path={m.photoPath} name={m.name} className="h-24 w-[72px]" />
                <div className="text-xs space-y-1 min-w-0">
                  <div className="text-sm font-medium truncate">
                    {m.matricula ? `#${m.matricula} · ` : ""}
                    {m.name}
                  </div>
                  <div className="text-muted-foreground">
                    {m.congregation}
                    {m.role ? ` • ${m.role}` : ""} • {m.status}
                  </div>
                  <div className="text-muted-foreground">
                    {m.phone || "Sem telefone"}
                    {m.birthDate ? ` • Nasc. ${m.birthDate.split("-").reverse().join("/")}` : ""}
                  </div>
                  <div className="text-muted-foreground truncate">
                    {[m.address, m.neighborhood, m.city].filter(Boolean).join(" — ") || "Sem endereço"}
                  </div>
                </div>
              </div>
            ))}
            {resumedMembers.length === 0 && (
              <p className="text-xs text-muted-foreground py-6 text-center md:col-span-2">
                Nenhuma pessoa para os filtros selecionados.
              </p>
            )}
          </div>
          {resumedMembers.length > 24 && (
            <p className="text-[11px] text-muted-foreground">
              Mostrando 24 de {resumedMembers.length.toLocaleString("pt-BR")} fichas na pré-visualização; a impressão inclui todas.
            </p>
          )}
        </div>
      ) : (
      <div className="bg-card border border-border rounded-lg p-2">
        <div className="max-h-[520px] overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                {result.columns.map((c) => (
                  <TableHead key={c} className="text-xs whitespace-nowrap">
                    {c}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.rows.slice(0, MAX_PREVIEW_ROWS).map((r, i) => (
                <TableRow key={i}>
                  {r.map((c, j) => (
                    <TableCell key={j} className="text-xs whitespace-nowrap">
                      {c}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
              {result.rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={result.columns.length} className="text-center text-xs text-muted-foreground py-8">
                    Nenhum dado para os filtros selecionados.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        {result.rows.length > MAX_PREVIEW_ROWS && (
          <p className="text-[11px] text-muted-foreground px-2 py-1.5">
            Pré-visualização limitada a {MAX_PREVIEW_ROWS} linhas de {result.rows.length.toLocaleString("pt-BR")}. A impressão e o CSV incluem todas.
          </p>
        )}
      </div>
      )}
    </div>
  );
}
