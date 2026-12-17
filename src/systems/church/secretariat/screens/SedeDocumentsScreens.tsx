import { useMemo, useState } from "react";
import { Lock, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useChurchSecretariat } from "../useChurchSecretariatStore";
import { MemberPicker, SedeCrud, SedeGate, type SedeField } from "../sede/SedeCrud";
import { printSedeHtml, sedeFileUrl, useSedeRecords, type SedeData, type SedeRecord, type SedeStore } from "../sede/useSedeRecords";
import { ataLockProblem, DEFAULT_ATA_TEXT, DEFAULT_CERTIFICATE_TEXT, esc, fmtDate, longDate, missingTags, renderTemplate, templateTags, todayBrasilia } from "../sede/sedeRules";

const TAG_LABELS: Record<string, string> = { nome: "Nome da pessoa", cargo: "Cargo", congregacao: "Congregação", motivo: "Motivo da emissão", data: "Data por extenso", cidade: "Cidade", matricula: "Matrícula", igreja: "Igreja", curso: "Curso", carga_horaria: "Carga horária", turma: "Turma" };
const tagLabel = (t: string) => TAG_LABELS[t] ?? t.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

const MODEL_FIELDS: SedeField[] = [
  { key: "name", label: "Nome do modelo", required: true },
  { key: "title", label: "Título impresso" },
  { key: "reason", label: "Motivo padrão da emissão", wide: true, hint: "Preenche {{motivo}}; pode ser alterado em cada emissão." },
  { key: "text", label: "Texto padrão", type: "textarea", rows: 7, required: true, hint: "Use marcações entre chaves duplas, como {{nome}}, {{cargo}}, {{congregacao}}, {{motivo}}, {{data}}, {{cidade}}. Qualquer marcação nova que você escrever vira um campo na emissão." },
  { key: "city", label: "Cidade" },
  { key: "orientation", label: "Orientação", type: "list", options: ["Paisagem", "Retrato"] },
  { key: "background", label: "Modelo do certificado (imagem de fundo)", type: "file", accept: "image/png,image/jpeg", wide: true },
  { key: "signature", label: "Assinatura (PNG com fundo transparente)", type: "file", accept: "image/png", wide: true },
  { key: "signerName", label: "Nome de quem assina" },
  { key: "signerRole", label: "Cargo de quem assina" },
  { key: "top", label: "Distância do topo até o texto (mm)", type: "number" },
  { key: "side", label: "Margem lateral do texto (mm)", type: "number" },
  { key: "bottom", label: "Distância da assinatura até a base (mm)", type: "number" },
  { key: "fontSize", label: "Tamanho da letra (pt)", type: "number" },
];
const MODEL_DEFAULTS = (): SedeData => ({ title: "CERTIFICADO", text: DEFAULT_CERTIFICATE_TEXT, orientation: "Paisagem", top: 70, side: 35, bottom: 22, fontSize: 18 });

async function printCertificate(model: SedeData | undefined, text: string) {
  const m = { ...MODEL_DEFAULTS(), ...(model ?? {}) };
  const [bg, sig] = await Promise.all([sedeFileUrl(m.background), sedeFileUrl(m.signature)]);
  const portrait = m.orientation === "Retrato"; const w = portrait ? 210 : 297, h = portrait ? 297 : 210;
  return printSedeHtml(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(m.title)}</title><style>@page{size:A4 ${portrait ? "portrait" : "landscape"};margin:0}*{box-sizing:border-box}body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}.p{position:relative;width:${w}mm;height:${h}mm;overflow:hidden;font-family:Georgia,'Times New Roman',serif;color:#111;text-align:center}.bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.c{position:absolute;inset:0;padding:${Number(m.top) || 0}mm ${Number(m.side) || 0}mm 0}h1{font-size:${(Number(m.fontSize) || 18) * 1.9}pt;letter-spacing:.08em;margin:0 0 10mm;font-weight:normal}.t{font-size:${Number(m.fontSize) || 18}pt;line-height:1.6;white-space:pre-wrap}.s{position:absolute;left:0;right:0;bottom:${Number(m.bottom) || 0}mm;font-size:12pt}.s img{height:22mm;display:block;margin:0 auto -4mm}.l{border-top:1px solid #111;width:80mm;margin:0 auto 1mm}</style></head><body><div class="p">${bg ? `<img class="bg" src="${esc(bg)}" alt="">` : ""}<div class="c">${m.title ? `<h1>${esc(m.title)}</h1>` : ""}<div class="t">${esc(text)}</div></div><div class="s">${sig ? `<img src="${esc(sig)}" alt="">` : ""}<div class="l"></div><strong>${esc(m.signerName)}</strong><br>${esc(m.signerRole)}</div></div></body></html>`);
}

/** Emissão: escolhe o modelo, puxa a pessoa e deixa cada dado e o próprio texto editáveis. */
export function CertificateIssuer({ store, canWrite, prefill, origin, onIssued }: { store: SedeStore; canWrite: boolean; prefill?: Record<string, string>; origin: string; onIssued?: () => void }) {
  const { clientName } = useChurchSecretariat();
  const { toast } = useToast();
  const models = useMemo(() => store.records.filter((r) => r.kind === "modelo"), [store.records]);
  const [modelId, setModelId] = useState("");
  const [person, setPerson] = useState(prefill?.nome ?? "");
  const [text, setText] = useState("");
  const [vars, setVars] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const model = models.find((m) => m.id === modelId);
  const tags = templateTags(text);
  const result = renderTemplate(text, vars);
  function pickModel(id: string) {
    const m = models.find((x) => x.id === id); setModelId(id); if (!m) return;
    setText(m.data.text ?? "");
    setVars((v) => ({ data: longDate(todayBrasilia()), igreja: clientName, cidade: m.data.city ?? "", ...v, motivo: m.data.reason ?? v.motivo ?? "", ...(prefill ?? {}) }));
  }
  async function issue() {
    const missing = missingTags(text, vars);
    if (!model || missing.length) { toast({ title: !model ? "Escolha um modelo." : `Preencha: ${missing.map(tagLabel).join(", ")}.`, description: model ? "Se algum dado não se aplica, apague a marcação do texto." : undefined, variant: "destructive" }); return; }
    setBusy(true);
    const error = await store.save("emissao", { modelId: model.id, modelName: model.data.name, name: vars.nome ?? person, matricula: vars.matricula ?? "", reason: vars.motivo ?? "", origin, issuedAt: todayBrasilia(), body: result });
    setBusy(false);
    if (error) { toast({ title: "Emissão não registrada", description: error, variant: "destructive" }); return; }
    if (!(await printCertificate(model.data, result))) toast({ title: "Permita pop-ups para imprimir", description: "O certificado ficou registrado em Emitidos.", variant: "destructive" });
    onIssued?.();
  }
  if (models.length === 0) return <div className="space-y-3"><p className="text-muted-foreground">Nenhum modelo de certificado cadastrado neste contrato.</p>{canWrite && <Button onClick={async () => { const error = await store.save("modelo", { ...MODEL_DEFAULTS(), name: "Modelo padrão", reason: "por sua participação", city: "" }); if (error) toast({ title: "Modelo não criado", description: error, variant: "destructive" }); else toast({ title: "Modelo padrão criado. Ajuste texto, arte e assinatura na aba Modelos." }); }}>Criar modelo padrão</Button>}</div>;
  return <div className="grid gap-4 lg:grid-cols-2">
    <div className="space-y-3">
      <div className="space-y-1"><Label htmlFor="cert-model">Modelo</Label>
        <select id="cert-model" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={modelId} onChange={(e) => pickModel(e.target.value)}><option value="">Selecione…</option>{models.map((m) => <option key={m.id} value={m.id}>{m.data.name}</option>)}</select></div>
      <div className="space-y-1"><Label htmlFor="cert-person">Buscar pessoa no cadastro</Label>
        <MemberPicker id="cert-person" value={person} onText={(t) => { setPerson(t); setVars((v) => ({ ...v, nome: /^\d+$/.test(t.trim()) ? "" : t, matricula: "", cargo: "", congregacao: "" })); }} onPick={(m) => { setPerson(m.name); setVars((v) => ({ ...v, nome: m.name, matricula: String(m.matricula ?? ""), cargo: m.role ?? "", congregacao: m.congregation ?? "" })); }} /></div>
      {model && <>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{tags.map((t) => <div key={t} className="space-y-1"><Label htmlFor={`cert-${t}`}>{tagLabel(t)}</Label><Input id={`cert-${t}`} value={vars[t] ?? ""} onChange={(e) => setVars((v) => ({ ...v, [t]: e.target.value }))} /></div>)}</div>
        <div className="space-y-1"><Label htmlFor="cert-text">Texto desta emissão</Label><Textarea id="cert-text" rows={6} value={text} onChange={(e) => setText(e.target.value)} /><p className="text-xs text-muted-foreground">Alterar aqui não muda o modelo.</p></div>
      </>}
    </div>
    {model && <div className="space-y-3"><p className="text-sm font-medium">Como vai sair</p>
      <div className="rounded-md border border-border p-6 text-center font-serif whitespace-pre-wrap min-h-40">{model.data.title && <p className="text-xl tracking-widest mb-4">{model.data.title}</p>}{result}</div>
      {canWrite && <div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={() => void issue()}><Printer className="h-4 w-4 mr-2" />Registrar e imprimir</Button><Button variant="outline" disabled={busy} onClick={() => { setPerson(""); setVars({ data: longDate(todayBrasilia()), igreja: clientName, cidade: model?.data.city ?? "", motivo: model?.data.reason ?? "" }); if (model) setText(model.data.text ?? ""); }}>Nova emissão</Button></div>}</div>}
  </div>;
}

export function CertificatesTab() {
  return <SedeGate>{(canWrite) => <CertificatesInner canWrite={canWrite} />}</SedeGate>;
}
function CertificatesInner({ canWrite }: { canWrite: boolean }) {
  const { contractId } = useChurchSecretariat();
  const store = useSedeRecords(contractId, "certificados");
  const [tab, setTab] = useState("emitir");
  return <Tabs value={tab} onValueChange={setTab}>
    <TabsList><TabsTrigger value="emitir">Emitir</TabsTrigger><TabsTrigger value="emitidos">Emitidos</TabsTrigger><TabsTrigger value="modelos">Modelos</TabsTrigger></TabsList>
    <TabsContent value="emitir" className="space-y-3"><div><h2 className="text-lg font-semibold">Emitir certificado</h2><p className="text-sm text-muted-foreground">O sistema preenche o texto padrão com os dados da pessoa; tudo pode ser ajustado antes de imprimir.</p></div>
      <CertificateIssuer store={store} canWrite={canWrite} origin="Secretaria" onIssued={() => setTab("emitidos")} /></TabsContent>
    <TabsContent value="emitidos"><SedeCrud store={store} kind="emissao" title="Certificados emitidos" itemName="Certificado" canWrite={canWrite}
      fields={[{ key: "name", label: "Pessoa", required: true }, { key: "reason", label: "Motivo" }, { key: "issuedAt", label: "Data da emissão", type: "date" }, { key: "body", label: "Texto impresso", type: "textarea", rows: 8 }]}
      columns={[{ key: "issuedAt", label: "Emissão", render: (d) => fmtDate(d.issuedAt) }, { key: "name", label: "Pessoa" }, { key: "modelName", label: "Modelo" }, { key: "reason", label: "Motivo" }, { key: "origin", label: "Origem" }]}
      rowActions={(r) => <Button variant="ghost" size="icon" aria-label="Imprimir novamente" onClick={() => void printCertificate(store.records.find((m) => m.id === r.data.modelId)?.data, r.data.body ?? "")}><Printer className="h-4 w-4" /></Button>} /></TabsContent>
    <TabsContent value="modelos"><SedeCrud store={store} kind="modelo" title="Modelos de certificado" description="Envie a arte do certificado e a assinatura, e defina o texto padrão e quais dados entram nele." itemName="Modelo" canWrite={canWrite} wideDialog
      fields={MODEL_FIELDS} defaults={MODEL_DEFAULTS} columns={[{ key: "name", label: "Modelo" }, { key: "reason", label: "Motivo padrão" }, { key: "signerName", label: "Assina" }, { key: "background", label: "Arte", value: (d) => (d.background ? "Enviada" : "Sem arte") }]} /></TabsContent>
  </Tabs>;
}

const ATA_FIELDS = (models: string[]): SedeField[] => [
  { key: "number", label: "Número da ata" },
  { key: "type", label: "Tipo de reunião", type: "list", options: ["Assembleia Geral Ordinária", "Assembleia Geral Extraordinária", "Reunião de Ministério", "Reunião de Diretoria"], required: true },
  { key: "date", label: "Data", type: "date", required: true }, { key: "time", label: "Hora", type: "time" },
  { key: "place", label: "Local", wide: true },
  { key: "president", label: "Presidente", required: true }, { key: "secretary", label: "Secretário(a)", required: true },
  { key: "quorum", label: "Quórum verificado", hint: "Ex.: 42 membros presentes" },
  { key: "modelName", label: "Modelo de redação", type: "list", options: models, hint: "Em branco usa o modelo padrão do sistema." },
  { key: "attendees", label: "Presentes", type: "textarea", rows: 2 },
  { key: "agenda", label: "Pauta", type: "textarea", rows: 3 },
  { key: "decisions", label: "Deliberações", type: "textarea", rows: 4 },
  { key: "closing", label: "Encerramento / observações", type: "textarea", rows: 2 },
];

function printAta(d: SedeData, church: string) {
  return printSedeHtml(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Ata ${esc(d.number)}</title><style>@page{size:A4;margin:25mm}body{font-family:Georgia,serif;font-size:12pt;line-height:1.7;color:#111}h1{font-size:13pt;text-align:center;margin:0 0 8mm}.t{white-space:pre-wrap;text-align:justify}.g{display:flex;gap:10mm;margin-top:24mm}.g div{flex:1;text-align:center;border-top:1px solid #111;padding-top:2mm}.m{color:#a00;text-align:center;font-size:10pt}</style></head><body><h1>${esc(church)}</h1>${d.status === "lavrada" ? "" : '<p class="m">MINUTA — sem valor até ser lavrada</p>'}<div class="t">${esc(d.text)}</div><div class="g"><div>${esc(d.president)}<br>Presidente</div><div>${esc(d.secretary)}<br>Secretário(a)</div></div></body></html>`);
}

/** Atas da igreja ou de um departamento: redação gerada pelo modelo, revisada e travada ao lavrar. */
export function AtasPanel({ store, canWrite, departmentId = "", title = "Atas", organization }: { store: SedeStore; canWrite: boolean; departmentId?: string; title?: string; organization?: string }) {
  const { clientName } = useChurchSecretariat();
  const { toast } = useToast();
  const org = organization ?? clientName;
  const models = useMemo(() => store.records.filter((r) => r.kind === "modelo_ata"), [store.records]);
  const fixed = useMemo(() => ({ departmentId }), [departmentId]);
  const fields = useMemo(() => ATA_FIELDS(models.map((m) => String(m.data.name))), [models]);
  const draftText = (d: SedeData) => renderTemplate(models.find((m) => m.data.name === d.modelName)?.data.text ?? DEFAULT_ATA_TEXT, { numero: d.number, tipo: d.type, data_extenso: longDate(d.date), data: fmtDate(d.date), hora: d.time, local: d.place, igreja: org, presidente: d.president, secretario: d.secretary, quorum: d.quorum, presentes: d.attendees, pauta: d.agenda, deliberacoes: d.decisions, encerramento: d.closing });
  async function lock(r: SedeRecord) {
    const problem = ataLockProblem(r.data);
    if (problem) { toast({ title: problem, variant: "destructive" }); return; }
    if (!window.confirm("Lavrar esta ata? Depois de lavrada ela não pode mais ser alterada nem excluída.")) return;
    const error = await store.save("ata", { ...r.data, status: "lavrada", lockedAt: todayBrasilia() }, r.id);
    toast(error ? { title: "Ata não lavrada", description: error, variant: "destructive" } : { title: "Ata lavrada" });
  }
  return <SedeCrud store={store} kind="ata" title={title} description="Preencha os dados da reunião, gere a redação pelo modelo, revise e lavre. A ata lavrada fica travada." itemName="Ata" canWrite={canWrite} wideDialog
    fixed={fixed} fields={fields} defaults={() => ({ status: "minuta", date: todayBrasilia() })} isLocked={(d) => d.status === "lavrada"}
    columns={[{ key: "number", label: "Nº" }, { key: "date", label: "Data", render: (d) => fmtDate(d.date) }, { key: "type", label: "Tipo" }, { key: "president", label: "Presidente" }, { key: "status", label: "Situação", value: (d) => (d.status === "lavrada" ? "Lavrada" : "Minuta") }]}
    formExtras={(d, setDraft, locked) => <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2"><Label htmlFor="ata-text">Redação final</Label>{!locked && <Button type="button" variant="outline" size="sm" onClick={() => { if (!String(d.text ?? "").trim() || window.confirm("Substituir a redação atual pela gerada com os dados acima?")) setDraft((x) => ({ ...x, text: draftText(x) })); }}>Gerar redação pelo modelo</Button>}</div>
      <Textarea id="ata-text" rows={14} disabled={locked} value={d.text ?? ""} onChange={(e) => setDraft((x) => ({ ...x, text: e.target.value }))} /></div>}
    rowActions={(r) => <>
      <Button variant="ghost" size="icon" aria-label="Imprimir ata" onClick={() => { if (!String(r.data.text ?? "").trim()) toast({ title: "Gere a redação antes de imprimir.", variant: "destructive" }); else printAta(r.data, org); }}><Printer className="h-4 w-4" /></Button>
      {canWrite && r.data.status !== "lavrada" && <Button variant="ghost" size="icon" aria-label="Lavrar ata" onClick={() => void lock(r)}><Lock className="h-4 w-4" /></Button>}</>} />;
}

export function AtaModelsPanel({ store, canWrite }: { store: SedeStore; canWrite: boolean }) {
  return <SedeCrud store={store} kind="modelo_ata" title="Modelos de ata" description="Sem nenhum modelo cadastrado, o sistema usa a redação padrão." itemName="Modelo" canWrite={canWrite} wideDialog
    defaults={() => ({ text: DEFAULT_ATA_TEXT })} columns={[{ key: "name", label: "Modelo" }]}
    fields={[{ key: "name", label: "Nome do modelo", required: true, wide: true }, { key: "text", label: "Redação padrão", type: "textarea", rows: 16, required: true, hint: "Marcações: {{numero}}, {{tipo}}, {{data_extenso}}, {{data}}, {{hora}}, {{local}}, {{igreja}}, {{presidente}}, {{secretario}}, {{quorum}}, {{presentes}}, {{pauta}}, {{deliberacoes}}, {{encerramento}}." }]} />;
}

export function AtasTab() {
  return <SedeGate>{(canWrite) => <AtasInner canWrite={canWrite} />}</SedeGate>;
}
function AtasInner({ canWrite }: { canWrite: boolean }) {
  const { contractId } = useChurchSecretariat();
  const store = useSedeRecords(contractId, "atas");
  return <Tabs defaultValue="atas"><TabsList><TabsTrigger value="atas">Atas</TabsTrigger><TabsTrigger value="modelos">Modelos</TabsTrigger></TabsList>
    <TabsContent value="atas"><AtasPanel store={store} canWrite={canWrite} title="Atas da igreja" /></TabsContent>
    <TabsContent value="modelos"><AtaModelsPanel store={store} canWrite={canWrite} /></TabsContent></Tabs>;
}
