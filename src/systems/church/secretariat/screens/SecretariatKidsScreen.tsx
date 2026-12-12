import { useCallback, useEffect, useMemo, useState } from "react";
import { Baby, Loader2, Plus, Save } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import type { Tables } from "@/integrations/supabase/types";
import { useChurchSecretariat } from "../useChurchSecretariatStore";
import { useSecretariatAccess } from "../useSecretariatAccess";
import { ageInBrasilia, canOpenKids, validateChild } from "../secretariatIntakeRules";
import { findMembers } from "../memberSearch";
type Child = Tables<"church_secretariat_children">;
const EMPTY = { name: "", birthDate: "", congregation: "", guardianId: "", relationship: "", guardianPhone: "", notes: "" };

export function SecretariatKidsTab() {
  const { contractId, store, congregationOptions } = useChurchSecretariat();
  const { access, loading: accessLoading } = useSecretariatAccess(contractId);
  const { toast } = useToast();
  const [children, setChildren] = useState<Child[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [id, setId] = useState<string | null>(null);
  const [draft, setDraft] = useState(EMPTY);
  const [query, setQuery] = useState("");
  const [congregation, setCongregation] = useState("todas");
  const [guardianQuery, setGuardianQuery] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    const all: Child[] = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error: err } = await supabase.from("church_secretariat_children").select("*").eq("contract_id", contractId).order("id").range(offset, offset + 499);
      if (err) { setError(err.message); setLoading(false); return; }
      all.push(...data ?? []); if ((data?.length ?? 0) < 500) break;
    }
    setChildren(all); setLoading(false);
  }, [contractId]);
  useEffect(() => { if (!accessLoading && canOpenKids(access)) void load(); }, [accessLoading, access, load]);
  useEffect(() => {
    if (!canOpenKids(access)) return;
    const c = supabase.channel(`secretariat-kids-${crypto.randomUUID()}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "church_secretariat_children", filter: `contract_id=eq.${contractId}` }, () => void load()).on("postgres_changes", { event: "UPDATE", schema: "public", table: "church_secretariat_children", filter: `contract_id=eq.${contractId}` }, () => void load()).subscribe();
    return () => { void supabase.removeChannel(c); };
  }, [access, contractId, load]);
  const guardians = useMemo(() => {
    const results = guardianQuery.trim() ? findMembers(store.members, guardianQuery).slice(0, 30) : [];
    const selected = store.members.find(m => m.id === draft.guardianId);
    return selected && !results.some(m => m.id === selected.id) ? [selected, ...results] : results;
  }, [store.members, guardianQuery, draft.guardianId]);
  const filtered = useMemo(() => children.filter(c => (congregation === "todas" || c.congregation === congregation) && c.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(query.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase())), [children, query, congregation]);
  async function save() {
    const problem = validateChild(draft); if (problem) { toast({ title: problem, variant: "destructive" }); return; }
    setBusy(true);
    const payload = { contract_id: contractId, name: draft.name.trim(), birth_date: draft.birthDate, congregation: draft.congregation, guardian_member_id: draft.guardianId, relationship: draft.relationship.trim(), guardian_phone: draft.guardianPhone, notes: draft.notes };
    const result = id ? await supabase.from("church_secretariat_children").update(payload).eq("id", id).eq("contract_id", contractId).select("id").single() : await supabase.from("church_secretariat_children").insert(payload).select("id").single();
    setBusy(false);
    if (result.error) { toast({ title: "Cadastro não gravado", description: result.error.message, variant: "destructive" }); return; }
    toast({ title: "Criança registrada na Área Kids" }); setOpen(false); await load();
  }
  if (accessLoading) return <p className="text-muted-foreground">Carregando acesso…</p>;
  if (!canOpenKids(access)) return <p className="text-destructive">A Área Kids é exclusiva da Igreja Sede.</p>;
  return <section className="space-y-4"><header className="flex flex-wrap justify-between gap-3"><div><h2 className="text-lg font-semibold flex gap-2 items-center"><Baby className="h-5 w-5" />Área Kids</h2><p className="text-sm text-muted-foreground">{children.length} crianças cadastradas · Igreja Sede</p></div>{access.canWrite && <Button onClick={() => { setId(null); setDraft(EMPTY); setGuardianQuery(""); setOpen(true); }}><Plus className="h-4 w-4 mr-2" />Cadastrar criança</Button>}</header>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl"><Input aria-label="Buscar criança" placeholder="Nome da criança" value={query} onChange={e => setQuery(e.target.value)} /><Select value={congregation} onValueChange={setCongregation}><SelectTrigger aria-label="Filtrar crianças por congregação"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="todas">Todas as congregações</SelectItem>{congregationOptions.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></div>
    <div className="flex flex-wrap gap-x-6 gap-y-2 border-y border-border py-3 text-sm">{[[0, 5, "0–5 anos"], [6, 11, "6–11 anos"], [12, 17, "12–17 anos"]].map(([min, max, label]) => <span key={String(label)}>{label}: <strong>{filtered.filter(c => { const age = ageInBrasilia(c.birth_date); return age !== null && age >= Number(min) && age <= Number(max); }).length}</strong></span>)}</div>
    {error ? <div role="alert" className="text-destructive"><p>Não foi possível carregar as crianças: {error}</p><Button variant="outline" onClick={() => void load()}>Tentar novamente</Button></div> : loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left border-b border-border text-muted-foreground"><th className="py-2">Criança</th><th>Idade</th><th>Congregação</th><th>Responsável</th><th>Contato</th></tr></thead><tbody>{filtered.map(c => <tr key={c.id} className="border-b border-border"><td className="py-3"><Button variant="link" className="h-auto p-0 whitespace-normal text-left" onClick={() => { setId(c.id); setDraft({ name: c.name, birthDate: c.birth_date, congregation: c.congregation, guardianId: c.guardian_member_id, relationship: c.relationship, guardianPhone: c.guardian_phone ?? "", notes: c.notes ?? "" }); setGuardianQuery(""); setOpen(true); }}>{c.name}</Button></td><td>{ageInBrasilia(c.birth_date) ?? "—"}</td><td className="px-2">{c.congregation}</td><td className="px-2">{store.members.find(m => m.id === c.guardian_member_id)?.name ?? "Responsável não localizado"} · {c.relationship}</td><td>{c.guardian_phone || "—"}</td></tr>)}</tbody></table>{filtered.length === 0 && <p className="py-8 text-muted-foreground text-center">Nenhuma criança encontrada.</p>}</div>}
    <Dialog open={open} onOpenChange={v => { if (!busy) setOpen(v); }}><DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>{id ? "Ficha da criança" : "Cadastrar criança"}</DialogTitle></DialogHeader><fieldset disabled={!access.canWrite || busy} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div className="space-y-1 sm:col-span-2"><Label htmlFor="kids-name">Nome completo</Label><Input id="kids-name" value={draft.name} onChange={e => setDraft(d => ({ ...d, name: e.target.value }))} /></div><div className="space-y-1"><Label htmlFor="kids-birth">Nascimento</Label><Input id="kids-birth" type="date" value={draft.birthDate} onChange={e => setDraft(d => ({ ...d, birthDate: e.target.value }))} /></div><div className="space-y-1"><Label>Congregação</Label><Select value={draft.congregation} onValueChange={v => setDraft(d => ({ ...d, congregation: v }))}><SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger><SelectContent>{congregationOptions.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-2 sm:col-span-2"><Label htmlFor="kids-guardian-query">Responsável — nome ou matrícula</Label><Input id="kids-guardian-query" value={guardianQuery} onChange={e => setGuardianQuery(e.target.value)} /><Select value={draft.guardianId} onValueChange={v => { const m = store.members.find(p => p.id === v); setDraft(d => ({ ...d, guardianId: v, guardianPhone: m?.phone ?? "" })); }}><SelectTrigger aria-label="Selecionar responsável"><SelectValue placeholder="Selecione o cadastro do responsável" /></SelectTrigger><SelectContent>{guardians.map(m => <SelectItem key={m.id} value={m.id}>#{m.matricula} · {m.name}</SelectItem>)}{guardians.length === 0 && <SelectItem value="sem_resultado" disabled>Nenhum responsável encontrado</SelectItem>}</SelectContent></Select></div><div className="space-y-1"><Label htmlFor="kids-relationship">Parentesco</Label><Input id="kids-relationship" value={draft.relationship} onChange={e => setDraft(d => ({ ...d, relationship: e.target.value }))} /></div><div className="space-y-1"><Label htmlFor="kids-phone">Telefone do responsável</Label><Input id="kids-phone" value={draft.guardianPhone} onChange={e => setDraft(d => ({ ...d, guardianPhone: e.target.value }))} /></div><div className="space-y-1 sm:col-span-2"><Label htmlFor="kids-notes">Observações</Label><Textarea id="kids-notes" value={draft.notes} onChange={e => setDraft(d => ({ ...d, notes: e.target.value }))} /></div>
    </fieldset>{access.canWrite && <Button disabled={busy} onClick={() => void save()}>{busy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}Salvar cadastro</Button>}</DialogContent></Dialog>
  </section>;
}