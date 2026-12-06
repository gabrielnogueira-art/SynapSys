import { useMemo, useRef, useState } from "react";
import { CheckCircle2, Save, Trash2, XCircle } from "lucide-react";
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
import { useToast } from "@/hooks/use-toast";
import { MemberLookupFields } from "../../components/MemberLookupPicker";
import { formatChartLabel } from "../../treasuryDefaults";
import { extractPlanCode, fmtCurrency } from "../../treasuryEngine";
import { useChurchTreasury } from "../../useChurchTreasuryStore";

interface BatchItemDraft {
  localId: string;
  mode: "talao" | "envelope";
  congregation: string;
  date: string;
  documentNumber: string;
  department: string;
  bankAccount: string;
  docType: string;
  paymentMethod: string;
  accountPlan: string;
  kind: "credito" | "debito";
  amount: number;
  history: string;
  matricula?: number;
  memberId?: string;
  memberRole?: string;
  memberName?: string;
}

export const BatchLaunchTab = () => {
  const { toast } = useToast();
  const {
    store,
    congregationsList,
    effectiveCongregation,
    canWrite,
    addEntries,
  } = useChurchTreasury();

  const [subTab, setSubTab] = useState<"talao" | "envelope" | "configurar">("talao");
  const [department, setDepartment] = useState(store.defaults.defaultDepartment);
  const [bankAccount, setBankAccount] = useState(store.defaults.defaultBankAccount);
  const [docType, setDocType] = useState("Talão");
  const [paymentMethod, setPaymentMethod] = useState(store.defaults.defaultPaymentMethod);

  const [congregation, setCongregation] = useState(effectiveCongregation.congregation);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [docNum, setDocNum] = useState("1");

  const analyticNodes = useMemo(
    () => store.chartOfAccounts.filter((c) => c.active && c.level === "analitica"),
    [store.chartOfAccounts]
  );

  const [selectedPlanLabel, setSelectedPlanLabel] = useState(() =>
    analyticNodes[0] ? formatChartLabel(analyticNodes[0]) : store.defaults.defaultPurpose
  );
  const [amount, setAmount] = useState("");
  const [history, setHistory] = useState("");
  const [matricula, setMatricula] = useState("");
  const [role, setRole] = useState("");
  const [memberId, setMemberId] = useState<string | undefined>();
  const [memberName, setMemberName] = useState("");

  const [queue, setQueue] = useState<BatchItemDraft[]>([]);
  const [selectedQueueId, setSelectedQueueId] = useState<string | null>(null);
  const valInputRef = useRef<HTMLInputElement>(null);

  const handleQueueItem = () => {
    const num = parseFloat(amount.replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(num) || num <= 0) {
      toast({ variant: "destructive", title: "Informe o Valor * para gravar no lote" });
      return;
    }

    const code = extractPlanCode(selectedPlanLabel);
    const node = analyticNodes.find((n) => n.code === code || formatChartLabel(n) === selectedPlanLabel);
    const kind = node?.kind ?? "credito";

    const item: BatchItemDraft = {
      localId: crypto.randomUUID(),
      mode: subTab === "envelope" ? "envelope" : "talao",
      congregation,
      date,
      documentNumber: docNum.trim() || String(queue.length + 1),
      department,
      bankAccount,
      docType: subTab === "envelope" ? "Envelope" : docType,
      paymentMethod,
      accountPlan: selectedPlanLabel,
      kind,
      amount: Math.round(num * 100) / 100,
      history:
        history.trim() ||
        (memberName.trim()
          ? `${matricula ? `${matricula} - ` : ""}${memberName.trim()}`
          : selectedPlanLabel),
      matricula: matricula ? parseInt(matricula, 10) || undefined : undefined,
      memberId,
      memberRole: role || undefined,
      memberName: memberName.trim() || undefined,
    };

    setQueue((prev) => [...prev, item]);
    // Prepare next item seamlessly for rapid keyboard entry
    const nextDocNum = /^\d+$/.test(docNum.trim())
      ? String(parseInt(docNum.trim(), 10) + 1)
      : docNum;
    setDocNum(nextDocNum);
    setAmount("");
    setHistory("");
    setMatricula("");
    setMemberId(undefined);
    setRole("");
    setMemberName("");
    setTimeout(() => valInputRef.current?.focus(), 40);
  };

  const totals = useMemo(() => {
    let talaoIn = 0;
    let talaoOut = 0;
    let envelopes = 0;
    for (const q of queue) {
      if (q.mode === "envelope") {
        envelopes += q.kind === "credito" ? q.amount : -q.amount;
      } else {
        if (q.kind === "credito") talaoIn += q.amount;
        else talaoOut += q.amount;
      }
    }
    return {
      talaoIn: Math.round(talaoIn * 100) / 100,
      talaoOut: Math.round(talaoOut * 100) / 100,
      envelopes: Math.round(envelopes * 100) / 100,
      net: Math.round((talaoIn - talaoOut + envelopes) * 100) / 100,
    };
  }, [queue]);

  const handleFinalizeBatch = async () => {
    if (queue.length === 0) {
      toast({ variant: "destructive", title: "Adicione ao menos um item ao lote antes de finalizar" });
      return;
    }
    const batchId = crypto.randomUUID();
    const drafts = queue.map((q) => ({
      type: q.kind === "credito" ? ("entrada" as const) : ("saida" as const),
      date: q.date,
      referenceMonth: `${q.date.slice(5, 7)}/${q.date.slice(0, 4)}`,
      congregation: q.congregation,
      bankAccount: q.bankAccount,
      department: q.department,
      documentType: q.docType,
      paymentMethod: q.paymentMethod,
      category: q.accountPlan,
      accountPlanCode: extractPlanCode(q.accountPlan),
      documentNumber: q.documentNumber,
      contributorMemberId: q.memberId,
      contributorMatricula: q.matricula,
      contributorRole: q.memberRole,
      contributorName: q.kind === "credito" ? q.memberName : undefined,
      description: q.history,
      amount: q.amount,
      origin: q.mode === "envelope" ? ("lote_envelope" as const) : ("lote_talao" as const),
      batchId,
    }));

    const created = await addEntries(drafts, {
      generateReceiptNumbers: true,
      toastTitle: `Lote finalizado (${drafts.length} lançamentos efetivados)`,
    });
    if (created) {
      setQueue([]);
      setSelectedQueueId(null);
    }
  };

  return (
    <div className="bg-[#eef2f6] min-h-[calc(100vh-110px)] flex flex-col text-xs text-slate-900">
      {/* Sub-abas: Talão | Envelopes | Configurar */}
      <div className="px-4 pt-2 flex gap-1 border-b border-slate-300 bg-[#e5e9ef]">
        {(
          [
            ["talao", "Talão"],
            ["envelope", "Envelopes"],
            ["configurar", "Configurar"],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setSubTab(k)}
            className={`px-3 py-1.5 rounded-t text-xs font-medium border border-b-0 ${
              subTab === k
                ? "bg-[#eef2f6] text-slate-900 border-slate-300 font-semibold"
                : "bg-[#d7dde6] text-slate-600 hover:bg-slate-200 border-transparent"
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {subTab === "configurar" ? (
        <div className="p-5 max-w-3xl space-y-3">
          <div className="p-4 bg-white border border-slate-300 rounded space-y-2">
            <h3 className="font-semibold text-sm">Padrões de Digitação em Lote</h3>
            <p className="text-slate-600">
              Use a tecla <strong>Enter</strong> no campo <em>Valor *</em> para gravar o item na fila do lote instantaneamente e pular para o próximo envelope ou folha de talão. Ao terminar, clique em <strong>Finalizar</strong> para consolidar todos os registros no Livro-Caixa.
            </p>
          </div>
        </div>
      ) : (
        <div className="p-4 flex-1 flex flex-col space-y-3">
          {/* Topo Fixo do Lote */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <div>
              <Label className="text-[11px] text-slate-600">Departamento *</Label>
              <Select value={department} onValueChange={setDepartment}>
                <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {store.catalogs.departments.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[11px] text-slate-600">Conta Corrente *</Label>
              <Select value={bankAccount} onValueChange={setBankAccount}>
                <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {store.catalogs.bankAccounts.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[11px] text-slate-600">Tipo Documento</Label>
              <Select value={docType} onValueChange={setDocType}>
                <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {store.catalogs.documentTypes.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[11px] text-slate-600">Espécie</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {store.catalogs.paymentMethods.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Linha de Digitação Contínua */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-6">
              <Label className="text-[11px] text-slate-600">Igreja *</Label>
              <Select
                disabled={effectiveCongregation.lockedByUser}
                value={congregation}
                onValueChange={setCongregation}
              >
                <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {congregationsList.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-3">
              <Label className="text-[11px] text-slate-600">Data *</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-8 text-xs bg-white mt-0.5" />
            </div>
            <div className="sm:col-span-3">
              <Label className="text-[11px] text-slate-600">Documento *</Label>
              <Input value={docNum} onChange={(e) => setDocNum(e.target.value)} className="h-8 text-xs bg-white mt-0.5 font-mono" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-6">
              <Label className="text-[11px] text-slate-600">Plano de Conta *</Label>
              <Select value={selectedPlanLabel} onValueChange={setSelectedPlanLabel}>
                <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {analyticNodes.map((n) => {
                    const lbl = formatChartLabel(n);
                    return (
                      <SelectItem key={n.id} value={lbl}>
                        [{n.kind === "credito" ? "+" : "-"}] {lbl}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-3">
              <Label className="text-[11px] text-slate-600">Valor *</Label>
              <Input
                ref={valInputRef}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleQueueItem();
                }}
                placeholder="0,00"
                className="h-8 text-xs bg-white mt-0.5 font-mono text-right"
              />
            </div>
            <div className="sm:col-span-3">
              <Label className="text-[11px] text-slate-600">Nº Lançamento Previsto</Label>
              <Input
                value={store.nextLaunchNumber + queue.length}
                disabled
                className="h-8 text-xs bg-slate-100 mt-0.5 font-mono text-right"
              />
            </div>
          </div>

          {subTab === "envelope" && (
            <MemberLookupFields
              matricula={matricula}
              role={role}
              name={memberName}
              onChangeMatricula={setMatricula}
              onChangeRole={setRole}
              onChangeName={setMemberName}
              onSelectMember={(m) => {
                setMemberId(m.id);
                setMatricula(m.matricula ? String(m.matricula) : "");
                setRole(m.role);
                setMemberName(m.name);
              }}
            />
          )}

          <div className="flex flex-wrap items-end gap-2.5">
            <div className="flex-1 min-w-[240px]">
              <Label className="text-[11px] text-slate-600">Histórico</Label>
              <Input
                value={history}
                onChange={(e) => setHistory(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleQueueItem();
                }}
                placeholder="Descrição ou número do envelope..."
                className="h-8 text-xs bg-white mt-0.5"
              />
            </div>
            <Button
              type="button"
              disabled={!canWrite}
              onClick={handleQueueItem}
              className="h-8 px-6 bg-[#1e2d3d] hover:bg-[#14202c] text-white text-xs"
            >
              <Save className="h-3.5 w-3.5 mr-1.5" /> Gravar
            </Button>
          </div>

          {/* Grade de Itens do Lote */}
          <div className="bg-white border border-slate-300 rounded flex-1 overflow-auto min-h-[170px]">
            <Table>
              <TableHeader className="bg-[#dce3ec]">
                <TableRow>
                  <TableHead className="text-[11px]">Doc.</TableHead>
                  <TableHead className="text-[11px]">Descrição / Plano / Histórico</TableHead>
                  <TableHead className="text-right text-[11px]">Valor</TableHead>
                  <TableHead className="text-[11px]">Espécie</TableHead>
                  <TableHead className="w-12 text-center text-[11px]">OP</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {queue.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-slate-500">
                      Não existem itens na fila do lote. Digite acima e clique em Gravar.
                    </TableCell>
                  </TableRow>
                ) : (
                  queue.map((q) => (
                    <TableRow
                      key={q.localId}
                      onClick={() => setSelectedQueueId(q.localId)}
                      className={`cursor-pointer ${
                        selectedQueueId === q.localId ? "bg-sky-100" : "hover:bg-slate-50"
                      }`}
                    >
                      <TableCell className="py-1.5 font-mono text-[11px]">{q.documentNumber}</TableCell>
                      <TableCell className="py-1.5 text-[11px]">
                        <span className="font-semibold">{q.accountPlan}</span> — {q.history}
                      </TableCell>
                      <TableCell className="py-1.5 text-right font-mono text-[11px]">
                        {q.amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell className="py-1.5 text-[11px]">{q.paymentMethod}</TableCell>
                      <TableCell
                        className={`py-1.5 text-center font-bold ${
                          q.kind === "credito" ? "text-emerald-700" : "text-rose-600"
                        }`}
                      >
                        {q.kind === "credito" ? "+" : "-"}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Quadro Resumo + Rodapé */}
          <div className="bg-white border border-slate-300 rounded p-2.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <div className="text-[10px] text-slate-500 uppercase">Total Receitas Talão</div>
              <div className="font-mono font-bold text-emerald-700">{fmtCurrency(totals.talaoIn)}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 uppercase">Total Despesas Talão</div>
              <div className="font-mono font-bold text-rose-600">{fmtCurrency(totals.talaoOut)}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 uppercase">Total Envelopes</div>
              <div className="font-mono font-bold text-sky-700">{fmtCurrency(totals.envelopes)}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 uppercase">Total Líquido ({queue.length} itens)</div>
              <div className="font-mono font-bold text-slate-950">{fmtCurrency(totals.net)}</div>
            </div>
          </div>
        </div>
      )}

      <div className="bg-[#dfe5ec] border-t border-slate-300 px-3 py-2 flex justify-end gap-2">
        <Button
          type="button"
          size="sm"
          disabled={!selectedQueueId}
          onClick={() => {
            setQueue((prev) => prev.filter((x) => x.localId !== selectedQueueId));
            setSelectedQueueId(null);
          }}
          className="h-8 bg-white hover:bg-rose-50 text-rose-700 border border-slate-300 text-xs"
        >
          <Trash2 className="h-3.5 w-3.5 mr-1" /> Excluir
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={!canWrite || queue.length === 0}
          onClick={() => void handleFinalizeBatch()}
          className="h-8 bg-[#32465a] hover:bg-[#243444] text-white text-xs"
        >
          <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Finalizar
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={queue.length === 0}
          onClick={() => {
            setQueue([]);
            setSelectedQueueId(null);
          }}
          className="h-8 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs"
        >
          <XCircle className="h-3.5 w-3.5 mr-1" /> Cancelar
        </Button>
      </div>
    </div>
  );
};
