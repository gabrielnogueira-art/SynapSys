import { useMemo, useState } from "react";
import {
  FileText,
  Printer,
  RotateCw,
  Save,
  Settings2,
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
import { MemberLookupFields } from "../../components/MemberLookupPicker";
import { formatChartLabel } from "../../treasuryDefaults";
import {
  buildUnifiedThermalReceiptHtml,
  fmtCurrency,
  openPrintableHtmlDocument,
} from "../../treasuryEngine";
import { TreasuryEntry } from "../../treasuryTypes";
import { useChurchTreasury } from "../../useChurchTreasuryStore";

interface UnifiedRowInput {
  code: string;
  planLabel: string;
  receive: boolean;
  bankAccount: string;
  paymentMethod: string;
  amount: string;
}

export const UnifiedLaunchTab = () => {
  const { toast } = useToast();
  const {
    store,
    congregationsList,
    effectiveCongregation,
    canWrite,
    operatorInfo,
    addEntries,
    mutateStore,
  } = useChurchTreasury();

  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [refMonth, setRefMonth] = useState(
    `${String(new Date().getMonth() + 1).padStart(2, "0")}/${new Date().getFullYear()}`
  );
  const [docNumber, setDocNumber] = useState("");
  const [congregation, setCongregation] = useState(effectiveCongregation.congregation);
  const [matricula, setMatricula] = useState("");
  const [memberId, setMemberId] = useState<string | undefined>();
  const [role, setRole] = useState("");
  const [personName, setPersonName] = useState("");
  const [notes, setNotes] = useState("");
  const [unifiedReceiptFlag, setUnifiedReceiptFlag] = useState(true);
  const [paperWidth, setPaperWidth] = useState<"80mm" | "58mm">("80mm");
  const [configOpen, setConfigOpen] = useState(false);

  const analyticCredits = useMemo(
    () =>
      store.chartOfAccounts.filter(
        (c) => c.active && c.level === "analitica" && c.kind === "credito"
      ),
    [store.chartOfAccounts]
  );

  const buildRows = (): UnifiedRowInput[] => {
    const selectedCodes = store.unifiedAccountCodes;
    const nodes = analyticCredits.filter((c) => selectedCodes.includes(c.code));
    const list = nodes.length > 0 ? nodes : analyticCredits.slice(0, 8);
    return list.map((n) => ({
      code: n.code,
      planLabel: formatChartLabel(n),
      receive: false,
      bankAccount: store.defaults.defaultBankAccount,
      paymentMethod: store.defaults.defaultPaymentMethod,
      amount: "",
    }));
  };

  const [rows, setRows] = useState<UnifiedRowInput[]>(buildRows);
  const [lastSavedBatch, setLastSavedBatch] = useState<TreasuryEntry[] | null>(null);
  const [cfgCodes, setCfgCodes] = useState<string[]>(store.unifiedAccountCodes);

  const resetGrid = () => {
    setDocNumber("");
    setMatricula("");
    setMemberId(undefined);
    setRole("");
    setPersonName("");
    setNotes("");
    setRows(buildRows());
  };

  const parseVal = (s: string) => {
    const n = parseFloat(s.replace(/\./g, "").replace(",", "."));
    return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
  };

  const totalAmount = useMemo(
    () =>
      Math.round(
        rows.reduce((sum, r) => sum + (r.receive || parseVal(r.amount) > 0 ? parseVal(r.amount) : 0), 0) * 100
      ) / 100,
    [rows]
  );

  const handleGravar = async () => {
    const filled = rows.filter((r) => parseVal(r.amount) > 0);
    if (filled.length === 0) {
      toast({ variant: "destructive", title: "Informe ao menos um valor na grade de rubricas" });
      return;
    }

    const groupId = crypto.randomUUID();
    const docBase = docNumber.trim() || `UNI-${store.nextReceiptSeq}`;
    const drafts = filled.map((r) => ({
      type: "entrada" as const,
      date,
      referenceMonth: refMonth,
      congregation,
      bankAccount: r.bankAccount,
      department: store.defaults.defaultDepartment,
      documentType: store.defaults.defaultDocumentType,
      category: r.planLabel,
      accountPlanCode: r.code,
      paymentMethod: r.paymentMethod,
      documentNumber: docBase,
      contributorMemberId: memberId,
      contributorMatricula: matricula ? parseInt(matricula, 10) || undefined : undefined,
      contributorRole: role || "Membro",
      contributorName: personName.trim() || undefined,
      description: `${personName.trim() ? `${personName.trim()} — ` : ""}${r.planLabel}${
        notes.trim() ? ` (${notes.trim()})` : ""
      }`,
      amount: parseVal(r.amount),
      origin: "unificado" as const,
      unifiedGroupId: groupId,
    }));

    const created = await addEntries(drafts, {
      generateReceiptNumbers: true,
      toastTitle: `${drafts.length} lançamentos gravados no grupo unificado`,
    });

    if (created && created.length > 0) {
      setLastSavedBatch(created);
      if (unifiedReceiptFlag && store.defaults.autoOpenReceiptOnSave) {
        printUnifiedBatch(created);
      }
      resetGrid();
    }
  };

  const printUnifiedBatch = (items: TreasuryEntry[]) => {
    if (items.length === 0) return;
    const first = items[0];
    const html = buildUnifiedThermalReceiptHtml({
      churchName: store.defaults.churchHeader.churchName,
      subtitle: store.defaults.churchHeader.subtitle,
      cnpj: store.defaults.churchHeader.cnpj,
      paperWidth,
      receiptNumber: first.documentNumber || first.receiptNumber || String(first.launchNumber),
      date: first.date,
      referenceMonth: first.referenceMonth,
      congregation: first.congregation,
      contributorName: first.contributorName || "Contribuinte",
      contributorMatricula: first.contributorMatricula,
      contributorRole: first.contributorRole,
      items: items.map((x) => ({
        plan: x.category,
        method: x.paymentMethod || "Dinheiro",
        amount: x.amount,
      })),
      operatorName: first.createdByName || operatorInfo.name,
      footerMessage: store.defaults.churchHeader.footerMessage,
    });
    openPrintableHtmlDocument(html);
  };

  return (
    <div className="bg-[#eef2f6] min-h-[calc(100vh-110px)] flex flex-col text-xs text-slate-900">
      <div className="p-4 flex-1 flex flex-col space-y-3">
        {/* Cabeçalho */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-2">
            <Label className="text-[11px] text-slate-600">Data *</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-8 text-xs bg-white mt-0.5" />
          </div>
          <div className="sm:col-span-2">
            <Label className="text-[11px] text-slate-600">Referência *</Label>
            <Input value={refMonth} onChange={(e) => setRefMonth(e.target.value)} placeholder="12/2026" className="h-8 text-xs bg-white mt-0.5" />
          </div>
          <div className="sm:col-span-3">
            <Label className="text-[11px] text-slate-600">Nº Documento</Label>
            <Input value={docNumber} onChange={(e) => setDocNumber(e.target.value)} placeholder="Automático" className="h-8 text-xs bg-white mt-0.5" />
          </div>
          <div className="sm:col-span-5">
            <Label className="text-[11px] text-slate-600">Igreja / Congregação *</Label>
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
        </div>

        <MemberLookupFields
          matricula={matricula}
          role={role}
          name={personName}
          onChangeMatricula={setMatricula}
          onChangeRole={setRole}
          onChangeName={setPersonName}
          onSelectMember={(m) => {
            setMemberId(m.id);
            setMatricula(m.matricula ? String(m.matricula) : "");
            setRole(m.role || "Membro");
            setPersonName(m.name);
          }}
        />

        <div>
          <Label className="text-[11px] text-slate-600">Observação</Label>
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ex: Devolução unificada mensal / voto..." className="h-8 text-xs bg-white mt-0.5" />
        </div>

        {/* Barra da grade */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-1.5">
            <Button type="button" size="sm" variant="outline" onClick={() => setRows(buildRows())} className="h-7 px-2 bg-white border-slate-300 text-xs" title="Atualizar lista de rubricas">
              <RotateCw className="h-3.5 w-3.5" />
            </Button>
            <span className="text-[11px] text-slate-600">
              Preencha os valores nas rubricas desejadas para gerar múltiplos lançamentos com um só recibo.
            </span>
          </div>
        </div>

        {/* Grade Editável */}
        <div className="bg-white border border-slate-300 rounded flex-1 overflow-auto min-h-[240px]">
          <Table>
            <TableHeader className="bg-[#dce3ec]">
              <TableRow>
                <TableHead className="w-16 text-center text-[11px]">Receber</TableHead>
                <TableHead className="w-24 text-[11px]">Código</TableHead>
                <TableHead className="text-[11px]">Plano de Conta</TableHead>
                <TableHead className="w-48 text-[11px]">Conta Corrente</TableHead>
                <TableHead className="w-40 text-[11px]">Espécie</TableHead>
                <TableHead className="w-36 text-right text-[11px]">Valor (R$)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r, i) => {
                const v = parseVal(r.amount);
                return (
                  <TableRow key={r.code} className={v > 0 ? "bg-emerald-50/60" : ""}>
                    <TableCell className="py-1 text-center">
                      <Checkbox
                        checked={r.receive || v > 0}
                        onCheckedChange={(chk) => {
                          setRows((prev) =>
                            prev.map((x, idx) => (idx === i ? { ...x, receive: chk === true } : x))
                          );
                        }}
                      />
                    </TableCell>
                    <TableCell className="py-1 font-mono text-[11px]">{r.code}</TableCell>
                    <TableCell className="py-1 text-[11px] font-medium">{r.planLabel}</TableCell>
                    <TableCell className="py-1">
                      <Select
                        value={r.bankAccount}
                        onValueChange={(val) =>
                          setRows((prev) =>
                            prev.map((x, idx) => (idx === i ? { ...x, bankAccount: val } : x))
                          )
                        }
                      >
                        <SelectTrigger className="h-7 text-[11px] bg-white"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {store.catalogs.bankAccounts.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="py-1">
                      <Select
                        value={r.paymentMethod}
                        onValueChange={(val) =>
                          setRows((prev) =>
                            prev.map((x, idx) => (idx === i ? { ...x, paymentMethod: val } : x))
                          )
                        }
                      >
                        <SelectTrigger className="h-7 text-[11px] bg-white"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {store.catalogs.paymentMethods.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="py-1">
                      <Input
                        value={r.amount}
                        onChange={(e) => {
                          const val = e.target.value;
                          setRows((prev) =>
                            prev.map((x, idx) =>
                              idx === i ? { ...x, amount: val, receive: parseVal(val) > 0 } : x
                            )
                          );
                        }}
                        placeholder="0,00"
                        className="h-7 text-xs text-right font-mono bg-white"
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        {/* Totalizador */}
        <div className="flex justify-end px-2 font-bold text-sm text-slate-800">
          <span>Total Unificado: {fmtCurrency(totalAmount)}</span>
        </div>
      </div>

      {/* Barra Inferior: Novo | Gravar | Recibo | Mini Recibo | [x] Recibo Unificado | Configuração */}
      <div className="bg-[#dfe5ec] border-t border-slate-300 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            onClick={resetGrid}
            className="h-8 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs"
          >
            <FileText className="h-3.5 w-3.5 mr-1" /> Novo
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!canWrite || totalAmount <= 0}
            onClick={() => void handleGravar()}
            className="h-8 bg-[#32465a] hover:bg-[#243444] text-white text-xs"
          >
            <Save className="h-3.5 w-3.5 mr-1" /> Gravar
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!lastSavedBatch || lastSavedBatch.length === 0}
            onClick={() => lastSavedBatch && printUnifiedBatch(lastSavedBatch)}
            className="h-8 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs"
          >
            <Printer className="h-3.5 w-3.5 mr-1" /> Recibo
          </Button>
          <Select value={paperWidth} onValueChange={(v) => setPaperWidth(v as "80mm" | "58mm")}>
            <SelectTrigger className="h-8 w-36 bg-white border-slate-300 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="80mm">Mini Recibo 80mm</SelectItem>
              <SelectItem value="58mm">Mini Recibo 58mm</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex items-center gap-1.5 pl-2">
            <Checkbox
              id="unirecflag"
              checked={unifiedReceiptFlag}
              onCheckedChange={(c) => setUnifiedReceiptFlag(c === true)}
            />
            <Label htmlFor="unirecflag" className="text-xs font-medium">
              Recibo Unificado
            </Label>
          </div>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={() => {
            setCfgCodes(store.unifiedAccountCodes);
            setConfigOpen(true);
          }}
          className="h-8 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs"
        >
          <Settings2 className="h-3.5 w-3.5 mr-1" /> Configuração
        </Button>
      </div>

      <Dialog open={configOpen} onOpenChange={setConfigOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-sm">Configurar Rubricas de Lançamentos Unificados</DialogTitle>
          </DialogHeader>
          <div className="max-h-72 overflow-y-auto space-y-2 text-xs">
            {analyticCredits.map((c) => {
              const checked = cfgCodes.includes(c.code);
              return (
                <label key={c.id} className="flex items-center gap-2 p-1.5 rounded hover:bg-slate-50 cursor-pointer">
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(v) => {
                      setCfgCodes((prev) =>
                        v === true ? [...prev, c.code] : prev.filter((x) => x !== c.code)
                      );
                    }}
                  />
                  <span>{formatChartLabel(c)}</span>
                </label>
              );
            })}
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setConfigOpen(false)}>Cancelar</Button>
            <Button
              size="sm"
              onClick={async () => {
                await mutateStore(
                  (prev) => ({
                    ...prev,
                    unifiedAccountCodes: cfgCodes.length > 0 ? cfgCodes : prev.unifiedAccountCodes,
                  }),
                  "Rubricas unificadas atualizadas"
                );
                setConfigOpen(false);
                setRows(
                  analyticCredits
                    .filter((c) => cfgCodes.includes(c.code))
                    .map((n) => ({
                      code: n.code,
                      planLabel: formatChartLabel(n),
                      receive: false,
                      bankAccount: store.defaults.defaultBankAccount,
                      paymentMethod: store.defaults.defaultPaymentMethod,
                      amount: "",
                    }))
                );
              }}
            >
              Salvar Configuração
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
