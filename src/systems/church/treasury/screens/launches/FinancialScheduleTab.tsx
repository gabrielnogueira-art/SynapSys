import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { LedgerTopSummaryPanel } from "../../components/LedgerTopSummaryPanel";
import { MemberLookupFields } from "../../components/MemberLookupPicker";
import { useTreasuryReceiptOpener } from "../../components/ThermalReceiptModalBridge";
import { formatChartLabel } from "../../treasuryDefaults";
import {
  extractPlanCode,
  fmtDateBr,
  PeriodPreset,
  resolvePeriodRange,
} from "../../treasuryEngine";
import { TreasuryScheduleItem } from "../../treasuryTypes";
import { useChurchTreasury } from "../../useChurchTreasuryStore";

export const FinancialScheduleTab = () => {
  const { toast } = useToast();
  const {
    store,
    congregationsList,
    effectiveCongregation,
    canWrite,
    mutateStore,
    addSchedules,
    settleScheduleItem,
  } = useChurchTreasury();

  const { openReceipt, ReceiptModal } = useTreasuryReceiptOpener();
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>("Até Hoje");
  const [selectedAccount, setSelectedAccount] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState<"aberto" | "todos" | "baixado">("aberto");
  const [searchOpen, setSearchOpen] = useState(false);

  // Novo / Editar
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sType, setSType] = useState<"pagar" | "receber">("pagar");
  const [sDueDate, setSDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [sCongregation, setSCongregation] = useState(effectiveCongregation.congregation);
  const [sBankAccount, setSBankAccount] = useState(store.defaults.defaultBankAccount);
  const [sDepartment, setSDepartment] = useState(store.defaults.defaultDepartment);
  const [sCategory, setSCategory] = useState(store.defaults.defaultExpenseCategory);
  const [sPersonType, setSPersonType] = useState<"Fornecedor" | "Pessoa">("Fornecedor");
  const [sMatricula, setSMatricula] = useState("");
  const [sRole, setSRole] = useState("");
  const [sMemberId, setSMemberId] = useState<string | undefined>();
  const [sPersonName, setSPersonName] = useState("");
  const [sDesc, setSDesc] = useState("");
  const [sAmount, setSAmount] = useState("");
  const [sDocNum, setSDocNum] = useState("");
  const [sInstallments, setSInstallments] = useState("1");

  // Baixar modal
  const [settleOpen, setSettleOpen] = useState(false);
  const [settleDate, setSettleDate] = useState(new Date().toISOString().slice(0, 10));
  const [settleAmt, setSettleAmt] = useState("");
  const [settleAccount, setSettleAccount] = useState(store.defaults.defaultBankAccount);
  const [settleMethod, setSettleMethod] = useState("PIX");

  const analyticCredits = useMemo(
    () =>
      store.chartOfAccounts
        .filter((c) => c.active && c.level === "analitica" && c.kind === "credito")
        .map(formatChartLabel),
    [store.chartOfAccounts]
  );
  const analyticDebits = useMemo(
    () =>
      store.chartOfAccounts
        .filter((c) => c.active && c.level === "analitica" && c.kind === "debito")
        .map(formatChartLabel),
    [store.chartOfAccounts]
  );

  const range = resolvePeriodRange(periodPreset);

  const rows = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return store.schedules
      .filter((s) => {
        if (statusFilter !== "todos" && s.status !== statusFilter) return false;
        if (selectedAccount && s.bankAccount !== selectedAccount) return false;
        if (periodPreset !== "Até Hoje") {
          if (s.dueDate < range.start || s.dueDate > range.end) return false;
        }
        if (q) {
          const hay = `${s.documentNumber} ${s.personName} ${s.category} ${s.description}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [store.schedules, statusFilter, selectedAccount, periodPreset, range, searchText]);

  const activeSchedule = useMemo(
    () => rows.find((r) => r.id === selectedId) ?? null,
    [rows, selectedId]
  );

  const openNew = () => {
    setEditingId(null);
    setSType("pagar");
    setSDueDate(new Date().toISOString().slice(0, 10));
    setSCongregation(effectiveCongregation.congregation);
    setSBankAccount(store.defaults.defaultBankAccount);
    setSDepartment(store.defaults.defaultDepartment);
    setSCategory(analyticDebits[0] || store.defaults.defaultExpenseCategory);
    setSPersonType("Fornecedor");
    setSMatricula("");
    setSRole("");
    setSMemberId(undefined);
    setSPersonName("");
    setSDesc("");
    setSAmount("");
    setSDocNum("");
    setSInstallments("1");
    setFormOpen(true);
  };

  const openEdit = (s: TreasuryScheduleItem) => {
    setEditingId(s.id);
    setSType(s.type);
    setSDueDate(s.dueDate);
    setSCongregation(s.congregation);
    setSBankAccount(s.bankAccount);
    setSDepartment(s.department);
    setSCategory(s.category);
    setSPersonType(s.personType);
    setSMatricula(s.memberMatricula ? String(s.memberMatricula) : "");
    setSRole(s.personRole || "");
    setSMemberId(s.memberId);
    setSPersonName(s.personName);
    setSDesc(s.description);
    setSAmount(String(s.originalAmount.toFixed(2)).replace(".", ","));
    setSDocNum(s.documentNumber);
    setSInstallments("1");
    setFormOpen(true);
  };

  const handleSave = async () => {
    const val = parseFloat(sAmount.replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(val) || val <= 0 || !sPersonName.trim()) {
      toast({ variant: "destructive", title: "Preencha Pessoa/Fornecedor e Valor válido" });
      return;
    }

    if (editingId) {
      await mutateStore(
        (prev) => ({
          ...prev,
          schedules: prev.schedules.map((it) =>
            it.id === editingId
              ? {
                  ...it,
                  type: sType,
                  dueDate: sDueDate,
                  congregation: sCongregation,
                  bankAccount: sBankAccount,
                  department: sDepartment,
                  category: sCategory,
                  accountPlanCode: extractPlanCode(sCategory),
                  personType: sPersonType,
                  memberId: sMemberId,
                  memberMatricula: sMatricula ? parseInt(sMatricula, 10) || undefined : undefined,
                  personRole: sRole || undefined,
                  personName: sPersonName.trim(),
                  description: sDesc.trim() || sCategory,
                  originalAmount: Math.round(val * 100) / 100,
                  documentNumber: sDocNum.trim() || it.documentNumber,
                }
              : it
          ),
        }),
        "Programação atualizada"
      );
      setFormOpen(false);
      return;
    }

    const totalParcelas = Math.min(24, Math.max(1, parseInt(sInstallments, 10) || 1));
    const baseDate = new Date(`${sDueDate}T12:00:00`);
    const drafts: Omit<TreasuryScheduleItem, "id" | "launchNumber" | "createdAtIso" | "createdByName">[] = [];

    for (let i = 0; i < totalParcelas; i++) {
      const dt = new Date(baseDate.getFullYear(), baseDate.getMonth() + i, baseDate.getDate());
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
        dt.getDate()
      ).padStart(2, "0")}`;
      const baseDoc = sDocNum.trim() || `PRG-${Date.now().toString().slice(-5)}`;
      drafts.push({
        documentNumber: totalParcelas > 1 ? `${baseDoc}/${i + 1}` : baseDoc,
        issueDate: new Date().toISOString().slice(0, 10),
        dueDate: iso,
        referenceMonth: iso.slice(0, 7),
        type: sType,
        congregation: sCongregation,
        bankAccount: sBankAccount,
        department: sDepartment,
        accountPlanCode: extractPlanCode(sCategory),
        category: sCategory,
        documentType: "Programação Financeira",
        personType: sPersonType,
        memberId: sMemberId,
        memberMatricula: sMatricula ? parseInt(sMatricula, 10) || undefined : undefined,
        personRole: sRole || undefined,
        personName: sPersonName.trim(),
        description: sDesc.trim() || sCategory,
        originalAmount: Math.round(val * 100) / 100,
        status: "aberto",
        installmentLabel: totalParcelas > 1 ? `${i + 1}/${totalParcelas}` : undefined,
      });
    }

    const res = await addSchedules(drafts, `${totalParcelas} título(s) programado(s)`);
    if (res) setFormOpen(false);
  };

  const handleSettle = async () => {
    if (!activeSchedule) return;
    const val = parseFloat(settleAmt.replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(val) || val <= 0) {
      toast({ variant: "destructive", title: "Informe o valor pago" });
      return;
    }
    const createdEntry = await settleScheduleItem(activeSchedule.id, {
      paidDate: settleDate,
      paidAmount: Math.round(val * 100) / 100,
      bankAccount: settleAccount,
      paymentMethod: settleMethod,
    });
    if (createdEntry) {
      setSettleOpen(false);
      if (createdEntry.type === "entrada" && store.defaults.autoOpenReceiptOnSave) {
        openReceipt(createdEntry);
      }
    }
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-110px)] bg-[#eef2f6] text-slate-900 text-xs">
      <div className="p-2.5 space-y-2 flex-1 flex flex-col">
        <LedgerTopSummaryPanel
          mode="programacao"
          periodPreset={periodPreset}
          onChangePeriodPreset={setPeriodPreset}
          selectedAccountName={selectedAccount}
          onSelectAccountName={setSelectedAccount}
        />

        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-600">
              Exibindo <strong>{rows.length}</strong> título(s)
            </span>
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as "aberto" | "todos" | "baixado")}>
              <SelectTrigger className="h-7 w-36 bg-white border-slate-300 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="aberto">Em Aberto</SelectItem>
                <SelectItem value="baixado">Já Baixados</SelectItem>
                <SelectItem value="todos">Todos</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="bg-white border border-slate-300 rounded flex-1 overflow-auto min-h-[300px]">
          <Table>
            <TableHeader className="bg-[#dce3ec] sticky top-0 z-10">
              <TableRow>
                <TableHead className="w-12 text-center text-[11px]">Sel.</TableHead>
                <TableHead className="text-[11px]">Documento</TableHead>
                <TableHead className="text-[11px]">Vencimento</TableHead>
                <TableHead className="text-[11px]">Conta Corrente</TableHead>
                <TableHead className="text-[11px]">Plano de Conta</TableHead>
                <TableHead className="text-[11px]">Histórico / Pessoa</TableHead>
                <TableHead className="text-[11px]">Situação</TableHead>
                <TableHead className="text-[11px] text-right">Valor</TableHead>
                <TableHead className="w-10 text-center text-[11px]">+/-</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-12 text-slate-500">
                    Não existem dados a serem exibidos.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((s) => {
                  const sel = selectedId === s.id;
                  return (
                    <TableRow
                      key={s.id}
                      onClick={() => setSelectedId(sel ? null : s.id)}
                      className={`cursor-pointer ${sel ? "bg-sky-100" : "hover:bg-slate-50"}`}
                    >
                      <TableCell className="py-1.5 text-center" onClick={(e) => e.stopPropagation()}>
                        <Checkbox checked={sel} onCheckedChange={() => setSelectedId(sel ? null : s.id)} />
                      </TableCell>
                      <TableCell className="py-1.5 font-mono text-[11px]">{s.documentNumber}</TableCell>
                      <TableCell className="py-1.5 text-[11px]">{fmtDateBr(s.dueDate)}</TableCell>
                      <TableCell className="py-1.5 text-[11px]">{s.bankAccount}</TableCell>
                      <TableCell className="py-1.5 text-[11px]">{s.category}</TableCell>
                      <TableCell className="py-1.5 text-[11px]">
                        {s.personName} — {s.description}
                      </TableCell>
                      <TableCell className="py-1.5 text-[11px] uppercase">{s.status}</TableCell>
                      <TableCell className="py-1.5 text-right font-mono text-[11px]">
                        {s.originalAmount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell
                        className={`py-1.5 text-center font-bold ${
                          s.type === "receber" ? "text-emerald-700" : "text-rose-600"
                        }`}
                      >
                        {s.type === "receber" ? "+" : "-"}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Barra Inferior: Novo | Baixar | Editar | Excluir | Recibo | Mini Recibo | Pesquisar */}
      <div className="bg-[#dfe5ec] border-t border-slate-300 px-2.5 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            disabled={!canWrite}
            onClick={openNew}
            className="h-8 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs"
          >
            <Plus className="h-3.5 w-3.5 mr-1 text-emerald-700" /> Novo
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!canWrite || !activeSchedule || activeSchedule.status !== "aberto"}
            onClick={() => {
              if (!activeSchedule) return;
              setSettleDate(new Date().toISOString().slice(0, 10));
              setSettleAmt(activeSchedule.originalAmount.toFixed(2).replace(".", ","));
              setSettleAccount(activeSchedule.bankAccount);
              setSettleOpen(true);
            }}
            className="h-8 bg-[#32465a] hover:bg-[#243444] text-white text-xs"
          >
            <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Baixar
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!canWrite || !activeSchedule}
            onClick={() => activeSchedule && openEdit(activeSchedule)}
            className="h-8 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs"
          >
            <Pencil className="h-3.5 w-3.5 mr-1 text-amber-600" /> Editar
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!canWrite || !activeSchedule}
            onClick={async () => {
              if (!activeSchedule) return;
              await mutateStore(
                (prev) => ({
                  ...prev,
                  schedules: prev.schedules.filter((x) => x.id !== activeSchedule.id),
                }),
                "Título excluído"
              );
              setSelectedId(null);
            }}
            className="h-8 bg-white hover:bg-rose-50 text-rose-700 border border-slate-300 text-xs"
          >
            <Trash2 className="h-3.5 w-3.5 mr-1" /> Excluir
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            disabled={!activeSchedule?.settledEntryId}
            onClick={() => {
              const entry = store.entries.find((e) => e.id === activeSchedule?.settledEntryId);
              if (entry) openReceipt(entry);
            }}
            className="h-8 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs"
          >
            <Printer className="h-3.5 w-3.5 mr-1" /> Recibo
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setSearchOpen(true)}
            className="h-8 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs"
          >
            <Search className="h-3.5 w-3.5 mr-1" /> Pesquisar
          </Button>
        </div>
      </div>

      {/* Modal Nova/Editar Programação */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-sm">
              {editingId ? "Editar Título Programado" : "Nova Programação Financeira"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <Label className="text-xs">Natureza *</Label>
                <Select
                  value={sType}
                  onValueChange={(v) => {
                    const nt = v as "pagar" | "receber";
                    setSType(nt);
                    setSCategory(
                      nt === "receber"
                        ? analyticCredits[0] || store.defaults.defaultPurpose
                        : analyticDebits[0] || store.defaults.defaultExpenseCategory
                    );
                    setSPersonType(nt === "receber" ? "Pessoa" : "Fornecedor");
                  }}
                >
                  <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pagar">A Pagar (Despesa)</SelectItem>
                    <SelectItem value="receber">A Receber (Receita)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Igreja *</Label>
                <Select value={sCongregation} onValueChange={setSCongregation}>
                  <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {congregationsList.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Conta Corrente *</Label>
                <Select value={sBankAccount} onValueChange={setSBankAccount}>
                  <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {store.catalogs.bankAccounts.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <Label className="text-xs">Plano de Contas *</Label>
                <Select value={sCategory} onValueChange={setSCategory}>
                  <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(sType === "receber" ? analyticCredits : analyticDebits).map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Departamento</Label>
                <Select value={sDepartment} onValueChange={setSDepartment}>
                  <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {store.catalogs.departments.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {sPersonType === "Pessoa" ? (
              <MemberLookupFields
                matricula={sMatricula}
                role={sRole}
                name={sPersonName}
                onChangeMatricula={setSMatricula}
                onChangeRole={setSRole}
                onChangeName={setSPersonName}
                onSelectMember={(m) => {
                  setSMemberId(m.id);
                  setSMatricula(m.matricula ? String(m.matricula) : "");
                  setSRole(m.role);
                  setSPersonName(m.name);
                }}
              />
            ) : (
              <div>
                <Label className="text-xs">Fornecedor / Beneficiário *</Label>
                <Input value={sPersonName} onChange={(e) => setSPersonName(e.target.value)} placeholder="Ex: Concessionária de Energia, Imobiliária..." className="h-8 text-xs mt-1" />
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <Label className="text-xs">1º Vencimento *</Label>
                <Input type="date" value={sDueDate} onChange={(e) => setSDueDate(e.target.value)} className="h-8 text-xs mt-1" />
              </div>
              <div>
                <Label className="text-xs">Valor (R$) *</Label>
                <Input value={sAmount} onChange={(e) => setSAmount(e.target.value)} placeholder="0,00" className="h-8 text-xs mt-1 font-mono" />
              </div>
              <div>
                <Label className="text-xs">Nº Documento</Label>
                <Input value={sDocNum} onChange={(e) => setSDocNum(e.target.value)} className="h-8 text-xs mt-1" />
              </div>
              {!editingId && (
                <div>
                  <Label className="text-xs">Parcelas Mensais</Label>
                  <Input type="number" min={1} max={24} value={sInstallments} onChange={(e) => setSInstallments(e.target.value)} className="h-8 text-xs mt-1" />
                </div>
              )}
            </div>

            <div>
              <Label className="text-xs">Histórico / Observação</Label>
              <Input value={sDesc} onChange={(e) => setSDesc(e.target.value)} className="h-8 text-xs mt-1" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setFormOpen(false)}>Cancelar</Button>
            <Button size="sm" onClick={() => void handleSave()}>Salvar Programação</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Baixar Título */}
      <Dialog open={settleOpen} onOpenChange={setSettleOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm">Baixar Título Programado</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="p-2.5 rounded bg-slate-50 border">
              <div className="font-semibold">{activeSchedule?.personName}</div>
              <div className="text-slate-600">{activeSchedule?.category} — Doc: {activeSchedule?.documentNumber}</div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <Label className="text-xs">Data Pagamento *</Label>
                <Input type="date" value={settleDate} onChange={(e) => setSettleDate(e.target.value)} className="h-8 text-xs mt-1" />
              </div>
              <div>
                <Label className="text-xs">Valor Pago (R$) *</Label>
                <Input value={settleAmt} onChange={(e) => setSettleAmt(e.target.value)} className="h-8 text-xs mt-1 font-mono" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <Label className="text-xs">Conta Corrente *</Label>
                <Select value={settleAccount} onValueChange={setSettleAccount}>
                  <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {store.catalogs.bankAccounts.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Espécie *</Label>
                <Select value={settleMethod} onValueChange={setSettleMethod}>
                  <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {store.catalogs.paymentMethods.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setSettleOpen(false)}>Cancelar</Button>
            <Button size="sm" onClick={() => void handleSettle()}>Confirmar Baixa</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="text-sm">Filtrar Programação</DialogTitle></DialogHeader>
          <Input value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="Pessoa, fornecedor, nº documento..." className="h-8 text-xs" />
          <DialogFooter><Button size="sm" onClick={() => setSearchOpen(false)}>Aplicar</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <ReceiptModal />
    </div>
  );
};
