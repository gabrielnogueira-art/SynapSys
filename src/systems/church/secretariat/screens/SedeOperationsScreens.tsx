import { useMemo, useState } from "react";
import { ArrowLeft, Award, FolderOpen, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useChurchSecretariat } from "../useChurchSecretariatStore";
import { SedeCrud, SedeGate } from "../sede/SedeCrud";
import { useSedeRecords, type SedeRecord } from "../sede/useSedeRecords";
import { brl, consignmentSummary, DEFAULT_DEPARTMENTS, fmtDate, ledgerBalance, longDate, needsRestock, todayBrasilia, toNumber, type SedeArea } from "../sede/sedeRules";
import { AtasPanel, CertificateIssuer } from "./SedeDocumentsScreens";

const Stat = ({ label, value }: { label: string; value: string | number }) => <span>{label}: <strong>{value}</strong></span>;

export function AssetsTab() { return <SedeGate>{(w) => <AssetsInner canWrite={w} />}</SedeGate>; }
function AssetsInner({ canWrite }: { canWrite: boolean }) {
  const { contractId } = useChurchSecretariat();
  const store = useSedeRecords(contractId, "patrimonio");
  return <SedeCrud store={store} kind="bem" title="Bens e patrimônio" description="Registro dos bens tombados: imóveis, veículos e equipamentos de valor." itemName="Bem" canWrite={canWrite}
    defaults={() => ({ status: "Em uso", condition: "Bom" })}
    fields={[{ key: "tag", label: "Nº de tombamento", required: true }, { key: "category", label: "Categoria", type: "list", options: ["Imóvel", "Veículo", "Som e projeção", "Climatização", "Instrumento musical", "Mobiliário", "Informática"] },
      { key: "description", label: "Descrição", required: true, wide: true }, { key: "congregation", label: "Congregação", type: "congregation" }, { key: "location", label: "Local / sala" },
      { key: "condition", label: "Estado de conservação", type: "list", options: ["Novo", "Bom", "Regular", "Ruim", "Inservível"] }, { key: "status", label: "Situação", type: "list", options: ["Em uso", "Em manutenção", "Emprestado", "Baixado"] },
      { key: "acquiredAt", label: "Data de aquisição", type: "date" }, { key: "value", label: "Valor (R$)", type: "money" }, { key: "responsible", label: "Responsável", type: "member" }, { key: "notes", label: "Observações", type: "textarea", rows: 2 }]}
    columns={[{ key: "tag", label: "Tombamento" }, { key: "description", label: "Descrição" }, { key: "category", label: "Categoria" }, { key: "congregation", label: "Congregação" }, { key: "condition", label: "Estado" }, { key: "status", label: "Situação" }, { key: "value", label: "Valor", value: (d) => toNumber(d.value), render: (d) => brl(d.value) }]}
    summary={(rows) => { const active = rows.filter((r) => r.data.status !== "Baixado"); return <><Stat label="Bens em uso" value={active.length} /><Stat label="Valor total" value={brl(active.reduce((s, r) => s + toNumber(r.data.value), 0))} /><Stat label="Baixados" value={rows.length - active.length} /></>; }} />;
}

export function StockTab() { return <SedeGate>{(w) => <StockInner canWrite={w} />}</SedeGate>; }
function StockInner({ canWrite }: { canWrite: boolean }) {
  const { contractId } = useChurchSecretariat();
  const store = useSedeRecords(contractId, "estoque");
  const { toast } = useToast();
  async function move(r: SedeRecord, delta: number) {
    const error = await store.save("item", { ...r.data, quantity: Math.max(toNumber(r.data.quantity) + delta, 0) }, r.id);
    if (error) toast({ title: "Quantidade não alterada", description: error, variant: "destructive" });
  }
  return <SedeCrud store={store} kind="item" title="Estoque da Secretaria" description="Materiais de uso da Secretaria, com aviso quando chegam ao mínimo." itemName="Item" canWrite={canWrite}
    fields={[{ key: "name", label: "Item", required: true, wide: true }, { key: "category", label: "Categoria", type: "list", options: ["Papelaria", "Impressão", "Credenciais", "Envelopes", "Limpeza"] }, { key: "unit", label: "Unidade", type: "list", options: ["un", "cx", "pct", "resma"] },
      { key: "quantity", label: "Quantidade atual", type: "number", required: true }, { key: "minimum", label: "Mínimo para repor", type: "number" }, { key: "location", label: "Onde fica" }, { key: "notes", label: "Observações", type: "textarea", rows: 2 }]}
    columns={[{ key: "name", label: "Item" }, { key: "category", label: "Categoria" }, { key: "quantity", label: "Qtd.", value: (d) => toNumber(d.quantity), render: (d) => `${toNumber(d.quantity)} ${d.unit ?? ""}` }, { key: "minimum", label: "Mínimo", value: (d) => toNumber(d.minimum) },
      { key: "restock", label: "Situação", value: (d) => (needsRestock(d) ? "Repor" : "Em dia"), render: (d) => (needsRestock(d) ? <strong className="text-destructive">Repor</strong> : "Em dia") }]}
    summary={(rows) => <><Stat label="Itens" value={rows.length} /><Stat label="Precisam de reposição" value={rows.filter((r) => needsRestock(r.data)).length} /></>}
    rowActions={(r) => canWrite && <><Button variant="ghost" size="icon" aria-label="Dar saída de 1" onClick={() => void move(r, -1)}><Minus className="h-4 w-4" /></Button><Button variant="ghost" size="icon" aria-label="Dar entrada de 1" onClick={() => void move(r, 1)}><Plus className="h-4 w-4" /></Button></>} />;
}

function Consignment({ area, canWrite }: { area: Extract<SedeArea, "jornais" | "revistas">; canWrite: boolean }) {
  const { contractId } = useChurchSecretariat();
  const store = useSedeRecords(contractId, area);
  const journal = area === "jornais";
  return <SedeCrud store={store} kind="pedido" canWrite={canWrite} itemName={journal ? "Remessa" : "Pedido"}
    title={journal ? "Jornais da Editora Betel" : "Pedidos de revistas da EBD"}
    description={journal ? "Quantos jornais cada congregação recebeu, quanto vale, se já retirou e se já pagou." : "Pedido de revistas de cada congregação por trimestre: quantidade, retirada e pagamento."}
    fields={[{ key: "reference", label: journal ? "Edição / mês" : "Trimestre", type: "list", required: true }, ...(journal ? [] : [{ key: "item", label: "Revista", type: "list" as const, required: true }]),
      { key: "congregation", label: "Congregação", type: "congregation", required: true }, { key: "regional", label: "Regional", type: "list", hint: "Preenchida pela congregação; pode ser alterada." },
      { key: "quantity", label: "Quantidade", type: "number", required: true }, { key: "unitPrice", label: "Valor de cada (R$)", type: "money", required: true },
      { key: "pickedUp", label: "Quantidade retirada", type: "number" }, { key: "pickedUpAt", label: "Data da retirada", type: "date" }, { key: "pickedUpBy", label: "Quem retirou" },
      { key: "paid", label: "Valor pago (R$)", type: "money" }, { key: "paidAt", label: "Data do pagamento", type: "date" }, { key: "notes", label: "Observações", type: "textarea", rows: 2 }]}
    validate={(d) => (toNumber(d.pickedUp) > toNumber(d.quantity) ? "A quantidade retirada não pode passar da quantidade pedida." : null)}
    columns={[{ key: "reference", label: journal ? "Edição" : "Trimestre" }, ...(journal ? [] : [{ key: "item", label: "Revista" }]), { key: "regional", label: "Regional" }, { key: "congregation", label: "Congregação" },
      { key: "quantity", label: "Qtd.", value: (d) => toNumber(d.quantity) }, { key: "total", label: "Total", value: (d) => consignmentSummary(d).total, render: (d) => brl(consignmentSummary(d).total) },
      { key: "pickup", label: "Retirada", value: (d) => consignmentSummary(d).pickup, render: (d) => { const s = consignmentSummary(d); return `${s.pickup} (${s.pickedUp}/${s.quantity})`; } },
      { key: "payment", label: "Pagamento", value: (d) => consignmentSummary(d).payment, render: (d) => { const s = consignmentSummary(d); return s.payment === "Quitado" ? "Quitado" : <span><strong className="text-destructive">{s.payment}</strong> · falta {brl(s.balance)}</span>; } }]}
    summary={(rows) => { const s = rows.map((r) => consignmentSummary(r.data)); const sum = (k: "quantity" | "pickedUp" | "total" | "paid" | "balance") => s.reduce((a, x) => a + x[k], 0);
      return <><Stat label="Exemplares" value={sum("quantity")} /><Stat label="Retirados" value={sum("pickedUp")} /><Stat label="Valor total" value={brl(sum("total"))} /><Stat label="Recebido" value={brl(sum("paid"))} /><Stat label="A receber" value={brl(sum("balance"))} /></>; }} />;
}
export function NewspapersTab() { return <SedeGate>{(w) => <Consignment area="jornais" canWrite={w} />}</SedeGate>; }
export function MagazinesTab() { return <SedeGate>{(w) => <Consignment area="revistas" canWrite={w} />}</SedeGate>; }

export function IbeTab() { return <SedeGate>{(w) => <IbeInner canWrite={w} />}</SedeGate>; }
function IbeInner({ canWrite }: { canWrite: boolean }) {
  const { contractId } = useChurchSecretariat();
  const store = useSedeRecords(contractId, "ibe");
  const certificates = useSedeRecords(contractId, "certificados");
  const [issuing, setIssuing] = useState<SedeRecord | null>(null);
  const names = (kind: string) => store.records.filter((r) => r.kind === kind).map((r) => String(r.data.name));
  const courseOf = (className: string) => store.records.find((r) => r.kind === "turma" && r.data.name === className)?.data.course ?? "";
  const workloadOf = (course: string) => store.records.find((r) => r.kind === "curso" && r.data.name === course)?.data.workload ?? "";
  return <><Tabs defaultValue="alunos"><TabsList><TabsTrigger value="alunos">Alunos</TabsTrigger><TabsTrigger value="turmas">Turmas</TabsTrigger><TabsTrigger value="cursos">Cursos</TabsTrigger></TabsList>
    <TabsContent value="alunos"><SedeCrud store={store} kind="aluno" title="IBE — Alunos" description="Instituto Bíblico Ebenézer. O aluno pode vir do cadastro de membros ou ser de fora; ele não entra nos totais de membros." itemName="Aluno" canWrite={canWrite}
      defaults={() => ({ status: "Cursando", enrolledAt: todayBrasilia() })}
      fields={[{ key: "name", label: "Aluno (busque no cadastro ou digite o nome)", type: "member", required: true, onPick: (m) => ({ phone: m.phone ?? "", congregation: m.congregation ?? "" }) },
        { key: "className", label: "Turma", type: "list", options: names("turma"), required: true }, { key: "status", label: "Situação", type: "list", options: ["Cursando", "Concluído", "Trancado", "Desistente"] },
        { key: "enrolledAt", label: "Data da matrícula", type: "date" }, { key: "finishedAt", label: "Data de conclusão", type: "date" }, { key: "grade", label: "Média final", type: "money" }, { key: "phone", label: "Telefone" }, { key: "congregation", label: "Congregação / igreja de origem" }, { key: "notes", label: "Observações", type: "textarea", rows: 2 }]}
      columns={[{ key: "name", label: "Aluno" }, { key: "nameMatricula", label: "Matrícula", value: (d) => d.nameMatricula || "Externo" }, { key: "className", label: "Turma" }, { key: "course", label: "Curso", value: (d) => courseOf(d.className) }, { key: "status", label: "Situação" }, { key: "grade", label: "Média" }]}
      summary={(rows) => <>{["Cursando", "Concluído", "Trancado", "Desistente"].map((s) => <Stat key={s} label={s} value={rows.filter((r) => r.data.status === s).length} />)}</>}
      rowActions={(r) => <Button variant="ghost" size="icon" aria-label="Emitir certificado do aluno" onClick={() => setIssuing(r)}><Award className="h-4 w-4" /></Button>} /></TabsContent>
    <TabsContent value="turmas"><SedeCrud store={store} kind="turma" title="IBE — Turmas" itemName="Turma" canWrite={canWrite}
      fields={[{ key: "name", label: "Turma", required: true }, { key: "course", label: "Curso", type: "list", options: names("curso"), required: true }, { key: "period", label: "Ano / semestre" }, { key: "shift", label: "Turno", type: "list", options: ["Manhã", "Tarde", "Noite", "Sábado"] }, { key: "teacher", label: "Professor(a)", type: "member" }]}
      columns={[{ key: "name", label: "Turma" }, { key: "course", label: "Curso" }, { key: "period", label: "Período" }, { key: "shift", label: "Turno" }, { key: "students", label: "Alunos", value: (d) => store.records.filter((r) => r.kind === "aluno" && r.data.className === d.name).length }]} /></TabsContent>
    <TabsContent value="cursos"><SedeCrud store={store} kind="curso" title="IBE — Cursos" itemName="Curso" canWrite={canWrite}
      fields={[{ key: "name", label: "Curso", required: true, wide: true }, { key: "workload", label: "Carga horária", hint: "Ex.: 360 horas" }, { key: "duration", label: "Duração" }, { key: "notes", label: "Observações", type: "textarea", rows: 2 }]}
      columns={[{ key: "name", label: "Curso" }, { key: "workload", label: "Carga horária" }, { key: "duration", label: "Duração" }]} /></TabsContent></Tabs>
    <Dialog open={!!issuing} onOpenChange={(o) => { if (!o) setIssuing(null); }}><DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>Certificado do IBE</DialogTitle><DialogDescription>Usa os modelos cadastrados em Certificados; inclua {"{{curso}}"}, {"{{carga_horaria}}"} e {"{{turma}}"} no texto do modelo para puxar esses dados.</DialogDescription></DialogHeader>
      {issuing && <CertificateIssuer key={issuing.id} store={certificates} canWrite={canWrite} origin="IBE" onIssued={() => setIssuing(null)}
        prefill={{ nome: issuing.data.name ?? "", matricula: String(issuing.data.nameMatricula ?? ""), turma: issuing.data.className ?? "", curso: courseOf(issuing.data.className), carga_horaria: workloadOf(courseOf(issuing.data.className)), congregacao: issuing.data.congregation ?? "", data: longDate(issuing.data.finishedAt || todayBrasilia()) }} />}</DialogContent></Dialog></>;
}

export function DepartmentsTab() { return <SedeGate>{(w) => <DepartmentsInner canWrite={w} />}</SedeGate>; }
function DepartmentsInner({ canWrite }: { canWrite: boolean }) {
  const { contractId } = useChurchSecretariat();
  const store = useSedeRecords(contractId, "departamentos");
  const atas = useSedeRecords(contractId, "atas");
  const { toast } = useToast();
  const [openId, setOpenId] = useState<string | null>(null);
  const dept = store.records.find((r) => r.id === openId && r.kind === "departamento");
  const fixed = useMemo(() => ({ departmentId: openId ?? "" }), [openId]);
  const hasAny = store.records.some((r) => r.kind === "departamento");
  async function seed() {
    if (!window.confirm("Criar os departamentos UMADECAM, CIBECAM, UMASDECAM, UNADECAM, DIADECAM e CEMADECAM? Os nomes podem ser alterados depois.")) return;
    for (const d of DEFAULT_DEPARTMENTS) { const error = await store.save("departamento", d); if (error) { toast({ title: "Departamentos não criados", description: error, variant: "destructive" }); return; } }
    toast({ title: "Departamentos criados" });
  }
  if (dept) return <div className="space-y-4">
    <Button variant="ghost" size="sm" onClick={() => setOpenId(null)}><ArrowLeft className="h-4 w-4 mr-2" />Todos os departamentos</Button>
    <div><h2 className="text-xl font-semibold">{dept.data.acronym}</h2><p className="text-sm text-muted-foreground">{dept.data.name}{dept.data.audience ? ` · ${dept.data.audience}` : ""}</p></div>
    <Tabs defaultValue="integrantes"><TabsList><TabsTrigger value="integrantes">Secretaria — integrantes</TabsTrigger><TabsTrigger value="atas">Secretaria — atas</TabsTrigger><TabsTrigger value="tesouraria">Tesouraria</TabsTrigger></TabsList>
      <TabsContent value="integrantes"><SedeCrud store={store} kind="integrante" title="Integrantes" itemName="Integrante" canWrite={canWrite} fixed={fixed}
        fields={[{ key: "member", label: "Pessoa", type: "member", required: true, onPick: (m) => ({ congregation: m.congregation ?? "", phone: m.phone ?? "" }) }, { key: "position", label: "Função", type: "list", options: ["Líder", "Vice-líder", "Secretário(a)", "Tesoureiro(a)", "Integrante"] }, { key: "since", label: "Desde", type: "date" }, { key: "congregation", label: "Congregação", type: "congregation" }, { key: "phone", label: "Telefone" }]}
        columns={[{ key: "member", label: "Pessoa" }, { key: "memberMatricula", label: "Matrícula" }, { key: "position", label: "Função" }, { key: "congregation", label: "Congregação" }, { key: "phone", label: "Telefone" }]}
        summary={(rows) => <Stat label="Integrantes" value={rows.length} />} /></TabsContent>
      <TabsContent value="atas"><AtasPanel store={atas} canWrite={canWrite} departmentId={dept.id} title={`Atas — ${dept.data.acronym}`} organization={dept.data.name || dept.data.acronym} /></TabsContent>
      <TabsContent value="tesouraria"><SedeCrud store={store} kind="lancamento" title="Tesouraria do departamento" itemName="Lançamento" canWrite={canWrite} fixed={fixed}
        defaults={() => ({ date: todayBrasilia(), type: "Entrada" })} validate={(d) => (["Entrada", "Saída"].includes(d.type) ? (toNumber(d.amount) > 0 ? null : "Informe um valor maior que zero.") : "O tipo deve ser Entrada ou Saída.")}
        fields={[{ key: "date", label: "Data", type: "date", required: true }, { key: "type", label: "Tipo", type: "list", options: ["Entrada", "Saída"], required: true }, { key: "description", label: "Descrição", required: true, wide: true }, { key: "amount", label: "Valor (R$)", type: "money", required: true }, { key: "method", label: "Forma", type: "list", options: ["Dinheiro", "PIX", "Cartão", "Transferência"] }, { key: "notes", label: "Observações", type: "textarea", rows: 2 }]}
        columns={[{ key: "date", label: "Data", render: (d) => fmtDate(d.date) }, { key: "type", label: "Tipo" }, { key: "description", label: "Descrição" }, { key: "method", label: "Forma" }, { key: "amount", label: "Valor", value: (d) => toNumber(d.amount), render: (d) => brl(d.amount) }]}
        summary={(rows) => { const b = ledgerBalance(rows.map((r) => r.data)); return <><Stat label="Entradas" value={brl(b.income)} /><Stat label="Saídas" value={brl(b.expense)} /><Stat label="Saldo" value={brl(b.balance)} /></>; }} /></TabsContent></Tabs></div>;
  return <div className="space-y-4">
    <SedeCrud store={store} kind="departamento" title="Departamentos" description="Cada departamento tem sua secretaria (integrantes e atas) e sua tesouraria." itemName="Departamento" canWrite={canWrite}
      fields={[{ key: "acronym", label: "Sigla", required: true }, { key: "audience", label: "Público" }, { key: "name", label: "Nome completo", wide: true }, { key: "leader", label: "Líder", type: "member" }]}
      columns={[{ key: "acronym", label: "Sigla" }, { key: "name", label: "Nome" }, { key: "audience", label: "Público" }, { key: "leader", label: "Líder" }, { key: "members", label: "Integrantes", value: (_d, r) => store.records.filter((x) => x.kind === "integrante" && x.data.departmentId === r.id).length }]}
      blockDelete={(r) => (store.records.some((x) => x.data.departmentId === r.id) || atas.records.some((x) => x.data.departmentId === r.id) ? "Este departamento ainda tem integrantes, atas ou lançamentos." : null)}
      rowActions={(r) => <Button variant="outline" size="sm" className="mr-1" onClick={() => setOpenId(r.id)}><FolderOpen className="h-4 w-4 mr-2" />Abrir</Button>} />
    {canWrite && !store.loading && !store.error && !hasAny && <Button variant="outline" onClick={() => void seed()}>Criar os 6 departamentos da igreja</Button>}
  </div>;
}
