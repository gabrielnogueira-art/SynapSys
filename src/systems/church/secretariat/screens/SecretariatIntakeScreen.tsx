import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, FilePenLine, Loader2, Plus, RefreshCw, Search, Send, Upload, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useChurchSecretariat } from "../useChurchSecretariatStore";
import { useSecretariatAccess } from "../useSecretariatAccess";
import { canResubmitProposal, canReviewProposals, type SecretariatAccess } from "../secretariatIntakeRules";
import { findMembers } from "../memberSearch";
import { MemberPhoto, MEMBER_PHOTO_BUCKET } from "../MemberPhoto";
import type { FullSecretariatMember } from "../secretariatTypes";
import type { Tables, Json } from "@/integrations/supabase/types";

type Proposal = Tables<"church_secretariat_submissions">;
type Draft = Record<string, string>;
const EMPTY: Draft = { submissionType: "inclusao", name: "", matricula: "", congregation: "", phone: "", cpf: "", email: "", birthDate: "", gender: "", role: "", address: "", neighborhood: "", city: "", state: "", profession: "", maritalStatus: "", notes: "", status: "Ativo" };
const STATUS: Record<string, string> = { pendente: "Em análise", correcao: "Correção solicitada", aprovado: "Homologado", rejeitado: "Rejeitado" };
const fields = [ ["name", "Nome completo"], ["cpf", "CPF"], ["birthDate", "Nascimento", "date"], ["phone", "Telefone"], ["email", "E-mail", "email"], ["role", "Cargo"], ["address", "Endereço"], ["neighborhood", "Bairro"], ["city", "Cidade"], ["state", "UF"], ["profession", "Profissão"], ["maritalStatus", "Estado civil"] ];

function dataDraft(data: Json): Draft {
  if (!data || typeof data !== "object" || Array.isArray(data)) return { ...EMPTY };
  return { ...EMPTY, ...Object.fromEntries(Object.entries(data).filter(([, v]) => typeof v === "string" || typeof v === "number").map(([k, v]) => [k, String(v)])) };
}

export function SecretariatIntakeTab() {
  const { contractId, congregationOptions, store, reload } = useChurchSecretariat();
  const { access, loading, error } = useSecretariatAccess(contractId);
  if (loading) return <p className="p-4 text-sm text-muted-foreground">Carregando acesso…</p>;
  if (error || access.scope !== "sede") return <p className="text-destructive">Não foi possível autorizar o acesso à triagem da Sede.</p>;
  return <SecretariatIntakeScreen contractId={contractId} access={access} congregations={congregationOptions} members={store.members} onApproved={reload} />;
}

export function SecretariatIntakeScreen({ contractId, access, congregations = [], members = [], onApproved }: { contractId: string; access: SecretariatAccess; congregations?: string[]; members?: FullSecretariatMember[]; onApproved?: () => Promise<void> }) {
  const { toast } = useToast();
  const [rows, setRows] = useState<Proposal[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState("pendente");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uid, setUid] = useState("");
  const [editing, setEditing] = useState<Proposal | null>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>({ ...EMPTY });
  const [photoPath, setPhotoPath] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [feedback, setFeedback] = useState("");
  const [linkId, setLinkId] = useState("novo");
  const [matchQuery, setMatchQuery] = useState("");
  const [localQuery, setLocalQuery] = useState("");
  const [localMembers, setLocalMembers] = useState<Array<{ id: string; matricula: number; name: string; role: string; phone: string }>>([]);
  const isSede = access.scope === "sede";
  const canReview = canReviewProposals(access);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    let query = supabase.from("church_secretariat_submissions").select("*", { count: "exact" }).eq("contract_id", contractId).order("created_at", { ascending: false }).range(page * 50, page * 50 + 49);
    if (status !== "todos") query = query.eq("status", status);
    const { data, count: total, error: err } = await query;
    setLoading(false);
    if (err) { setError(err.message); return; }
    setRows(data ?? []); setCount(total ?? 0);
  }, [contractId, page, status]);

  const loadMembers = useCallback(async () => {
    if (access.scope !== "congregacao") return;
    const { data, error: err } = await supabase.rpc("secretariat_congregation_members", { _contract_id: contractId, _query: localQuery.trim() });
    if (err) { toast({ title: "Não foi possível consultar os membros", description: err.message, variant: "destructive" }); return; }
    setLocalMembers(Array.isArray(data) ? data as unknown as typeof localMembers : []);
  }, [access.scope, contractId, localQuery, toast]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { void supabase.auth.getUser().then(({ data }) => setUid(data.user?.id ?? "")); }, []);
  useEffect(() => {
    if (access.scope === "congregacao") void loadMembers();
    // A busca é aplicada por Enter ou pelo botão, sem pedidos a cada tecla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contractId, access.scope]);
  useEffect(() => {
    const channel = supabase.channel(`secretariat-intake-${crypto.randomUUID()}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "church_secretariat_submissions", filter: `contract_id=eq.${contractId}` }, () => void load()).on("postgres_changes", { event: "UPDATE", schema: "public", table: "church_secretariat_submissions", filter: `contract_id=eq.${contractId}` }, () => void load()).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [contractId, load]);

  const candidates = useMemo(() => {
    const own = members.filter(m => m.congregation === editing?.congregation);
    const q = matchQuery.trim() || draft.matricula || draft.cpf || draft.name;
    const found = findMembers(own, q).slice(0, 30);
    const selected = own.find(m => m.id === linkId);
    return selected && !found.some(m => m.id === selected.id) ? [selected, ...found] : found;
  }, [members, editing?.congregation, matchQuery, draft.matricula, draft.cpf, draft.name, linkId]);

  function start(row?: Proposal) {
    setEditing(row ?? null); setDraft(row ? { ...dataDraft(row.data), submissionType: row.submission_type, congregation: row.congregation } : { ...EMPTY, congregation: access.congregation ?? "" });
    setPhotoPath(row?.photo_path ?? null); setFile(null); setFeedback(""); setLinkId("novo"); setMatchQuery(""); setOpen(true);
  }

  async function send() {
    if (!draft.name.trim() || !(access.congregation || draft.congregation)) { toast({ title: "Informe nome e congregação", variant: "destructive" }); return; }
    setBusy(true);
    try {
      let path = photoPath;
      if (file) {
        if (!uid) throw new Error("Sua sessão expirou. Entre novamente.");
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) throw new Error("Envie JPG, PNG ou WebP de até 2 MB.");
        path = `${contractId}/proposals/${uid}/${crypto.randomUUID()}.${file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg"}`;
        const { error: uploadError } = await supabase.storage.from(MEMBER_PHOTO_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
        if (uploadError) throw uploadError;
        setPhotoPath(path); setFile(null);
      }
      const { error: err } = await supabase.rpc("submit_secretariat_proposal", { _contract_id: contractId, _data: draft, _photo_path: path, _id: editing?.id ?? null });
      if (err) throw err;
      toast({ title: editing ? "Correção reenviada à Sede" : "Pré-cadastro enviado à Sede" });
      setOpen(false); setStatus("pendente"); setPage(0); await load();
    } catch (err) { toast({ title: "Não foi possível enviar", description: err instanceof Error ? err.message : String((err as { message?: string }).message ?? err), variant: "destructive" }); }
    finally { setBusy(false); }
  }

  async function review(action: "aprovar" | "correcao" | "rejeitado") {
    if (!editing || !canReview) return;
    if (action !== "aprovar" && !feedback.trim()) { toast({ title: "Informe o motivo da decisão", variant: "destructive" }); return; }
    if (action === "aprovar" && !window.confirm(linkId === "novo" ? "Homologar esta ficha e gerar uma nova matrícula?" : "Homologar e atualizar a pessoa vinculada?")) return;
    if (action === "rejeitado" && !window.confirm("Rejeitar este pré-cadastro?")) return;
    setBusy(true);
    const { error: err } = await supabase.rpc("review_secretariat_proposal", { _id: editing.id, _action: action, _feedback: feedback.trim() || null, _member_id: linkId === "novo" ? null : linkId, _data: draft });
    setBusy(false);
    if (err) { toast({ title: "Decisão não gravada", description: err.message, variant: "destructive" }); return; }
    toast({ title: action === "aprovar" ? "Ficha homologada na base oficial" : action === "correcao" ? "Correção solicitada à congregação" : "Pré-cadastro rejeitado" });
    setOpen(false); await load(); if (action === "aprovar") await onApproved?.();
  }

  const editable = !editing || (isSede && editing.status === "pendente" && canReview) || (access.canWrite && canResubmitProposal(editing.status, editing.submitted_by === uid));
  return <section className="space-y-5">
    <header className="flex flex-wrap justify-between items-end gap-3">
      <div><h2 className="text-lg font-semibold">{isSede ? "Triagem de pré-cadastros" : "Secretaria da congregação"}</h2><p className="text-sm text-muted-foreground">{isSede ? "Igreja Sede" : access.congregation}</p></div>
      {access.canWrite && <Button onClick={() => start()}><Plus className="mr-2 h-4 w-4" />Novo pré-cadastro</Button>}
    </header>
    <div className="flex flex-wrap gap-3 items-center border-y border-border py-3">
      <Select value={status} onValueChange={v => { setStatus(v); setPage(0); }}><SelectTrigger className="w-56" aria-label="Situação dos pré-cadastros"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(STATUS).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}<SelectItem value="todos">Todas as situações</SelectItem></SelectContent></Select>
      <span className="text-sm text-muted-foreground">{count} pré-cadastro(s)</span><Button variant="ghost" size="icon" aria-label="Atualizar pré-cadastros" onClick={() => void load()}><RefreshCw className="h-4 w-4" /></Button>
    </div>
    {error ? <div role="alert" className="text-destructive space-y-2"><p>Não foi possível carregar os pré-cadastros: {error}</p><Button variant="outline" onClick={() => void load()}>Tentar novamente</Button></div> : loading ? <div className="flex gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Carregando…</div> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-muted-foreground"><th className="py-2">Pessoa</th><th>Congregação</th><th>Tipo</th><th>Situação</th><th>Enviado em</th></tr></thead><tbody>{rows.map(row => <tr key={row.id} className="border-b border-border"><td className="py-2"><div className="flex items-center gap-2"><MemberPhoto path={row.photo_path} name={dataDraft(row.data).name} /><Button variant="link" className="h-auto p-0 text-left whitespace-normal" onClick={() => start(row)}>{dataDraft(row.data).name}</Button></div></td><td className="px-2">{row.congregation}</td><td>{row.submission_type === "alteracao" ? "Alteração" : "Inclusão"}</td><td className="px-2"><Badge variant={row.status === "pendente" ? "outline" : "secondary"}>{STATUS[row.status] ?? row.status}</Badge></td><td className="whitespace-nowrap">{new Date(row.created_at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</td></tr>)}</tbody></table>{rows.length === 0 && <p className="py-8 text-center text-muted-foreground">Nenhum pré-cadastro nesta situação.</p>}</div>}
    {count > 50 && <div className="flex items-center justify-end gap-3"><Button variant="outline" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Anterior</Button><span className="text-sm">{page + 1} / {Math.ceil(count / 50)}</span><Button variant="outline" disabled={(page + 1) * 50 >= count} onClick={() => setPage(p => p + 1)}>Próxima</Button></div>}
    {!isSede && <section className="space-y-3 border-t border-border pt-5"><h3 className="font-semibold">Membros ativos da congregação</h3><form onSubmit={e => { e.preventDefault(); void loadMembers(); }} className="flex gap-2 max-w-lg"><Input aria-label="Buscar membro da congregação" placeholder="Nome ou matrícula" value={localQuery} onChange={e => setLocalQuery(e.target.value)} /><Button variant="outline" type="submit" aria-label="Buscar membro"><Search className="h-4 w-4" /></Button></form><div className="divide-y divide-border">{localMembers.map(m => <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><span>#{m.matricula} · {m.name} · {m.role}</span>{access.canWrite && <Button variant="outline" size="sm" onClick={() => { start(); setDraft({ ...EMPTY, submissionType: "alteracao", matricula: String(m.matricula), name: m.name, phone: m.phone ?? "", role: m.role, congregation: access.congregation ?? "" }); }}><FilePenLine className="h-4 w-4 mr-1" />Propor alteração</Button>}</div>)}{localMembers.length === 0 && <p className="text-sm text-muted-foreground py-4">Nenhum membro encontrado.</p>}</div></section>}
    <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value); }}><DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>{editing ? dataDraft(editing.data).name : "Novo pré-cadastro"}</DialogTitle></DialogHeader>
      {editing?.feedback && <div className="border-l-2 border-primary pl-3 text-sm"><strong>{STATUS[editing.status]}</strong><p>{editing.feedback}</p></div>}
      <div className="flex flex-wrap gap-3 items-center"><MemberPhoto path={photoPath} name={draft.name} className="h-24 w-20" />{editable && !(isSede && editing?.status === "pendente") && <div className="space-y-1"><Label htmlFor="intake-photo" className="flex gap-2 items-center"><Upload className="h-4 w-4" />Foto</Label><Input id="intake-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setFile(e.target.files?.[0] ?? null)} /><span className="text-xs text-muted-foreground">JPG, PNG ou WebP · até 2 MB</span></div>}</div>
      <fieldset disabled={!editable || busy} className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
        {!editing && <div className="space-y-1"><Label>Tipo</Label><Select value={draft.submissionType} onValueChange={v => setDraft(d => ({ ...d, submissionType: v }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="inclusao">Inclusão</SelectItem><SelectItem value="alteracao">Alteração</SelectItem></SelectContent></Select></div>}
        {draft.submissionType === "alteracao" && <div className="space-y-1"><Label htmlFor="intake-matricula">Matrícula</Label><Input id="intake-matricula" inputMode="numeric" value={draft.matricula} onChange={e => setDraft(d => ({ ...d, matricula: e.target.value.replace(/\D/g, "") }))} /></div>}
        {isSede && !editing && <div className="space-y-1"><Label>Congregação</Label><Select value={draft.congregation} onValueChange={v => setDraft(d => ({ ...d, congregation: v }))}><SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger><SelectContent>{congregations.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></div>}
        {fields.map(([key, label, type]) => <div key={key} className="space-y-1 min-w-0"><Label htmlFor={`intake-${key}`}>{label}</Label><Input id={`intake-${key}`} type={type ?? "text"} value={draft[key] ?? ""} onChange={e => setDraft(d => ({ ...d, [key]: e.target.value }))} /></div>)}
        <div className="space-y-1"><Label>Sexo informado</Label><Select value={draft.gender || "nao_informado"} onValueChange={v => setDraft(d => ({ ...d, gender: v === "nao_informado" ? "" : v }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="nao_informado">Não informado</SelectItem><SelectItem value="M">Masculino</SelectItem><SelectItem value="F">Feminino</SelectItem></SelectContent></Select></div>
        <div className="sm:col-span-2 space-y-1"><Label htmlFor="intake-notes">Observações</Label><Textarea id="intake-notes" value={draft.notes} onChange={e => setDraft(d => ({ ...d, notes: e.target.value }))} /></div>
      </fieldset>
      {isSede && editing?.status === "pendente" && canReview && <section className="border-t border-border pt-4 space-y-3"><h3 className="font-semibold">Conferência e vínculo</h3><Input aria-label="Buscar possível duplicidade" placeholder="Buscar nome, matrícula ou CPF na congregação" value={matchQuery} onChange={e => setMatchQuery(e.target.value)} /><Select value={linkId} onValueChange={setLinkId}><SelectTrigger aria-label="Vincular matrícula"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="novo">Gerar nova matrícula</SelectItem>{candidates.map(m => <SelectItem key={m.id} value={m.id}>#{m.matricula} · {m.name}</SelectItem>)}</SelectContent></Select><p className="text-xs text-muted-foreground">{candidates.length} cadastro(s) correspondente(s) na congregação.</p><Label htmlFor="intake-feedback">Parecer / motivo da decisão</Label><Textarea id="intake-feedback" value={feedback} onChange={e => setFeedback(e.target.value)} /><div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={() => void review("aprovar")}><Check className="h-4 w-4 mr-1" />Homologar</Button><Button disabled={busy} variant="outline" onClick={() => void review("correcao")}><FilePenLine className="h-4 w-4 mr-1" />Solicitar correção</Button><Button disabled={busy} variant="destructive" onClick={() => void review("rejeitado")}><X className="h-4 w-4 mr-1" />Rejeitar</Button></div></section>}
      {editing && <details className="text-xs text-muted-foreground"><summary>Histórico da proposta</summary><ul className="space-y-1 pt-2">{Array.isArray(editing.history) && editing.history.map((event, i) => { const h = event as Record<string, string>; return <li key={i}>{h.at ? new Date(h.at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) : ""} · {h.action}{h.feedback ? ` · ${h.feedback}` : ""}</li>; })}</ul></details>}
      {editable && (!editing || !isSede || editing.status === "correcao") && <Button disabled={busy} onClick={() => void send()}>{busy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}{editing ? "Reenviar à Sede" : "Enviar à Sede"}</Button>}
    </DialogContent></Dialog>
  </section>;
}