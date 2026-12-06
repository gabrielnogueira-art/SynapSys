import { useMemo, useState } from "react";
import { CheckCircle2, Search } from "lucide-react";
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
  computeCongregationRemittance,
  fmtCurrency,
  fmtDateBr,
} from "../../treasuryEngine";
import { useChurchTreasury } from "../../useChurchTreasuryStore";

export const CongregationRemittanceTab = () => {
  const { toast } = useToast();
  const {
    store,
    congregationsList,
    effectiveCongregation,
    canWrite,
    addEntries,
  } = useChurchTreasury();

  const nonHeadquarters = congregationsList.filter(
    (c) => c.toLowerCase() !== "igreja sede"
  );
  const [congregation, setCongregation] = useState(
    nonHeadquarters[0] || effectiveCongregation.congregation
  );
  const [startDate, setStartDate] = useState(
    `${new Date().toISOString().slice(0, 7)}-01`
  );
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [pctOverrides, setPctOverrides] = useState<Record<string, number>>({});
  const [queried, setQueried] = useState(false);

  const summary = useMemo(
    () =>
      computeCongregationRemittance({
        entries: store.entries,
        chartOfAccounts: store.chartOfAccounts,
        congregation,
        startDate,
        endDate,
        pctOverrides,
      }),
    [store.entries, store.chartOfAccounts, congregation, startDate, endDate, pctOverrides]
  );

  const handleConfirmRemittance = async () => {
    if (summary.remittanceTotal <= 0) {
      toast({ variant: "destructive", title: "Valor do repasse é R$ 0,00" });
      return;
    }

    const hqName =
      congregationsList.find((c) => c.toLowerCase().includes("sede")) || "Igreja Sede";
    if (congregation.toLowerCase() === hqName.toLowerCase()) {
      toast({
        variant: "destructive",
        title: "Selecione uma congregação diferente da Igreja Sede",
      });
      return;
    }

    const docNum = `REP-${startDate.slice(2, 7).replace("-", "")}`;
    const created = await addEntries(
      [
        {
          type: "saida",
          date: endDate,
          referenceMonth: `${endDate.slice(5, 7)}/${endDate.slice(0, 4)}`,
          congregation,
          bankAccount: store.defaults.defaultBankAccount,
          department: store.defaults.defaultDepartment,
          documentType: "Transferência Bancária",
          paymentMethod: "Transferência Bancária",
          category: "05.090 - REPASSE FINANCEIRO PARA IGREJA SEDE",
          accountPlanCode: "05.090",
          documentNumber: docNum,
          description: `Repasse à ${hqName} (${fmtDateBr(startDate)} a ${fmtDateBr(endDate)})`,
          amount: summary.remittanceTotal,
          origin: "repasse",
        },
        {
          type: "entrada",
          date: endDate,
          referenceMonth: `${endDate.slice(5, 7)}/${endDate.slice(0, 4)}`,
          congregation: hqName,
          bankAccount: store.defaults.defaultBankAccount,
          department: store.defaults.defaultDepartment,
          documentType: "Transferência Bancária",
          paymentMethod: "Transferência Bancária",
          category: "02.090 - REPASSE RECEBIDO DE CONGREGAÇÃO",
          accountPlanCode: "02.090",
          documentNumber: docNum,
          contributorName: congregation,
          description: `Repasse recebido de ${congregation} (${fmtDateBr(startDate)} a ${fmtDateBr(endDate)})`,
          amount: summary.remittanceTotal,
          origin: "repasse",
        },
      ],
      {
        generateReceiptNumbers: true,
        toastTitle: `Repasse de ${fmtCurrency(summary.remittanceTotal)} efetivado para ${hqName}`,
      }
    );

    if (created) setQueried(true);
  };

  return (
    <div className="bg-[#eef2f6] min-h-[calc(100vh-110px)] p-4 text-xs text-slate-900 space-y-4">
      {/* Filtros */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
        <div className="sm:col-span-6">
          <Label className="text-[11px] text-slate-600">Congregação *</Label>
          <Select value={congregation} onValueChange={setCongregation}>
            <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
            <SelectContent>
              {congregationsList.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="sm:col-span-2">
          <Label className="text-[11px] text-slate-600">Data Inicial *</Label>
          <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-8 text-xs bg-white mt-0.5" />
        </div>
        <div className="sm:col-span-2">
          <Label className="text-[11px] text-slate-600">Data Final *</Label>
          <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-8 text-xs bg-white mt-0.5" />
        </div>
        <div className="sm:col-span-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setQueried(true)}
            className="w-full h-8 text-xs bg-white border-slate-300"
          >
            <Search className="h-3.5 w-3.5 mr-1.5" /> Consultar
          </Button>
        </div>
      </div>

      {/* Resumo da Entradas e Saídas */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-slate-700 border-b border-slate-300 pb-1">
          Resumo da Entradas e Saídas
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-3xl mx-auto">
          <div className="bg-white border border-slate-300 rounded p-2.5">
            <div className="text-[11px] text-slate-500">Total das Entradas</div>
            <div className="text-sm font-mono font-bold text-emerald-700">
              {fmtCurrency(summary.totalIncome)}
            </div>
          </div>
          <div className="bg-white border border-slate-300 rounded p-2.5">
            <div className="text-[11px] text-slate-500">Total das Saídas</div>
            <div className="text-sm font-mono font-bold text-rose-600">
              {fmtCurrency(summary.totalExpense)}
            </div>
          </div>
          <div className="bg-white border border-slate-300 rounded p-2.5">
            <div className="text-[11px] text-slate-500">Saldo</div>
            <div className="text-sm font-mono font-bold text-slate-900">
              {fmtCurrency(summary.netBalance)}
            </div>
          </div>
        </div>
      </div>

      {/* Resumo do Repasse */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-slate-700 border-b border-slate-300 pb-1">
          Resumo do Repasse
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center max-w-4xl mx-auto">
          <div className="sm:col-span-4 bg-white border border-slate-300 rounded p-2.5">
            <div className="text-[11px] text-slate-500">Saldo Retido na Congregação</div>
            <div className="text-sm font-mono font-bold text-slate-800">
              {fmtCurrency(summary.retainedBalance)}
            </div>
          </div>
          <div className="sm:col-span-4 bg-white border border-slate-300 rounded p-2.5">
            <div className="text-[11px] text-slate-500">Valor do Repasse à Sede</div>
            <div className="text-sm font-mono font-bold text-sky-800">
              {fmtCurrency(summary.remittanceTotal)}
            </div>
          </div>
          <div className="sm:col-span-4 flex justify-end">
            <Button
              type="button"
              disabled={!canWrite || summary.remittanceTotal <= 0}
              onClick={() => void handleConfirmRemittance()}
              className="h-9 px-6 bg-[#32465a] hover:bg-[#243444] text-white text-xs"
            >
              <CheckCircle2 className="h-4 w-4 mr-1.5" /> Continuar (Efetivar Repasse)
            </Button>
          </div>
        </div>
      </div>

      {/* Detalhes do Repasse */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-slate-700 border-b border-slate-300 pb-1 flex justify-between">
          <span>Detalhes do Repasse</span>
          {queried && <span className="text-[11px] text-emerald-700">Consulta atualizada</span>}
        </div>
        <div className="bg-white border border-slate-300 rounded overflow-hidden">
          <Table>
            <TableHeader className="bg-[#dce3ec]">
              <TableRow>
                <TableHead className="w-24 text-[11px]">Código</TableHead>
                <TableHead className="text-[11px]">Descrição da Conta</TableHead>
                <TableHead className="w-36 text-right text-[11px]">Valor Arrecadado</TableHead>
                <TableHead className="w-28 text-right text-[11px]">(%)</TableHead>
                <TableHead className="w-36 text-right text-[11px]">Repasse</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.lines.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-slate-500">
                    Não existem dados a serem exibidos para esta congregação no período.
                  </TableCell>
                </TableRow>
              ) : (
                summary.lines.map((line) => (
                  <TableRow key={line.code}>
                    <TableCell className="py-1.5 font-mono text-[11px]">{line.code}</TableCell>
                    <TableCell className="py-1.5 text-[11px] font-medium">{line.description}</TableCell>
                    <TableCell className="py-1.5 text-right font-mono text-[11px]">
                      {fmtCurrency(line.amount)}
                    </TableCell>
                    <TableCell className="py-1.5 text-right">
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        value={line.pct}
                        onChange={(e) => {
                          const p = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                          setPctOverrides((prev) => ({ ...prev, [line.code]: p }));
                        }}
                        className="h-7 w-20 ml-auto text-right font-mono text-xs"
                      />
                    </TableCell>
                    <TableCell className="py-1.5 text-right font-mono font-semibold text-sky-800 text-[11px]">
                      {fmtCurrency(line.remittanceAmount)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
};
