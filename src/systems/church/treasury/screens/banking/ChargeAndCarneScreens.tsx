import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Download,
  Mail,
  MessageCircle,
  Printer,
  QrCode,
  Search,
  Ticket,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { useTreasuryReceiptOpener } from "../../components/ThermalReceiptModalBridge";
import { generatePixBrCode } from "../../pixAndOfxUtils";
import { formatChartLabel } from "../../treasuryDefaults";
import {
  escapeHtml,
  extractPlanCode,
  fmtCurrency,
  fmtDateBr,
  openPrintableHtmlDocument,
} from "../../treasuryEngine";
import { TreasuryScheduleItem } from "../../treasuryTypes";
import { useChurchTreasury } from "../../useChurchTreasuryStore";

export const GenerateChargesTab = ({
  onOpenPrintTab,
}: {
  onOpenPrintTab?: () => void;
}) => {
  const { toast } = useToast();
  const {
    store,
    members,
    congregationsList,
    effectiveCongregation,
    canWrite,
    addSchedules,
  } = useChurchTreasury();

  const [step, setStep] = useState<1 | 2>(1);
  const [congregation, setCongregation] = useState(effectiveCongregation.congregation);
  const [integrator, setIntegrator] = useState("PIX Direto (EMV BR Code - Tarifa R$ 0)");
  const [bankAccount, setBankAccount] = useState(
    store.checkingAccounts.find((a) => a.pixKey || a.emitsBoleto)?.name ||
      store.defaults.defaultBankAccount
  );
  const [department, setDepartment] = useState(store.defaults.defaultDepartment);
  const [accountPlan, setAccountPlan] = useState(
    store.chartOfAccounts.find((c) => c.allowsBoleto)
      ? formatChartLabel(store.chartOfAccounts.find((c) => c.allowsBoleto)!)
      : store.defaults.defaultPurpose
  );
  const [docType, setDocType] = useState("Carnê / Boleto");

  // Passo 2
  const [roleFilter, setRoleFilter] = useState("TODOS");
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [amount, setAmount] = useState("100,00");
  const [firstDue, setFirstDue] = useState(new Date().toISOString().slice(0, 10));
  const [installments, setInstallments] = useState("12");
  const [description, setDescription] = useState("Carnê de Contribuição / Anuidade");

  const analyticCredits = useMemo(
    () =>
      store.chartOfAccounts
        .filter((c) => c.active && c.level === "analitica" && c.kind === "credito")
        .map(formatChartLabel),
    [store.chartOfAccounts]
  );

  const eligibleMembers = useMemo(
    () =>
      members.filter((m) => {
        if (m.status !== "Ativo") return false;
        if (congregation !== "TODAS" && m.congregation !== congregation) return false;
        if (roleFilter !== "TODOS" && m.role !== roleFilter) return false;
        return true;
      }),
    [members, congregation, roleFilter]
  );

  const handleGenerate = async () => {
    const val = parseFloat(amount.replace(/\./g, "").replace(",", "."));
    const numInst = Math.min(12, Math.max(1, parseInt(installments, 10) || 1));
    if (!Number.isFinite(val) || val <= 0 || selectedMemberIds.length === 0) {
      toast({
        variant: "destructive",
        title: "Selecione ao menos 1 contribuinte e informe o valor das parcelas",
      });
      return;
    }

    const accObj = store.checkingAccounts.find((a) => a.name === bankAccount);
    const baseDate = new Date(`${firstDue}T12:00:00`);
    const drafts: Omit<TreasuryScheduleItem, "id" | "launchNumber" | "createdAtIso" | "createdByName">[] = [];
    let docCounter = store.nextLaunchNumber + store.schedules.length;

    for (const mId of selectedMemberIds) {
      const m = members.find((x) => x.id === mId);
      if (!m) continue;
      for (let i = 0; i < numInst; i++) {
        const dt = new Date(baseDate.getFullYear(), baseDate.getMonth() + i, baseDate.getDate());
        const dueIso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
          dt.getDate()
        ).padStart(2, "0")}`;
        const docNum = String(docCounter++).padStart(6, "0");
        const pixPayload = accObj?.pixKey
          ? generatePixBrCode({
              pixKey: accObj.pixKey,
              merchantName: store.defaults.churchHeader.churchName,
              amount: val,
              txid: `CAR${docNum}`,
            })
          : undefined;

        drafts.push({
          documentNumber: docNum,
          issueDate: new Date().toISOString().slice(0, 10),
          dueDate: dueIso,
          referenceMonth: dueIso.slice(0, 7),
          type: "receber",
          congregation: m.congregation || congregation,
          bankAccount,
          department,
          accountPlanCode: extractPlanCode(accountPlan),
          category: accountPlan,
          documentType: docType,
          paymentMethod: "Boleto / Carnê",
          personType: "Pessoa",
          memberId: m.id,
          memberMatricula: m.matricula,
          personName: m.name,
          personRole: m.role,
          personCpf: m.cpf,
          personAddress: m.address,
          personPhone: m.phone,
          personEmail: m.email,
          description: `${description} (${i + 1}/${numInst})`,
          originalAmount: Math.round(val * 100) / 100,
          status: "aberto",
          integrator,
          installmentLabel: `${i + 1}/${numInst}`,
          pixPayload,
        });
      }
    }

    const res = await addSchedules(drafts, `${drafts.length} carnê(s)/título(s) PIX gerado(s)`);
    if (res) {
      setSelectedMemberIds([]);
      if (onOpenPrintTab) onOpenPrintTab();
    }
  };

  return (
    <div className="bg-[#eef2f6] min-h-[calc(100vh-110px)] flex flex-col justify-between text-xs text-slate-900">
      <div className="p-6 max-w-4xl mx-auto w-full space-y-4">
        {step === 1 ? (
          <div className="space-y-3">
            <div>
              <Label className="text-[11px] text-slate-600">Igreja *</Label>
              <Select value={congregation} onValueChange={setCongregation}>
                <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODAS">Todas as Igrejas</SelectItem>
                  {congregationsList.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="max-w-xl mx-auto space-y-3 pt-2">
              <div>
                <Label className="text-[11px] text-slate-600">Integradora</Label>
                <Select value={integrator} onValueChange={setIntegrator}>
                  <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PIX Direto (EMV BR Code - Tarifa R$ 0)">PIX Direto (EMV BR Code - Tarifa R$ 0)</SelectItem>
                    <SelectItem value="Remessa CNAB 400 (Manual Banco)">Remessa CNAB 400 (Manual Banco)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[11px] text-slate-600">Conta Corrente *</Label>
                <Select value={bankAccount} onValueChange={setBankAccount}>
                  <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {store.checkingAccounts.map((a) => (
                      <SelectItem key={a.id} value={a.name}>
                        {a.name} {a.pixKey ? `(PIX: ${a.pixKey})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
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
                <Label className="text-[11px] text-slate-600">Plano de Contas *</Label>
                <Select value={accountPlan} onValueChange={setAccountPlan}>
                  <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {analyticCredits.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[11px] text-slate-600">Tipo do Documento *</Label>
                <Select value={docType} onValueChange={setDocType}>
                  <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {store.catalogs.documentTypes.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 bg-white p-3 rounded border border-slate-300">
              <div>
                <Label className="text-[11px]">Valor Parcela (R$) *</Label>
                <Input value={amount} onChange={(e) => setAmount(e.target.value)} className="h-8 text-xs mt-1 font-mono" />
              </div>
              <div>
                <Label className="text-[11px]">1º Vencimento *</Label>
                <Input type="date" value={firstDue} onChange={(e) => setFirstDue(e.target.value)} className="h-8 text-xs mt-1" />
              </div>
              <div>
                <Label className="text-[11px]">Parcelas (1 a 12) *</Label>
                <Input type="number" min={1} max={12} value={installments} onChange={(e) => setInstallments(e.target.value)} className="h-8 text-xs mt-1" />
              </div>
              <div>
                <Label className="text-[11px]">Filtrar Cargo</Label>
                <Select value={roleFilter} onValueChange={setRoleFilter}>
                  <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TODOS">Todos os Cargos</SelectItem>
                    {store.catalogs.contributorRoles.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-4">
                <Label className="text-[11px]">Descrição do Carnê / Cobrança</Label>
                <Input value={description} onChange={(e) => setDescription(e.target.value)} className="h-8 text-xs mt-1" />
              </div>
            </div>

            <div className="bg-white border border-slate-300 rounded max-h-64 overflow-y-auto">
              <div className="px-3 py-1.5 bg-[#dce3ec] flex items-center justify-between border-b border-slate-300">
                <span className="font-semibold">Selecione os Contribuintes ({selectedMemberIds.length} marcado(s))</span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-6 text-[11px]"
                  onClick={() =>
                    setSelectedMemberIds(
                      selectedMemberIds.length === eligibleMembers.length
                        ? []
                        : eligibleMembers.map((m) => m.id)
                    )
                  }
                >
                  {selectedMemberIds.length === eligibleMembers.length ? "Desmarcar todos" : "Marcar todos"}
                </Button>
              </div>
              <Table>
                <TableBody>
                  {eligibleMembers.map((m) => {
                    const checked = selectedMemberIds.includes(m.id);
                    return (
                      <TableRow
                        key={m.id}
                        className="cursor-pointer hover:bg-slate-50"
                        onClick={() =>
                          setSelectedMemberIds((prev) =>
                            checked ? prev.filter((x) => x !== m.id) : [...prev, m.id]
                          )
                        }
                      >
                        <TableCell className="w-10 py-1.5 text-center">
                          <Checkbox checked={checked} />
                        </TableCell>
                        <TableCell className="py-1.5 font-mono text-[11px] w-20">{m.matricula ?? "—"}</TableCell>
                        <TableCell className="py-1.5 text-[11px] font-medium">{m.name}</TableCell>
                        <TableCell className="py-1.5 text-[11px]">{m.role}</TableCell>
                        <TableCell className="py-1.5 text-[11px]">{m.congregation}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </div>

      <div className="bg-[#dfe5ec] border-t border-slate-300 px-4 py-2 flex justify-between items-center">
        <div>
          {step === 2 && (
            <Button type="button" size="sm" variant="outline" onClick={() => setStep(1)} className="h-8 bg-white text-xs">
              ← Voltar aos Parâmetros
            </Button>
          )}
        </div>
        {step === 1 ? (
          <Button
            type="button"
            size="sm"
            onClick={() => setStep(2)}
            className="h-8 bg-[#32465a] hover:bg-[#243444] text-white text-xs"
          >
            Dados do Boleto / Carnê <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            disabled={!canWrite || selectedMemberIds.length === 0}
            onClick={() => void handleGenerate()}
            className="h-8 bg-[#32465a] hover:bg-[#243444] text-white text-xs"
          >
            <QrCode className="h-3.5 w-3.5 mr-1.5" /> Gerar Carnês / Títulos PIX
          </Button>
        )}
      </div>
    </div>
  );
};

export const GenerateRemessaTab = () => {
  const { toast } = useToast();
  const { store, mutateStore } = useChurchTreasury();

  const [accountName, setAccountName] = useState(
    store.checkingAccounts.find((a) => a.generatesRemessa)?.name ||
      store.checkingAccounts[0]?.name ||
      "BANCO DO BRASIL — C/C"
  );
  const [queried, setQueried] = useState(true);

  const selectedAcc = store.checkingAccounts.find((a) => a.name === accountName);
  const pendingTitles = useMemo(
    () =>
      queried
        ? store.schedules.filter(
            (s) => s.status === "aberto" && s.type === "receber" && s.bankAccount === accountName && !s.remessaNumber
          )
        : [],
    [queried, store.schedules, accountName]
  );

  const nextRemNum = store.nextRemessaNumber || 1;
  const remFileName = `REM_${String(nextRemNum).padStart(5, "0")}_${new Date().toISOString().slice(0, 10).replace(/-/g, "")}.CSV`;

  const handleDownloadRemessa = async () => {
    if (pendingTitles.length === 0) {
      toast({ variant: "destructive", title: "Não há títulos em aberto sem remessa nesta conta" });
      return;
    }

    const header = "DtLcto;Documento;Vencimento;Valor;Pagador;CPF;Endereco\n";
    const lines = pendingTitles
      .map(
        (t) =>
          `${fmtDateBr(t.issueDate)};${t.documentNumber};${fmtDateBr(t.dueDate)};${t.originalAmount.toFixed(
            2
          )};"${t.personName}";"${t.personCpf || ""}";"${t.personAddress || ""}"`
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + header + lines], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = remFileName;
    a.click();
    URL.revokeObjectURL(url);

    const ids = new Set(pendingTitles.map((t) => t.id));
    await mutateStore(
      (prev) => ({
        ...prev,
        nextRemessaNumber: nextRemNum + 1,
        schedules: prev.schedules.map((s) =>
          ids.has(s.id) ? { ...s, remessaNumber: nextRemNum, remessaDate: new Date().toISOString().slice(0, 10) } : s
        ),
      }),
      `Arquivo ${remFileName} gerado (${pendingTitles.length} títulos)`
    );
  };

  return (
    <div className="bg-[#eef2f6] min-h-[calc(100vh-110px)] flex flex-col justify-between text-xs text-slate-900">
      <div className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-8">
            <Label className="text-[11px] text-slate-600">Conta Corrente *</Label>
            <Select value={accountName} onValueChange={setAccountName}>
              <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
              <SelectContent>
                {store.checkingAccounts.map((a) => <SelectItem key={a.id} value={a.name}>{a.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-4">
            <Label className="text-[11px] text-slate-600">Banco</Label>
            <Input value={selectedAcc?.bankName || "PIX / Manual"} disabled className="h-8 text-xs bg-slate-100 mt-0.5" />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-600">Informações do arquivo de remessa a ser gerado</div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 bg-white border border-slate-300 rounded p-2.5">
            <div><span className="text-[10px] text-slate-500 block">Qtde de Boletos</span><strong className="font-mono">{pendingTitles.length}</strong></div>
            <div><span className="text-[10px] text-slate-500 block">Última Remessa</span><strong className="font-mono">{Math.max(0, nextRemNum - 1)}</strong></div>
            <div><span className="text-[10px] text-slate-500 block">Nº Remessa</span><strong className="font-mono">{nextRemNum}</strong></div>
            <div><span className="text-[10px] text-slate-500 block">Nº Remessa Dia</span><strong className="font-mono">1</strong></div>
            <div><span className="text-[10px] text-slate-500 block">Nome do Arquivo a ser gerado</span><strong className="font-mono text-[11px]">{remFileName}</strong></div>
          </div>
        </div>

        <div className="bg-white border border-slate-300 rounded min-h-[240px] overflow-auto">
          <Table>
            <TableHeader className="bg-[#dce3ec]">
              <TableRow>
                <TableHead className="text-[11px]">Dt Lcto</TableHead>
                <TableHead className="text-[11px]">Nº Documento</TableHead>
                <TableHead className="text-[11px]">Vencimento</TableHead>
                <TableHead className="text-right text-[11px]">Valor</TableHead>
                <TableHead className="text-[11px]">Pagador</TableHead>
                <TableHead className="text-[11px]">CPF</TableHead>
                <TableHead className="text-[11px]">Logradouro</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pendingTitles.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-10 text-slate-500">
                    Não existem dados a serem exibidos.
                  </TableCell>
                </TableRow>
              ) : (
                pendingTitles.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="py-1.5 text-[11px]">{fmtDateBr(t.issueDate)}</TableCell>
                    <TableCell className="py-1.5 font-mono text-[11px]">{t.documentNumber}</TableCell>
                    <TableCell className="py-1.5 text-[11px]">{fmtDateBr(t.dueDate)}</TableCell>
                    <TableCell className="py-1.5 text-right font-mono text-[11px]">{fmtCurrency(t.originalAmount)}</TableCell>
                    <TableCell className="py-1.5 text-[11px]">{t.personName}</TableCell>
                    <TableCell className="py-1.5 text-[11px]">{t.personCpf || "—"}</TableCell>
                    <TableCell className="py-1.5 text-[11px]">{t.personAddress || "—"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="bg-[#dfe5ec] border-t border-slate-300 px-3 py-2 flex justify-end gap-2">
        <Button type="button" size="sm" onClick={() => setQueried(true)} className="h-8 bg-[#32465a] hover:bg-[#243444] text-white text-xs">
          <Search className="h-3.5 w-3.5 mr-1.5" /> Consultar
        </Button>
        <Button type="button" size="sm" onClick={() => void handleDownloadRemessa()} className="h-8 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs">
          <Download className="h-3.5 w-3.5 mr-1.5" /> Gerar Arquivo
        </Button>
      </div>
    </div>
  );
};

export const PrintChargesTab = () => {
  const { toast } = useToast();
  const { store, congregationsList } = useChurchTreasury();

  const [accountPlan, setAccountPlan] = useState("TODOS");
  const [congregation, setCongregation] = useState("TODAS");
  const [personQuery, setPersonQuery] = useState("");
  const [startDate, setStartDate] = useState(`${new Date().toISOString().slice(0, 7)}-01`);
  const [endDate, setEndDate] = useState(`${new Date().getFullYear()}-12-31`);
  const [remessaFilter, setRemessaFilter] = useState("");
  const [layoutMode, setLayoutMode] = useState<"carne_pix" | "boleto_a4">("carne_pix");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const analyticCredits = useMemo(
    () =>
      store.chartOfAccounts
        .filter((c) => c.active && c.level === "analitica" && c.kind === "credito")
        .map(formatChartLabel),
    [store.chartOfAccounts]
  );

  const rows = useMemo(
    () =>
      store.schedules.filter((s) => {
        if (s.type !== "receber") return false;
        if (accountPlan !== "TODOS" && s.category !== accountPlan) return false;
        if (congregation !== "TODAS" && s.congregation !== congregation) return false;
        if (startDate && s.dueDate < startDate) return false;
        if (endDate && s.dueDate > endDate) return false;
        if (remessaFilter && String(s.remessaNumber ?? "") !== remessaFilter) return false;
        if (personQuery.trim()) {
          const q = personQuery.trim().toLowerCase();
          if (!`${s.personName} ${s.memberMatricula ?? ""} ${s.documentNumber}`.toLowerCase().includes(q)) {
            return false;
          }
        }
        return true;
      }),
    [store.schedules, accountPlan, congregation, startDate, endDate, remessaFilter, personQuery]
  );

  const handlePrint = () => {
    const chosen = selectedIds.length > 0 ? rows.filter((r) => selectedIds.includes(r.id)) : rows;
    if (chosen.length === 0) {
      toast({ variant: "destructive", title: "Nenhum título disponível para impressão" });
      return;
    }

    const slipsHtml = chosen
      .map(
        (t) => `
      <div class="slip">
        <div class="stub">
          <strong>${escapeHtml(store.defaults.churchHeader.churchName)}</strong>
          <div>Doc: <strong>${escapeHtml(t.documentNumber)}</strong></div>
          <div>Venc: <strong>${escapeHtml(fmtDateBr(t.dueDate))}</strong></div>
          <div>Valor: <strong>${escapeHtml(fmtCurrency(t.originalAmount))}</strong></div>
          <div>Pagador: ${escapeHtml(t.personName)}</div>
          <div>${escapeHtml(t.installmentLabel || "Única")}</div>
        </div>
        <div class="main">
          <div style="display:flex;justify-content:space-between;border-bottom:1px solid #334155;padding-bottom:4px;margin-bottom:6px">
            <strong>${escapeHtml(store.defaults.churchHeader.churchName)} — ${escapeHtml(t.congregation)}</strong>
            <span>${layoutMode === "carne_pix" ? "CARNÊ DE CONTRIBUIÇÃO PIX" : "BOLETO / DEMONSTRATIVO"}</span>
          </div>
          <div><strong>Pagador:</strong> ${t.memberMatricula ? `#${t.memberMatricula} - ` : ""}${escapeHtml(t.personName)} | <strong>Plano:</strong> ${escapeHtml(t.category)}</div>
          <div><strong>Vencimento:</strong> ${escapeHtml(fmtDateBr(t.dueDate))} | <strong>Valor:</strong> ${escapeHtml(fmtCurrency(t.originalAmount))} | <strong>Documento:</strong> ${escapeHtml(t.documentNumber)}</div>
          ${
            t.pixPayload
              ? `<div class="pix"><strong>PIX Copia e Cola (Tarifa R$ 0):</strong><br/><code>${escapeHtml(t.pixPayload)}</code></div>`
              : `<div class="pix">Pagamento direto na Tesouraria informando o Nº Documento <strong>${escapeHtml(t.documentNumber)}</strong>.</div>`
          }
        </div>
      </div>`
      )
      .join("");

    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8" /><title>Impressão de Carnês</title>
    <style>
      @page { size: A4 portrait; margin: 10mm; }
      body { font-family: Arial, sans-serif; font-size: 8.5pt; color: #0f172a; }
      .slip { border: 1px solid #334155; display: grid; grid-template-columns: 52mm 1fr; margin-bottom: 8mm; page-break-inside: avoid; }
      .stub { border-right: 1px dashed #64748b; padding: 8px; background: #f8fafc; display: flex; flex-direction: column; gap: 4px; }
      .main { padding: 8px 10px; display: flex; flex-direction: column; gap: 5px; }
      .pix { background: #f1f5f9; border: 1px dashed #94a3b8; padding: 5px; font-size: 7.5pt; word-break: break-all; }
    </style></head><body>${slipsHtml}</body></html>`;
    openPrintableHtmlDocument(html);
  };

  return (
    <div className="bg-[#eef2f6] min-h-[calc(100vh-110px)] flex flex-col justify-between text-xs text-slate-900">
      <div className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-6">
            <Label className="text-[11px]">Plano de Contas</Label>
            <Select value={accountPlan} onValueChange={setAccountPlan}>
              <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="TODOS">Todos os Planos de Contas</SelectItem>
                {analyticCredits.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-6">
            <Label className="text-[11px]">Igreja / Congregação</Label>
            <Select value={congregation} onValueChange={setCongregation}>
              <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="TODAS">Todas</SelectItem>
                {congregationsList.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-4">
            <Label className="text-[11px]">Pessoa / Matrícula / Doc.</Label>
            <Input value={personQuery} onChange={(e) => setPersonQuery(e.target.value)} className="h-8 text-xs bg-white mt-0.5" />
          </div>
          <div className="sm:col-span-3">
            <Label className="text-[11px]">Período Inicial *</Label>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-8 text-xs bg-white mt-0.5" />
          </div>
          <div className="sm:col-span-3">
            <Label className="text-[11px]">Período Final *</Label>
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-8 text-xs bg-white mt-0.5" />
          </div>
          <div className="sm:col-span-2">
            <Label className="text-[11px]">Nº de Remessa</Label>
            <Input value={remessaFilter} onChange={(e) => setRemessaFilter(e.target.value)} className="h-8 text-xs bg-white mt-0.5" />
          </div>
        </div>

        <div className="bg-white border border-slate-300 rounded min-h-[240px] overflow-auto">
          <Table>
            <TableHeader className="bg-[#dce3ec]">
              <TableRow>
                <TableHead className="w-10 text-center text-[11px]">Sel.</TableHead>
                <TableHead className="text-[11px]">Nº Documento</TableHead>
                <TableHead className="text-[11px]">Matrícula</TableHead>
                <TableHead className="text-[11px]">Nome da Pessoa</TableHead>
                <TableHead className="text-[11px]">Vencimento</TableHead>
                <TableHead className="text-right text-[11px]">Valor</TableHead>
                <TableHead className="text-[11px]">Igreja</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-10 text-slate-500">
                    Não existem dados a serem exibidos.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((r) => {
                  const sel = selectedIds.includes(r.id);
                  return (
                    <TableRow
                      key={r.id}
                      onClick={() =>
                        setSelectedIds((prev) =>
                          sel ? prev.filter((x) => x !== r.id) : [...prev, r.id]
                        )
                      }
                      className={`cursor-pointer ${sel ? "bg-sky-100" : "hover:bg-slate-50"}`}
                    >
                      <TableCell className="py-1.5 text-center"><Checkbox checked={sel} /></TableCell>
                      <TableCell className="py-1.5 font-mono text-[11px]">{r.documentNumber}</TableCell>
                      <TableCell className="py-1.5 font-mono text-[11px]">{r.memberMatricula ?? "—"}</TableCell>
                      <TableCell className="py-1.5 text-[11px]">{r.personName}</TableCell>
                      <TableCell className="py-1.5 text-[11px]">{fmtDateBr(r.dueDate)}</TableCell>
                      <TableCell className="py-1.5 text-right font-mono text-[11px]">{fmtCurrency(r.originalAmount)}</TableCell>
                      <TableCell className="py-1.5 text-[11px]">{r.congregation}</TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="bg-[#dfe5ec] border-t border-slate-300 px-3 py-2 flex flex-wrap justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            size="sm"
            onClick={() =>
              toast({
                title: "Verificação de Cadastros",
                description: `${
                  rows.filter((r) => !r.personEmail && !r.personPhone).length
                } título(s) sem e-mail/telefone cadastrado.`,
              })
            }
            className="h-8 bg-[#32465a] hover:bg-[#243444] text-white text-xs"
          >
            <AlertCircle className="h-3.5 w-3.5 mr-1" /> Erros
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              const first = rows.find((r) => r.personEmail);
              if (!first) {
                toast({ title: "Nenhum título possui e-mail cadastrado" });
                return;
              }
              window.open(
                `mailto:${first.personEmail}?subject=${encodeURIComponent(
                  `Carnê / Contribuição #${first.documentNumber}`
                )}&body=${encodeURIComponent(
                  `Paz do Senhor, ${first.personName}! Segue código PIX Copia e Cola:\n${first.pixPayload || first.documentNumber}`
                )}`,
                "_blank"
              );
            }}
            className="h-8 bg-[#32465a] hover:bg-[#243444] text-white text-xs"
          >
            <Mail className="h-3.5 w-3.5 mr-1" /> Email
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Select value={layoutMode} onValueChange={(v) => setLayoutMode(v as "carne_pix" | "boleto_a4")}>
            <SelectTrigger className="h-8 w-40 bg-white border-slate-300 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="carne_pix">Carnê PIX Copia-e-Cola</SelectItem>
              <SelectItem value="boleto_a4">Boleto Demonstrativo A4</SelectItem>
            </SelectContent>
          </Select>
          <Button type="button" size="sm" onClick={handlePrint} className="h-8 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs">
            <Printer className="h-3.5 w-3.5 mr-1" /> Imprimir
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              const target = rows.find((r) => selectedIds.includes(r.id)) || rows.find((r) => r.personPhone);
              if (!target) {
                toast({ title: "Selecione um título ou cadastre o WhatsApp do contribuinte" });
                return;
              }
              const digits = (target.personPhone || "").replace(/\D/g, "");
              const msg = `A Paz do Senhor, ${target.personName}! Vencimento ${fmtDateBr(
                target.dueDate
              )} (${fmtCurrency(target.originalAmount)}). ${
                target.pixPayload ? `PIX Copia e Cola:\n${target.pixPayload}` : `Doc: ${target.documentNumber}`
              }`;
              window.open(`https://wa.me/${digits}?text=${encodeURIComponent(msg)}`, "_blank");
            }}
            className="h-8 bg-emerald-700 hover:bg-emerald-800 text-white text-xs"
          >
            <MessageCircle className="h-3.5 w-3.5 mr-1" /> Enviar WhatsApp
          </Button>
        </div>
      </div>
    </div>
  );
};

export const CarneReceiptModal = ({ onClose }: { onClose: () => void }) => {
  const { toast } = useToast();
  const { store, canWrite, settleScheduleItem } = useChurchTreasury();
  const { openReceipt, ReceiptModal } = useTreasuryReceiptOpener();

  const [docInput, setDocInput] = useState("");
  const [paidDate, setPaidDate] = useState(new Date().toISOString().slice(0, 10));
  const [paidVal, setPaidVal] = useState("");
  const [bankAccount, setBankAccount] = useState(store.defaults.defaultBankAccount);
  const [paymentMethod, setPaymentMethod] = useState("Dinheiro");

  const matched = useMemo(() => {
    const clean = docInput.trim().toLowerCase();
    if (!clean) return null;
    return (
      store.schedules.find(
        (s) =>
          s.status === "aberto" &&
          (s.documentNumber.toLowerCase() === clean ||
            `${s.memberMatricula ?? ""}` === clean)
      ) || null
    );
  }, [docInput, store.schedules]);

  const handleSettleCarne = async () => {
    if (!matched) {
      toast({ variant: "destructive", title: "Informe um Nº do Documento de carnê em aberto" });
      return;
    }
    const amt =
      parseFloat(paidVal.replace(/\./g, "").replace(",", ".")) || matched.originalAmount;
    const entry = await settleScheduleItem(matched.id, {
      paidDate,
      paidAmount: Math.round(amt * 100) / 100,
      bankAccount: bankAccount || matched.bankAccount,
      paymentMethod,
    });
    if (entry) {
      openReceipt(entry);
      setDocInput("");
      setPaidVal("");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#eef2f6] border border-slate-400 shadow-2xl rounded-sm overflow-hidden text-xs text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#e5e9ef] border-b border-slate-300 px-3 py-2 flex items-center justify-between">
          <span className="font-bold text-slate-800 flex items-center gap-1.5">
            <Ticket className="h-4 w-4 text-slate-700" />
            Recebimento de Carnê
          </span>
          <button type="button" onClick={onClose} className="p-0.5 rounded hover:bg-slate-300/60">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <div className="max-w-xs mx-auto text-center">
            <Label className="text-xs font-semibold text-slate-700">Nr. do Documento</Label>
            <Input
              value={docInput}
              onChange={(e) => {
                setDocInput(e.target.value);
                const f = store.schedules.find(
                  (s) => s.status === "aberto" && s.documentNumber.toLowerCase() === e.target.value.trim().toLowerCase()
                );
                if (f) {
                  setPaidVal(f.originalAmount.toFixed(2).replace(".", ","));
                  setBankAccount(f.bankAccount);
                }
              }}
              placeholder="Leia o código ou digite nº..."
              className="h-9 text-sm text-center font-mono bg-white mt-1 border-slate-400"
              autoFocus
            />
          </div>

          <div>
            <Label className="text-[11px] text-slate-600">Pagador</Label>
            <Input value={matched?.personName || ""} disabled className="h-8 text-xs bg-slate-100 mt-0.5" />
          </div>
          <div>
            <Label className="text-[11px] text-slate-600">Conta Corrente</Label>
            <Select value={bankAccount} onValueChange={setBankAccount}>
              <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
              <SelectContent>
                {store.catalogs.bankAccounts.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-[11px] text-slate-600">Igreja</Label>
            <Input value={matched?.congregation || ""} disabled className="h-8 text-xs bg-slate-100 mt-0.5" />
          </div>
          <div>
            <Label className="text-[11px] text-slate-600">Plano de Conta</Label>
            <Input value={matched?.category || ""} disabled className="h-8 text-xs bg-slate-100 mt-0.5" />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <div>
              <Label className="text-[10px] text-slate-500">Nº Documento</Label>
              <Input value={matched?.documentNumber || ""} disabled className="h-7 text-xs bg-slate-100 font-mono" />
            </div>
            <div>
              <Label className="text-[10px] text-slate-500">Vencimento</Label>
              <Input value={matched ? fmtDateBr(matched.dueDate) : ""} disabled className="h-7 text-xs bg-slate-100" />
            </div>
            <div>
              <Label className="text-[10px] text-slate-500">Valor Original</Label>
              <Input value={matched ? fmtCurrency(matched.originalAmount) : ""} disabled className="h-7 text-xs bg-slate-100 font-mono" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 items-end pt-2 border-t border-slate-300">
            <div>
              <Label className="text-[11px] text-slate-600">Data Pgto</Label>
              <Input type="date" value={paidDate} onChange={(e) => setPaidDate(e.target.value)} className="h-8 text-xs bg-white mt-0.5" />
            </div>
            <div>
              <Label className="text-[11px] text-slate-600">Valor Pago (R$)</Label>
              <Input value={paidVal} onChange={(e) => setPaidVal(e.target.value)} placeholder="0,00" className="h-8 text-xs bg-white mt-0.5 font-mono" />
            </div>
            <div>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger className="h-8 text-xs bg-white"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {store.catalogs.paymentMethods.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              type="button"
              disabled={!canWrite || !matched}
              onClick={() => void handleSettleCarne()}
              className="h-8 px-6 bg-[#32465a] hover:bg-[#243444] text-white text-xs"
            >
              <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" /> Gravar
            </Button>
          </div>
        </div>
      </div>
      <ReceiptModal />
    </div>
  );
};
