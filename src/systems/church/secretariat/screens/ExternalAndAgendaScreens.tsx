import { useMemo, useState } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight, Plus, Printer, Trash2, UserPlus, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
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
import { useChurchSecretariat } from "../useChurchSecretariatStore";
import { escapeHtmlSec, formatIsoDateBr } from "../secretariatEngine";
import { ExtendedPastoralEvent } from "../secretariatTypes";
import { EditableAuxSelect } from "./AuxCadastrosScreens";

/**
 * Pessoas Externa - Configuração (formulário público de pré-cadastro)
 */
export function ExternalConfigTab() {
  const { store, congregationOptions, canWrite, saveExternalConfig } = useChurchSecretariat();
  const [cfg, setCfg] = useState(store.externalConfig);

  return (
    <div className="bg-card border border-border rounded-lg p-4 space-y-4 max-w-3xl">
      <div>
        <h3 className="text-sm font-semibold">Pessoas Externa — Configuração</h3>
        <p className="text-xs text-muted-foreground">
          Define o formulário de autocadastro/atualização que membros preenchem fora da secretaria. Os envios ficam pendentes no Painel até aprovação.
        </p>
      </div>
      <label className="flex items-center gap-2 text-xs">
        <Checkbox checked={cfg.enabled} onCheckedChange={(v) => setCfg({ ...cfg, enabled: Boolean(v) })} />
        Formulário externo habilitado
      </label>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs">Congregação Padrão</Label>
          <Select value={cfg.defaultCongregation} onValueChange={(v) => setCfg({ ...cfg, defaultCongregation: v })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {congregationOptions.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Título de Boas-vindas</Label>
          <Input value={cfg.welcomeTitle} onChange={(e) => setCfg({ ...cfg, welcomeTitle: e.target.value })} />
        </div>
        <div className="md:col-span-2 space-y-1">
          <Label className="text-xs">Instruções</Label>
          <Textarea
            rows={3}
            value={cfg.welcomeInstructions}
            onChange={(e) => setCfg({ ...cfg, welcomeInstructions: e.target.value })}
          />
        </div>
      </div>
      <div className="flex flex-wrap gap-4 text-xs">
        <label className="flex items-center gap-2">
          <Checkbox checked={cfg.requireCpf} onCheckedChange={(v) => setCfg({ ...cfg, requireCpf: Boolean(v) })} />
          CPF obrigatório
        </label>
        <label className="flex items-center gap-2">
          <Checkbox
            checked={cfg.allowPhotoLink}
            onCheckedChange={(v) => setCfg({ ...cfg, allowPhotoLink: Boolean(v) })}
          />
          Permitir link de foto (sem armazenar arquivo)
        </label>
      </div>
      <Button size="sm" disabled={!canWrite} onClick={() => void saveExternalConfig(cfg)}>
        Salvar Configuração
      </Button>
    </div>
  );
}

/**
 * Pessoas Externa - Painel (Inclusão | Alteração) com aprovação como Membro ou Outros
 */
export function ExternalPanelTab() {
  const {
    store,
    congregationOptions,
    canWrite,
    submitExternalPerson,
    approveExternalSubmission,
    rejectExternalSubmission,
  } = useChurchSecretariat();
  const [kind, setKind] = useState<"inclusao" | "alteracao">("inclusao");
  const [showTestForm, setShowTestForm] = useState(false);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    cpf: "",
    birthDate: "",
    congregation: store.externalConfig.defaultCongregation || congregationOptions[0] || "Igreja Sede",
    matricula: "",
    address: "",
    neighborhood: "",
    city: "",
  });

  const list = store.externalSubmissions.filter((s) => s.submissionType === kind);

  return (
    <div className="space-y-4">
      <div className="bg-card border border-border rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1">
            {(
              [
                ["inclusao", "Inclusão"],
                ["alteracao", "Alteração"],
              ] as const
            ).map(([id, label]) => (
              <Button key={id} size="sm" variant={kind === id ? "default" : "outline"} onClick={() => setKind(id)}>
                {label} ({store.externalSubmissions.filter((s) => s.submissionType === id && s.status === "pendente").length})
              </Button>
            ))}
          </div>
          <Button size="sm" variant="secondary" onClick={() => setShowTestForm((v) => !v)}>
            <UserPlus className="h-4 w-4 mr-1" /> {showTestForm ? "Fechar formulário" : "Simular envio externo"}
          </Button>
        </div>

        {showTestForm && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2 border rounded-md p-3 bg-muted/20">
            <div className="md:col-span-12 text-xs font-medium">{store.externalConfig.welcomeTitle}</div>
            {kind === "alteracao" && (
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">Matrícula</Label>
                <Input value={form.matricula} onChange={(e) => setForm({ ...form, matricula: e.target.value })} />
              </div>
            )}
            <div className="md:col-span-4 space-y-1">
              <Label className="text-xs">Nome *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="md:col-span-3 space-y-1">
              <Label className="text-xs">Telefone *</Label>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="md:col-span-3 space-y-1">
              <Label className="text-xs">CPF{store.externalConfig.requireCpf ? " *" : ""}</Label>
              <Input value={form.cpf} onChange={(e) => setForm({ ...form, cpf: e.target.value })} />
            </div>
            <div className="md:col-span-3 space-y-1">
              <Label className="text-xs">E-mail</Label>
              <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="md:col-span-2 space-y-1">
              <Label className="text-xs">Nascimento</Label>
              <Input type="date" value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} />
            </div>
            <div className="md:col-span-4 space-y-1">
              <Label className="text-xs">Congregação</Label>
              <Select value={form.congregation} onValueChange={(v) => setForm({ ...form, congregation: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {congregationOptions.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="md:col-span-3 space-y-1">
              <Label className="text-xs">Bairro</Label>
              <Input value={form.neighborhood} onChange={(e) => setForm({ ...form, neighborhood: e.target.value })} />
            </div>
            <div className="md:col-span-6 space-y-1">
              <Label className="text-xs">Endereço</Label>
              <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
            <div className="md:col-span-4 space-y-1">
              <Label className="text-xs">Cidade</Label>
              <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
            <div className="md:col-span-2 flex items-end">
              <Button
                size="sm"
                className="w-full"
                disabled={!form.name.trim() || !form.phone.trim() || (store.externalConfig.requireCpf && !form.cpf.trim())}
                onClick={async () => {
                  const ok = await submitExternalPerson({
                    submissionType: kind,
                    matricula: form.matricula ? Number(form.matricula) : undefined,
                    name: form.name.trim(),
                    phone: form.phone.trim(),
                    email: form.email || undefined,
                    cpf: form.cpf || undefined,
                    birthDate: form.birthDate || undefined,
                    congregation: form.congregation,
                    address: form.address || undefined,
                    neighborhood: form.neighborhood || undefined,
                    city: form.city || undefined,
                  });
                  if (ok) setForm({ ...form, name: "", phone: "", email: "", cpf: "", matricula: "" });
                }}
              >
                Enviar
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="bg-card border border-border rounded-lg p-4">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Enviado em</TableHead>
              {kind === "alteracao" && <TableHead>Matrícula</TableHead>}
              <TableHead>Nome</TableHead>
              <TableHead>Congregação</TableHead>
              <TableHead>Telefone</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-80">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="text-xs">{formatIsoDateBr(s.submittedAt)}</TableCell>
                {kind === "alteracao" && <TableCell className="text-xs font-mono">#{s.matricula ?? "-"}</TableCell>}
                <TableCell className="text-xs font-medium">{s.name}</TableCell>
                <TableCell className="text-xs">{s.congregation}</TableCell>
                <TableCell className="text-xs">{s.phone}</TableCell>
                <TableCell className="text-xs">
                  <Badge variant={s.status === "pendente" ? "outline" : s.status === "rejeitado" ? "secondary" : "default"}>
                    {s.status}
                  </Badge>
                </TableCell>
                <TableCell>
                  {s.status === "pendente" && canWrite && (
                    <div className="flex flex-wrap gap-1">
                      {kind === "inclusao" ? (
                        <>
                          <Button size="sm" className="h-7 text-xs" onClick={() => void approveExternalSubmission(s.id, "membro")}>
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Confirmar como Membros
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => void approveExternalSubmission(s.id, "outro")}
                          >
                            Confirmar como Outros
                          </Button>
                        </>
                      ) : (
                        <Button size="sm" className="h-7 text-xs" onClick={() => void approveExternalSubmission(s.id, "membro")}>
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Aplicar Alteração
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs text-destructive"
                        onClick={() => {
                          if (window.confirm("Rejeitar este cadastro externo?")) void rejectExternalSubmission(s.id);
                        }}
                      >
                        <XCircle className="h-3.5 w-3.5 mr-1" /> Rejeitar
                      </Button>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {list.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-xs text-muted-foreground py-8">
                  Nenhum envio externo nesta categoria.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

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
const WEEK_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function toIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Agenda (Mês | Semana | Dia) com Anterior / Próximo / Hoje / Novo / Imprimir / Filtros
 */
export function PastoralAgendaTab() {
  const { store, clientName, congregationOptions, canWrite, savePastoralEvent, deletePastoralEvent } =
    useChurchSecretariat();
  const [view, setView] = useState<"mes" | "semana" | "dia">("mes");
  const [refDate, setRefDate] = useState(() => new Date());
  const [typeFilter, setTypeFilter] = useState("TODOS");
  const [editing, setEditing] = useState<(Omit<ExtendedPastoralEvent, "id"> & { id?: string }) | null>(null);

  const events = useMemo(
    () =>
      (store.events as ExtendedPastoralEvent[]).filter(
        (e) => typeFilter === "TODOS" || (e.agendaType || "Geral") === typeFilter
      ),
    [store.events, typeFilter]
  );

  const eventsByDay = useMemo(() => {
    const map = new Map<string, ExtendedPastoralEvent[]>();
    events.forEach((e) => {
      const arr = map.get(e.date) ?? [];
      arr.push(e);
      map.set(e.date, arr);
    });
    map.forEach((arr) => arr.sort((a, b) => (a.time || "").localeCompare(b.time || "")));
    return map;
  }, [events]);

  const visibleDays = useMemo(() => {
    if (view === "dia") return [new Date(refDate)];
    if (view === "semana") {
      const start = new Date(refDate);
      start.setDate(start.getDate() - start.getDay());
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return d;
      });
    }
    const first = new Date(refDate.getFullYear(), refDate.getMonth(), 1);
    const start = new Date(first);
    start.setDate(1 - first.getDay());
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [view, refDate]);

  const shift = (dir: number) => {
    const d = new Date(refDate);
    if (view === "mes") d.setMonth(d.getMonth() + dir);
    else if (view === "semana") d.setDate(d.getDate() + 7 * dir);
    else d.setDate(d.getDate() + dir);
    setRefDate(d);
  };

  const headerLabel =
    view === "mes"
      ? `${MONTHS_PT[refDate.getMonth()]} de ${refDate.getFullYear()}`
      : view === "semana"
      ? `Semana de ${formatIsoDateBr(toIso(visibleDays[0]))} a ${formatIsoDateBr(toIso(visibleDays[6]))}`
      : formatIsoDateBr(toIso(refDate));

  const handlePrint = () => {
    const from = toIso(visibleDays[0]);
    const to = toIso(visibleDays[visibleDays.length - 1]);
    const rows = events
      .filter((e) => e.date >= from && e.date <= to)
      .sort((a, b) => `${a.date}${a.time || ""}`.localeCompare(`${b.date}${b.time || ""}`))
      .map(
        (e) =>
          `<tr><td>${escapeHtmlSec(formatIsoDateBr(e.date))}</td><td>${escapeHtmlSec(e.time || "-")}</td><td>${escapeHtmlSec(
            e.agendaType || "Geral"
          )}</td><td>${escapeHtmlSec(e.title)}</td><td>${escapeHtmlSec(e.location || e.congregation || "-")}</td></tr>`
      )
      .join("");
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"/><title>Agenda</title>
<style>body{font-family:Arial,sans-serif;padding:24px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #cbd5e1;padding:6px;text-align:left}th{background:#1e2d3d;color:#fff}</style>
</head><body><h2>${escapeHtmlSec(clientName)} — Agenda</h2><p>${escapeHtmlSec(headerLabel)}</p>
<table><thead><tr><th>Data</th><th>Hora</th><th>Tipo</th><th>Compromisso</th><th>Local</th></tr></thead><tbody>${
      rows || '<tr><td colspan="5">Sem compromissos no período.</td></tr>'
    }</tbody></table><script>window.print()</script></body></html>`;
    const w = window.open("", "_blank");
    if (w) {
      w.document.write(html);
      w.document.close();
    }
  };

  const todayIso = toIso(new Date());

  return (
    <div className="space-y-3">
      <div className="bg-card border border-border rounded-lg p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button size="sm" variant="outline" onClick={() => shift(-1)}>
            <ChevronLeft className="h-4 w-4" /> Anterior
          </Button>
          <Button size="sm" variant="outline" onClick={() => setRefDate(new Date())}>
            Hoje
          </Button>
          <Button size="sm" variant="outline" onClick={() => shift(1)}>
            Próximo <ChevronRight className="h-4 w-4" />
          </Button>
          <span className="ml-3 text-sm font-semibold">{headerLabel}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              ["mes", "Mês"],
              ["semana", "Semana"],
              ["dia", "Dia"],
            ] as const
          ).map(([id, label]) => (
            <Button key={id} size="sm" variant={view === id ? "default" : "outline"} onClick={() => setView(id)}>
              {label}
            </Button>
          ))}
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-44 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="TODOS">Filtros: Todos os tipos</SelectItem>
              {store.auxCatalogs.tiposAgenda.map((t) => (
                <SelectItem key={t.id} value={t.name}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" onClick={handlePrint}>
            <Printer className="h-4 w-4 mr-1" /> Imprimir
          </Button>
          <Button
            size="sm"
            disabled={!canWrite}
            onClick={() =>
              setEditing({
                date: toIso(refDate),
                time: "19:00",
                title: "",
                location: congregationOptions[0] || "",
                agendaType: store.auxCatalogs.tiposAgenda[0]?.name || "Geral",
                congregation: congregationOptions[0] || "",
                notes: "",
              })
            }
          >
            <Plus className="h-4 w-4 mr-1" /> Novo
          </Button>
        </div>
      </div>

      {editing && (
        <div className="bg-card border border-primary/40 rounded-lg p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-2 space-y-1">
            <Label className="text-xs">Data</Label>
            <Input type="date" value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })} />
          </div>
          <div className="md:col-span-2 space-y-1">
            <Label className="text-xs">Hora</Label>
            <Input type="time" value={editing.time || ""} onChange={(e) => setEditing({ ...editing, time: e.target.value })} />
          </div>
          <div className="md:col-span-3 space-y-1">
            <Label className="text-xs">Tipo</Label>
            <EditableAuxSelect
              catalogKey="tiposAgenda"
              value={editing.agendaType || ""}
              onChange={(v) => setEditing({ ...editing, agendaType: v })}
            />
          </div>
          <div className="md:col-span-5 space-y-1">
            <Label className="text-xs">Compromisso *</Label>
            <Input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
          </div>
          <div className="md:col-span-4 space-y-1">
            <Label className="text-xs">Local / Igreja</Label>
            <Input value={editing.location} onChange={(e) => setEditing({ ...editing, location: e.target.value })} />
          </div>
          <div className="md:col-span-8 space-y-1">
            <Label className="text-xs">Observações</Label>
            <Input value={editing.notes || ""} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} />
          </div>
          <div className="md:col-span-12 flex justify-end gap-2">
            {editing.id && canWrite && (
              <Button
                size="sm"
                variant="ghost"
                className="text-destructive mr-auto"
                onClick={async () => {
                  if (!editing.id) return;
                  if (!window.confirm("Excluir este compromisso da agenda? Esta ação não pode ser desfeita.")) return;
                  if (await deletePastoralEvent(editing.id)) setEditing(null);
                }}
              >
                <Trash2 className="h-4 w-4 mr-1" /> Excluir
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
            <Button
              size="sm"
              disabled={!editing.title.trim()}
              onClick={async () => {
                if (await savePastoralEvent(editing)) setEditing(null);
              }}
            >
              Salvar
            </Button>
          </div>
        </div>
      )}

      <div className="bg-card border border-border rounded-lg overflow-hidden">
        {view !== "dia" && (
          <div className="grid grid-cols-7 bg-[#1e2d3d] text-white text-xs font-semibold">
            {WEEK_SHORT.map((w) => (
              <div key={w} className="px-2 py-1.5 text-center">
                {w}
              </div>
            ))}
          </div>
        )}
        <div className={view === "dia" ? "p-3" : "grid grid-cols-7"}>
          {visibleDays.map((d) => {
            const iso = toIso(d);
            const dayEvents = eventsByDay.get(iso) ?? [];
            const outside = view === "mes" && d.getMonth() !== refDate.getMonth();
            return (
              <div
                key={iso}
                className={`border-t border-l border-border p-1.5 ${view === "mes" ? "min-h-[92px]" : "min-h-[220px]"} ${
                  outside ? "bg-muted/30 text-muted-foreground" : ""
                } ${iso === todayIso ? "ring-1 ring-primary ring-inset" : ""}`}
              >
                <div className="text-[11px] font-semibold mb-1">{d.getDate()}</div>
                <div className="space-y-1">
                  {dayEvents.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => setEditing({ ...e })}
                      className="w-full text-left text-[10px] leading-tight rounded bg-primary/10 border border-primary/30 px-1.5 py-1 hover:bg-primary/20"
                    >
                      <span className="font-mono">{e.time || ""}</span> {e.title}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
