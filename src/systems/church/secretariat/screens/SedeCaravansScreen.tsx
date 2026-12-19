import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, Copy, FileText, Loader2, Receipt, Users, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { resolvePublicAppOrigin } from "@/platform/contractLinks";
import { useChurchSecretariat } from "../useChurchSecretariatStore";
import { MemberPicker, SedeCrud, SedeGate } from "../sede/SedeCrud";
import { printSedeHtml, sedeFileUrl, useSedeRecords, type SedeRecord } from "../sede/useSedeRecords";
import { brl, fmtDate, isMinorOnTrip, seatsLeft, todayBrasilia, toNumber, travelAuthorizationHtml } from "../sede/sedeRules";

type Registration = Tables<"church_caravan_registrations">;
const STATUS: Record<string, string> = { pendente: "Aguardando conferência", confirmada: "Confirmada", recusada: "Recusada", cancelada: "Cancelada" };
export const caravanLink = (token: string) => `${resolvePublicAppOrigin()}/caravana/${token}`;

export function CaravansTab() { return <SedeGate>{(w) => <CaravansInner canWrite={w} />}</SedeGate>; }
function CaravansInner({ canWrite }: { canWrite: boolean }) {
  const { contractId, clientName } = useChurchSecretariat();
  const store = useSedeRecords(contractId, "caravanas");
  const { toast } = useToast();
  const [openId, setOpenId] = useState<string | null>(null);
  const caravan = store.records.find((r) => r.id === openId);
  async function copy(r: SedeRecord) {
    try { await navigator.clipboard.writeText(caravanLink(r.data.publicToken)); toast({ title: "Link de inscrição copiado" }); }
    catch { toast({ title: "Copie o link", description: caravanLink(r.data.publicToken) }); }
  }
  if (caravan) return <div className="space-y-4"><Button variant="ghost" size="sm" onClick={() => setOpenId(null)}><ArrowLeft className="h-4 w-4 mr-2" />Todas as caravanas</Button>
    <CaravanRegistrations caravan={caravan} canWrite={canWrite} church={clientName} onCopy={() => void copy(caravan)} /></div>;
  return <SedeCrud store={store} kind="caravana" title="Caravanas" description="Cada caravana tem um link próprio: a pessoa se inscreve com a matrícula, paga por PIX e envia o comprovante. A vaga só é ocupada quando a Sede confirma o pagamento; quem excede as vagas livres entra em lista de espera sem pagar." itemName="Caravana" canWrite={canWrite}
    defaults={() => ({ publicToken: crypto.randomUUID().replace(/-/g, ""), open: true, pixName: clientName })}
    validate={(d) => (d.returnDate && d.returnDate < d.departure ? "O retorno não pode ser antes da saída." : toNumber(d.price) > 0 && !String(d.pixKey ?? "").trim() ? "Informe a chave PIX para cobrar a inscrição." : null)}
    fields={[{ key: "title", label: "Nome da caravana", required: true, wide: true }, { key: "destination", label: "Destino", required: true }, { key: "seats", label: "Vagas", type: "number", hint: "0 = sem limite" },
      { key: "departure", label: "Saída", type: "date", required: true }, { key: "returnDate", label: "Retorno", type: "date" }, { key: "price", label: "Valor por pessoa (R$)", type: "money" }, { key: "pixKey", label: "Chave PIX da igreja" },
      { key: "pixName", label: "Nome do recebedor do PIX" }, { key: "pixCity", label: "Cidade do recebedor" }, { key: "notes", label: "Informações para quem vai se inscrever", type: "textarea", rows: 3 }, { key: "open", label: "Inscrições abertas", type: "check" }]}
    columns={[{ key: "title", label: "Caravana" }, { key: "destination", label: "Destino" }, { key: "departure", label: "Saída", render: (d) => fmtDate(d.departure) }, { key: "price", label: "Valor", value: (d) => toNumber(d.price), render: (d) => brl(d.price) }, { key: "seats", label: "Vagas", value: (d) => toNumber(d.seats) || "Sem limite" }, { key: "open", label: "Inscrições", value: (d) => (d.open === false ? "Fechadas" : "Abertas") }]}
    rowActions={(r) => <><Button variant="ghost" size="icon" aria-label="Copiar link de inscrição" onClick={() => void copy(r)}><Copy className="h-4 w-4" /></Button><Button variant="outline" size="sm" className="mr-1" onClick={() => setOpenId(r.id)}><Users className="h-4 w-4 mr-2" />Inscrições</Button></>} />;
}

function CaravanRegistrations({ caravan, canWrite, church, onCopy }: { caravan: SedeRecord; canWrite: boolean; church: string; onCopy: () => void }) {
  const { contractId, store } = useChurchSecretariat();
  const { toast } = useToast();
  const [rows, setRows] = useState<Registration[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  // Escolher a pessoa só a deixa selecionada; a inscrição exige o botão, porque a matrícula é localizada enquanto se digita.
  const [selected, setSelected] = useState<(typeof store.members)[number] | null>(null);
  const [adding, setAdding] = useState(false);
  const d = caravan.data;
  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from("church_caravan_registrations").select("*").eq("caravan_id", caravan.id).order("created_at").limit(1000);
    setLoading(false); if (err) { setError(err.message); return; }
    setError(null); setRows(data ?? []);
  }, [caravan.id]);
  useEffect(() => {
    void load();
    const ch = supabase.channel(`caravan-regs-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "church_caravan_registrations", filter: `caravan_id=eq.${caravan.id}` }, () => void load())
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "church_caravan_registrations", filter: `caravan_id=eq.${caravan.id}` }, () => void load()).subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [caravan.id, load]);
  const left = seatsLeft(d.seats, rows.map((r) => r.status));
  const confirmed = useMemo(() => rows.filter((r) => r.status === "confirmada").length, [rows]);
  async function setStatus(r: Registration, status: string) {
    if (status !== "confirmada" && !window.confirm(`${status === "recusada" ? "Recusar" : "Cancelar"} a inscrição de ${r.name}?`)) return;
    const { data: user } = await supabase.auth.getUser();
    const { error: err } = await supabase.from("church_caravan_registrations").update({ status, reviewed_by: user.user?.id ?? null }).eq("id", r.id).eq("contract_id", contractId);
    if (err) toast({ title: "Inscrição não alterada", description: err.message, variant: "destructive" }); else await load();
  }
  async function addManual(m: (typeof store.members)[number]) {
    if (!m.matricula) { toast({ title: "Esta pessoa não tem matrícula.", variant: "destructive" }); return; }
    const { error: err } = await supabase.from("church_caravan_registrations").insert({ contract_id: contractId, caravan_id: caravan.id, member_id: m.id, matricula: m.matricula, name: m.name, congregation: m.congregation, birth_date: m.birthDate || null, phone: m.phone, is_minor: !!m.birthDate && isMinorOnTrip(m.birthDate, d.departure || todayBrasilia()), notes: "Inscrição feita pela Secretaria" });
    setQuery(""); setSelected(null);
    if (err) toast({ title: "Inscrição não feita", description: err.code === "23505" ? "Esta matrícula já está inscrita nesta caravana." : err.message, variant: "destructive" }); else { toast({ title: `${m.name} inscrito(a)` }); await load(); }
  }
  async function openReceipt(path: string) {
    const win = window.open("", "_blank"); const url = await sedeFileUrl(path);
    if (win && url) win.location.href = url; else { win?.close(); toast({ title: "Não foi possível abrir o comprovante", variant: "destructive" }); }
  }
  const term = (r: Registration) => printSedeHtml(travelAuthorizationHtml({ church, caravan: d.title, destination: d.destination, departure: d.departure, returnDate: d.returnDate, child: r.name, childBirth: r.birth_date ?? "", matricula: r.matricula, guardian: (r.guardian ?? {}) as Record<string, string> }));
  return <section className="space-y-4">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-semibold">{d.title}</h2><p className="text-sm text-muted-foreground">{d.destination} · saída {fmtDate(d.departure)}{d.returnDate ? ` · retorno ${fmtDate(d.returnDate)}` : ""} · {brl(d.price)} por pessoa</p></div>
      <Button variant="outline" onClick={onCopy}><Copy className="h-4 w-4 mr-2" />Copiar link de inscrição</Button></header>
    <div className="flex flex-wrap gap-x-6 gap-y-1 border-y border-border py-2 text-sm"><span>Confirmadas: <strong>{confirmed}</strong></span><span>Aguardando conferência do PIX: <strong>{rows.filter((r) => r.status === "pendente").length}</strong></span><span>Vagas livres: <strong>{left === null ? "sem limite" : left}</strong></span><span>Menores: <strong>{rows.filter((r) => r.is_minor && (r.status === "pendente" || r.status === "confirmada")).length}</strong></span><span>Arrecadado (confirmadas): <strong>{brl(confirmed * toNumber(d.price))}</strong></span></div>
    {canWrite && <div className="max-w-md space-y-1"><Label htmlFor="caravan-manual">Inscrever pela Secretaria</Label><MemberPicker id="caravan-manual" value={query} onText={(t) => { setQuery(t); setSelected(null); }} onPick={(m) => { setSelected(m); setQuery(m.matricula ? String(m.matricula) : m.name); }} /><Button type="button" disabled={!selected || adding} onClick={() => { if (!selected) return; setAdding(true); void addManual(selected).finally(() => setAdding(false)); }}>{selected ? `Inscrever ${selected.name}` : "Inscrever"}</Button><p className="text-xs text-muted-foreground">Digite a matrícula completa, confira a pessoa e só então inscreva.</p></div>}
    {error ? <div role="alert" className="text-destructive space-y-2"><p>Não foi possível carregar as inscrições: {error}</p><Button variant="outline" onClick={() => void load()}>Tentar novamente</Button></div> : loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <div className="overflow-x-auto"><table className="w-full text-sm">
      <thead><tr className="text-left border-b border-border text-muted-foreground"><th className="py-2 pr-3 font-medium">Matrícula</th><th className="pr-3 font-medium">Pessoa</th><th className="pr-3 font-medium">Congregação</th><th className="pr-3 font-medium">Telefone</th><th className="pr-3 font-medium">Responsável</th><th className="pr-3 font-medium">Situação</th><th className="text-right font-medium">Ações</th></tr></thead>
      <tbody>{rows.map((r) => { const g = (r.guardian ?? {}) as Record<string, string>; return <tr key={r.id} className="border-b border-border">
        <td className="py-2 pr-3">#{r.matricula}</td><td className="pr-3">{r.name}{r.is_minor && <span className="ml-2 text-xs text-destructive font-medium">menor</span>}</td><td className="pr-3">{r.congregation || "—"}</td><td className="pr-3">{r.phone || "—"}</td>
        <td className="pr-3">{r.is_minor ? (g.name ? `${g.name} (${g.relationship || "responsável"})` : <strong className="text-destructive">Sem autorização</strong>) : "—"}</td><td className="pr-3">{r.status === "pendente" && String(r.notes ?? "").startsWith("Lista de espera") ? "Lista de espera (sem pagamento)" : STATUS[r.status] ?? r.status}</td>
        <td className="text-right whitespace-nowrap">
          {r.receipt_path && <Button variant="ghost" size="icon" aria-label="Ver comprovante PIX" onClick={() => void openReceipt(r.receipt_path as string)}><Receipt className="h-4 w-4" /></Button>}
          {r.is_minor && <Button variant="ghost" size="icon" aria-label="Imprimir autorização do responsável" onClick={() => term(r)}><FileText className="h-4 w-4" /></Button>}
          {canWrite && r.status !== "confirmada" && <Button variant="ghost" size="icon" aria-label="Confirmar inscrição" onClick={() => void setStatus(r, "confirmada")}><Check className="h-4 w-4" /></Button>}
          {canWrite && (r.status === "pendente" || r.status === "confirmada") && <Button variant="ghost" size="icon" aria-label={r.status === "pendente" ? "Recusar inscrição" : "Cancelar inscrição"} onClick={() => void setStatus(r, r.status === "pendente" ? "recusada" : "cancelada")}><X className="h-4 w-4" /></Button>}
        </td></tr>; })}</tbody></table>{rows.length === 0 && <p className="py-8 text-center text-muted-foreground">Nenhuma inscrição ainda. Envie o link de inscrição para as pessoas.</p>}</div>}
  </section>;
}
