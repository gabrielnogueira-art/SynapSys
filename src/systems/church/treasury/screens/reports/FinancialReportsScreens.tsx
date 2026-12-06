import { Fragment, useMemo, useState } from "react";
import {
  BarChart3,
  Download,
  LogOut,
  Printer,
  Save,
  Search,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
import {
  buildStandardPrintableReportHtml,
  computeFinancialRanking,
  computeHierarchicalTrialBalance,
  computeQuarterlyAnalysis,
  computeTitheAndNonTitheMembers,
  escapeHtml,
  fmtCurrency,
  fmtDateBr,
  openPrintableHtmlDocument,
  PeriodPreset,
  resolvePeriodRange,
} from "../../treasuryEngine";
import {
  FINANCIAL_REPORT_TITLES,
  FinancialReportNumber,
} from "../../treasuryTypes";
import { useChurchTreasury } from "../../useChurchTreasuryStore";

const MONTH_OPTIONS = [
  { val: 1, label: "Janeiro" },
  { val: 2, label: "Fevereiro" },
  { val: 3, label: "Março" },
  { val: 4, label: "Abril" },
  { val: 5, label: "Maio" },
  { val: 6, label: "Junho" },
  { val: 7, label: "Julho" },
  { val: 8, label: "Agosto" },
  { val: 9, label: "Setembro" },
  { val: 10, label: "Outubro" },
  { val: 11, label: "Novembro" },
  { val: 12, label: "Dezembro" },
];

export const FinancialReportTab = ({
  reportNumber,
  onCloseTab,
}: {
  reportNumber: FinancialReportNumber;
  onCloseTab?: () => void;
}) => {
  const { toast } = useToast();
  const {
    store,
    members,
    congregationsList,
    mutateStore,
  } = useChurchTreasury();

  const meta = FINANCIAL_REPORT_TITLES[reportNumber];
  const [subTab, setSubTab] = useState<"relatorio" | "assinaturas">("relatorio");

  const [format, setFormat] = useState<"PDF" | "CSV">("PDF");
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>("Mês Atual");
  const defaultRange = resolvePeriodRange("Mês Atual");
  const [startDate, setStartDate] = useState(defaultRange.start);
  const [endDate, setEndDate] = useState(defaultRange.end);
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [refStart, setRefStart] = useState(
    `${String(new Date().getMonth() + 1).padStart(2, "0")}/${new Date().getFullYear()}`
  );
  const [refEnd, setRefEnd] = useState(
    `${String(new Date().getMonth() + 1).padStart(2, "0")}/${new Date().getFullYear()}`
  );

  const [congregation, setCongregation] = useState("TODAS");
  const [bankAccount, setBankAccount] = useState("TODAS");
  const [department, setDepartment] = useState("TODOS");
  const [accountPlan, setAccountPlan] = useState("TODOS");
  const [paymentMethod, setPaymentMethod] = useState("TODAS");
  const [personQuery, setPersonQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("TODOS");
  const [workersOnly, setWorkersOnly] = useState<"todos" | "sim">("todos");
  const [operatorFilter, setOperatorFilter] = useState("TODOS");

  // Agrupamentos & flags
  const [groupCongs, setGroupCongs] = useState(false);
  const [showSignatures, setShowSignatures] = useState(true);
  const [showSpecies, setShowSpecies] = useState(true);
  const [showTitheAmount, setShowTitheAmount] = useState(true);
  const [showPhone, setShowPhone] = useState(false);
  const [hideZeroChurches, setHideZeroChurches] = useState(true);

  // Signatures form
  const [sigTreasurer, setSigTreasurer] = useState(store.signatures.treasurerName);
  const [sigTreasurerRole, setSigTreasurerRole] = useState(store.signatures.treasurerRole);
  const [sigPastor, setSigPastor] = useState(store.signatures.pastorName);
  const [sigPastorRole, setSigPastorRole] = useState(store.signatures.pastorRole);
  const [sigCouncil, setSigCouncil] = useState(store.signatures.councilName);
  const [sigCouncilRole, setSigCouncilRole] = useState(store.signatures.councilRole);

  const operatorsList = useMemo(() => {
    const s = new Set<string>();
    store.entries.forEach((e) => {
      if (e.createdByName) s.add(e.createdByName);
    });
    return [...s];
  }, [store.entries]);

  const reportData = useMemo(() => {
    const filteredEntries = store.entries.filter((e) => {
      if (startDate && e.date < startDate) return false;
      if (endDate && e.date > endDate) return false;
      if (congregation !== "TODAS" && e.congregation !== congregation) return false;
      if (bankAccount !== "TODAS" && (e.bankAccount || "CAIXA") !== bankAccount) return false;
      if (department !== "TODOS" && e.department !== department) return false;
      if (accountPlan !== "TODOS" && e.category !== accountPlan) return false;
      if (paymentMethod !== "TODAS" && e.paymentMethod !== paymentMethod) return false;
      if (operatorFilter !== "TODOS" && e.createdByName !== operatorFilter) return false;
      if (personQuery.trim()) {
        const q = personQuery.trim().toLowerCase();
        const hay = `${e.contributorMatricula ?? ""} ${e.contributorName ?? ""} ${
          e.supplierName ?? ""
        } ${e.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const totalIn = filteredEntries
      .filter((e) => e.type === "entrada")
      .reduce((s, e) => s + e.amount, 0);
    const totalOut = filteredEntries
      .filter((e) => e.type === "saida")
      .reduce((s, e) => s + e.amount, 0);
    const net = totalIn - totalOut;

    if (reportNumber === 1 || reportNumber === 11) {
      const sorted = [...filteredEntries].sort((a, b) =>
        groupCongs
          ? a.congregation.localeCompare(b.congregation) || a.date.localeCompare(b.date)
          : a.date.localeCompare(b.date) || (a.launchNumber ?? 0) - (b.launchNumber ?? 0)
      );
      return {
        headers: ["Doc.", "Data", "Igreja", "Conta", "Plano de Conta", "Histórico / Pessoa", "Espécie", "Op.", "Valor"],
        rows: sorted.map((e) => [
          e.documentNumber || e.receiptNumber || String(e.launchNumber ?? ""),
          fmtDateBr(e.date),
          e.congregation,
          e.bankAccount || "CAIXA",
          e.category,
          e.contributorName ? `${e.contributorMatricula ? `${e.contributorMatricula} - ` : ""}${e.contributorName}` : e.description,
          e.paymentMethod || "Dinheiro",
          e.type === "entrada" ? "+" : "-",
          fmtCurrency(e.amount),
        ]),
        summary: [
          { label: "Entradas", value: fmtCurrency(totalIn) },
          { label: "Saídas", value: fmtCurrency(totalOut) },
          { label: "Saldo Líquido", value: fmtCurrency(net) },
          { label: "Registros", value: String(sorted.length) },
        ],
      };
    }

    if (reportNumber === 2) {
      const targetAcc = bankAccount === "TODAS" ? store.checkingAccounts[0]?.name || "CAIXA" : bankAccount;
      const accObj = store.checkingAccounts.find((a) => a.name === targetAcc);
      let running = accObj?.initialBalance ?? 0;
      const beforeEntries = store.entries.filter(
        (e) =>
          (e.bankAccount || "CAIXA") === targetAcc &&
          e.date < startDate &&
          (congregation === "TODAS" || e.congregation === congregation)
      );
      for (const e of beforeEntries) {
        running += e.type === "entrada" ? e.amount : -e.amount;
      }
      const periodList = store.entries
        .filter(
          (e) =>
            (e.bankAccount || "CAIXA") === targetAcc &&
            e.date >= startDate &&
            e.date <= endDate &&
            (congregation === "TODAS" || e.congregation === congregation)
        )
        .sort((a, b) => a.date.localeCompare(b.date) || (a.launchNumber ?? 0) - (b.launchNumber ?? 0));

      const rows: string[][] = [
        ["—", fmtDateBr(startDate), "SALDO ANTERIOR", "—", "—", fmtCurrency(running)],
      ];
      for (const e of periodList) {
        running += e.type === "entrada" ? e.amount : -e.amount;
        rows.push([
          e.documentNumber || String(e.launchNumber ?? ""),
          fmtDateBr(e.date),
          `${e.category} — ${e.contributorName || e.description}`,
          e.type === "entrada" ? fmtCurrency(e.amount) : "",
          e.type === "saida" ? fmtCurrency(e.amount) : "",
          fmtCurrency(running),
        ]);
      }
      return {
        headers: ["Documento", "Data", "Histórico", "Crédito (+)", "Débito (-)", "Saldo Progressivo"],
        rows,
        summary: [
          { label: "Conta", value: targetAcc },
          { label: "Saldo Final", value: fmtCurrency(running) },
        ],
      };
    }

    if (reportNumber === 3) {
      const scheds = store.schedules.filter(
        (s) =>
          (!startDate || s.dueDate >= startDate) &&
          (!endDate || s.dueDate <= endDate) &&
          (congregation === "TODAS" || s.congregation === congregation)
      );
      const totRec = scheds.filter((s) => s.type === "receber").reduce((a, b) => a + b.originalAmount, 0);
      const totPag = scheds.filter((s) => s.type === "pagar").reduce((a, b) => a + b.originalAmount, 0);
      return {
        headers: ["Documento", "Vencimento", "Igreja", "Conta", "Plano de Contas", "Pessoa / Fornecedor", "Situação", "Valor"],
        rows: scheds.map((s) => [
          s.documentNumber,
          fmtDateBr(s.dueDate),
          s.congregation,
          s.bankAccount,
          s.category,
          s.personName,
          s.status.toUpperCase(),
          `${s.type === "receber" ? "+" : "-"} ${fmtCurrency(s.originalAmount)}`,
        ]),
        summary: [
          { label: "A Receber", value: fmtCurrency(totRec) },
          { label: "A Pagar", value: fmtCurrency(totPag) },
          { label: "Saldo Projetado", value: fmtCurrency(totRec - totPag) },
        ],
      };
    }

    if (reportNumber === 4 || reportNumber === 5) {
      const rollup = computeHierarchicalTrialBalance(filteredEntries, store.chartOfAccounts);
      const filteredRollup = reportNumber === 5 ? rollup.filter((r) => r.level === "sintetica") : rollup;
      const rows = filteredRollup.map((r) => [
        r.level === "sintetica" ? `[${r.code}]` : `   ${r.code}`,
        r.level === "sintetica" ? `GRUPO: ${r.description}` : r.description,
        String(r.count),
        fmtCurrency(r.income),
        fmtCurrency(r.expense),
        fmtCurrency(r.net),
      ]);
      if (showSpecies) {
        const spMap = new Map<string, number>();
        filteredEntries.forEach((e) => {
          const sp = e.paymentMethod || "Dinheiro";
          spMap.set(sp, (spMap.get(sp) ?? 0) + (e.type === "entrada" ? e.amount : -e.amount));
        });
        spMap.forEach((val, sp) => {
          rows.push(["ESPÉCIE", `Resumo: ${sp}`, "—", "", "", fmtCurrency(val)]);
        });
      }
      return {
        headers: ["Código", "Plano de Contas", "Qtd.", "Receitas (+)", "Despesas (-)", "Saldo"],
        rows,
        summary: [
          { label: "Total Receitas", value: fmtCurrency(totalIn) },
          { label: "Total Despesas", value: fmtCurrency(totalOut) },
          { label: "Resultado", value: fmtCurrency(net) },
        ],
      };
    }

    if (reportNumber === 6) {
      const sorted = [...filteredEntries].sort((a, b) =>
        (a.createdByName || "").localeCompare(b.createdByName || "") || a.date.localeCompare(b.date)
      );
      return {
        headers: ["Operador / Usuário", "Data", "Documento", "Plano de Contas", "Histórico", "Espécie", "Valor"],
        rows: sorted.map((e) => [
          e.createdByName || "Operador",
          fmtDateBr(e.date),
          e.documentNumber || e.receiptNumber || "—",
          e.category,
          e.contributorName || e.description,
          e.paymentMethod || "Dinheiro",
          `${e.type === "entrada" ? "+" : "-"} ${fmtCurrency(e.amount)}`,
        ]),
        summary: [
          { label: "Entradas", value: fmtCurrency(totalIn) },
          { label: "Saídas", value: fmtCurrency(totalOut) },
          { label: "Saldo Conferência", value: fmtCurrency(net) },
        ],
      };
    }

    if (reportNumber === 7 || reportNumber === 10) {
      const rows: string[][] = [];
      congregationsList.forEach((c) => {
        const cList = filteredEntries.filter((e) => e.congregation === c);
        if (hideZeroChurches && cList.length === 0) return;
        const inc = cList.filter((x) => x.type === "entrada").reduce((s, x) => s + x.amount, 0);
        const exp = cList.filter((x) => x.type === "saida").reduce((s, x) => s + x.amount, 0);
        rows.push([c, String(cList.length), fmtCurrency(inc), fmtCurrency(exp), fmtCurrency(inc - exp)]);
      });
      return {
        headers: ["Igreja / Congregação", "Qtd.", "Receitas (+)", "Despesas (-)", "Saldo Líquido"],
        rows,
        summary: [
          { label: "Receitas Gerais", value: fmtCurrency(totalIn) },
          { label: "Despesas Gerais", value: fmtCurrency(totalOut) },
          { label: "Saldo Consolidado", value: fmtCurrency(net) },
        ],
      };
    }

    if (reportNumber === 8 || reportNumber === 9) {
      const yr = parseInt(year, 10) || new Date().getFullYear();
      const mShort = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
      const matrix = new Map<string, number[]>();

      if (reportNumber === 8) {
        store.entries
          .filter((e) => e.date.startsWith(`${yr}-`) && (congregation === "TODAS" || e.congregation === congregation))
          .forEach((e) => {
            const mIdx = parseInt(e.date.slice(5, 7), 10) - 1;
            const arr = matrix.get(e.congregation) ?? Array(12).fill(0);
            if (mIdx >= 0 && mIdx < 12) arr[mIdx] += e.type === "entrada" ? e.amount : -e.amount;
            matrix.set(e.congregation, arr);
          });
      } else {
        store.schedules
          .filter((s) => s.dueDate.startsWith(`${yr}-`) && (congregation === "TODAS" || s.congregation === congregation))
          .forEach((s) => {
            const mIdx = parseInt(s.dueDate.slice(5, 7), 10) - 1;
            const arr = matrix.get(s.congregation) ?? Array(12).fill(0);
            if (mIdx >= 0 && mIdx < 12) arr[mIdx] += s.type === "receber" ? s.originalAmount : -s.originalAmount;
            matrix.set(s.congregation, arr);
          });
      }

      const rows = [...matrix.entries()].map(([cong, arr]) => [
        cong,
        ...arr.map((v) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })),
        fmtCurrency(arr.reduce((a, b) => a + b, 0)),
      ]);
      return {
        headers: ["Igreja", ...mShort, "Total"],
        rows,
        summary: [{ label: "Ano Base", value: String(yr) }],
      };
    }

    if (reportNumber === 12 || reportNumber === 13) {
      const { tithers, nonTithers } = computeTitheAndNonTitheMembers({
        members,
        entries: store.entries,
        refStartMmYyyy: refStart,
        refEndMmYyyy: refEnd,
        congregation: congregation === "TODAS" ? undefined : congregation,
        roleFilter: roleFilter === "TODOS" ? undefined : roleFilter,
        onlyWorkers: workersOnly === "sim",
      });

      if (reportNumber === 12) {
        const sum = tithers.reduce((a, t) => a + t.totalAmount, 0);
        return {
          headers: [
            "Matrícula",
            "Nome",
            "Cargo",
            "Igreja",
            ...(showPhone ? ["Telefone"] : []),
            "Qtd.",
            ...(showTitheAmount ? ["Valor Total"] : []),
          ],
          rows: tithers.map((t) => [
            String(t.member.matricula ?? "—"),
            t.member.name,
            t.member.role,
            t.member.congregation,
            ...(showPhone ? [t.member.phone || "—"] : []),
            String(t.count),
            ...(showTitheAmount ? [fmtCurrency(t.totalAmount)] : []),
          ]),
          summary: [
            { label: "Dizimistas", value: String(tithers.length) },
            { label: "Total", value: showTitheAmount ? fmtCurrency(sum) : "Oculto" },
          ],
        };
      }

      return {
        headers: ["Matrícula", "Nome", "Cargo", "Igreja", "Telefone"],
        rows: nonTithers.map((m) => [
          String(m.matricula ?? "—"),
          m.name,
          m.role,
          m.congregation,
          m.phone || "—",
        ]),
        summary: [{ label: "Sem Devolução no Período", value: String(nonTithers.length) }],
      };
    }

    if (reportNumber === 14) {
      const personEntries = filteredEntries
        .filter((e) => Boolean(e.contributorName || e.contributorMatricula))
        .sort((a, b) => (a.contributorName || "").localeCompare(b.contributorName || "") || a.date.localeCompare(b.date));
      const sum = personEntries.reduce((a, e) => a + e.amount, 0);
      return {
        headers: ["Matrícula", "Contribuinte", "Cargo", "Data", "Ref.", "Doc.", "Plano de Contas", "Valor"],
        rows: personEntries.map((e) => [
          String(e.contributorMatricula ?? "—"),
          e.contributorName || "—",
          e.contributorRole || "—",
          fmtDateBr(e.date),
          e.referenceMonth || e.date.slice(0, 7),
          e.receiptNumber || e.documentNumber || "—",
          e.category,
          showTitheAmount ? fmtCurrency(e.amount) : "***",
        ]),
        summary: [
          { label: "Registros", value: String(personEntries.length) },
          { label: "Total Acumulado", value: showTitheAmount ? fmtCurrency(sum) : "***" },
        ],
      };
    }

    // 15: Posição de Anuidades
    const yr = parseInt(year, 10) || new Date().getFullYear();
    const yrStr = `${yr}-`;
    const mShort = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
    const byPerson = new Map<string, { mat?: number; name: string; cong: string; months: string[]; paid: number }>();

    store.schedules
      .filter((s) => s.type === "receber" && (s.referenceMonth || s.dueDate).startsWith(yrStr))
      .forEach((s) => {
        const key = `${s.memberMatricula ?? s.personName}`;
        const cur = byPerson.get(key) ?? { mat: s.memberMatricula, name: s.personName, cong: s.congregation, months: Array(12).fill("—"), paid: 0 };
        const mIdx = parseInt((s.referenceMonth || s.dueDate).slice(5, 7), 10) - 1;
        if (mIdx >= 0 && mIdx < 12) {
          cur.months[mIdx] = s.status === "baixado" ? "PG" : "AB";
          if (s.status === "baixado") cur.paid += s.paidAmount ?? s.originalAmount;
        }
        byPerson.set(key, cur);
      });

    return {
      headers: ["Matr.", "Nome da Pessoa", "Igreja", ...mShort, "Total Pago"],
      rows: [...byPerson.values()].map((p) => [
        String(p.mat ?? "—"),
        p.name,
        p.cong,
        ...p.months,
        fmtCurrency(p.paid),
      ]),
      summary: [{ label: "Ano Base", value: String(yr) }, { label: "Contribuintes", value: String(byPerson.size) }],
    };
  }, [
    reportNumber,
    store.entries,
    store.schedules,
    store.checkingAccounts,
    store.chartOfAccounts,
    members,
    congregationsList,
    startDate,
    endDate,
    year,
    refStart,
    refEnd,
    congregation,
    bankAccount,
    department,
    accountPlan,
    paymentMethod,
    operatorFilter,
    personQuery,
    roleFilter,
    workersOnly,
    groupCongs,
    showSpecies,
    showTitheAmount,
    showPhone,
    hideZeroChurches,
  ]);

  const handleExportOrPrint = () => {
    if (format === "CSV") {
      const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
      const csv = [
        reportData.headers.map(esc).join(";"),
        ...reportData.rows.map((r) => r.map(esc).join(";")),
      ].join("\n");
      const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `relatorio-${reportNumber}-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    const html = buildStandardPrintableReportHtml({
      churchName: store.defaults.churchHeader.churchName,
      reportTitle: meta.menuLabel,
      subtitleFilters: `Período: ${fmtDateBr(startDate)} a ${fmtDateBr(endDate)} | Igreja: ${congregation}`,
      headers: reportData.headers,
      rows: reportData.rows,
      footerSummary: reportData.summary,
      signatures: store.signatures,
      showSignatures,
      landscape: reportData.headers.length > 7,
    });
    openPrintableHtmlDocument(html);
  };

  return (
    <div className="bg-[#eef2f6] min-h-[calc(100vh-110px)] flex flex-col text-xs text-slate-900">
      {(reportNumber === 1 || reportNumber === 5) && (
        <div className="px-4 pt-2 flex gap-1 border-b border-slate-300 bg-[#e5e9ef]">
          <button
            type="button"
            onClick={() => setSubTab("relatorio")}
            className={`px-3 py-1 rounded-t text-xs font-medium ${
              subTab === "relatorio" ? "bg-[#eef2f6] font-semibold" : "text-slate-600"
            }`}
          >
            Relatório
          </button>
          <button
            type="button"
            onClick={() => setSubTab("assinaturas")}
            className={`px-3 py-1 rounded-t text-xs font-medium ${
              subTab === "assinaturas" ? "bg-[#eef2f6] font-semibold" : "text-slate-600"
            }`}
          >
            Assinaturas
          </button>
        </div>
      )}

      {subTab === "assinaturas" ? (
        <div className="p-5 max-w-2xl space-y-3">
          <div className="grid grid-cols-2 gap-3 bg-white p-4 rounded border border-slate-300">
            <div><Label className="text-xs">1º Assinante (Nome)</Label><Input value={sigTreasurer} onChange={(e) => setSigTreasurer(e.target.value)} className="h-8 text-xs mt-1" /></div>
            <div><Label className="text-xs">Cargo</Label><Input value={sigTreasurerRole} onChange={(e) => setSigTreasurerRole(e.target.value)} className="h-8 text-xs mt-1" /></div>
            <div><Label className="text-xs">2º Assinante (Nome)</Label><Input value={sigPastor} onChange={(e) => setSigPastor(e.target.value)} className="h-8 text-xs mt-1" /></div>
            <div><Label className="text-xs">Cargo</Label><Input value={sigPastorRole} onChange={(e) => setSigPastorRole(e.target.value)} className="h-8 text-xs mt-1" /></div>
            <div><Label className="text-xs">3º Assinante (Nome)</Label><Input value={sigCouncil} onChange={(e) => setSigCouncil(e.target.value)} className="h-8 text-xs mt-1" /></div>
            <div><Label className="text-xs">Cargo</Label><Input value={sigCouncilRole} onChange={(e) => setSigCouncilRole(e.target.value)} className="h-8 text-xs mt-1" /></div>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={async () => {
              await mutateStore(
                (prev) => ({
                  ...prev,
                  signatures: {
                    treasurerName: sigTreasurer,
                    treasurerRole: sigTreasurerRole,
                    pastorName: sigPastor,
                    pastorRole: sigPastorRole,
                    councilName: sigCouncil,
                    councilRole: sigCouncilRole,
                  },
                }),
                "Assinaturas atualizadas"
              );
              setSubTab("relatorio");
            }}
          >
            <Save className="h-3.5 w-3.5 mr-1.5" /> Salvar Assinaturas
          </Button>
        </div>
      ) : (
        <div className="p-4 space-y-3 flex-1 flex flex-col">
          {/* Parâmetros e Filtros */}
          <div className="bg-white/80 border border-slate-300 rounded p-3 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-3">
                <Label className="text-[11px] text-slate-600">Formato *</Label>
                <Select value={format} onValueChange={(v) => setFormat(v as "PDF" | "CSV")}>
                  <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PDF">PDF (Impressão A4)</SelectItem>
                    <SelectItem value="CSV">Planilha Excel / CSV</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-3">
                <Label className="text-[11px] text-slate-600">Igreja</Label>
                <Select value={congregation} onValueChange={setCongregation}>
                  <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TODAS">Todas</SelectItem>
                    {congregationsList.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-3">
                <Label className="text-[11px] text-slate-600">Conta Corrente</Label>
                <Select value={bankAccount} onValueChange={setBankAccount}>
                  <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TODAS">Todas</SelectItem>
                    {store.catalogs.bankAccounts.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-3">
                <Label className="text-[11px] text-slate-600">Departamento</Label>
                <Select value={department} onValueChange={setDepartment}>
                  <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TODOS">Todos</SelectItem>
                    {store.catalogs.departments.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
              {reportNumber === 8 || reportNumber === 9 || reportNumber === 15 ? (
                <div className="sm:col-span-2">
                  <Label className="text-[11px] text-slate-600">Ano *</Label>
                  <Input value={year} onChange={(e) => setYear(e.target.value)} className="h-8 text-xs bg-white mt-0.5" />
                </div>
              ) : reportNumber === 13 ? (
                <>
                  <div className="sm:col-span-2">
                    <Label className="text-[11px] text-slate-600">Ref. Inicial (mm/aaaa)</Label>
                    <Input value={refStart} onChange={(e) => setRefStart(e.target.value)} className="h-8 text-xs bg-white mt-0.5" />
                  </div>
                  <div className="sm:col-span-2">
                    <Label className="text-[11px] text-slate-600">Ref. Final (mm/aaaa)</Label>
                    <Input value={refEnd} onChange={(e) => setRefEnd(e.target.value)} className="h-8 text-xs bg-white mt-0.5" />
                  </div>
                </>
              ) : (
                <>
                  <div className="sm:col-span-2">
                    <Label className="text-[11px] text-slate-600">Período *</Label>
                    <Select
                      value={periodPreset}
                      onValueChange={(v) => {
                        const p = v as PeriodPreset;
                        setPeriodPreset(p);
                        if (p !== "Personalizado") {
                          const r = resolvePeriodRange(p);
                          setStartDate(r.start);
                          setEndDate(r.end);
                        }
                      }}
                    >
                      <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Hoje">Hoje</SelectItem>
                        <SelectItem value="Esta Semana">Esta Semana</SelectItem>
                        <SelectItem value="Mês Atual">Mês Atual</SelectItem>
                        <SelectItem value="Mês Anterior">Mês Anterior</SelectItem>
                        <SelectItem value="Ano Atual">Ano Atual</SelectItem>
                        <SelectItem value="Até Hoje">Até Hoje</SelectItem>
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
                </>
              )}

              <div className="sm:col-span-3">
                <Label className="text-[11px] text-slate-600">Pessoa / Matrícula / Busca</Label>
                <Input value={personQuery} onChange={(e) => setPersonQuery(e.target.value)} className="h-8 text-xs bg-white mt-0.5" />
              </div>

              {(reportNumber === 12 || reportNumber === 13) && (
                <>
                  <div className="sm:col-span-2">
                    <Label className="text-[11px] text-slate-600">Obreiros</Label>
                    <Select value={workersOnly} onValueChange={(v) => setWorkersOnly(v as "todos" | "sim")}>
                      <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todos">Todos</SelectItem>
                        <SelectItem value="sim">Apenas Obreiros</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="sm:col-span-2">
                    <Label className="text-[11px] text-slate-600">Cargo</Label>
                    <Select value={roleFilter} onValueChange={setRoleFilter}>
                      <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="TODOS">Todos</SelectItem>
                        {store.catalogs.contributorRoles.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}

              {reportNumber === 6 && operatorsList.length > 0 && (
                <div className="sm:col-span-3">
                  <Label className="text-[11px] text-slate-600">Usuário / Operador</Label>
                  <Select value={operatorFilter} onValueChange={setOperatorFilter}>
                    <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="TODOS">Todos</SelectItem>
                      {operatorsList.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="sm:col-span-3 flex flex-wrap gap-3 pb-1">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <Checkbox checked={showSignatures} onCheckedChange={(c) => setShowSignatures(c === true)} />
                  <span className="text-[11px]">Mostrar assinaturas</span>
                </label>
                {(reportNumber === 4 || reportNumber === 5) && (
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <Checkbox checked={showSpecies} onCheckedChange={(c) => setShowSpecies(c === true)} />
                    <span className="text-[11px]">Resumo por Espécie</span>
                  </label>
                )}
                {(reportNumber === 12 || reportNumber === 14) && (
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <Checkbox checked={showTitheAmount} onCheckedChange={(c) => setShowTitheAmount(c === true)} />
                    <span className="text-[11px]">Mostrar Valores</span>
                  </label>
                )}
                {reportNumber === 12 && (
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <Checkbox checked={showPhone} onCheckedChange={(c) => setShowPhone(c === true)} />
                    <span className="text-[11px]">Mostrar telefone</span>
                  </label>
                )}
                {reportNumber === 7 && (
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <Checkbox checked={hideZeroChurches} onCheckedChange={(c) => setHideZeroChurches(c === true)} />
                    <span className="text-[11px]">Ocultar sem movimento</span>
                  </label>
                )}
                {reportNumber === 1 && (
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <Checkbox checked={groupCongs} onCheckedChange={(c) => setGroupCongs(c === true)} />
                    <span className="text-[11px]">Agrupar Igrejas</span>
                  </label>
                )}
              </div>
            </div>

            <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                size="sm"
                onClick={handleExportOrPrint}
                className="h-8 px-6 bg-[#32465a] hover:bg-[#243444] text-white text-xs"
              >
                {format === "CSV" ? <Download className="h-3.5 w-3.5 mr-1.5" /> : <Printer className="h-3.5 w-3.5 mr-1.5" />}
                {format === "CSV" ? "Exportar Planilha CSV" : "Imprimir / Gerar PDF"}
              </Button>
              {onCloseTab && (
                <Button
                  type="button"
                  size="sm"
                  onClick={onCloseTab}
                  className="h-8 px-6 bg-[#32465a] hover:bg-[#243444] text-white text-xs"
                >
                  <LogOut className="h-3.5 w-3.5 mr-1.5" /> Fechar
                </Button>
              )}
            </div>
          </div>

          {/* KPIs + Pré-visualização ao Vivo */}
          <div className="flex flex-wrap gap-2">
            {reportData.summary.map((s) => (
              <div key={s.label} className="bg-white border border-slate-300 rounded px-3 py-1.5">
                <span className="text-[10px] text-slate-500 block">{s.label}</span>
                <strong className="font-mono text-xs text-slate-900">{s.value}</strong>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-300 rounded flex-1 overflow-auto min-h-[240px]">
            <Table>
              <TableHeader className="bg-[#dce3ec]">
                <TableRow>
                  {reportData.headers.map((h) => (
                    <TableHead key={h} className="text-[11px]">{h}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {reportData.rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={reportData.headers.length} className="text-center py-10 text-slate-500">
                      Nenhum registro encontrado para os filtros atuais.
                    </TableCell>
                  </TableRow>
                ) : (
                  reportData.rows.map((r, ri) => (
                    <TableRow key={ri}>
                      {r.map((cell, ci) => (
                        <TableCell key={ci} className="py-1.5 text-[11px] whitespace-nowrap">
                          {cell}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );
};

export const OfferingCountModal = ({ onClose }: { onClose: () => void }) => {
  const { store, congregationsList, effectiveCongregation } = useChurchTreasury();
  const [congregation, setCongregation] = useState(effectiveCongregation.congregation);
  const [eventName, setEventName] = useState("Culto Oficial / Escola Bíblica");
  const [dateIso, setDateIso] = useState(new Date().toISOString().slice(0, 10));
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [pixVal, setPixVal] = useState("");
  const [envVal, setEnvVal] = useState("");

  const denoms = [
    { lbl: "R$ 200,00", val: 200 },
    { lbl: "R$ 100,00", val: 100 },
    { lbl: "R$ 50,00", val: 50 },
    { lbl: "R$ 20,00", val: 20 },
    { lbl: "R$ 10,00", val: 10 },
    { lbl: "R$ 5,00", val: 5 },
    { lbl: "R$ 2,00", val: 2 },
    { lbl: "R$ 1,00", val: 1 },
    { lbl: "R$ 0,50", val: 0.5 },
    { lbl: "R$ 0,25", val: 0.25 },
  ];

  const cashSum = denoms.reduce(
    (s, d) => s + (parseInt(counts[String(d.val)] || "0", 10) || 0) * d.val,
    0
  );
  const pixNum = parseFloat(pixVal.replace(",", ".")) || 0;
  const envNum = parseFloat(envVal.replace(",", ".")) || 0;
  const total = cashSum + pixNum + envNum;

  const handlePrintSheet = () => {
    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8" /><title>Contagem de Ofertas</title>
      <style>
        @page { size: A4 portrait; margin: 14mm; }
        body { font-family: Arial, sans-serif; font-size: 10pt; color: #0f172a; }
        h1 { font-size: 13pt; margin: 0; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        th, td { border: 1px solid #64748b; padding: 6px 8px; }
        th { background: #e2e8f0; text-align: left; }
        .num { text-align: right; }
        .signs { display: grid; grid-template-columns: 1fr 1fr; gap: 36px; margin-top: 42px; }
        .signs div { border-top: 1px solid #0f172a; padding-top: 5px; text-align: center; font-size: 9pt; }
      </style></head><body>
      <h1>${escapeHtml(store.defaults.churchHeader.churchName)} — CONTAGEM DE OFERTAS</h1>
      <div>Igreja: <strong>${escapeHtml(congregation)}</strong> | Culto/Evento: <strong>${escapeHtml(eventName)}</strong> | Data: <strong>${escapeHtml(fmtDateBr(dateIso))}</strong></div>
      <table><thead><tr><th>Denominação</th><th class="num">Quantidade</th><th class="num">Subtotal</th></tr></thead><tbody>
      ${denoms
        .map((d) => {
          const q = parseInt(counts[String(d.val)] || "0", 10) || 0;
          return `<tr><td>${d.lbl}</td><td class="num">${q || ""}</td><td class="num">${q ? escapeHtml(fmtCurrency(q * d.val)) : ""}</td></tr>`;
        })
        .join("")}
      <tr><td><strong>PIX / Transferência</strong></td><td class="num">—</td><td class="num">${pixNum ? escapeHtml(fmtCurrency(pixNum)) : ""}</td></tr>
      <tr><td><strong>Envelopes / Cartão</strong></td><td class="num">—</td><td class="num">${envNum ? escapeHtml(fmtCurrency(envNum)) : ""}</td></tr>
      <tr><td><strong>TOTAL GERAL</strong></td><td class="num">—</td><td class="num"><strong>${total ? escapeHtml(fmtCurrency(total)) : ""}</strong></td></tr>
      </tbody></table>
      <div class="signs"><div>1º Conferente / Diácono</div><div>2º Conferente / Tesoureiro(a)</div></div>
      </body></html>`;
    openPrintableHtmlDocument(html);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-xl bg-[#eef2f6] border border-slate-400 shadow-2xl rounded-sm overflow-hidden text-xs" onClick={(e) => e.stopPropagation()}>
        <div className="bg-[#e5e9ef] border-b border-slate-300 px-3 py-2 flex items-center justify-between">
          <span className="font-bold text-slate-800">Contagem de Ofertas</span>
          <button type="button" onClick={onClose} className="p-0.5 rounded hover:bg-slate-300/60"><X className="h-4 w-4" /></button>
        </div>
        <div className="p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <Label className="text-[11px]">Igreja</Label>
              <Select value={congregation} onValueChange={setCongregation}>
                <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
                <SelectContent>{congregationsList.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[11px]">Culto / Evento</Label>
              <Input value={eventName} onChange={(e) => setEventName(e.target.value)} className="h-8 text-xs bg-white mt-0.5" />
            </div>
            <div>
              <Label className="text-[11px]">Data</Label>
              <Input type="date" value={dateIso} onChange={(e) => setDateIso(e.target.value)} className="h-8 text-xs bg-white mt-0.5" />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 bg-white p-2.5 rounded border border-slate-300">
            {denoms.map((d) => (
              <div key={d.val}>
                <Label className="text-[10px] text-slate-600">{d.lbl}</Label>
                <Input
                  type="number"
                  min={0}
                  value={counts[String(d.val)] || ""}
                  onChange={(e) => setCounts((prev) => ({ ...prev, [String(d.val)]: e.target.value }))}
                  placeholder="0"
                  className="h-7 text-xs mt-0.5 font-mono"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2.5 items-center bg-white p-2.5 rounded border border-slate-300">
            <div>
              <Label className="text-[10px]">PIX (R$)</Label>
              <Input value={pixVal} onChange={(e) => setPixVal(e.target.value)} placeholder="0,00" className="h-7 text-xs mt-0.5 font-mono" />
            </div>
            <div>
              <Label className="text-[10px]">Envelopes/Cartão (R$)</Label>
              <Input value={envVal} onChange={(e) => setEnvVal(e.target.value)} placeholder="0,00" className="h-7 text-xs mt-0.5 font-mono" />
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Total Conferido</div>
              <div className="text-sm font-mono font-bold text-emerald-700">{fmtCurrency(total)}</div>
            </div>
          </div>

          <div className="flex justify-between pt-1">
            <Button type="button" size="sm" onClick={handlePrintSheet} className="h-8 px-6 bg-[#32465a] text-white text-xs">
              <Printer className="h-3.5 w-3.5 mr-1.5" /> Imprimir
            </Button>
            <Button type="button" size="sm" onClick={onClose} className="h-8 px-6 bg-[#32465a] text-white text-xs">
              <LogOut className="h-3.5 w-3.5 mr-1.5" /> Fechar
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const FinancialRankingTab = ({ onCloseTab }: { onCloseTab?: () => void }) => {
  const { store, congregationsList } = useChurchTreasury();
  const [kind, setKind] = useState<"credito" | "debito">("credito");
  const [accountFilter, setAccountFilter] = useState("TODAS");
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>("Mês Atual");
  const def = resolvePeriodRange("Mês Atual");
  const [startDate, setStartDate] = useState(def.start);
  const [endDate, setEndDate] = useState(def.end);
  const [top10Only, setTop10Only] = useState(true);
  const [showChart, setShowChart] = useState(false);

  const ranking = useMemo(
    () =>
      computeFinancialRanking({
        entries: store.entries,
        congregations: congregationsList,
        kind,
        accountFilter: accountFilter === "TODAS" ? undefined : accountFilter,
        startDate,
        endDate,
        top10Only,
      }),
    [store.entries, congregationsList, kind, accountFilter, startDate, endDate, top10Only]
  );

  const handlePrint = () => {
    const html = buildStandardPrintableReportHtml({
      churchName: store.defaults.churchHeader.churchName,
      reportTitle: "17 - Ranking Financeiro por Igreja",
      subtitleFilters: `Tipo: ${kind === "credito" ? "Receitas" : "Despesas"} | Período: ${fmtDateBr(
        startDate
      )} a ${fmtDateBr(endDate)}`,
      headers: ["Código", "Nome da Igreja", "Valor", "%"],
      rows: ranking.rows.map((r) => [r.code, r.congregation, fmtCurrency(r.amount), `${r.pct}%`]),
      footerSummary: [
        { label: "Igrejas com Lançamentos", value: String(ranking.congregationsWithEntries) },
        { label: "Total da Grade", value: fmtCurrency(ranking.gridTotal) },
      ],
    });
    openPrintableHtmlDocument(html);
  };

  return (
    <div className="bg-[#eef2f6] min-h-[calc(100vh-110px)] p-4 space-y-3 text-xs text-slate-900">
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end bg-white/80 p-3 rounded border border-slate-300">
        <div className="sm:col-span-2">
          <Label className="text-[11px]">Tipo de Conta *</Label>
          <Select value={kind} onValueChange={(v) => setKind(v as "credito" | "debito")}>
            <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="credito">Crédito (Entradas)</SelectItem>
              <SelectItem value="debito">Débito (Saídas)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="sm:col-span-3">
          <Label className="text-[11px]">Conta (Plano de Contas)</Label>
          <Select value={accountFilter} onValueChange={setAccountFilter}>
            <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="TODAS">Todas</SelectItem>
              {store.catalogs.entryPurposes.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="sm:col-span-2">
          <Label className="text-[11px]">Data Inicial *</Label>
          <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-8 text-xs bg-white mt-0.5" />
        </div>
        <div className="sm:col-span-2">
          <Label className="text-[11px]">Data Final *</Label>
          <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-8 text-xs bg-white mt-0.5" />
        </div>
        <div className="sm:col-span-3 flex items-center justify-between gap-2 pb-1">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <Checkbox checked={top10Only} onCheckedChange={(c) => setTop10Only(c === true)} />
            <span>Top 10</span>
          </label>
          <Select
            value={periodPreset}
            onValueChange={(v) => {
              const p = v as PeriodPreset;
              setPeriodPreset(p);
              const r = resolvePeriodRange(p);
              setStartDate(r.start);
              setEndDate(r.end);
            }}
          >
            <SelectTrigger className="h-7 w-28 text-xs bg-white"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="Hoje">Hoje</SelectItem>
              <SelectItem value="Mês Atual">Mês Atual</SelectItem>
              <SelectItem value="Ano Atual">Ano Atual</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 justify-end">
        <Button type="button" size="sm" onClick={() => setShowChart(false)} className="h-8 bg-[#32465a] text-white text-xs">
          <Search className="h-3.5 w-3.5 mr-1" /> Consultar
        </Button>
        <Button type="button" size="sm" onClick={handlePrint} className="h-8 bg-[#32465a] text-white text-xs">
          <Printer className="h-3.5 w-3.5 mr-1" /> Imprimir
        </Button>
        <Button type="button" size="sm" onClick={() => setShowChart((s) => !s)} className="h-8 bg-[#32465a] text-white text-xs">
          <BarChart3 className="h-3.5 w-3.5 mr-1" /> Gráfico
        </Button>
        {onCloseTab && (
          <Button type="button" size="sm" onClick={onCloseTab} className="h-8 bg-[#32465a] text-white text-xs">
            <LogOut className="h-3.5 w-3.5 mr-1" /> Fechar
          </Button>
        )}
      </div>

      {showChart ? (
        <div className="bg-white border border-slate-300 rounded p-4 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={ranking.rows}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="congregation" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(val: number) => fmtCurrency(val)} />
              <Bar dataKey="amount" name="Valor (R$)" fill="#32465a" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="bg-white border border-slate-300 rounded overflow-hidden">
          <Table>
            <TableHeader className="bg-[#dce3ec]">
              <TableRow>
                <TableHead className="w-24 text-[11px]">Código</TableHead>
                <TableHead className="text-[11px]">Nome da Igreja</TableHead>
                <TableHead className="text-right text-[11px]">Valor</TableHead>
                <TableHead className="w-28 text-right text-[11px]">%</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ranking.rows.length === 0 ? (
                <TableRow><TableCell colSpan={4} className="text-center py-8 text-slate-500">Não existem dados a serem exibidos.</TableCell></TableRow>
              ) : (
                ranking.rows.map((r) => (
                  <TableRow key={r.code + r.congregation}>
                    <TableCell className="py-1.5 font-mono text-[11px]">{r.code}</TableCell>
                    <TableCell className="py-1.5 text-[11px] font-medium">{r.congregation}</TableCell>
                    <TableCell className="py-1.5 text-right font-mono text-[11px]">{fmtCurrency(r.amount)}</TableCell>
                    <TableCell className="py-1.5 text-right font-mono text-[11px]">{r.pct.toFixed(2)}%</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-slate-600 px-1">
        <div>Quantidade de Igrejas com Lançamentos: <strong>{ranking.congregationsWithEntries}</strong></div>
        <div>Quantidade de Igrejas Cadastradas: <strong>{ranking.totalCongregations}</strong></div>
        <div>Valor Total da Grade: <strong className="font-mono">{fmtCurrency(ranking.gridTotal)}</strong></div>
        <div>Valor Total Geral: <strong className="font-mono">{fmtCurrency(ranking.grandTotal)}</strong></div>
      </div>
    </div>
  );
};

export const QuarterlyAnalysisTab = ({ onCloseTab }: { onCloseTab?: () => void }) => {
  const { store, congregationsList } = useChurchTreasury();
  const [subTab, setSubTab] = useState<"listagem" | "grafico">("listagem");
  const [congregation, setCongregation] = useState("TODAS");
  const [baseMonth, setBaseMonth] = useState(
    Math.max(1, new Date().getMonth() - 1)
  );
  const [year, setYear] = useState(String(new Date().getFullYear()));

  const analysis = useMemo(
    () =>
      computeQuarterlyAnalysis({
        entries: store.entries,
        congregations: congregationsList,
        baseMonth,
        year: parseInt(year, 10) || new Date().getFullYear(),
        congregationFilter: congregation === "TODAS" ? undefined : congregation,
      }),
    [store.entries, congregationsList, baseMonth, year, congregation]
  );

  const chartData = useMemo(
    () =>
      analysis.monthLabels.map((lbl, idx) => ({
        month: lbl,
        Receita: analysis.rows.reduce((s, r) => s + r.months[idx].income, 0),
        Despesa: analysis.rows.reduce((s, r) => s + r.months[idx].expense, 0),
        Saldo: analysis.rows.reduce((s, r) => s + r.months[idx].net, 0),
      })),
    [analysis]
  );

  const handlePrint = () => {
    const html = buildStandardPrintableReportHtml({
      churchName: store.defaults.churchHeader.churchName,
      reportTitle: "18 - Análise Financeira Trimestral",
      subtitleFilters: `Trimestre: ${analysis.monthLabels.join(" | ")}`,
      headers: [
        "Igreja",
        `${analysis.monthLabels[0]} Rec.`,
        `${analysis.monthLabels[0]} Desp.`,
        `${analysis.monthLabels[0]} Saldo`,
        `${analysis.monthLabels[1]} Rec.`,
        `${analysis.monthLabels[1]} Desp.`,
        `${analysis.monthLabels[1]} Saldo`,
        `${analysis.monthLabels[2]} Rec.`,
        `${analysis.monthLabels[2]} Desp.`,
        `${analysis.monthLabels[2]} Saldo`,
      ],
      rows: analysis.rows.map((r) => [
        r.congregation,
        fmtCurrency(r.months[0].income),
        fmtCurrency(r.months[0].expense),
        fmtCurrency(r.months[0].net),
        fmtCurrency(r.months[1].income),
        fmtCurrency(r.months[1].expense),
        fmtCurrency(r.months[1].net),
        fmtCurrency(r.months[2].income),
        fmtCurrency(r.months[2].expense),
        fmtCurrency(r.months[2].net),
      ]),
      landscape: true,
    });
    openPrintableHtmlDocument(html);
  };

  return (
    <div className="bg-[#eef2f6] min-h-[calc(100vh-110px)] flex flex-col text-xs text-slate-900">
      <div className="px-4 pt-2 flex gap-1 border-b border-slate-300 bg-[#e5e9ef]">
        <button
          type="button"
          onClick={() => setSubTab("listagem")}
          className={`px-3 py-1 rounded-t text-xs font-medium ${
            subTab === "listagem" ? "bg-[#eef2f6] font-semibold" : "text-slate-600"
          }`}
        >
          Listagem
        </button>
        <button
          type="button"
          onClick={() => setSubTab("grafico")}
          className={`px-3 py-1 rounded-t text-xs font-medium ${
            subTab === "grafico" ? "bg-[#eef2f6] font-semibold" : "text-slate-600"
          }`}
        >
          Gráfico
        </button>
      </div>

      <div className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end bg-white/80 p-3 rounded border border-slate-300">
          <div className="sm:col-span-4">
            <Label className="text-[11px]">Igreja</Label>
            <Select value={congregation} onValueChange={setCongregation}>
              <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="TODAS">Todas</SelectItem>
                {congregationsList.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label className="text-[11px]">Mês Base *</Label>
            <Select value={String(baseMonth)} onValueChange={(v) => setBaseMonth(parseInt(v, 10))}>
              <SelectTrigger className="h-8 text-xs bg-white mt-0.5"><SelectValue /></SelectTrigger>
              <SelectContent>
                {MONTH_OPTIONS.map((m) => (
                  <SelectItem key={m.val} value={String(m.val)}>{m.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label className="text-[11px]">Ano *</Label>
            <Input value={year} onChange={(e) => setYear(e.target.value)} className="h-8 text-xs bg-white mt-0.5" />
          </div>
          <div className="sm:col-span-4 flex justify-end gap-1.5">
            <Button type="button" size="sm" onClick={handlePrint} className="h-8 bg-[#32465a] text-white text-xs">
              <Printer className="h-3.5 w-3.5 mr-1" /> Imprimir
            </Button>
            {onCloseTab && (
              <Button type="button" size="sm" onClick={onCloseTab} className="h-8 bg-[#32465a] text-white text-xs">
                <LogOut className="h-3.5 w-3.5 mr-1" /> Fechar
              </Button>
            )}
          </div>
        </div>

        {subTab === "grafico" ? (
          <div className="bg-white border border-slate-300 rounded p-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val: number) => fmtCurrency(val)} />
                <Legend />
                <Bar dataKey="Receita" fill="#047857" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Despesa" fill="#be123c" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Saldo" fill="#32465a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="bg-white border border-slate-300 rounded overflow-x-auto">
            <Table>
              <TableHeader className="bg-[#dce3ec]">
                <TableRow>
                  <TableHead rowSpan={2} className="text-[11px] border-r">Igreja</TableHead>
                  {analysis.monthLabels.map((lbl) => (
                    <TableHead key={lbl} colSpan={4} className="text-center text-[11px] border-r font-bold">
                      {lbl}
                    </TableHead>
                  ))}
                </TableRow>
                <TableRow>
                  {analysis.monthLabels.map((lbl) => (
                    <Fragment key={lbl}>
                      <TableHead className="text-right text-[10px]">Receita</TableHead>
                      <TableHead className="text-right text-[10px]">Despesa</TableHead>
                      <TableHead className="text-right text-[10px]">Saldo</TableHead>
                      <TableHead className="text-right text-[10px] border-r">%</TableHead>
                    </Fragment>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {analysis.rows.length === 0 ? (
                  <TableRow><TableCell colSpan={13} className="text-center py-8 text-slate-500">Não existem dados a serem exibidos.</TableCell></TableRow>
                ) : (
                  analysis.rows.map((r) => (
                    <TableRow key={r.congregation}>
                      <TableCell className="py-1.5 font-medium text-[11px] border-r whitespace-nowrap">{r.congregation}</TableCell>
                      {r.months.map((m, idx) => (
                        <Fragment key={idx}>
                          <TableCell className="py-1.5 text-right font-mono text-[11px] text-emerald-700">{m.income.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</TableCell>
                          <TableCell className="py-1.5 text-right font-mono text-[11px] text-rose-600">{m.expense.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</TableCell>
                          <TableCell className="py-1.5 text-right font-mono text-[11px] font-semibold">{m.net.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</TableCell>
                          <TableCell className="py-1.5 text-right font-mono text-[11px] border-r">{m.pct.toFixed(1)}%</TableCell>
                        </Fragment>
                      ))}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
};
