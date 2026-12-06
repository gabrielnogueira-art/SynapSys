import { useMemo, useState } from "react";
import { Mail, MessageCircle, Printer, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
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
import { parseIsoDateParts } from "@/systems/church/churchMetrics";
import { useChurchTreasury } from "../useChurchTreasuryStore";
import {
  buildStandardPrintableReportHtml,
  openPrintableHtmlDocument,
} from "../treasuryEngine";

const MONTHS_PT = [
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

function cleanPhoneDigits(phone?: string): string {
  const digits = (phone || "").replace(/\D/g, "");
  if (!digits) return "";
  return digits.startsWith("55") ? digits : `55${digits}`;
}

/* ============================================================================
 * 1. Secretaria > Relatórios > 1 - Aniversariantes (Filtro por Mês/Dia/Cargo)
 * ==========================================================================*/
export const BirthdaysFilterReportTab = ({ onCloseTab }: { onCloseTab?: () => void }) => {
  const { members, congregationsList, clientName } = useChurchTreasury();
  const now = new Date();
  const [month, setMonth] = useState(String(now.getMonth() + 1));
  const [dayStart, setDayStart] = useState("1");
  const [dayEnd, setDayEnd] = useState("31");
  const [onlyToday, setOnlyToday] = useState(false);
  const [pageBreakMonth, setPageBreakMonth] = useState(false);
  const [congregation, setCongregation] = useState("__all__");
  const [roleFilter, setRoleFilter] = useState("");

  const matching = useMemo(() => {
    const targetM = onlyToday ? now.getMonth() + 1 : parseInt(month, 10);
    const dMin = onlyToday ? now.getDate() : parseInt(dayStart, 10) || 1;
    const dMax = onlyToday ? now.getDate() : parseInt(dayEnd, 10) || 31;

    return members
      .filter((m) => {
        if (m.status && m.status !== "Ativo") return false;
        if (congregation !== "__all__" && m.congregation !== congregation) return false;
        if (roleFilter.trim() && !(m.role || "").toLowerCase().includes(roleFilter.trim().toLowerCase())) {
          return false;
        }
        const parts = parseIsoDateParts(m.birthDate);
        if (!parts) return false;
        if (targetM > 0 && parts.month !== targetM) return false;
        return parts.day >= dMin && parts.day <= dMax;
      })
      .map((m) => {
        const parts = parseIsoDateParts(m.birthDate)!;
        return { member: m, day: parts.day, month: parts.month };
      })
      .sort((a, b) => a.month - b.month || a.day - b.day || a.member.name.localeCompare(b.member.name));
  }, [members, month, dayStart, dayEnd, onlyToday, congregation, roleFilter]);

  const handlePrint = () => {
    const mLabel = month === "0" ? "Todos os Meses" : MONTHS_PT[parseInt(month, 10) - 1];
    const html = buildStandardPrintableReportHtml({
      churchName: clientName,
      reportTitle: "Relatório de Aniversariantes",
      subtitleFilters: `Mês: ${mLabel} | Dias: ${dayStart} a ${dayEnd} | Igreja: ${
        congregation === "__all__" ? "Todas" : congregation
      }`,
      headers: ["Dia/Mês", "Matrícula", "Cargo", "Nome", "Telefone", "Igreja"],
      rows: matching.map((x) => [
        `${String(x.day).padStart(2, "0")}/${String(x.month).padStart(2, "0")}`,
        String(x.member.matricula ?? "—"),
        x.member.role || "Membro",
        x.member.name,
        x.member.phone || "—",
        x.member.congregation || "Igreja Sede",
      ]),
      footerSummary: [{ label: "Total de Aniversariantes", value: String(matching.length) }],
    });
    openPrintableHtmlDocument(html);
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-5 text-xs text-slate-800">
      <div className="bg-white border border-slate-300 rounded-sm p-5 space-y-4 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <Label className="text-xs">Mês</Label>
            <Select value={month} onValueChange={setMonth} disabled={onlyToday}>
              <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="0">Todos os Meses</SelectItem>
                {MONTHS_PT.map((m, i) => (
                  <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Dia Inicial</Label>
            <Input
              type="number"
              min={1}
              max={31}
              value={dayStart}
              disabled={onlyToday}
              onChange={(e) => setDayStart(e.target.value)}
              className="h-8 text-xs mt-1"
            />
          </div>
          <div>
            <Label className="text-xs">Dia Final</Label>
            <Input
              type="number"
              min={1}
              max={31}
              value={dayEnd}
              disabled={onlyToday}
              onChange={(e) => setDayEnd(e.target.value)}
              className="h-8 text-xs mt-1"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 border border-slate-200 rounded p-2.5 bg-slate-50">
          <label className="flex items-center gap-2 cursor-pointer">
            <Checkbox checked={onlyToday} onCheckedChange={(v) => setOnlyToday(Boolean(v))} />
            <span>Hoje</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <Checkbox checked={pageBreakMonth} onCheckedChange={(v) => setPageBreakMonth(Boolean(v))} />
            <span>Ao mudar o mês, iniciar nova página</span>
          </label>
        </div>

        <div>
          <Label className="text-xs">Igreja / Congregação</Label>
          <Select value={congregation} onValueChange={setCongregation}>
            <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Todas as Igrejas / Congregações</SelectItem>
              {congregationsList.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="text-xs">Função / Cargo Alternado</Label>
          <Input
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            placeholder="Ex.: Pastor, Presbítero, Diácono, Membro..."
            className="h-8 text-xs mt-1"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          <Button onClick={handlePrint} className="bg-[#32465a] hover:bg-[#243444] text-white h-9 px-8 text-xs">
            <Printer className="h-3.5 w-3.5 mr-2" /> Imprimir ({matching.length})
          </Button>
          {onCloseTab && (
            <Button variant="secondary" onClick={onCloseTab} className="bg-[#32465a] hover:bg-[#243444] text-white h-9 px-8 text-xs">
              <LogOut className="h-3.5 w-3.5 mr-2" /> Fechar
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. Secretaria > Relatórios > 2 - Aniversariantes do Dia (Dia | Semana | Mês)
 * ==========================================================================*/
export const BirthdaysOfDayTab = () => {
  const { members, congregationsList, clientName } = useChurchTreasury();
  const [scope, setScope] = useState<"dia" | "semana" | "mes">("dia");
  const [congFilter, setCongFilter] = useState("__all__");

  const rows = useMemo(() => {
    const today = new Date();
    const curM = today.getMonth() + 1;
    const curD = today.getDate();

    return members
      .filter((m) => {
        if (m.status && m.status !== "Ativo") return false;
        if (congFilter !== "__all__" && m.congregation !== congFilter) return false;
        const p = parseIsoDateParts(m.birthDate);
        if (!p) return false;
        if (scope === "dia") return p.month === curM && p.day === curD;
        if (scope === "mes") return p.month === curM;
        // semana (próximos 7 dias)
        const cand = new Date(today.getFullYear(), p.month - 1, p.day);
        const refMid = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        if (cand < refMid) cand.setFullYear(today.getFullYear() + 1);
        const diff = Math.round((cand.getTime() - refMid.getTime()) / 86400000);
        return diff >= 0 && diff <= 6;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [members, scope, congFilter]);

  const handlePrint = () => {
    const html = buildStandardPrintableReportHtml({
      churchName: clientName,
      reportTitle: `Relação de Aniversariantes (${scope.toUpperCase()})`,
      subtitleFilters: congFilter === "__all__" ? "Todas as Congregações" : congFilter,
      headers: ["#", "Matrícula", "Cargo", "Nome", "Telefone", "Igreja", "E-mail"],
      rows: rows.map((m, i) => [
        String(i + 1),
        String(m.matricula ?? "—"),
        m.role || "MB",
        m.name,
        m.phone || "—",
        m.congregation || "IGREJA SEDE",
        m.email || "—",
      ]),
    });
    openPrintableHtmlDocument(html);
  };

  return (
    <div className="p-4 space-y-3 text-xs text-slate-800">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {(["dia", "semana", "mes"] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => setScope(mode)}
            className={`px-6 py-1.5 rounded border text-xs font-medium capitalize transition-colors ${
              scope === mode
                ? "bg-[#1f2933] text-white border-[#1f2933]"
                : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
            }`}
          >
            {mode === "mes" ? "Mês" : mode}
          </button>
        ))}
      </div>

      <div className="flex justify-end">
        <div className="w-full sm:w-96">
          <Select value={congFilter} onValueChange={setCongFilter}>
            <SelectTrigger className="h-8 text-xs bg-white"><SelectValue placeholder="Filtrar Igreja" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Filtrar Igreja (Todas)</SelectItem>
              {congregationsList.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="bg-white border border-slate-300 rounded-sm overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-100">
              <TableHead className="w-10 text-xs">#</TableHead>
              <TableHead className="text-xs">Matrícula</TableHead>
              <TableHead className="text-xs">Cargo</TableHead>
              <TableHead className="text-xs">Nome</TableHead>
              <TableHead className="text-xs">Telefone</TableHead>
              <TableHead className="w-10 text-xs text-center">WA</TableHead>
              <TableHead className="text-xs">Igreja</TableHead>
              <TableHead className="text-xs">E-mail</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-slate-500">
                  Nenhum aniversariante encontrado para o período selecionado.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((m, idx) => {
                const digits = cleanPhoneDigits(m.phone);
                return (
                  <TableRow key={m.id} className="even:bg-slate-50/70">
                    <TableCell className="py-1.5 text-xs">{idx + 1}</TableCell>
                    <TableCell className="py-1.5 text-xs font-mono">{m.matricula ?? "—"}</TableCell>
                    <TableCell className="py-1.5 text-xs">{m.role || "MB"}</TableCell>
                    <TableCell className="py-1.5 text-xs font-medium uppercase">{m.name}</TableCell>
                    <TableCell className="py-1.5 text-xs">{m.phone || ""}</TableCell>
                    <TableCell className="py-1.5 text-center">
                      {digits ? (
                        <a
                          href={`https://wa.me/${digits}?text=${encodeURIComponent(
                            `A Paz do Senhor, ${m.name}! Feliz aniversário! Que Deus continue abençoando ricamente sua vida — ${clientName}.`
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          title="Enviar felicitação pelo WhatsApp"
                          className="inline-flex items-center justify-center h-5 w-5 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                        >
                          <MessageCircle className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="inline-flex items-center justify-center h-5 w-5 rounded bg-slate-200 text-slate-400">
                          <MessageCircle className="h-3 w-3" />
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="py-1.5 text-xs uppercase">{m.congregation}</TableCell>
                    <TableCell className="py-1.5 text-xs">{m.email || ""}</TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Button
          variant="outline"
          size="sm"
          className="h-8 text-xs"
          onClick={() => {
            const emails = rows.map((r) => r.email).filter(Boolean).join(",");
            if (emails) window.open(`mailto:${emails}?subject=${encodeURIComponent(`Feliz Aniversário — ${clientName}`)}`);
          }}
        >
          <Mail className="h-3.5 w-3.5 mr-1.5" /> Email
        </Button>
        <Button variant="outline" size="sm" className="h-8 text-xs" onClick={handlePrint}>
          <Printer className="h-3.5 w-3.5 mr-1.5" /> Imprimir
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-8 text-xs border-emerald-500 text-emerald-700 hover:bg-emerald-50"
          onClick={() => {
            const firstWithPhone = rows.find((r) => cleanPhoneDigits(r.phone));
            if (firstWithPhone) {
              const d = cleanPhoneDigits(firstWithPhone.phone);
              window.open(
                `https://wa.me/${d}?text=${encodeURIComponent(`A Paz do Senhor, ${firstWithPhone.name}! Feliz aniversário!`)}`,
                "_blank"
              );
            }
          }}
        >
          <MessageCircle className="h-3.5 w-3.5 mr-1.5" /> WhatsApp
        </Button>
      </div>
    </div>
  );
};
