import { useState } from "react";
import { Archive, LogOut, RotateCcw, X } from "lucide-react";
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
import { fmtDateBr } from "../../treasuryEngine";
import { useChurchTreasury } from "../../useChurchTreasuryStore";

export const FinancialClosingModal = ({ onClose }: { onClose: () => void }) => {
  const { store, congregationsList, canWrite, closeExercise } = useChurchTreasury();
  const [congregation, setCongregation] = useState("TODAS");
  const [untilDate, setUntilDate] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 0)
      .toISOString()
      .slice(0, 10)
  );

  const currentLock = store.closings.find((c) => c.congregation === congregation);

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
          <span className="font-bold text-slate-800">Encerramento Financeiro</span>
          <button type="button" onClick={onClose} className="p-0.5 rounded hover:bg-slate-300/60">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="text-center space-y-1 px-2">
            <div className="text-sm font-bold text-rose-600">Atenção</div>
            <p className="text-[11px] text-slate-700 leading-relaxed">
              Após encerrar o exercício, todos os lançamentos financeiros ficarão inviabilizados para alterações ou exclusões, servindo somente para consulta. Não serão admitidos também novos lançamentos com data inferior ou igual ao período encerrado.
            </p>
          </div>

          <div className="bg-white/70 border border-slate-300 rounded p-3 space-y-3">
            <div>
              <Label className="text-[11px] text-slate-600">Igreja</Label>
              <Select value={congregation} onValueChange={setCongregation}>
                <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODAS">Todas as Igrejas (Consolidado)</SelectItem>
                  {congregationsList.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="border-l-4 border-emerald-500 pl-2">
                <Label className="text-[11px] text-slate-600">Último exercício encerrado</Label>
                <Input
                  value={currentLock ? fmtDateBr(currentLock.closedUntilDate) : "Nenhum"}
                  disabled
                  className="h-8 text-xs bg-slate-100 mt-0.5 font-mono"
                />
              </div>
              <div className="border-l-4 border-rose-500 pl-2">
                <Label className="text-[11px] text-slate-600">Encerrar período até</Label>
                <Input
                  type="date"
                  value={untilDate}
                  onChange={(e) => setUntilDate(e.target.value)}
                  className="h-8 text-xs bg-white mt-0.5"
                />
              </div>
            </div>
          </div>

          {store.closingLogs.length > 0 && (
            <div className="text-[10px] text-slate-600 bg-white border rounded p-2 max-h-24 overflow-y-auto space-y-0.5">
              <div className="font-semibold text-slate-700">Últimos registros de fechamento:</div>
              {store.closingLogs.slice(0, 5).map((log) => (
                <div key={log.id}>
                  • {log.action.toUpperCase()} ({log.congregation}) até{" "}
                  {log.newClosedUntil ? fmtDateBr(log.newClosedUntil) : "Reaberto"} — {log.performedBy}
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 pt-1">
            <Button
              type="button"
              disabled={!canWrite || !untilDate}
              onClick={async () => {
                const ok = await closeExercise(congregation, untilDate);
                if (ok) onClose();
              }}
              className="h-8 bg-[#32465a] hover:bg-[#243444] text-white text-xs"
            >
              <Archive className="h-3.5 w-3.5 mr-1.5" /> Encerrar
            </Button>
            <Button
              type="button"
              onClick={onClose}
              className="h-8 bg-[#32465a] hover:bg-[#243444] text-white text-xs"
            >
              <LogOut className="h-3.5 w-3.5 mr-1.5" /> Fechar
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ReverseClosingModal = ({ onClose }: { onClose: () => void }) => {
  const { store, congregationsList, isAdmin, reverseExercise } = useChurchTreasury();
  const [congregation, setCongregation] = useState(
    store.closings[0]?.congregation || "TODAS"
  );
  const [reopenToDate, setReopenToDate] = useState("");

  const currentLock = store.closings.find((c) => c.congregation === congregation);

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
          <span className="font-bold text-slate-800">Estorno de Fechamento</span>
          <button type="button" onClick={onClose} className="p-0.5 rounded hover:bg-slate-300/60">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="text-center space-y-1 px-2">
            <div className="text-sm font-bold text-rose-600 uppercase">ATENÇÃO</div>
            <p className="text-[11px] text-slate-700 leading-relaxed">
              Após efetuar o estorno do caixa, todos os lançamentos referentes ao período informado que estavam fechados serão abertos, ficando disponíveis para alterações e exclusões. Novos lançamentos poderão ser realizados para o período estornado.
            </p>
          </div>

          <div className="bg-white/70 border border-slate-300 rounded p-3 space-y-3">
            <div>
              <Label className="text-[11px] text-slate-600">Igreja</Label>
              <Select value={congregation} onValueChange={setCongregation}>
                <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODAS">Todas as Igrejas (Consolidado)</SelectItem>
                  {congregationsList.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="border-l-4 border-emerald-500 pl-2">
                <Label className="text-[11px] text-slate-600">Último exercício encerrado</Label>
                <Input
                  value={currentLock ? fmtDateBr(currentLock.closedUntilDate) : "Nenhum"}
                  disabled
                  className="h-8 text-xs bg-slate-100 mt-0.5 font-mono"
                />
              </div>
              <div className="border-l-4 border-orange-500 pl-2">
                <Label className="text-[11px] text-slate-600">Recuar fechamento para (vazio = reabrir tudo)</Label>
                <Input
                  type="date"
                  value={reopenToDate}
                  onChange={(e) => setReopenToDate(e.target.value)}
                  className="h-8 text-xs bg-white mt-0.5"
                />
              </div>
            </div>
          </div>

          {!isAdmin && (
            <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-300 rounded p-2">
              Somente administradores da tesouraria podem estornar períodos encerrados.
            </div>
          )}

          <div className="flex justify-center pt-1">
            <Button
              type="button"
              disabled={!isAdmin || !currentLock}
              onClick={async () => {
                const ok = await reverseExercise(congregation, reopenToDate || undefined);
                if (ok) onClose();
              }}
              className="h-8 px-8 bg-white hover:bg-rose-50 text-slate-800 border border-slate-400 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5 mr-1.5 text-rose-600" /> Estornar
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
