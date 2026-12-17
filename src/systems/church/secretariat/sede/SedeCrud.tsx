import { ReactNode, useEffect, useId, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Loader2, Pencil, Plus, Save, Trash2, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { useChurchSecretariat } from "../useChurchSecretariatStore";
import { useSecretariatAccess } from "../useSecretariatAccess";
import { findMemberByMatricula, findMembers, foldSearchText } from "../memberSearch";
import { MemberPhoto } from "../MemberPhoto";
import { SEDE_BUCKET, type SedeData, type SedeRecord, type SedeStore } from "./useSedeRecords";

type Member = ReturnType<typeof useChurchSecretariat>["store"]["members"][number];

export interface SedeField {
  key: string;
  label: string;
  /** "list" é uma lista suspensa editável: sugere os itens, mas aceita um novo. */
  type?: "text" | "textarea" | "number" | "money" | "date" | "time" | "list" | "member" | "congregation" | "check" | "file";
  options?: string[];
  required?: boolean;
  wide?: boolean;
  hint?: string;
  accept?: string;
  rows?: number;
  /** Campos extras preenchidos ao escolher a pessoa. */
  onPick?: (m: Member) => SedeData;
}
export interface SedeColumn { key: string; label: string; value?: (d: SedeData, r: SedeRecord) => string | number; render?: (d: SedeData, r: SedeRecord) => ReactNode }

/** Só a Igreja Sede abre estas áreas; a regra também é aplicada no banco. */
export function SedeGate({ children }: { children: (canWrite: boolean) => ReactNode }) {
  const { contractId } = useChurchSecretariat();
  const { access, loading } = useSecretariatAccess(contractId);
  if (loading) return <p className="p-4 text-muted-foreground">Carregando acesso…</p>;
  if (access.scope !== "sede") return <p className="p-4 text-destructive">Esta área é exclusiva da Igreja Sede.</p>;
  return <div className="p-3 sm:p-4 space-y-6">{children(access.canWrite)}</div>;
}

export function MemberPicker({ id, value, onText, onPick }: { id: string; value: string; onText: (v: string) => void; onPick: (m: Member) => void }) {
  const { store } = useChurchSecretariat();
  const [open, setOpen] = useState(false);
  // O campo mostra a matrícula digitada (não o nome gravado), para trocar de
  // pessoa ser só editar a matrícula. O cartão abaixo confirma quem é.
  const [q, setQ] = useState(value);
  const [picked, setPicked] = useState<Member | null>(null);
  // Limpeza externa (ex.: "Nova emissão") zera o campo e a pessoa localizada.
  useEffect(() => { if (value === "") { setQ(""); setPicked(null); } }, [value]);
  const matches = useMemo(() => (open && !picked && q.trim().length >= 2 ? findMembers(store.members, q).slice(0, 8) : []), [open, picked, q, store.members]);
  const pick = (m: Member) => { setPicked(m); setQ(m.matricula ? String(m.matricula) : m.name); onPick(m); setOpen(false); };
  return <div className="space-y-1">
    <Input id={id} value={q} placeholder="Matrícula (ou nome)" autoComplete="off" onChange={(e) => {
      setQ(e.target.value);
      // Matrícula é única: matrícula exata já identifica a pessoa, sem confirmar o nome.
      const exact = findMemberByMatricula(store.members, e.target.value);
      if (exact) { pick(exact); return; }
      setPicked(null); onText(e.target.value); setOpen(true);
    }} />
    {matches.length > 0 && <ul className="rounded-md border border-border divide-y divide-border max-h-52 overflow-y-auto bg-background">
      {matches.map((m) => <li key={m.id}><button type="button" className="flex w-full items-center gap-3 text-left px-3 py-2 text-sm hover:bg-muted" onClick={() => pick(m)}><MemberPhoto path={m.photoPath} name={m.name} className="h-10 w-8" /><span className="min-w-0"><span className="block truncate">#{m.matricula} · {m.name}</span><span className="text-xs text-muted-foreground">{m.congregation}{m.role ? ` • ${m.role}` : ""}</span></span></button></li>)}
    </ul>}
    {picked && <div className="flex items-center gap-3 border border-border rounded-md p-2">
      <MemberPhoto path={picked.photoPath} name={picked.name} className="h-14 w-11" />
      <div className="text-xs min-w-0">
        <div className="text-sm font-medium truncate">{picked.matricula ? `#${picked.matricula} · ` : ""}{picked.name}</div>
        <div className="text-muted-foreground">{picked.congregation}{picked.role ? ` • ${picked.role}` : ""} • {picked.status}</div>
      </div>
    </div>}
  </div>;
}

export function SedeFields({ fields, draft, setDraft, contractId, area, disabled, suggestions }: { fields: SedeField[]; draft: SedeData; setDraft: (fn: (d: SedeData) => SedeData) => void; contractId: string; area: string; disabled?: boolean; suggestions?: Record<string, string[]> }) {
  const { congregationOptions, units } = useChurchSecretariat();
  const { toast } = useToast();
  const uid = useId();
  const [uploading, setUploading] = useState<string | null>(null);
  const set = (patch: SedeData) => setDraft((d) => ({ ...d, ...patch }));
  async function upload(key: string, file: File | undefined) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast({ title: "Arquivo acima de 5 MB", variant: "destructive" }); return; }
    setUploading(key);
    const path = `${contractId}/${area}/${crypto.randomUUID()}.${(file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "")}`;
    const { error } = await supabase.storage.from(SEDE_BUCKET).upload(path, file, { contentType: file.type });
    setUploading(null);
    if (error) { toast({ title: "Arquivo não enviado", description: error.message, variant: "destructive" }); return; }
    set({ [key]: path, [`${key}Name`]: file.name });
  }
  return <fieldset disabled={disabled} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
    {fields.map((f) => {
      const fid = `${uid}-${f.key}`; const type = f.type ?? "text"; const v = draft[f.key] ?? "";
      const wide = f.wide || type === "textarea" || type === "member";
      const listOptions = type === "congregation" ? congregationOptions : Array.from(new Set([...(f.options ?? []), ...(suggestions?.[f.key] ?? [])]));
      return <div key={f.key} className={`space-y-1 ${wide ? "sm:col-span-2" : ""}`}>
        {type === "check" ? <div className="flex items-center gap-2 pt-6"><Checkbox id={fid} checked={!!draft[f.key]} onCheckedChange={(c) => set({ [f.key]: c === true })} /><Label htmlFor={fid}>{f.label}</Label></div> : <>
          <Label htmlFor={fid}>{f.label}{f.required ? " *" : ""}</Label>
          {type === "textarea" ? <Textarea id={fid} rows={f.rows ?? 4} value={v} onChange={(e) => set({ [f.key]: e.target.value })} />
            : type === "member" ? <MemberPicker id={fid} value={v} onText={(t) => set({ [f.key]: t, [`${f.key}Id`]: "", [`${f.key}Matricula`]: "" })} onPick={(m) => set({ [f.key]: m.name, [`${f.key}Id`]: m.id, [`${f.key}Matricula`]: m.matricula ?? "", ...(f.onPick?.(m) ?? {}) })} />
            : type === "file" ? <div className="flex flex-wrap items-center gap-2">
                <Input id={fid} type="file" accept={f.accept ?? "image/*"} className="max-w-xs" onChange={(e) => void upload(f.key, e.target.files?.[0])} />
                {uploading === f.key ? <Loader2 className="h-4 w-4 animate-spin" /> : v ? <span className="text-xs text-muted-foreground flex items-center gap-1"><Upload className="h-3 w-3" />{draft[`${f.key}Name`] || "Arquivo enviado"} <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={() => set({ [f.key]: "", [`${f.key}Name`]: "" })}>remover</Button></span> : null}
              </div>
            : <><Input id={fid} value={v} list={type === "list" || type === "congregation" ? `${fid}-dl` : undefined}
                type={type === "number" || type === "money" ? "number" : type === "date" ? "date" : type === "time" ? "time" : "text"}
                step={type === "money" ? "0.01" : undefined} min={type === "number" || type === "money" ? 0 : undefined} inputMode={type === "money" ? "decimal" : undefined}
                onChange={(e) => { const val = e.target.value; const patch: SedeData = { [f.key]: val };
                  if (type === "congregation") { const u = units.find((x) => x.name === val); if (u?.sectorRegional) patch.regional = u.sectorRegional; }
                  set(patch); }} />
              {(type === "list" || type === "congregation") && <datalist id={`${fid}-dl`}>{listOptions.map((o) => <option key={o} value={o} />)}</datalist>}</>}
          {f.hint && <p className="text-xs text-muted-foreground">{f.hint}</p>}
        </>}
      </div>;
    })}
  </fieldset>;
}

export interface SedeCrudProps {
  store: SedeStore; kind: string; title: string; description?: string; itemName: string;
  fields: SedeField[]; columns: SedeColumn[]; canWrite: boolean;
  /** Valores fixos: filtram a lista e são gravados em todo registro novo. */
  fixed?: SedeData;
  defaults?: () => SedeData;
  summary?: (rows: SedeRecord[]) => ReactNode;
  rowActions?: (r: SedeRecord) => ReactNode;
  formExtras?: (draft: SedeData, setDraft: (fn: (d: SedeData) => SedeData) => void, locked: boolean) => ReactNode;
  isLocked?: (d: SedeData) => boolean;
  validate?: (d: SedeData) => string | null;
  wideDialog?: boolean;
  /** Motivo que impede a exclusão (ex.: ainda há registros ligados). */
  blockDelete?: (r: SedeRecord) => string | null;
}

export function SedeCrud(p: SedeCrudProps) {
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({ key: "", dir: 1 });
  const [editing, setEditing] = useState<{ id?: string; draft: SedeData } | null>(null);
  const [deleting, setDeleting] = useState<SedeRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const cell = (c: SedeColumn, r: SedeRecord) => (c.value ? c.value(r.data, r) : r.data[c.key] ?? "");
  const all = useMemo(() => p.store.records.filter((r) => r.kind === p.kind && Object.entries(p.fixed ?? {}).every(([k, v]) => (r.data[k] ?? "") === v)), [p.store.records, p.kind, p.fixed]);
  const rows = useMemo(() => {
    const q = foldSearchText(query);
    const list = q ? all.filter((r) => foldSearchText(p.columns.map((c) => String(cell(c, r))).join(" ")).includes(q)) : [...all];
    const col = p.columns.find((c) => c.key === sort.key);
    if (col) list.sort((a, b) => { const x = cell(col, a), y = cell(col, b); return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "pt-BR", { numeric: true })) * sort.dir; });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, query, sort, p.columns]);
  const suggestions = useMemo(() => Object.fromEntries(p.fields.filter((f) => f.type === "list").map((f) => [f.key, Array.from(new Set(all.map((r) => String(r.data[f.key] ?? "")).filter(Boolean))).sort()])), [all, p.fields]);
  const locked = !!editing?.id && !!p.isLocked?.(all.find((r) => r.id === editing.id)?.data ?? {});
  const setDraft = (fn: (d: SedeData) => SedeData) => setEditing((e) => (e ? { ...e, draft: fn(e.draft) } : e));

  async function save() {
    if (!editing) return;
    const missing = p.fields.filter((f) => f.required && !String(editing.draft[f.key] ?? "").trim()).map((f) => f.label);
    const problem = missing.length ? `Informe: ${missing.join(", ")}.` : p.validate?.(editing.draft) ?? null;
    if (problem) { toast({ title: problem, variant: "destructive" }); return; }
    setBusy(true);
    const error = await p.store.save(p.kind, { ...editing.draft, ...(p.fixed ?? {}) }, editing.id);
    setBusy(false);
    if (error) { toast({ title: "Registro não gravado", description: error, variant: "destructive" }); return; }
    toast({ title: `${p.itemName} gravado(a)` }); setEditing(null);
  }
  async function confirmDelete() {
    if (!deleting) return;
    const error = await p.store.remove(deleting.id);
    setDeleting(null);
    toast(error ? { title: "Não foi possível excluir", description: error, variant: "destructive" } : { title: `${p.itemName} excluído(a)` });
  }

  return <section className="space-y-3">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div><h2 className="text-lg font-semibold">{p.title}</h2>{p.description && <p className="text-sm text-muted-foreground max-w-2xl">{p.description}</p>}</div>
      <div className="flex flex-wrap gap-2">
        <Input aria-label={`Buscar em ${p.title}`} placeholder="Buscar…" className="w-56" value={query} onChange={(e) => setQuery(e.target.value)} />
        {p.canWrite && <Button onClick={() => setEditing({ draft: { ...(p.defaults?.() ?? {}) } })}><Plus className="h-4 w-4 mr-2" />Novo(a) {p.itemName.toLowerCase()}</Button>}
      </div>
    </header>
    {p.summary && <div className="flex flex-wrap gap-x-6 gap-y-1 border-y border-border py-2 text-sm">{p.summary(rows)}</div>}
    {p.store.error ? <div role="alert" className="text-destructive space-y-2"><p>Não foi possível carregar os registros: {p.store.error}</p><Button variant="outline" onClick={() => void p.store.reload()}>Tentar novamente</Button></div>
      : p.store.loading ? <Loader2 className="h-5 w-5 animate-spin" />
      : <div className="overflow-x-auto"><table className="w-full text-sm">
          <thead><tr className="text-left border-b border-border text-muted-foreground">
            {p.columns.map((c) => <th key={c.key} className="py-2 pr-3 font-medium whitespace-nowrap" aria-sort={sort.key === c.key ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
              <button type="button" className="inline-flex items-center gap-1 hover:text-foreground" onClick={() => setSort((s) => ({ key: c.key, dir: s.key === c.key && s.dir === 1 ? -1 : 1 }))}>{c.label}{sort.key === c.key && (sort.dir === 1 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}</button></th>)}
            <th className="py-2 text-right font-medium">Ações</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id} className="border-b border-border align-top">
            {p.columns.map((c) => <td key={c.key} className="py-2 pr-3">{c.render ? c.render(r.data, r) : String(cell(c, r)) || "—"}</td>)}
            <td className="py-1 text-right whitespace-nowrap">{p.rowActions?.(r)}
              <Button variant="ghost" size="icon" aria-label={`Abrir ${p.itemName.toLowerCase()}`} onClick={() => setEditing({ id: r.id, draft: { ...r.data } })}><Pencil className="h-4 w-4" /></Button>
              {p.canWrite && !p.isLocked?.(r.data) && <Button variant="ghost" size="icon" aria-label={`Excluir ${p.itemName.toLowerCase()}`} onClick={() => { const why = p.blockDelete?.(r); if (why) toast({ title: why, variant: "destructive" }); else setDeleting(r); }}><Trash2 className="h-4 w-4" /></Button>}
            </td></tr>)}</tbody>
        </table>{rows.length === 0 && <p className="py-8 text-center text-muted-foreground">Nenhum registro{query ? " para esta busca" : " ainda"}.</p>}</div>}
    <Dialog open={!!editing} onOpenChange={(o) => { if (!o && !busy) setEditing(null); }}>
      <DialogContent className={`${p.wideDialog ? "max-w-4xl" : "max-w-2xl"} max-h-[90vh] overflow-y-auto`}>
        <DialogHeader><DialogTitle>{editing?.id ? p.itemName : `Novo(a) ${p.itemName.toLowerCase()}`}</DialogTitle><DialogDescription>{locked ? "Registro travado: apenas consulta." : "Os campos com * são obrigatórios."}</DialogDescription></DialogHeader>
        {editing && <>
          <SedeFields fields={p.fields} draft={editing.draft} setDraft={setDraft} contractId={p.store.contractId} area={p.store.area} disabled={!p.canWrite || busy || locked} suggestions={suggestions} />
          {p.formExtras?.(editing.draft, setDraft, locked || !p.canWrite)}
          {p.canWrite && !locked && <Button disabled={busy} onClick={() => void save()}>{busy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}Salvar</Button>}
        </>}
      </DialogContent>
    </Dialog>
    <AlertDialog open={!!deleting} onOpenChange={(o) => { if (!o) setDeleting(null); }}>
      <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Excluir {p.itemName.toLowerCase()}?</AlertDialogTitle><AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={() => void confirmDelete()}>Excluir</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
    </AlertDialog>
  </section>;
}
