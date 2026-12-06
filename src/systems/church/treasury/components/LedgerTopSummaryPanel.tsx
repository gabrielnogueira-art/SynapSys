import { Eye, EyeOff, RotateCw } from "lucide-react";
import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  computeLedgerTopSummary,
  fmtCurrency,
  PeriodPreset,
  resolvePeriodRange,
} from "../treasuryEngine";
import { useChurchTreasury } from "../useChurchTreasuryStore";

const PERIOD_PRESETS: PeriodPreset[] = [
  "Hoje",
  "Esta Semana",
  "Mês Atual",
  "Mês Anterior",
  "Ano Atual",
  "Até Hoje",
];

interface LedgerTopSummaryPanelProps {
  periodPreset: PeriodPreset;
  onChangePeriodPreset: (p: PeriodPreset) => void;
  selectedAccountName: string | null;
  onSelectAccountName: (name: string | null) => void;
  congregationFilter?: string;
  mode?: "fluxo" | "programacao";
  onRefresh?: () => void;
}

export const LedgerTopSummaryPanel = ({
  periodPreset,
  onChangePeriodPreset,
  selectedAccountName,
  onSelectAccountName,
  congregationFilter,
  mode = "fluxo",
  onRefresh,
}: LedgerTopSummaryPanelProps) => {
  const { store } = useChurchTreasury();
  const [hideBalances, setHideBalances] = useState(false);

  const range = resolvePeriodRange(periodPreset);
  const summary = computeLedgerTopSummary({
    accounts: store.checkingAccounts,
    entries: store.entries,
    schedules: store.schedules,
    periodStart: range.start,
    periodEnd: range.end,
    congregationFilter: congregationFilter === "TODAS" ? undefined : congregationFilter,
  });

  const mask = (v: number) => (hideBalances ? "••••••" : fmtCurrency(v));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 bg-[#dfe5ec] border border-slate-300 rounded p-2.5 text-xs">
      {/* Esquerda: Conta Corrente | Saldo */}
      <div className="lg:col-span-4 bg-white border border-slate-300 rounded flex flex-col justify-between overflow-hidden">
        <div>
          <div className="bg-[#cfd7e1] px-2.5 py-1 flex items-center justify-between font-semibold text-slate-700 border-b border-slate-300">
            <span>Conta Corrente</span>
            <span>Saldo</span>
          </div>
          <div className="max-h-24 overflow-y-auto divide-y divide-slate-100">
            {summary.accountBalances.map((acc, i) => {
              const active = selectedAccountName === acc.name;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() =>
                    onSelectAccountName(active ? null : acc.name)
                  }
                  className={`w-full px-2.5 py-1 flex items-center justify-between text-left transition-colors ${
                    active
                      ? "bg-[#556779] text-white font-semibold"
                      : "hover:bg-slate-100 text-slate-800"
                  }`}
                >
                  <span className="truncate pr-2">
                    {i + 1} {acc.name}
                  </span>
                  <span className="font-mono tabular-nums shrink-0">
                    {mask(acc.balance)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="bg-slate-50 border-t border-slate-200 px-2.5 py-1 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setHideBalances((h) => !h)}
            title={hideBalances ? "Exibir saldos" : "Ocultar saldos"}
            className="text-slate-600 hover:text-slate-900 p-0.5 rounded hover:bg-slate-200"
          >
            {hideBalances ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
          <div className="flex items-center gap-3 font-semibold text-slate-800">
            <span>Total :</span>
            <span className="font-mono tabular-nums">{mask(summary.totalAccountsBalance)}</span>
          </div>
        </div>
      </div>

      {/* Centro: Fluxo de Caixa / Programação no período */}
      <div className="lg:col-span-5 bg-white border border-slate-300 rounded flex flex-col justify-between overflow-hidden">
        <div className="bg-[#cfd7e1] px-2.5 py-1 flex items-center justify-between gap-2 border-b border-slate-300">
          <span className="font-semibold text-slate-700 truncate">
            {mode === "fluxo" ? ":: Fluxo de Caixa no período" : ":: Títulos Programados no período"}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <Select
              value={periodPreset}
              onValueChange={(v) => onChangePeriodPreset(v as PeriodPreset)}
            >
              <SelectTrigger className="h-6 text-[11px] bg-white border-slate-300 w-32 px-2">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PERIOD_PRESETS.map((p) => (
                  <SelectItem key={p} value={p} className="text-xs">
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <button
              type="button"
              onClick={onRefresh}
              title="Atualizar indicadores"
              className="p-1 rounded bg-white border border-slate-300 hover:bg-slate-100 text-slate-700"
            >
              <RotateCw className="h-3 w-3" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 divide-x divide-slate-200 p-2 gap-2 flex-1">
          <div className="space-y-1 pr-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Recebimentos :</span>
              <span className="font-mono font-semibold text-emerald-700">
                {mask(summary.periodIncome)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-rose-600">Pagamentos :</span>
              <span className="font-mono font-semibold text-rose-600">
                {mask(summary.periodExpense)}
              </span>
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-slate-200 font-semibold">
              <span className="text-slate-700">Diferença :</span>
              <span className="font-mono text-slate-900">{mask(summary.periodNet)}</span>
            </div>
          </div>

          <div className="space-y-1 pl-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">A Receber :</span>
              <span className="font-mono font-semibold text-sky-700">
                {mask(summary.periodReceivable)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-rose-600">A Pagar :</span>
              <span className="font-mono font-semibold text-rose-600">
                {mask(summary.periodPayable)}
              </span>
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-slate-200 font-semibold">
              <span className="text-slate-700">Diferença :</span>
              <span className="font-mono text-slate-900">
                {mask(summary.periodScheduledNet)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Direita: Síntese dos Saldos */}
      <div className="lg:col-span-3 bg-white border border-slate-300 rounded flex flex-col justify-between overflow-hidden">
        <div className="bg-[#cfd7e1] px-2.5 py-1 text-center font-semibold text-slate-700 border-b border-slate-300">
          :: Síntese dos Saldos ::
        </div>
        <div className="p-2.5 space-y-1.5 flex-1 flex flex-col justify-center">
          <div className="flex items-center justify-between">
            <span className="text-slate-600">Bancos :</span>
            <span className="font-mono font-semibold text-slate-800">{mask(summary.bankTotal)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600">Caixa :</span>
            <span className="font-mono font-semibold text-slate-800">{mask(summary.cashTotal)}</span>
          </div>
          <div className="flex items-center justify-between pt-1.5 border-t border-slate-200 font-bold">
            <span className="text-slate-800">Disponível :</span>
            <span className="font-mono text-slate-950">{mask(summary.availableTotal)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
