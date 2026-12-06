import { useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  FileSpreadsheet,
  FolderOpen,
  Landmark,
  Play,
  Printer,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import {
  BankStatementTransaction,
  parseBankStatementContent,
  reconcileTransactions,
} from "../../pixAndOfxUtils";
import {
  buildStandardPrintableReportHtml,
  computeLedgerTopSummary,
  fmtCurrency,
  fmtDateBr,
  openPrintableHtmlDocument,
} from "../../treasuryEngine";
import { useChurchTreasury } from "../../useChurchTreasuryStore";

export const BankStatementModal = ({ onClose }: { onClose: () => void }) => {
  const { toast } = useToast();
  const { store, effectiveCongregation, canWrite, addEntries } = useChurchTreasury();

  const [selectedAccount, setSelectedAccount] = useState(
    store.checkingAccounts[1]?.name || store.checkingAccounts[0]?.name || "CAIXA"
  );
  const [importedTxs, setImportedTxs] = useState<BankStatementTransaction[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const ledgerSummary = useMemo(
    () =>
      computeLedgerTopSummary({
        accounts: store.checkingAccounts,
        entries: store.entries,
        schedules: store.schedules,
        periodStart: "1900-01-01",
        periodEnd: "2999-12-31",
      }),
    [store.checkingAccounts, store.entries, store.schedules]
  );

  const accountBalance =
    ledgerSummary.accountBalances.find((a) => a.name === selectedAccount)?.balance ?? 0;

  const matchedSummary = useMemo(
    () =>
      reconcileTransactions(
        importedTxs,
        store.schedules.filter((s) => s.status === "aberto"),
        store.entries.filter((e) => (e.bankAccount || "CAIXA") === selectedAccount)
      ),
    [importedTxs, store.schedules, store.entries, selectedAccount]
  );

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const txs = parseBankStatementContent(file.name, text);
    setImportedTxs(txs);
    toast({
      title: `${txs.length} movimentação(ões) lida(s) de ${file.name}`,
      description: "Comparado com o Livro-Caixa em tempo real.",
    });
  };

  const handleImportMissing = async (tx: BankStatementTransaction) => {
    const isCredit = tx.type === "credito";
    await addEntries(
      [
        {
          type: isCredit ? "entrada" : "saida",
          date: tx.date,
          referenceMonth: `${tx.date.slice(5, 7)}/${tx.date.slice(0, 4)}`,
          congregation: effectiveCongregation.congregation,
          bankAccount: selectedAccount,
          department: store.defaults.defaultDepartment,
          documentType: "Transferência Bancária",
          paymentMethod: isCredit ? "PIX" : "Transferência Bancária",
          category: isCredit
            ? "02.040 - ENTRADAS DIVERSAS"
            : "04.020 - CONTABILIDADE E TAXAS BANCÁRIAS",
          accountPlanCode: isCredit ? "02.040" : "04.020",
          documentNumber: tx.documentNumber,
          description: `[Extrato] ${tx.memo}`,
          amount: Math.abs(tx.amount),
          origin: "conciliacao",
          reconciledAt: new Date().toISOString(),
        },
      ],
      { generateReceiptNumbers: false, toastTitle: "Movimento importado do extrato" }
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-white border border-slate-400 shadow-2xl rounded-sm overflow-hidden text-xs text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#e5e9ef] border-b border-slate-300 px-3 py-2 flex items-center justify-between">
          <span className="font-bold text-slate-800 flex items-center gap-1.5">
            <Landmark className="h-4 w-4 text-slate-700" />
            Financeiro / Extrato Bancário (.OFX / .CSV)
          </span>
          <button type="button" onClick={onClose} className="p-0.5 rounded hover:bg-slate-300/60">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 bg-[#eef2f6]">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-5">
              <Label className="text-[11px] text-slate-600">Conta Corrente *</Label>
              <Select value={selectedAccount} onValueChange={setSelectedAccount}>
                <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {store.checkingAccounts.map((a) => (
                    <SelectItem key={a.id} value={a.name}>{a.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-3 bg-white border border-slate-300 rounded px-3 py-1.5">
              <div className="text-[10px] text-slate-500">Saldo Atual no Sistema</div>
              <div className="font-mono font-bold text-slate-900">{fmtCurrency(accountBalance)}</div>
            </div>
            <div className="sm:col-span-4 flex justify-end gap-2">
              <input
                ref={fileRef}
                type="file"
                accept=".ofx,.csv,.txt,.ret"
                className="hidden"
                onChange={(e) => void handleFileChange(e.target.files?.[0])}
              />
              <Button
                type="button"
                size="sm"
                onClick={() => fileRef.current?.click()}
                className="h-8 bg-[#32465a] hover:bg-[#243444] text-white text-xs"
              >
                <FolderOpen className="h-3.5 w-3.5 mr-1.5" /> Importar Extrato (.OFX / .CSV)
              </Button>
            </div>
          </div>

          <div className="bg-white border border-slate-300 rounded max-h-80 overflow-y-auto">
            <Table>
              <TableHeader className="bg-[#dce3ec]">
                <TableRow>
                  <TableHead className="text-[11px]">Data</TableHead>
                  <TableHead className="text-[11px]">Doc.</TableHead>
                  <TableHead className="text-[11px]">Descrição do Banco</TableHead>
                  <TableHead className="text-right text-[11px]">Valor</TableHead>
                  <TableHead className="text-[11px]">Status no Caixa</TableHead>
                  <TableHead className="text-right text-[11px]">Ação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {matchedSummary.rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-slate-500">
                      Importe um arquivo .OFX ou .CSV do internet banking para comparar com os lançamentos de {selectedAccount}.
                    </TableCell>
                  </TableRow>
                ) : (
                  matchedSummary.rows.map(({ tx, matchStatus }) => (
                    <TableRow key={tx.id}>
                      <TableCell className="py-1.5 text-[11px]">{fmtDateBr(tx.date)}</TableCell>
                      <TableCell className="py-1.5 font-mono text-[11px]">{tx.documentNumber}</TableCell>
                      <TableCell className="py-1.5 text-[11px]">{tx.memo}</TableCell>
                      <TableCell
                        className={`py-1.5 text-right font-mono text-[11px] ${
                          tx.type === "credito" ? "text-emerald-700" : "text-rose-600"
                        }`}
                      >
                        {tx.type === "credito" ? "+" : "-"} {fmtCurrency(Math.abs(tx.amount))}
                      </TableCell>
                      <TableCell className="py-1.5">
                        {matchStatus === "ja_conciliado" ? (
                          <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 text-[10px]">
                            Conciliado no Caixa
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-amber-700 border-amber-300 text-[10px]">
                            Pendente no Caixa
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="py-1.5 text-right">
                        {matchStatus !== "ja_conciliado" && canWrite && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void handleImportMissing(tx)}
                            className="h-6 text-[10px] px-2"
                          >
                            Lançar no Caixa
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </div>
  );
};

export const BankReconciliationTab = () => {
  const { toast } = useToast();
  const {
    store,
    effectiveCongregation,
    canWrite,
    settleScheduleItem,
    addEntries,
  } = useChurchTreasury();

  const [accountName, setAccountName] = useState(
    store.checkingAccounts.find((a) => a.accountType !== "CAIXA")?.name ||
      store.checkingAccounts[0]?.name ||
      "BANCO DO BRASIL — C/C"
  );
  const [loadedFileName, setLoadedFileName] = useState("");
  const [rawContent, setRawContent] = useState("");
  const [transactions, setTransactions] = useState<BankStatementTransaction[]>([]);
  const [processed, setProcessed] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedAccountObj = store.checkingAccounts.find((a) => a.name === accountName);

  const summary = useMemo(
    () =>
      reconcileTransactions(
        processed ? transactions : [],
        store.schedules.filter((s) => s.status === "aberto"),
        store.entries
      ),
    [processed, transactions, store.schedules, store.entries]
  );

  const handleLoadFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    setLoadedFileName(file.name);
    setRawContent(text);
    setProcessed(false);
    toast({
      title: `Arquivo carregado: ${file.name}`,
      description: "Clique em [Processar Arquivo] para cruzar os títulos.",
    });
  };

  const handleProcessFile = () => {
    if (!rawContent) {
      toast({ variant: "destructive", title: "Carregue um arquivo .RET, .OFX ou .CSV primeiro" });
      return;
    }
    const parsed = parseBankStatementContent(loadedFileName, rawContent);
    setTransactions(parsed);
    setProcessed(true);
    toast({ title: `${parsed.length} registro(s) processado(s)` });
  };

  const handleReconcileAll = async () => {
    const toSettle = summary.rows.filter((r) => r.matchStatus === "baixar_titulo" && r.matchedSchedule);
    const toCreate = summary.rows.filter((r) => r.matchStatus === "novo_lancamento");

    if (toSettle.length === 0 && toCreate.length === 0) {
      toast({ title: "Não há novos títulos ou lançamentos pendentes para conciliar" });
      return;
    }

    for (const r of toSettle) {
      await settleScheduleItem(r.matchedSchedule!.id, {
        paidDate: r.tx.date,
        paidAmount: Math.abs(r.tx.amount),
        bankAccount: accountName,
        paymentMethod: "Boleto / Carnê",
      });
    }

    if (toCreate.length > 0) {
      await addEntries(
        toCreate.map((r) => ({
          type: r.tx.type === "credito" ? ("entrada" as const) : ("saida" as const),
          date: r.tx.date,
          referenceMonth: `${r.tx.date.slice(5, 7)}/${r.tx.date.slice(0, 4)}`,
          congregation: effectiveCongregation.congregation,
          bankAccount: accountName,
          department: store.defaults.defaultDepartment,
          documentType: "Transferência Bancária",
          paymentMethod: "Transferência Bancária",
          category:
            r.tx.type === "credito"
              ? "02.040 - ENTRADAS DIVERSAS"
              : "04.020 - CONTABILIDADE E TAXAS BANCÁRIAS",
          accountPlanCode: r.tx.type === "credito" ? "02.040" : "04.020",
          documentNumber: r.tx.documentNumber,
          description: `[Conciliação] ${r.tx.memo}`,
          amount: Math.abs(r.tx.amount),
          origin: "conciliacao" as const,
          reconciledAt: new Date().toISOString(),
        })),
        { generateReceiptNumbers: false, toastTitle: "Conciliação bancária efetivada" }
      );
    }
  };

  const handlePrint = () => {
    const html = buildStandardPrintableReportHtml({
      churchName: store.defaults.churchHeader.churchName,
      reportTitle: "Relatório de Conciliação Bancária",
      subtitleFilters: `Conta: ${accountName} | Arquivo: ${loadedFileName || "—"}`,
      headers: ["Nº Doc", "Data", "Histórico / Vínculo", "Situação", "Valor"],
      rows: summary.rows.map((r) => [
        r.tx.documentNumber,
        fmtDateBr(r.tx.date),
        r.matchedSchedule ? `${r.matchedSchedule.personName} (${r.matchedSchedule.category})` : r.tx.memo,
        r.matchStatus.replace("_", " ").toUpperCase(),
        fmtCurrency(Math.abs(r.tx.amount)),
      ]),
      footerSummary: [
        { label: "Registrados", value: String(summary.registeredCount) },
        { label: "Baixas Confirmadas", value: String(summary.confirmedSettlements) },
        { label: "Total Pago", value: fmtCurrency(summary.paidTotalAmount) },
      ],
    });
    openPrintableHtmlDocument(html);
  };

  return (
    <div className="bg-[#eef2f6] min-h-[calc(100vh-110px)] flex flex-col text-xs text-slate-900">
      <div className="p-4 flex-1 flex flex-col space-y-3">
        <div className="text-[11px] font-semibold text-slate-700 text-center">
          Selecione o Banco que deseja ler o arquivo de retorno ou extrato (.OFX / .CSV / .RET) para conciliação
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-8">
            <Label className="text-[11px] text-slate-600">Conta Corrente *</Label>
            <Select value={accountName} onValueChange={setAccountName}>
              <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
              <SelectContent>
                {store.checkingAccounts.map((a) => (
                  <SelectItem key={a.id} value={a.name}>{a.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-4">
            <Label className="text-[11px] text-slate-600">Banco</Label>
            <Input
              value={selectedAccountObj?.bankName || (loadedFileName ? `Arquivo: ${loadedFileName}` : "Caixa / Integração")}
              disabled
              className="h-8 text-xs bg-slate-100 mt-0.5"
            />
          </div>
        </div>

        {/* Grade comparativa */}
        <div className="bg-white border border-slate-300 rounded flex-1 overflow-auto min-h-[240px]">
          <Table>
            <TableHeader className="bg-[#dce3ec]">
              <TableRow>
                <TableHead className="text-[11px]">Nº Lanc.</TableHead>
                <TableHead className="text-[11px]">Nº Documento</TableHead>
                <TableHead className="text-[11px]">Plano de Contas / Memo</TableHead>
                <TableHead className="text-[11px]">Vencimento</TableHead>
                <TableHead className="text-right text-[11px]">Valor Original</TableHead>
                <TableHead className="text-[11px]">Pagamento</TableHead>
                <TableHead className="text-right text-[11px]">Valor Pago</TableHead>
                <TableHead className="text-center text-[11px]">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-12 text-slate-500">
                    Não existem dados a serem exibidos. Use [Carregar Arquivo] e [Processar Arquivo] abaixo.
                  </TableCell>
                </TableRow>
              ) : (
                summary.rows.map((r, i) => (
                  <TableRow key={r.tx.id}>
                    <TableCell className="py-1.5 font-mono text-[11px]">
                      {r.matchedSchedule?.launchNumber ?? r.matchedEntry?.launchNumber ?? i + 1}
                    </TableCell>
                    <TableCell className="py-1.5 font-mono text-[11px]">{r.tx.documentNumber}</TableCell>
                    <TableCell className="py-1.5 text-[11px]">
                      {r.matchedSchedule
                        ? `${r.matchedSchedule.category} — ${r.matchedSchedule.personName}`
                        : r.tx.memo}
                    </TableCell>
                    <TableCell className="py-1.5 text-[11px]">
                      {r.matchedSchedule ? fmtDateBr(r.matchedSchedule.dueDate) : "—"}
                    </TableCell>
                    <TableCell className="py-1.5 text-right font-mono text-[11px]">
                      {r.matchedSchedule
                        ? fmtCurrency(r.matchedSchedule.originalAmount)
                        : fmtCurrency(Math.abs(r.tx.amount))}
                    </TableCell>
                    <TableCell className="py-1.5 text-[11px]">{fmtDateBr(r.tx.date)}</TableCell>
                    <TableCell className="py-1.5 text-right font-mono text-[11px]">
                      {fmtCurrency(Math.abs(r.tx.amount))}
                    </TableCell>
                    <TableCell className="py-1.5 text-center">
                      {r.matchStatus === "baixar_titulo" && (
                        <Badge className="bg-sky-100 text-sky-800 hover:bg-sky-100 text-[10px]">Baixar Título</Badge>
                      )}
                      {r.matchStatus === "ja_conciliado" && (
                        <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 text-[10px]">Já Conciliado</Badge>
                      )}
                      {r.matchStatus === "novo_lancamento" && (
                        <Badge variant="outline" className="text-amber-700 border-amber-300 text-[10px]">Novo Movimento</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Resumo do processamento do retorno (6 contadores idênticos ao vídeo) */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-600">
            Resumo do processamento do retorno
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 bg-white border border-slate-300 rounded p-2.5">
            <div>
              <div className="text-[10px] text-slate-500">Boletos Registrados</div>
              <div className="font-mono font-bold text-slate-800">{summary.registeredCount}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Boletos Alterados</div>
              <div className="font-mono font-bold text-slate-800">{summary.changedCount}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Baixas Confirmadas</div>
              <div className="font-mono font-bold text-emerald-700">{summary.confirmedSettlements}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Boletos Pagos</div>
              <div className="font-mono font-bold text-sky-700">{summary.paidCount}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Valor Boletos Pagos</div>
              <div className="font-mono font-bold text-emerald-800">{fmtCurrency(summary.paidTotalAmount)}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Boletos Rejeitados</div>
              <div className="font-mono font-bold text-rose-600">{summary.rejectedCount}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Rodapé: Carregar Arquivo | Processar Arquivo | Imprimir | Conciliar */}
      <div className="bg-[#dfe5ec] border-t border-slate-300 px-3 py-2 flex flex-wrap justify-end gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept=".ret,.crt,.ofx,.csv,.txt"
          className="hidden"
          onChange={(e) => void handleLoadFile(e.target.files?.[0])}
        />
        <Button
          type="button"
          size="sm"
          onClick={() => fileInputRef.current?.click()}
          className="h-8 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs"
        >
          <FolderOpen className="h-3.5 w-3.5 mr-1.5" /> Carregar Arquivo
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={handleProcessFile}
          className="h-8 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs"
        >
          <Play className="h-3.5 w-3.5 mr-1.5 text-sky-700" /> Processar Arquivo
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={!processed}
          onClick={handlePrint}
          className="h-8 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs"
        >
          <Printer className="h-3.5 w-3.5 mr-1.5" /> Imprimir
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={!canWrite || !processed}
          onClick={() => void handleReconcileAll()}
          className="h-8 bg-[#32465a] hover:bg-[#243444] text-white text-xs"
        >
          <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" /> Conciliar
        </Button>
      </div>
    </div>
  );
};
