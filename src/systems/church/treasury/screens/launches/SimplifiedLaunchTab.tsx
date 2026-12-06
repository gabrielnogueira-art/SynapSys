import { useEffect, useMemo, useState } from "react";
import { Paperclip, Printer, Save } from "lucide-react";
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
import { suggestAccountPlanForRole } from "@/systems/church/churchMetrics";
import { MemberLookupFields } from "../../components/MemberLookupPicker";
import {
  AttachmentMetadataDialog,
  AttachmentMetadataResult,
  useTreasuryReceiptOpener,
} from "../../components/ThermalReceiptModalBridge";
import { LegacyRecordToolbar } from "../CadastrosModalsAndTabs";
import { formatChartLabel } from "../../treasuryDefaults";
import { extractPlanCode, fmtDateBr } from "../../treasuryEngine";
import { useChurchTreasury } from "../../useChurchTreasuryStore";

export const SimplifiedLaunchTab = ({ onCloseTab }: { onCloseTab?: () => void }) => {
  const { toast } = useToast();
  const {
    store,
    congregationsList,
    effectiveCongregation,
    canWrite,
    workstationPrefs,
    saveWorkstationPrefs,
    addEntries,
    deleteEntry,
    updateEntry,
  } = useChurchTreasury();

  const { openReceipt, ReceiptModal } = useTreasuryReceiptOpener();
  const [subTab, setSubTab] = useState<"cadastro" | "configurar" | "localizar">("cadastro");
  const [editing, setEditing] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [idx, setIdx] = useState(0);

  const simplifiedList = useMemo(
    () => store.entries.filter((e) => e.type === "entrada"),
    [store.entries]
  );

  const analyticCredits = useMemo(
    () =>
      store.chartOfAccounts
        .filter((c) => c.active && c.level === "analitica" && c.kind === "credito")
        .map(formatChartLabel),
    [store.chartOfAccounts]
  );

  // Form fields (Cadastro)
  const [congregation, setCongregation] = useState(
    workstationPrefs.congregation || effectiveCongregation.congregation
  );
  const [bankAccount, setBankAccount] = useState(
    workstationPrefs.bankAccount || store.defaults.defaultBankAccount
  );
  const [department, setDepartment] = useState(
    workstationPrefs.department || store.defaults.defaultDepartment
  );
  const [docType, setDocType] = useState(
    workstationPrefs.documentType || store.defaults.defaultDocumentType
  );
  const [accountPlan, setAccountPlan] = useState(
    workstationPrefs.accountPlan || analyticCredits[1] || analyticCredits[0] || store.defaults.defaultPurpose
  );
  const [paymentMethod, setPaymentMethod] = useState(
    workstationPrefs.paymentMethod || store.defaults.defaultPaymentMethod
  );

  const [date, setDate] = useState(
    workstationPrefs.fixedDate || new Date().toISOString().slice(0, 10)
  );
  const [refMonth, setRefMonth] = useState(
    workstationPrefs.fixedRef ||
      `${String(new Date().getMonth() + 1).padStart(2, "0")}/${new Date().getFullYear()}`
  );
  const [amount, setAmount] = useState("");
  const [matricula, setMatricula] = useState("");
  const [memberId, setMemberId] = useState<string | undefined>();
  const [role, setRole] = useState("");
  const [memberName, setMemberName] = useState("");
  const [history, setHistory] = useState("");
  const [receiptStyle, setReceiptStyle] = useState<"80mm" | "58mm">(
    store.defaults.receiptPaperWidth || "80mm"
  );
  const [attachMeta, setAttachMeta] = useState<AttachmentMetadataResult | undefined>();
  const [attachOpen, setAttachOpen] = useState(false);

  // Configurar sub-tab fields
  const [cfgCongregation, setCfgCongregation] = useState(congregation);
  const [cfgAccount, setCfgAccount] = useState(bankAccount);
  const [cfgDepartment, setCfgDepartment] = useState(department);
  const [cfgPlan, setCfgPlan] = useState(accountPlan);
  const [cfgDocType, setCfgDocType] = useState(docType);
  const [cfgMethod, setCfgMethod] = useState(paymentMethod);
  const [cfgDate, setCfgDate] = useState(date);
  const [cfgRef, setCfgRef] = useState(refMonth);
  const [cfgSkipReceipt, setCfgSkipReceipt] = useState(Boolean(workstationPrefs.skipReceipt));
  const [cfgAutoPrint, setCfgAutoPrint] = useState(
    workstationPrefs.autoPrintWithoutConfirm !== false
  );

  const [locFilter, setLocFilter] = useState("");

  useEffect(() => {
    if (effectiveCongregation.lockedByUser) {
      setCongregation(effectiveCongregation.congregation);
      setCfgCongregation(effectiveCongregation.congregation);
    }
  }, [effectiveCongregation]);

  const loadFromEntry = (i: number) => {
    const item = simplifiedList[i];
    if (!item) return;
    setEditingId(item.id);
    setCongregation(item.congregation);
    setBankAccount(item.bankAccount || store.defaults.defaultBankAccount);
    setDepartment(item.department || store.defaults.defaultDepartment);
    setDocType(item.documentType || store.defaults.defaultDocumentType);
    setAccountPlan(item.category);
    setPaymentMethod(item.paymentMethod || "Dinheiro");
    setDate(item.date);
    setRefMonth(item.referenceMonth || "");
    setAmount(item.amount.toFixed(2).replace(".", ","));
    setMatricula(item.contributorMatricula ? String(item.contributorMatricula) : "");
    setRole(item.contributorRole || "");
    setMemberName(item.contributorName || "");
    setHistory(item.description);
  };

  const resetForNew = () => {
    setEditingId(null);
    setAmount("");
    setMatricula("");
    setMemberId(undefined);
    setRole("");
    setMemberName("");
    setHistory("");
    setAttachMeta(undefined);
    setEditing(true);
    setSubTab("cadastro");
  };

  const handleSave = async () => {
    const val = parseFloat(amount.replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(val) || val <= 0) {
      toast({ variant: "destructive", title: "Informe o Valor * recebido" });
      return;
    }

    const desc =
      history.trim() ||
      (memberName.trim()
        ? `${matricula ? `${matricula} - ` : ""}${memberName.trim()}`
        : accountPlan);

    if (editingId) {
      const existing = simplifiedList.find((x) => x.id === editingId);
      if (!existing) return;
      const ok = await updateEntry({
        ...existing,
        congregation,
        bankAccount,
        department,
        documentType: docType,
        category: accountPlan,
        accountPlanCode: extractPlanCode(accountPlan),
        paymentMethod,
        date,
        referenceMonth: refMonth,
        amount: Math.round(val * 100) / 100,
        contributorMemberId: memberId,
        contributorMatricula: matricula ? parseInt(matricula, 10) || undefined : undefined,
        contributorRole: role || undefined,
        contributorName: memberName.trim() || undefined,
        description: desc,
        attachmentName: attachMeta?.attachmentName ?? existing.attachmentName,
        attachmentHash: attachMeta?.attachmentHash ?? existing.attachmentHash,
        pixE2E: attachMeta?.pixE2E ?? existing.pixE2E,
      });
      if (ok) setEditing(false);
      return;
    }

    const created = await addEntries(
      [
        {
          type: "entrada",
          date,
          referenceMonth: refMonth,
          congregation,
          bankAccount,
          department,
          documentType: docType,
          category: accountPlan,
          accountPlanCode: extractPlanCode(accountPlan),
          paymentMethod,
          contributorMemberId: memberId,
          contributorMatricula: matricula ? parseInt(matricula, 10) || undefined : undefined,
          contributorRole: role || "Membro",
          contributorName: memberName.trim() || undefined,
          description: desc,
          amount: Math.round(val * 100) / 100,
          origin: "simplificado",
          attachmentName: attachMeta?.attachmentName,
          attachmentHash: attachMeta?.attachmentHash,
          attachmentUrl: attachMeta?.attachmentUrl,
          pixE2E: attachMeta?.pixE2E,
        },
      ],
      { generateReceiptNumbers: true, toastTitle: "Lançamento Simplificado salvo" }
    );

    if (created && created[0]) {
      const shouldPrint = !cfgSkipReceipt && cfgAutoPrint;
      if (shouldPrint) openReceipt(created[0], receiptStyle);
      resetForNew();
    }
  };

  const handleSaveCookie = () => {
    saveWorkstationPrefs({
      congregation: cfgCongregation,
      bankAccount: cfgAccount,
      department: cfgDepartment,
      accountPlan: cfgPlan,
      documentType: cfgDocType,
      paymentMethod: cfgMethod,
      fixedDate: cfgDate,
      fixedRef: cfgRef,
      skipReceipt: cfgSkipReceipt,
      autoPrintWithoutConfirm: cfgAutoPrint,
    });
    setCongregation(cfgCongregation);
    setBankAccount(cfgAccount);
    setDepartment(cfgDepartment);
    setAccountPlan(cfgPlan);
    setDocType(cfgDocType);
    setPaymentMethod(cfgMethod);
    setDate(cfgDate);
    setRefMonth(cfgRef);
    setSubTab("cadastro");
  };

  return (
    <div className="bg-[#eef2f6] min-h-[calc(100vh-110px)] flex flex-col text-xs text-slate-900">
      <LegacyRecordToolbar
        editing={editing && subTab === "cadastro"}
        canEdit={canWrite}
        canDelete={canWrite && Boolean(editingId)}
        onNew={resetForNew}
        onEdit={() => {
          if (!editingId && simplifiedList[idx]) loadFromEntry(idx);
          setEditing(true);
        }}
        onSave={() => void handleSave()}
        onCancel={() => {
          setEditing(false);
          if (simplifiedList[idx]) loadFromEntry(idx);
        }}
        onFirst={() => {
          setIdx(0);
          setEditing(false);
          loadFromEntry(0);
        }}
        onPrev={() => {
          const n = Math.max(0, idx - 1);
          setIdx(n);
          setEditing(false);
          loadFromEntry(n);
        }}
        onNext={() => {
          const n = Math.min(Math.max(simplifiedList.length - 1, 0), idx + 1);
          setIdx(n);
          setEditing(false);
          loadFromEntry(n);
        }}
        onLast={() => {
          const n = Math.max(simplifiedList.length - 1, 0);
          setIdx(n);
          setEditing(false);
          loadFromEntry(n);
        }}
        onDelete={async () => {
          if (editingId) {
            await deleteEntry(editingId);
            resetForNew();
          }
        }}
        onRefresh={() => resetForNew()}
        onClose={onCloseTab}
        onSearchTab={() => setSubTab("localizar")}
      />

      {/* Sub-abas: Cadastro | Configurar | Localizar */}
      <div className="px-4 pt-2 flex gap-1 border-b border-slate-300 bg-[#e5e9ef]">
        {(
          [
            ["cadastro", "Cadastro"],
            ["configurar", "Configurar"],
            ["localizar", "Localizar"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSubTab(key)}
            className={`px-3 py-1.5 rounded-t text-xs font-medium border border-b-0 ${
              subTab === key
                ? "bg-[#eef2f6] text-slate-900 border-slate-300 font-semibold"
                : "bg-[#d7dde6] text-slate-600 hover:bg-slate-200 border-transparent"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === "cadastro" && (
        <div className="p-4 sm:p-5 max-w-6xl space-y-4">
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-700 border-b border-slate-300 pb-1">
              Configurações Cadastradas
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <Label className="text-[11px] text-slate-600">Igreja *</Label>
                <Select
                  disabled={!editing || effectiveCongregation.lockedByUser}
                  value={congregation}
                  onValueChange={setCongregation}
                >
                  <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {congregationsList.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[11px] text-slate-600">Conta Corrente *</Label>
                <Select disabled={!editing} value={bankAccount} onValueChange={setBankAccount}>
                  <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {store.catalogs.bankAccounts.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[11px] text-slate-600">Departamento *</Label>
                <Select disabled={!editing} value={department} onValueChange={setDepartment}>
                  <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {store.catalogs.departments.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[11px] text-slate-600">Tipo de Documento</Label>
                <Select disabled={!editing} value={docType} onValueChange={setDocType}>
                  <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {store.catalogs.documentTypes.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[11px] text-slate-600">Plano de Conta *</Label>
                <Select disabled={!editing} value={accountPlan} onValueChange={setAccountPlan}>
                  <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {analyticCredits.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[11px] text-slate-600">Espécie</Label>
                <Select disabled={!editing} value={paymentMethod} onValueChange={setPaymentMethod}>
                  <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {store.catalogs.paymentMethods.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-700 border-b border-slate-300 pb-1">
              Dados do Recebimento
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-2">
                <Label className="text-[11px] text-slate-600">Data *</Label>
                <Input
                  type="date"
                  disabled={!editing}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="h-8 text-xs bg-white mt-0.5"
                />
              </div>
              <div className="sm:col-span-2">
                <Label className="text-[11px] text-slate-600">Ref.(mm/aaaa) *</Label>
                <Input
                  disabled={!editing}
                  value={refMonth}
                  onChange={(e) => setRefMonth(e.target.value)}
                  placeholder="12/2026"
                  className="h-8 text-xs bg-white mt-0.5"
                />
              </div>
              <div className="sm:col-span-3">
                <Label className="text-[11px] text-slate-600">Valor *</Label>
                <Input
                  disabled={!editing}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && editing) void handleSave();
                  }}
                  placeholder="0,00"
                  className="h-8 text-xs bg-white mt-0.5 font-mono text-right"
                />
              </div>
              <div className="sm:col-span-3" />
              <div className="sm:col-span-2">
                <Label className="text-[11px] text-slate-600">Nº Lançamento</Label>
                <Input
                  value={editingId ? simplifiedList[idx]?.launchNumber ?? 0 : store.nextLaunchNumber}
                  disabled
                  className="h-8 text-xs bg-slate-100 mt-0.5 font-mono text-right"
                />
              </div>
            </div>

            <MemberLookupFields
              disabled={!editing}
              matricula={matricula}
              role={role}
              name={memberName}
              onChangeMatricula={setMatricula}
              onChangeRole={setRole}
              onChangeName={setMemberName}
              onSelectMember={(m) => {
                setMemberId(m.id);
                setMatricula(m.matricula ? String(m.matricula) : "");
                setRole(m.role || "Membro");
                setMemberName(m.name);
                const suggested = suggestAccountPlanForRole(m.role || "", accountPlan, analyticCredits);
                if (suggested) setAccountPlan(suggested);
              }}
            />

            <div>
              <Label className="text-[11px] text-slate-600">Histórico</Label>
              <Input
                disabled={!editing}
                value={history}
                onChange={(e) => setHistory(e.target.value)}
                placeholder="Observação do dízimo / oferta / comprovante PIX..."
                className="h-8 text-xs bg-white mt-0.5"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 text-xs bg-white border-slate-300"
                onClick={() => {
                  const target = editingId
                    ? simplifiedList.find((x) => x.id === editingId)
                    : simplifiedList[0];
                  if (target) openReceipt(target, receiptStyle);
                }}
              >
                <Printer className="h-3.5 w-3.5 mr-1.5" /> Imprimir Recibo
              </Button>
              <Select value={receiptStyle} onValueChange={(v) => setReceiptStyle(v as "80mm" | "58mm")}>
                <SelectTrigger className="h-8 w-36 bg-white border-slate-300 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="80mm">Mini Recibo 80mm</SelectItem>
                  <SelectItem value="58mm">Mini Recibo 58mm</SelectItem>
                </SelectContent>
              </Select>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!editing}
                onClick={() => setAttachOpen(true)}
                className="h-8 text-xs bg-white border-slate-300"
              >
                <Paperclip className="h-3.5 w-3.5 mr-1.5" />
                {attachMeta ? `Anexo: ${attachMeta.attachmentName}` : "Anexo / Ler PIX"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {subTab === "configurar" && (
        <div className="p-5 max-w-5xl space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Igreja</Label>
              <Select value={cfgCongregation} onValueChange={setCfgCongregation}>
                <SelectTrigger className="h-8 text-xs bg-white mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {congregationsList.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Conta Corrente</Label>
              <Select value={cfgAccount} onValueChange={setCfgAccount}>
                <SelectTrigger className="h-8 text-xs bg-white mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {store.catalogs.bankAccounts.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Departamento</Label>
              <Select value={cfgDepartment} onValueChange={setCfgDepartment}>
                <SelectTrigger className="h-8 text-xs bg-white mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {store.catalogs.departments.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Plano de Conta</Label>
              <Select value={cfgPlan} onValueChange={setCfgPlan}>
                <SelectTrigger className="h-8 text-xs bg-white mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {analyticCredits.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Tipo de Documento</Label>
              <Select value={cfgDocType} onValueChange={setCfgDocType}>
                <SelectTrigger className="h-8 text-xs bg-white mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {store.catalogs.documentTypes.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Espécie</Label>
              <Select value={cfgMethod} onValueChange={setCfgMethod}>
                <SelectTrigger className="h-8 text-xs bg-white mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {store.catalogs.paymentMethods.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
            <div>
              <Label className="text-xs">Data</Label>
              <Input type="date" value={cfgDate} onChange={(e) => setCfgDate(e.target.value)} className="h-8 text-xs bg-white mt-1" />
            </div>
            <div>
              <Label className="text-xs">Referência</Label>
              <Input value={cfgRef} onChange={(e) => setCfgRef(e.target.value)} className="h-8 text-xs bg-white mt-1" />
            </div>
            <div className="space-y-1.5 pt-4">
              <div className="flex items-center gap-2">
                <Checkbox id="skiprec" checked={cfgSkipReceipt} onCheckedChange={(c) => setCfgSkipReceipt(c === true)} />
                <Label htmlFor="skiprec" className="text-xs">Não vai imprimir recibos</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox id="autoprint" checked={cfgAutoPrint} onCheckedChange={(c) => setCfgAutoPrint(c === true)} />
                <Label htmlFor="autoprint" className="text-xs">Imprimir recibo sem confirmação</Label>
              </div>
            </div>
            <div className="pt-4">
              <Button type="button" onClick={handleSaveCookie} className="w-full h-8 text-xs bg-white hover:bg-slate-100 text-slate-800 border border-slate-300">
                <Save className="h-3.5 w-3.5 mr-1.5" /> Gravar Cookie
              </Button>
            </div>
          </div>

          <div className="p-3 bg-white border border-slate-300 rounded text-[11px] text-slate-600 space-y-1">
            <div className="font-semibold text-slate-800">Informações & Observações</div>
            <p>• Padronize Conta Corrente, Igreja, Departamento, Plano de Contas e Espécie para digitação contínua em alta velocidade pós-culto.</p>
            <p>• As preferências acima ficam gravadas localmente nesta estação de trabalho via Cookie/LocalStorage.</p>
          </div>
        </div>
      )}

      {subTab === "localizar" && (
        <div className="p-4 max-w-6xl space-y-3">
          <Input
            value={locFilter}
            onChange={(e) => setLocFilter(e.target.value)}
            placeholder="Filtrar por Matrícula, Nome da Pessoa ou Referência..."
            className="h-8 text-xs bg-white max-w-md"
          />
          <Table className="bg-white border">
            <TableHeader>
              <TableRow>
                <TableHead className="text-xs">Matric.</TableHead>
                <TableHead className="text-xs">Nome da Pessoa</TableHead>
                <TableHead className="text-xs">Dt Pag.</TableHead>
                <TableHead className="text-xs text-right">Valor Pago</TableHead>
                <TableHead className="text-xs">Referência</TableHead>
                <TableHead className="text-xs text-right">Nº</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {simplifiedList
                .filter((e) =>
                  `${e.contributorMatricula ?? ""} ${e.contributorName ?? e.description} ${
                    e.referenceMonth ?? ""
                  }`
                    .toLowerCase()
                    .includes(locFilter.toLowerCase())
                )
                .slice(0, 100)
                .map((e, i) => (
                  <TableRow
                    key={e.id}
                    className="cursor-pointer hover:bg-sky-50"
                    onClick={() => {
                      const foundIdx = simplifiedList.findIndex((x) => x.id === e.id);
                      if (foundIdx >= 0) {
                        setIdx(foundIdx);
                        loadFromEntry(foundIdx);
                        setEditing(false);
                        setSubTab("cadastro");
                      } else {
                        setIdx(i);
                      }
                    }}
                  >
                    <TableCell className="py-1.5 text-xs font-mono">{e.contributorMatricula ?? "—"}</TableCell>
                    <TableCell className="py-1.5 text-xs">{e.contributorName || e.description}</TableCell>
                    <TableCell className="py-1.5 text-xs">{fmtDateBr(e.date)}</TableCell>
                    <TableCell className="py-1.5 text-xs text-right font-mono">
                      {e.amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </TableCell>
                    <TableCell className="py-1.5 text-xs">{e.referenceMonth || "—"}</TableCell>
                    <TableCell className="py-1.5 text-xs text-right font-mono">{e.launchNumber}</TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </div>
      )}

      <AttachmentMetadataDialog
        open={attachOpen}
        onOpenChange={setAttachOpen}
        initial={attachMeta}
        onConfirm={(meta) => {
          setAttachMeta(meta);
          if (!amount && meta.detectedAmount) {
            setAmount(meta.detectedAmount.toFixed(2).replace(".", ","));
          }
          if (meta.detectedDate) setDate(meta.detectedDate);
        }}
      />
      <ReceiptModal />
    </div>
  );
};
