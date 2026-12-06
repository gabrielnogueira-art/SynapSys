import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Download,
  Landmark,
  Paperclip,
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
import {
  buildTreasuryCsv,
  suggestAccountPlanForRole,
} from "@/systems/church/churchMetrics";
import { LedgerTopSummaryPanel } from "../../components/LedgerTopSummaryPanel";
import { MemberLookupFields } from "../../components/MemberLookupPicker";
import {
  AttachmentMetadataDialog,
  AttachmentMetadataResult,
  useTreasuryReceiptOpener,
} from "../../components/ThermalReceiptModalBridge";
import { formatChartLabel } from "../../treasuryDefaults";
import {
  buildStandardPrintableReportHtml,
  extractPlanCode,
  fmtCurrency,
  fmtDateBr,
  openPrintableHtmlDocument,
  PeriodPreset,
  resolvePeriodRange,
} from "../../treasuryEngine";
import { TreasuryEntry } from "../../treasuryTypes";
import { useChurchTreasury } from "../../useChurchTreasuryStore";

export const FinancialLedgerTab = () => {
  const { toast } = useToast();
  const {
    store,
    congregationsList,
    effectiveCongregation,
    canWrite,
    operatorInfo,
    addEntries,
    updateEntry,
    deleteEntry,
  } = useChurchTreasury();

  const { openReceipt, ReceiptModal } = useTreasuryReceiptOpener();
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>("Mês Atual");
  const [selectedAccount, setSelectedAccount] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [receiptStyle, setReceiptStyle] = useState<"80mm" | "58mm" | "A4">("80mm");

  // Search/Filter modal
  const [searchOpen, setSearchOpen] = useState(false);
  const [filterText, setFilterText] = useState("");
  const [filterCong, setFilterCong] = useState("TODAS");
  const [filterType, setFilterType] = useState<"todos" | "entrada" | "saida">("todos");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  // New/Edit modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fType, setFType] = useState<"entrada" | "saida">("entrada");
  const [fDate, setFDate] = useState(new Date().toISOString().slice(0, 10));
  const [fRefMonth, setFRefMonth] = useState(
    `${String(new Date().getMonth() + 1).padStart(2, "0")}/${new Date().getFullYear()}`
  );
  const [fCongregation, setFCongregation] = useState(effectiveCongregation.congregation);
  const [fBankAccount, setFBankAccount] = useState(store.defaults.defaultBankAccount);
  const [fDepartment, setFDepartment] = useState(store.defaults.defaultDepartment);
  const [fDocType, setFDocType] = useState(store.defaults.defaultDocumentType);
  const [fMethod, setFMethod] = useState(store.defaults.defaultPaymentMethod);
  const [fCategory, setFCategory] = useState(store.defaults.defaultPurpose);
  const [fDocNum, setFDocNum] = useState("");
  const [fMatricula, setFMatricula] = useState("");
  const [fMemberId, setFMemberId] = useState<string | undefined>();
  const [fRole, setFRole] = useState("");
  const [fPersonName, setFPersonName] = useState("");
  const [fDesc, setFDesc] = useState("");
  const [fAmount, setFAmount] = useState("");
  const [fAttachMeta, setFAttachMeta] = useState<AttachmentMetadataResult | undefined>();
  const [attachModalOpen, setAttachModalOpen] = useState(false);

  // Transfer / Deposit modal
  const [transferMode, setTransferMode] = useState<"transferencia" | "deposito" | null>(null);
  const [tSourceAccount, setTSourceAccount] = useState("CAIXA");
  const [tTargetAccount, setTTargetAccount] = useState(
    store.checkingAccounts.find((a) => a.accountType !== "CAIXA")?.name ||
      store.checkingAccounts[0]?.name ||
      "BANCO DO BRASIL — C/C"
  );
  const [tAmount, setTAmount] = useState("");
  const [tDate, setTDate] = useState(new Date().toISOString().slice(0, 10));
  const [tDocNum, setTDocNum] = useState("");
  const [tMemo, setTMemo] = useState("");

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

  const range = resolvePeriodRange(periodPreset, new Date(), customStart, customEnd);

  const rows = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return store.entries
      .filter((e) => {
        if (selectedAccount && (e.bankAccount || "CAIXA") !== selectedAccount) return false;
        if (filterCong !== "TODAS" && e.congregation !== filterCong) return false;
        if (filterType !== "todos" && e.type !== filterType) return false;
        if (range.start && e.date < range.start) return false;
        if (range.end && e.date > range.end) return false;
        if (q) {
          const hay = `${e.documentNumber ?? ""} ${e.receiptNumber ?? ""} ${e.category} ${
            e.contributorName ?? ""
          } ${e.contributorMatricula ?? ""} ${e.description} ${e.paymentMethod ?? ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          b.date.localeCompare(a.date) || (b.launchNumber ?? 0) - (a.launchNumber ?? 0)
      );
  }, [store.entries, selectedAccount, filterCong, filterType, range, filterText]);

  const activeEntry = useMemo(
    () => (selectedIds.length === 1 ? rows.find((r) => r.id === selectedIds[0]) ?? null : null),
    [selectedIds, rows]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const openNewForm = () => {
    setEditingId(null);
    setFType("entrada");
    setFDate(new Date().toISOString().slice(0, 10));
    setFRefMonth(
      `${String(new Date().getMonth() + 1).padStart(2, "0")}/${new Date().getFullYear()}`
    );
    setFCongregation(effectiveCongregation.congregation);
    setFBankAccount(selectedAccount || store.defaults.defaultBankAccount);
    setFDepartment(store.defaults.defaultDepartment);
    setFDocType(store.defaults.defaultDocumentType);
    setFMethod(store.defaults.defaultPaymentMethod);
    setFCategory(analyticCredits[0] || store.defaults.defaultPurpose);
    setFDocNum("");
    setFMatricula("");
    setFMemberId(undefined);
    setFRole("");
    setFPersonName("");
    setFDesc("");
    setFAmount("");
    setFAttachMeta(undefined);
    setFormOpen(true);
  };

  const openEditForm = (entry: TreasuryEntry) => {
    setEditingId(entry.id);
    setFType(entry.type);
    setFDate(entry.date);
    setFRefMonth(entry.referenceMonth || "");
    setFCongregation(entry.congregation);
    setFBankAccount(entry.bankAccount || store.defaults.defaultBankAccount);
    setFDepartment(entry.department || store.defaults.defaultDepartment);
    setFDocType(entry.documentType || store.defaults.defaultDocumentType);
    setFMethod(entry.paymentMethod || store.defaults.defaultPaymentMethod);
    setFCategory(entry.category);
    setFDocNum(entry.documentNumber || entry.receiptNumber || "");
    setFMatricula(entry.contributorMatricula ? String(entry.contributorMatricula) : "");
    setFMemberId(entry.contributorMemberId);
    setFRole(entry.contributorRole || "");
    setFPersonName(entry.contributorName || entry.supplierName || "");
    setFDesc(entry.description);
    setFAmount(String(entry.amount.toFixed(2)).replace(".", ","));
    setFAttachMeta(
      entry.attachmentName
        ? {
            attachmentName: entry.attachmentName,
            attachmentHash: entry.attachmentHash,
            attachmentUrl: entry.attachmentUrl,
            pixE2E: entry.pixE2E,
          }
        : undefined
    );
    setFormOpen(true);
  };

  const handleSaveEntry = async () => {
    const numAmt = parseFloat(fAmount.replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(numAmt) || numAmt <= 0) {
      toast({ variant: "destructive", title: "Informe um valor válido maior que zero" });
      return;
    }

    const histText =
      fDesc.trim() ||
      (fPersonName.trim()
        ? `${fMatricula ? `${fMatricula} - ` : ""}${fPersonName.trim()}`
        : fCategory);

    if (editingId) {
      const existing = store.entries.find((e) => e.id === editingId);
      if (!existing) return;
      const ok = await updateEntry({
        ...existing,
        type: fType,
        date: fDate,
        referenceMonth: fRefMonth || undefined,
        congregation: fCongregation,
        bankAccount: fBankAccount,
        department: fDepartment,
        documentType: fDocType,
        paymentMethod: fMethod,
        category: fCategory,
        accountPlanCode: extractPlanCode(fCategory),
        documentNumber: fDocNum.trim() || existing.documentNumber,
        contributorMatricula: fMatricula ? parseInt(fMatricula, 10) || undefined : undefined,
        contributorMemberId: fMemberId,
        contributorRole: fRole || undefined,
        contributorName: fType === "entrada" ? fPersonName.trim() || undefined : undefined,
        supplierName: fType === "saida" ? fPersonName.trim() || undefined : undefined,
        description: histText,
        amount: Math.round(numAmt * 100) / 100,
        attachmentName: fAttachMeta?.attachmentName,
        attachmentHash: fAttachMeta?.attachmentHash,
        attachmentUrl: fAttachMeta?.attachmentUrl,
        pixE2E: fAttachMeta?.pixE2E,
      });
      if (ok) setFormOpen(false);
    } else {
      const created = await addEntries(
        [
          {
            type: fType,
            date: fDate,
            referenceMonth: fRefMonth || undefined,
            congregation: fCongregation,
            bankAccount: fBankAccount,
            department: fDepartment,
            documentType: fDocType,
            paymentMethod: fMethod,
            category: fCategory,
            accountPlanCode: extractPlanCode(fCategory),
            documentNumber: fDocNum.trim() || undefined,
            contributorMatricula: fMatricula ? parseInt(fMatricula, 10) || undefined : undefined,
            contributorMemberId: fMemberId,
            contributorRole: fRole || undefined,
            contributorName: fType === "entrada" ? fPersonName.trim() || undefined : undefined,
            supplierName: fType === "saida" ? fPersonName.trim() || undefined : undefined,
            description: histText,
            amount: Math.round(numAmt * 100) / 100,
            origin: "manual",
            attachmentName: fAttachMeta?.attachmentName,
            attachmentHash: fAttachMeta?.attachmentHash,
            attachmentUrl: fAttachMeta?.attachmentUrl,
            pixE2E: fAttachMeta?.pixE2E,
          },
        ],
        { generateReceiptNumbers: fType === "entrada" }
      );
      if (created && created[0]) {
        setFormOpen(false);
        if (store.defaults.autoOpenReceiptOnSave && !store.defaults.skipReceiptPrint && fType === "entrada") {
          openReceipt(created[0]);
        }
      }
    }
  };

  const handleConfirmTransfer = async () => {
    const val = parseFloat(tAmount.replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(val) || val <= 0) {
      toast({ variant: "destructive", title: "Informe o valor da operação" });
      return;
    }
    if (tSourceAccount === tTargetAccount) {
      toast({ variant: "destructive", title: "Selecione contas diferentes para origem e destino" });
      return;
    }
    const pairId = crypto.randomUUID();
    const isDep = transferMode === "deposito";
    const labelOp = isDep ? "Depósito Bancário" : "Transferência entre Contas";
    const memoSuffix = tMemo.trim() ? ` — ${tMemo.trim()}` : "";

    const created = await addEntries(
      [
        {
          type: "saida",
          date: tDate,
          congregation: effectiveCongregation.congregation,
          bankAccount: tSourceAccount,
          department: store.defaults.defaultDepartment,
          documentType: "Transferência Bancária",
          paymentMethod: isDep ? "Dinheiro" : "Transferência Bancária",
          category: "00.001 - TRANSFERÊNCIA ENTRE CONTAS (SAÍDA)",
          documentNumber: tDocNum.trim() || undefined,
          description: `${labelOp}: ${tSourceAccount} -> ${tTargetAccount}${memoSuffix}`,
          amount: Math.round(val * 100) / 100,
          origin: isDep ? "deposito" : "transferencia",
          transferPairId: pairId,
        },
        {
          type: "entrada",
          date: tDate,
          congregation: effectiveCongregation.congregation,
          bankAccount: tTargetAccount,
          department: store.defaults.defaultDepartment,
          documentType: "Transferência Bancária",
          paymentMethod: isDep ? "Dinheiro" : "Transferência Bancária",
          category: "00.002 - TRANSFERÊNCIA ENTRE CONTAS (ENTRADA)",
          documentNumber: tDocNum.trim() || undefined,
          description: `${labelOp}: ${tSourceAccount} -> ${tTargetAccount}${memoSuffix}`,
          amount: Math.round(val * 100) / 100,
          origin: isDep ? "deposito" : "transferencia",
          transferPairId: pairId,
        },
      ],
      { generateReceiptNumbers: false, toastTitle: `${labelOp} registrada` }
    );
    if (created) {
      setTransferMode(null);
      setTAmount("");
      setTMemo("");
    }
  };

  const handlePrintSelectedReceipt = () => {
    const target = activeEntry || rows[0];
    if (!target) {
      toast({ title: "Selecione um lançamento na grade" });
      return;
    }
    if (receiptStyle === "A4") {
      const html = buildStandardPrintableReportHtml({
        churchName: store.defaults.churchHeader.churchName,
        reportTitle: `Recibo Oficial Nº ${target.receiptNumber || target.documentNumber || target.launchNumber}`,
        subtitleFilters: `Igreja: ${target.congregation} | Conta: ${target.bankAccount || "CAIXA"}`,
        headers: ["Data", "Documento", "Plano de Contas", "Contribuinte / Histórico", "Espécie", "Valor"],
        rows: [
          [
            fmtDateBr(target.date),
            target.receiptNumber || target.documentNumber || "—",
            target.category,
            target.contributorName || target.description,
            target.paymentMethod || "Dinheiro",
            fmtCurrency(target.amount),
          ],
        ],
        signatures: store.signatures,
        showSignatures: true,
      });
      openPrintableHtmlDocument(html);
      return;
    }
    openReceipt(target, receiptStyle);
  };

  const handleExportCsv = () => {
    const csv = buildTreasuryCsv(rows);
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lancamentos-financeiros-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-110px)] bg-[#eef2f6] text-slate-900 text-xs">
      <div className="p-2.5 space-y-2 flex-1 flex flex-col">
        <LedgerTopSummaryPanel
          periodPreset={periodPreset}
          onChangePeriodPreset={setPeriodPreset}
          selectedAccountName={selectedAccount}
          onSelectAccountName={setSelectedAccount}
          congregationFilter={filterCong}
        />

        {/* Barra auxiliar acima da grade (Filtro ativo + Exportar planilha) */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
            <span>
              Exibindo <strong>{rows.length}</strong> lançamento(s) ({periodPreset})
            </span>
            {selectedAccount && (
              <button
                type="button"
                onClick={() => setSelectedAccount(null)}
                className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 hover:bg-sky-200 font-medium"
              >
                Conta: {selectedAccount} ✕
              </button>
            )}
            {filterCong !== "TODAS" && (
              <button
                type="button"
                onClick={() => setFilterCong("TODAS")}
                className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 hover:bg-amber-200 font-medium"
              >
                Igreja: {filterCong} ✕
              </button>
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="h-7 text-[11px] bg-white border-slate-300"
            title="Exportar planilha CSV"
          >
            <Download className="h-3.5 w-3.5 mr-1" /> Exportar Planilha
          </Button>
        </div>

        {/* Grade Principal estilo Membros Web */}
        <div className="bg-white border border-slate-300 rounded flex-1 overflow-auto min-h-[300px]">
          <Table>
            <TableHeader className="bg-[#dce3ec] sticky top-0 z-10">
              <TableRow>
                <TableHead className="w-14 text-[11px] text-center">Recibo</TableHead>
                <TableHead className="w-8 text-[11px] text-center">
                  <Paperclip className="h-3.5 w-3.5 mx-auto" />
                </TableHead>
                <TableHead className="text-[11px]">Documento</TableHead>
                <TableHead className="text-[11px]">Data</TableHead>
                <TableHead className="text-[11px]">Conta Corrente</TableHead>
                <TableHead className="text-[11px]">Plano de Conta</TableHead>
                <TableHead className="text-[11px]">Histórico</TableHead>
                <TableHead className="text-[11px]">Espécie</TableHead>
                <TableHead className="text-[11px] text-right">Valor</TableHead>
                <TableHead className="w-10 text-[11px] text-center">+/-</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="text-center py-12 text-slate-500">
                    Não existem lançamentos financeiros para os filtros selecionados.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((r) => {
                  const checked = selectedIds.includes(r.id);
                  return (
                    <TableRow
                      key={r.id}
                      onClick={() => toggleSelect(r.id)}
                      className={`cursor-pointer transition-colors ${
                        checked ? "bg-sky-100/80" : "hover:bg-slate-50"
                      }`}
                    >
                      <TableCell className="py-1.5 text-center" onClick={(e) => e.stopPropagation()}>
                        <Checkbox checked={checked} onCheckedChange={() => toggleSelect(r.id)} />
                      </TableCell>
                      <TableCell className="py-1.5 text-center">
                        {r.attachmentName ? (
                          <span title={`${r.attachmentName}${r.attachmentHash ? ` (${r.attachmentHash})` : ""}`}>
                            <Paperclip className="h-3.5 w-3.5 text-sky-700 mx-auto" />
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className="py-1.5 font-mono text-[11px]">
                        {r.documentNumber || r.receiptNumber || r.launchNumber || "—"}
                      </TableCell>
                      <TableCell className="py-1.5 whitespace-nowrap text-[11px]">
                        {fmtDateBr(r.date)}
                      </TableCell>
                      <TableCell className="py-1.5 text-[11px]">
                        {r.bankAccount || "CAIXA"}
                      </TableCell>
                      <TableCell className="py-1.5 text-[11px]">{r.category}</TableCell>
                      <TableCell className="py-1.5 text-[11px] max-w-[300px] truncate">
                        {r.contributorMatricula ? `${r.contributorMatricula} - ` : ""}
                        {r.description}
                      </TableCell>
                      <TableCell className="py-1.5 text-[11px]">
                        {r.paymentMethod || "Dinheiro"}
                      </TableCell>
                      <TableCell className="py-1.5 text-right font-mono tabular-nums text-[11px]">
                        {r.amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell
                        className={`py-1.5 text-center font-bold ${
                          r.type === "entrada" ? "text-emerald-700" : "text-rose-600"
                        }`}
                      >
                        {r.type === "entrada" ? "+" : "-"}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Barra Inferior com as 9 ações idênticas ao vídeo */}
      <div className="bg-[#dfe5ec] border-t border-slate-300 px-2.5 py-2 flex flex-wrap items-center gap-1.5 justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            disabled={!canWrite}
            onClick={openNewForm}
            className="h-8 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs"
          >
            <Plus className="h-3.5 w-3.5 mr-1 text-emerald-700" /> Novo
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!canWrite}
            onClick={() => {
              setTSourceAccount(store.checkingAccounts[0]?.name || "CAIXA");
              setTTargetAccount(
                store.checkingAccounts[1]?.name || store.checkingAccounts[0]?.name || "CAIXA"
              );
              setTransferMode("transferencia");
            }}
            className="h-8 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 mr-1 text-sky-700" /> Transferência
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!canWrite}
            onClick={() => {
              setTSourceAccount("CAIXA");
              setTTargetAccount(
                store.checkingAccounts.find((a) => a.accountType !== "CAIXA")?.name ||
                  store.checkingAccounts[0]?.name ||
                  "BANCO DO BRASIL — C/C"
              );
              setTransferMode("deposito");
            }}
            className="h-8 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs"
          >
            <Landmark className="h-3.5 w-3.5 mr-1 text-indigo-700" /> Depósito
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!canWrite || !activeEntry}
            onClick={() => activeEntry && openEditForm(activeEntry)}
            className="h-8 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs"
          >
            <Pencil className="h-3.5 w-3.5 mr-1 text-amber-600" /> Editar
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!canWrite || selectedIds.length === 0}
            onClick={async () => {
              for (const id of selectedIds) {
                await deleteEntry(id);
              }
              setSelectedIds([]);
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
            onClick={handlePrintSelectedReceipt}
            className="h-8 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs"
          >
            <Printer className="h-3.5 w-3.5 mr-1" /> Recibo
          </Button>
          <Select value={receiptStyle} onValueChange={(v) => setReceiptStyle(v as "80mm" | "58mm" | "A4")}>
            <SelectTrigger className="h-8 w-36 bg-white border-slate-300 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="80mm">Mini Recibo 80mm</SelectItem>
              <SelectItem value="58mm">Mini Recibo 58mm</SelectItem>
              <SelectItem value="A4">Recibo A4</SelectItem>
            </SelectContent>
          </Select>
          <Button
            type="button"
            size="sm"
            disabled={!canWrite || !activeEntry}
            onClick={() => setAttachModalOpen(true)}
            className="h-8 bg-[#32465a] hover:bg-[#243444] text-white text-xs"
          >
            <Paperclip className="h-3.5 w-3.5 mr-1" /> Anexo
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

      {/* Modal Novo / Editar Lançamento */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-sm">
              {editingId ? "Editar Lançamento Financeiro" : "Novo Lançamento Financeiro"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <Label className="text-xs">Operação *</Label>
                <Select
                  value={fType}
                  onValueChange={(v) => {
                    const nextT = v as "entrada" | "saida";
                    setFType(nextT);
                    setFCategory(
                      nextT === "entrada"
                        ? analyticCredits[0] || store.defaults.defaultPurpose
                        : analyticDebits[0] || store.defaults.defaultExpenseCategory
                    );
                  }}
                >
                  <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="entrada">Receita / Entrada (+)</SelectItem>
                    <SelectItem value="saida">Despesa / Pagamento (-)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Igreja / Congregação *</Label>
                <Select
                  disabled={effectiveCongregation.lockedByUser}
                  value={fCongregation}
                  onValueChange={setFCongregation}
                >
                  <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {congregationsList.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Conta Corrente *</Label>
                <Select value={fBankAccount} onValueChange={setFBankAccount}>
                  <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {store.catalogs.bankAccounts.map((a) => (
                      <SelectItem key={a} value={a}>{a}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <Label className="text-xs">Departamento *</Label>
                <Select value={fDepartment} onValueChange={setFDepartment}>
                  <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {store.catalogs.departments.map((d) => (
                      <SelectItem key={d} value={d}>{d}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Plano de Contas *</Label>
                <Select value={fCategory} onValueChange={setFCategory}>
                  <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(fType === "entrada" ? analyticCredits : analyticDebits).map((p) => (
                      <SelectItem key={p} value={p}>{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Espécie *</Label>
                <Select value={fMethod} onValueChange={setFMethod}>
                  <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {store.catalogs.paymentMethods.map((m) => (
                      <SelectItem key={m} value={m}>{m}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <Label className="text-xs">Data *</Label>
                <Input type="date" value={fDate} onChange={(e) => setFDate(e.target.value)} className="h-8 text-xs mt-1" />
              </div>
              <div>
                <Label className="text-xs">Ref. (mm/aaaa)</Label>
                <Input value={fRefMonth} onChange={(e) => setFRefMonth(e.target.value)} placeholder="12/2026" className="h-8 text-xs mt-1" />
              </div>
              <div>
                <Label className="text-xs">Documento / Nº</Label>
                <Input value={fDocNum} onChange={(e) => setFDocNum(e.target.value)} placeholder="Automático" className="h-8 text-xs mt-1" />
              </div>
              <div>
                <Label className="text-xs">Valor (R$) *</Label>
                <Input value={fAmount} onChange={(e) => setFAmount(e.target.value)} placeholder="0,00" className="h-8 text-xs mt-1 font-mono" />
              </div>
            </div>

            <MemberLookupFields
              matricula={fMatricula}
              role={fRole}
              name={fPersonName}
              onChangeMatricula={setFMatricula}
              onChangeRole={setFRole}
              onChangeName={setFPersonName}
              onSelectMember={(m) => {
                setFMemberId(m.id);
                setFMatricula(m.matricula ? String(m.matricula) : "");
                setFRole(m.role || "Membro");
                setFPersonName(m.name);
                if (fType === "entrada") {
                  const suggested = suggestAccountPlanForRole(m.role || "", fCategory, analyticCredits);
                  if (suggested) setFCategory(suggested);
                }
              }}
            />

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
              <div className="sm:col-span-9">
                <Label className="text-xs">Histórico</Label>
                <Input value={fDesc} onChange={(e) => setFDesc(e.target.value)} placeholder="Descrição complementar do lançamento..." className="h-8 text-xs mt-1" />
              </div>
              <div className="sm:col-span-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAttachModalOpen(true)}
                  className="w-full h-8 text-xs"
                >
                  <Paperclip className="h-3.5 w-3.5 mr-1" />
                  {fAttachMeta ? "Comprovante OK" : "Ler Comprovante PIX"}
                </Button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setFormOpen(false)}>Cancelar</Button>
            <Button size="sm" onClick={() => void handleSaveEntry()}>
              {editingId ? "Salvar Alterações" : "Gravar Lançamento"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Transferência / Depósito */}
      <Dialog open={Boolean(transferMode)} onOpenChange={(v) => !v && setTransferMode(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm">
              {transferMode === "deposito" ? "Depósito Bancário (Caixa -> Banco)" : "Transferência entre Contas"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div>
              <Label className="text-xs">Conta de Origem (-)</Label>
              <Select value={tSourceAccount} onValueChange={setTSourceAccount}>
                <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {store.catalogs.bankAccounts.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Conta de Destino (+)</Label>
              <Select value={tTargetAccount} onValueChange={setTTargetAccount}>
                <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {store.catalogs.bankAccounts.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <Label className="text-xs">Data *</Label>
                <Input type="date" value={tDate} onChange={(e) => setTDate(e.target.value)} className="h-8 text-xs mt-1" />
              </div>
              <div>
                <Label className="text-xs">Valor (R$) *</Label>
                <Input value={tAmount} onChange={(e) => setTAmount(e.target.value)} placeholder="0,00" className="h-8 text-xs mt-1 font-mono" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <Label className="text-xs">Nº Documento</Label>
                <Input value={tDocNum} onChange={(e) => setTDocNum(e.target.value)} className="h-8 text-xs mt-1" />
              </div>
              <div>
                <Label className="text-xs">Observação</Label>
                <Input value={tMemo} onChange={(e) => setTMemo(e.target.value)} className="h-8 text-xs mt-1" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setTransferMode(null)}>Cancelar</Button>
            <Button size="sm" onClick={() => void handleConfirmTransfer()}>Confirmar Operação</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Pesquisar */}
      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-sm">Pesquisar Lançamentos Financeiros</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div>
              <Label className="text-xs">Texto Livre (Nome, Matrícula, Documento, Histórico)</Label>
              <Input value={filterText} onChange={(e) => setFilterText(e.target.value)} className="h-8 text-xs mt-1" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <Label className="text-xs">Igreja / Congregação</Label>
                <Select value={filterCong} onValueChange={setFilterCong}>
                  <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TODAS">Todas</SelectItem>
                    {congregationsList.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Tipo (+/-)</Label>
                <Select value={filterType} onValueChange={(v) => setFilterType(v as "todos" | "entrada" | "saida")}>
                  <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos</SelectItem>
                    <SelectItem value="entrada">Entradas (+)</SelectItem>
                    <SelectItem value="saida">Saídas (-)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <Label className="text-xs">Data Inicial (Personalizado)</Label>
                <Input
                  type="date"
                  value={customStart}
                  onChange={(e) => {
                    setCustomStart(e.target.value);
                    setPeriodPreset("Personalizado");
                  }}
                  className="h-8 text-xs mt-1"
                />
              </div>
              <div>
                <Label className="text-xs">Data Final (Personalizado)</Label>
                <Input
                  type="date"
                  value={customEnd}
                  onChange={(e) => {
                    setCustomEnd(e.target.value);
                    setPeriodPreset("Personalizado");
                  }}
                  className="h-8 text-xs mt-1"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFilterText("");
                setFilterCong("TODAS");
                setFilterType("todos");
                setPeriodPreset("Mês Atual");
              }}
            >
              Limpar Filtros
            </Button>
            <Button size="sm" onClick={() => setSearchOpen(false)}>Aplicar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AttachmentMetadataDialog
        open={attachModalOpen}
        onOpenChange={setAttachModalOpen}
        initial={fAttachMeta}
        onConfirm={async (meta) => {
          if (formOpen) {
            setFAttachMeta(meta);
            if (!fAmount && meta.detectedAmount) {
              setFAmount(meta.detectedAmount.toFixed(2).replace(".", ","));
            }
            if (meta.detectedDate) setFDate(meta.detectedDate);
          } else if (activeEntry) {
            await updateEntry({
              ...activeEntry,
              attachmentName: meta.attachmentName,
              attachmentHash: meta.attachmentHash,
              attachmentUrl: meta.attachmentUrl,
              pixE2E: meta.pixE2E,
            });
          }
        }}
      />

      <ReceiptModal />
    </div>
  );
};
