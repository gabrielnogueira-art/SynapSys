import { useEffect, useMemo, useState } from "react";
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Pencil,
  PlusCircle,
  Printer,
  RotateCw,
  Save,
  Search,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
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
import { useChurchTreasury } from "../useChurchTreasuryStore";
import {
  buildStandardPrintableReportHtml,
  fmtCurrency,
  fmtDateBr,
  openPrintableHtmlDocument,
} from "../treasuryEngine";
import {
  ChartNodeKind,
  ChartNodeLevel,
  ChartNodeVariability,
  CheckingAccountType,
  TreasuryBank,
  TreasuryChartNode,
  TreasuryCheckingAccount,
  TreasuryDepartmentItem,
  TreasuryDocTypeItem,
} from "../treasuryTypes";

export const LegacyRecordToolbar = ({
  editing,
  canEdit = true,
  canDelete = true,
  showPrint = false,
  onNew,
  onEdit,
  onSave,
  onCancel,
  onFirst,
  onPrev,
  onNext,
  onLast,
  onDelete,
  onRefresh,
  onPrint,
  onClose,
  onSearchTab,
}: {
  editing: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  showPrint?: boolean;
  onNew: () => void;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  onFirst: () => void;
  onPrev: () => void;
  onNext: () => void;
  onLast: () => void;
  onDelete?: () => void;
  onRefresh?: () => void;
  onPrint?: () => void;
  onClose?: () => void;
  onSearchTab: () => void;
}) => {
  if (editing) {
    return (
      <div className="flex items-center gap-1.5 px-3 py-2 bg-[#e8edf3] border-b border-slate-300">
        <button
          type="button"
          onClick={onSave}
          title="Salvar registro"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#32465a] text-white hover:bg-[#263646] text-xs font-medium shadow-sm"
        >
          <Save className="h-4 w-4" /> Salvar
        </button>
        <button
          type="button"
          onClick={onCancel}
          title="Cancelar edição"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs"
        >
          <XCircle className="h-4 w-4 text-rose-600" /> Cancelar
        </button>
      </div>
    );
  }

  const iconBtn =
    "p-1.5 rounded text-slate-600 hover:text-slate-950 hover:bg-slate-200/80 disabled:opacity-40 transition-colors";

  return (
    <div className="flex items-center gap-1 px-3 py-1.5 bg-[#e8edf3] border-b border-slate-300 flex-wrap">
      {canEdit && (
        <>
          <button type="button" onClick={onNew} title="Incluir registro" className={iconBtn}>
            <PlusCircle className="h-4 w-4 text-slate-800" />
          </button>
          <button type="button" onClick={onEdit} title="Editar registro" className={iconBtn}>
            <Pencil className="h-4 w-4" />
          </button>
        </>
      )}
      <button type="button" onClick={onFirst} title="Primeiro registro" className={iconBtn}>
        <ChevronFirst className="h-4 w-4" />
      </button>
      <button type="button" onClick={onPrev} title="Registro anterior" className={iconBtn}>
        <ChevronLeft className="h-4 w-4" />
      </button>
      <button type="button" onClick={onNext} title="Próximo registro" className={iconBtn}>
        <ChevronRight className="h-4 w-4" />
      </button>
      <button type="button" onClick={onLast} title="Último registro" className={iconBtn}>
        <ChevronLast className="h-4 w-4" />
      </button>
      {canEdit && canDelete && onDelete && (
        <button type="button" onClick={onDelete} title="Excluir registro" className={iconBtn}>
          <Trash2 className="h-4 w-4 text-rose-700" />
        </button>
      )}
      {onRefresh && (
        <button type="button" onClick={onRefresh} title="Atualizar" className={iconBtn}>
          <RotateCw className="h-4 w-4" />
        </button>
      )}
      {showPrint && onPrint && (
        <button type="button" onClick={onPrint} title="Imprimir" className={iconBtn}>
          <Printer className="h-4 w-4" />
        </button>
      )}
      {onClose && (
        <button type="button" onClick={onClose} title="Sair / Fechar" className={iconBtn}>
          <LogOut className="h-4 w-4" />
        </button>
      )}
      <button type="button" onClick={onSearchTab} title="Localizar" className={iconBtn}>
        <Search className="h-4 w-4" />
      </button>
    </div>
  );
};

/* ============================================================================
 * 1. MODAL FLUTUANTE: BANCOS (Financeiro > Cadastros > Bancos)
 * ==========================================================================*/
export const BanksModal = ({ onClose }: { onClose: () => void }) => {
  const { store, canWrite, operatorInfo, mutateStore } = useChurchTreasury();
  const list = store.banks;
  const [idx, setIdx] = useState(0);
  const [subTab, setSubTab] = useState<"cadastro" | "localizar">("cadastro");
  const [editing, setEditing] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [search, setSearch] = useState("");

  const current = list[idx] ?? list[0];
  const [code, setCode] = useState(current?.code ?? "");
  const [digit, setDigit] = useState(current?.digit ?? "");
  const [name, setName] = useState(current?.name ?? "");
  const [accentColor, setAccentColor] = useState(current?.accentColor ?? "#32465a");

  useEffect(() => {
    if (!editing && current) {
      setCode(current.code);
      setDigit(current.digit ?? "");
      setName(current.name);
      setAccentColor(current.accentColor ?? "#32465a");
    }
  }, [current, editing]);

  const handleSave = async () => {
    if (!code.trim() || !name.trim()) return;
    const now = new Date().toISOString();
    const record: TreasuryBank = {
      id: isNew ? `bnk-${crypto.randomUUID().slice(0, 8)}` : current.id,
      code: code.trim(),
      digit: digit.trim() || undefined,
      name: name.trim().toUpperCase(),
      accentColor,
      createdBy: isNew ? operatorInfo.name : current?.createdBy || operatorInfo.name,
      createdAt: isNew ? now : current?.createdAt || now,
    };
    const ok = await mutateStore((prev) => ({
      ...prev,
      banks: isNew
        ? [...prev.banks, record]
        : prev.banks.map((b) => (b.id === record.id ? record : b)),
    }));
    if (ok) {
      setEditing(false);
      setIsNew(false);
      if (isNew) setIdx(list.length);
    }
  };

  const handleDelete = async () => {
    if (!current || list.length <= 1) return;
    await mutateStore(
      (prev) => ({ ...prev, banks: prev.banks.filter((b) => b.id !== current.id) }),
      "Banco removido"
    );
    setIdx((p) => Math.max(0, p - 1));
  };

  const filtered = list.filter(
    (b) =>
      b.code.toLowerCase().includes(search.toLowerCase()) ||
      b.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-xl bg-[#f5f7fa] border border-slate-400 shadow-2xl rounded-sm overflow-hidden text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#e2e7ee] border-b border-slate-300 px-3 py-2 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-800">Bancos</span>
          <button type="button" onClick={onClose} className="p-0.5 hover:bg-slate-300 rounded">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <LegacyRecordToolbar
          editing={editing}
          canEdit={canWrite}
          onNew={() => {
            setIsNew(true);
            setEditing(true);
            setSubTab("cadastro");
            setCode("");
            setDigit("");
            setName("");
          }}
          onEdit={() => {
            setIsNew(false);
            setEditing(true);
            setSubTab("cadastro");
          }}
          onSave={() => void handleSave()}
          onCancel={() => {
            setEditing(false);
            setIsNew(false);
          }}
          onFirst={() => setIdx(0)}
          onPrev={() => setIdx((p) => Math.max(0, p - 1))}
          onNext={() => setIdx((p) => Math.min(list.length - 1, p + 1))}
          onLast={() => setIdx(Math.max(0, list.length - 1))}
          onDelete={() => void handleDelete()}
          onClose={onClose}
          onSearchTab={() => setSubTab("localizar")}
        />

        <div className="px-4 pt-2 border-b border-slate-300 flex gap-1 bg-[#eef2f6]">
          <button
            type="button"
            onClick={() => setSubTab("cadastro")}
            className={`px-3 py-1.5 text-xs rounded-t border border-b-0 ${
              subTab === "cadastro" ? "bg-[#f5f7fa] font-semibold text-slate-900" : "bg-slate-200/70 text-slate-600"
            }`}
          >
            Cadastro
          </button>
          <button
            type="button"
            onClick={() => setSubTab("localizar")}
            className={`px-3 py-1.5 text-xs rounded-t border border-b-0 ${
              subTab === "localizar" ? "bg-[#f5f7fa] font-semibold text-slate-900" : "bg-slate-200/70 text-slate-600"
            }`}
          >
            Localizar ({list.length})
          </button>
        </div>

        {subTab === "cadastro" ? (
          <div className="p-5 space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs">Código <span className="text-rose-600">*</span></Label>
                <Input
                  value={code}
                  disabled={!editing}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Ex.: 001"
                  className="h-8 text-xs mt-1 bg-white"
                />
              </div>
              <div>
                <Label className="text-xs">Dígito</Label>
                <Input
                  value={digit}
                  disabled={!editing}
                  onChange={(e) => setDigit(e.target.value)}
                  placeholder="9"
                  className="h-8 text-xs mt-1 bg-white w-20"
                />
              </div>
              <div>
                <Label className="text-xs">Cor Identificadora</Label>
                <Input
                  type="color"
                  value={accentColor}
                  disabled={!editing}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="h-8 p-1 mt-1 bg-white w-20"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs">Descrição <span className="text-rose-600">*</span></Label>
              <Input
                value={name}
                disabled={!editing}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: BANCO DO BRASIL S.A."
                className="h-8 text-xs mt-1 bg-white"
              />
            </div>

            <div className="border border-dashed border-slate-300 rounded p-3 text-center bg-white/80">
              <div
                className="mx-auto w-36 h-10 rounded flex items-center justify-center text-white font-bold text-xs shadow-sm"
                style={{ backgroundColor: accentColor }}
              >
                {code || "000"} — {(name || "BANCO").slice(0, 14)}
              </div>
              <div className="text-[10px] text-slate-500 mt-1">
                Selo visual institucional (Zero File Storage — 40x150px)
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200">
              <div>
                <Label className="text-[11px] text-slate-500">Usuário de Cadastro *</Label>
                <Input value={current?.createdBy || operatorInfo.name} disabled className="h-7 text-xs mt-0.5 bg-slate-100" />
              </div>
              <div>
                <Label className="text-[11px] text-slate-500">Data de Cadastro *</Label>
                <Input value={fmtDateBr(current?.createdAt)} disabled className="h-7 text-xs mt-0.5 bg-slate-100" />
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 space-y-2 max-h-80 overflow-y-auto">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar por código ou descrição do banco..."
              className="h-8 text-xs bg-white"
            />
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Código</TableHead>
                  <TableHead className="text-xs">Descrição</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((b) => (
                  <TableRow
                    key={b.id}
                    className="cursor-pointer hover:bg-sky-50"
                    onClick={() => {
                      const realIdx = list.findIndex((x) => x.id === b.id);
                      if (realIdx >= 0) setIdx(realIdx);
                      setSubTab("cadastro");
                    }}
                  >
                    <TableCell className="py-1.5 text-xs font-mono">
                      {b.code}{b.digit ? `-${b.digit}` : ""}
                    </TableCell>
                    <TableCell className="py-1.5 text-xs font-medium">{b.name}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. MODAL FLUTUANTE: DEPARTAMENTOS (Financeiro > Cadastros > Departamentos)
 * ==========================================================================*/
export const DepartmentsModal = ({ onClose }: { onClose: () => void }) => {
  const { store, canWrite, operatorInfo, mutateStore } = useChurchTreasury();
  const list = store.departmentItems;
  const [idx, setIdx] = useState(0);
  const [subTab, setSubTab] = useState<"cadastro" | "localizar">("cadastro");
  const [editing, setEditing] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [search, setSearch] = useState("");

  const current = list[idx] ?? list[0];
  const [code, setCode] = useState(current?.code ?? "");
  const [name, setName] = useState(current?.name ?? "");
  const [active, setActive] = useState(current?.active ?? true);

  useEffect(() => {
    if (!editing && current) {
      setCode(current.code);
      setName(current.name);
      setActive(current.active);
    }
  }, [current, editing]);

  const handleSave = async () => {
    if (!code.trim() || !name.trim()) return;
    const now = new Date().toISOString();
    const record: TreasuryDepartmentItem = {
      id: isNew ? `dep-${crypto.randomUUID().slice(0, 8)}` : current.id,
      code: code.trim(),
      name: name.trim().toUpperCase(),
      active,
      createdBy: isNew ? operatorInfo.name : current?.createdBy || operatorInfo.name,
      createdAt: isNew ? now : current?.createdAt || now,
    };
    const ok = await mutateStore((prev) => ({
      ...prev,
      departmentItems: isNew
        ? [...prev.departmentItems, record]
        : prev.departmentItems.map((d) => (d.id === record.id ? record : d)),
    }));
    if (ok) {
      setEditing(false);
      setIsNew(false);
      if (isNew) setIdx(list.length);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg bg-[#f5f7fa] border border-slate-400 shadow-2xl rounded-sm overflow-hidden text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#e2e7ee] border-b border-slate-300 px-3 py-2 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-800">Departamentos</span>
          <button type="button" onClick={onClose} className="p-0.5 hover:bg-slate-300 rounded">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <LegacyRecordToolbar
          editing={editing}
          canEdit={canWrite}
          onNew={() => {
            setIsNew(true);
            setEditing(true);
            setSubTab("cadastro");
            setCode(String(list.length + 1));
            setName("");
            setActive(true);
          }}
          onEdit={() => {
            setIsNew(false);
            setEditing(true);
            setSubTab("cadastro");
          }}
          onSave={() => void handleSave()}
          onCancel={() => {
            setEditing(false);
            setIsNew(false);
          }}
          onFirst={() => setIdx(0)}
          onPrev={() => setIdx((p) => Math.max(0, p - 1))}
          onNext={() => setIdx((p) => Math.min(list.length - 1, p + 1))}
          onLast={() => setIdx(Math.max(0, list.length - 1))}
          onDelete={async () => {
            if (!current || list.length <= 1) return;
            await mutateStore((prev) => ({
              ...prev,
              departmentItems: prev.departmentItems.filter((d) => d.id !== current.id),
            }));
            setIdx((p) => Math.max(0, p - 1));
          }}
          onClose={onClose}
          onSearchTab={() => setSubTab("localizar")}
        />

        <div className="px-4 pt-2 border-b border-slate-300 flex gap-1 bg-[#eef2f6]">
          <button
            type="button"
            onClick={() => setSubTab("cadastro")}
            className={`px-3 py-1.5 text-xs rounded-t border border-b-0 ${
              subTab === "cadastro" ? "bg-[#f5f7fa] font-semibold" : "bg-slate-200/70 text-slate-600"
            }`}
          >
            Cadastro
          </button>
          <button
            type="button"
            onClick={() => setSubTab("localizar")}
            className={`px-3 py-1.5 text-xs rounded-t border border-b-0 ${
              subTab === "localizar" ? "bg-[#f5f7fa] font-semibold" : "bg-slate-200/70 text-slate-600"
            }`}
          >
            Localizar ({list.length})
          </button>
        </div>

        {subTab === "cadastro" ? (
          <div className="p-5 space-y-4 text-xs">
            <div className="flex items-end gap-4">
              <div className="w-28">
                <Label className="text-xs">Código <span className="text-rose-600">*</span></Label>
                <Input
                  value={code}
                  disabled={!editing}
                  onChange={(e) => setCode(e.target.value)}
                  className="h-8 text-xs mt-1 bg-white text-right"
                />
              </div>
              <label className="flex items-center gap-2 pb-2 cursor-pointer">
                <Checkbox checked={active} disabled={!editing} onCheckedChange={(v) => setActive(Boolean(v))} />
                <span className="text-xs font-medium">Ativo</span>
              </label>
            </div>
            <div>
              <Label className="text-xs">Descrição <span className="text-rose-600">*</span></Label>
              <Input
                value={name}
                disabled={!editing}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: TESOURARIA"
                className="h-8 text-xs mt-1 bg-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200">
              <div>
                <Label className="text-[11px] text-slate-500">Usuário de Cadastro *</Label>
                <Input value={current?.createdBy || operatorInfo.name} disabled className="h-7 text-xs mt-0.5 bg-slate-100" />
              </div>
              <div>
                <Label className="text-[11px] text-slate-500">Data de Cadastro *</Label>
                <Input value={fmtDateBr(current?.createdAt)} disabled className="h-7 text-xs mt-0.5 bg-slate-100" />
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 space-y-2 max-h-72 overflow-y-auto">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Localizar departamento..."
              className="h-8 text-xs bg-white"
            />
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Código</TableHead>
                  <TableHead className="text-xs">Descrição</TableHead>
                  <TableHead className="text-xs">Situação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list
                  .filter((d) => `${d.code} ${d.name}`.toLowerCase().includes(search.toLowerCase()))
                  .map((d) => (
                    <TableRow
                      key={d.id}
                      className="cursor-pointer hover:bg-sky-50"
                      onClick={() => {
                        setIdx(list.findIndex((x) => x.id === d.id));
                        setSubTab("cadastro");
                      }}
                    >
                      <TableCell className="py-1.5 text-xs font-mono">{d.code}</TableCell>
                      <TableCell className="py-1.5 text-xs font-medium">{d.name}</TableCell>
                      <TableCell className="py-1.5 text-xs">
                        <Badge variant={d.active ? "secondary" : "outline"} className="text-[10px]">
                          {d.active ? "Ativo" : "Inativo"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. MODAL FLUTUANTE: TIPOS DE DOCUMENTO (Cadastro | Ajustar | Localizar)
 * ==========================================================================*/
export const DocTypesModal = ({ onClose }: { onClose: () => void }) => {
  const { store, canWrite, operatorInfo, mutateStore } = useChurchTreasury();
  const list = store.documentTypeItems;
  const [idx, setIdx] = useState(0);
  const [subTab, setSubTab] = useState<"cadastro" | "ajustar" | "localizar">("cadastro");
  const [editing, setEditing] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [name, setName] = useState(list[0]?.name ?? "");
  const [replaceFrom, setReplaceFrom] = useState("");
  const [replaceTo, setReplaceTo] = useState("");

  const current = list[idx] ?? list[0];

  useEffect(() => {
    if (!editing && current) {
      setName(current.name);
    }
  }, [current, editing]);

  const handleSave = async () => {
    if (!name.trim()) return;
    const now = new Date().toISOString();
    const record: TreasuryDocTypeItem = {
      id: isNew ? `doc-${crypto.randomUUID().slice(0, 8)}` : current.id,
      name: name.trim(),
      active: true,
      createdBy: operatorInfo.name,
      createdAt: now,
    };
    const ok = await mutateStore((prev) => ({
      ...prev,
      documentTypeItems: isNew
        ? [...prev.documentTypeItems, record]
        : prev.documentTypeItems.map((d) => (d.id === record.id ? record : d)),
    }));
    if (ok) {
      setEditing(false);
      setIsNew(false);
      if (isNew) setIdx(list.length);
    }
  };

  const handleBulkAdjust = async () => {
    if (!replaceFrom || !replaceTo || replaceFrom === replaceTo) return;
    await mutateStore(
      (prev) => ({
        ...prev,
        entries: prev.entries.map((e) =>
          e.documentType === replaceFrom ? { ...e, documentType: replaceTo } : e
        ),
      }),
      "Tipos de documento unificados nos lançamentos!"
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-md bg-[#f5f7fa] border border-slate-400 shadow-2xl rounded-sm overflow-hidden text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#e2e7ee] border-b border-slate-300 px-3 py-2 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-800">Tipos de Documento</span>
          <button type="button" onClick={onClose} className="p-0.5 hover:bg-slate-300 rounded">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <LegacyRecordToolbar
          editing={editing}
          canEdit={canWrite}
          onNew={() => {
            setIsNew(true);
            setEditing(true);
            setSubTab("cadastro");
            setName("");
          }}
          onEdit={() => {
            setIsNew(false);
            setEditing(true);
            setSubTab("cadastro");
          }}
          onSave={() => void handleSave()}
          onCancel={() => {
            setEditing(false);
            setIsNew(false);
          }}
          onFirst={() => setIdx(0)}
          onPrev={() => setIdx((p) => Math.max(0, p - 1))}
          onNext={() => setIdx((p) => Math.min(list.length - 1, p + 1))}
          onLast={() => setIdx(Math.max(0, list.length - 1))}
          onDelete={async () => {
            if (!current || list.length <= 1) return;
            await mutateStore((prev) => ({
              ...prev,
              documentTypeItems: prev.documentTypeItems.filter((d) => d.id !== current.id),
            }));
            setIdx((p) => Math.max(0, p - 1));
          }}
          onClose={onClose}
          onSearchTab={() => setSubTab("localizar")}
        />

        <div className="px-4 pt-2 border-b border-slate-300 flex gap-1 bg-[#eef2f6]">
          {(["cadastro", "ajustar", "localizar"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setSubTab(t)}
              className={`px-3 py-1.5 text-xs rounded-t border border-b-0 capitalize ${
                subTab === t ? "bg-[#f5f7fa] font-semibold" : "bg-slate-200/70 text-slate-600"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {subTab === "cadastro" && (
          <div className="p-6 space-y-4 text-xs">
            <div>
              <Label className="text-xs">Nome <span className="text-rose-600">*</span></Label>
              <Input
                value={name}
                disabled={!editing}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Recibo, Nota Fiscal, Comprovante PIX..."
                className="h-8 text-xs mt-1 bg-white"
              />
            </div>
          </div>
        )}

        {subTab === "ajustar" && (
          <div className="p-5 space-y-3 text-xs">
            <p className="text-slate-600">
              Substitui em lote um Tipo de Documento antigo por outro nos lançamentos existentes:
            </p>
            <div>
              <Label className="text-xs">Substituir de</Label>
              <Select value={replaceFrom} onValueChange={setReplaceFrom}>
                <SelectTrigger className="h-8 text-xs bg-white mt-1"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {list.map((d) => <SelectItem key={d.id} value={d.name}>{d.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Para</Label>
              <Select value={replaceTo} onValueChange={setReplaceTo}>
                <SelectTrigger className="h-8 text-xs bg-white mt-1"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {list.map((d) => <SelectItem key={d.id} value={d.name}>{d.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button size="sm" onClick={() => void handleBulkAdjust()} disabled={!canWrite || !replaceFrom || !replaceTo}>
              Aplicar Ajuste
            </Button>
          </div>
        )}

        {subTab === "localizar" && (
          <div className="p-4 max-h-64 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow><TableHead className="text-xs">Tipo de Documento</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {list.map((d, i) => (
                  <TableRow
                    key={d.id}
                    className="cursor-pointer hover:bg-sky-50"
                    onClick={() => {
                      setIdx(i);
                      setSubTab("cadastro");
                    }}
                  >
                    <TableCell className="py-1.5 text-xs">{d.name}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. ABA MDI: CONTAS CORRENTES (4 Sub-abas fiéis ao vídeo)
 * ==========================================================================*/
export const CheckingAccountsTab = ({ onCloseTab, onOpenBanksModal }: { onCloseTab?: () => void; onOpenBanksModal?: () => void }) => {
  const { store, canWrite, operatorInfo, congregationsList, mutateStore } = useChurchTreasury();
  const list = store.checkingAccounts;
  const [idx, setIdx] = useState(0);
  const [subTab, setSubTab] = useState<"cadastro" | "outras" | "app" | "localizar">("cadastro");
  const [editing, setEditing] = useState(false);
  const [isNew, setIsNew] = useState(false);

  const current = list[idx] ?? list[0];
  const [form, setForm] = useState<TreasuryCheckingAccount>(() => current);

  useEffect(() => {
    if (!editing && current) {
      setForm(current);
    }
  }, [current, editing]);

  const handleSave = async () => {
    if (!form.name.trim()) return;
    const bankObj = store.banks.find((b) => b.id === form.bankId);
    const now = new Date().toISOString();
    const nextRec: TreasuryCheckingAccount = {
      ...form,
      id: isNew ? `acc-${crypto.randomUUID().slice(0, 8)}` : current.id,
      name: form.name.trim().toUpperCase(),
      bankName: bankObj ? `${bankObj.code} - ${bankObj.name}` : form.bankName,
      createdBy: isNew ? operatorInfo.name : current?.createdBy || operatorInfo.name,
      createdAt: isNew ? now : current?.createdAt || now,
    };

    const ok = await mutateStore((prev) => ({
      ...prev,
      checkingAccounts: isNew
        ? [...prev.checkingAccounts, nextRec]
        : prev.checkingAccounts.map((a) => (a.id === nextRec.id ? nextRec : a)),
    }));
    if (ok) {
      setEditing(false);
      setIsNew(false);
      if (isNew) setIdx(list.length);
    }
  };

  return (
    <div className="bg-[#f5f7fa] min-h-full text-slate-800">
      <LegacyRecordToolbar
        editing={editing}
        canEdit={canWrite}
        onNew={() => {
          setIsNew(true);
          setEditing(true);
          setSubTab("cadastro");
          setForm({
            id: "",
            name: "",
            accountType: "CONTA CORRENTE",
            accountingCode: "",
            active: true,
            bankId: store.banks[0]?.id,
            emitsBoleto: false,
            generatesRemessa: false,
            integrator: "",
            agency: "",
            agencyDigit: "",
            accountNumber: "",
            accountDigit: "",
            initialBalance: 0,
            pixKey: "",
            appVisible: false,
            createdBy: operatorInfo.name,
            createdAt: new Date().toISOString(),
          });
        }}
        onEdit={() => {
          setIsNew(false);
          setEditing(true);
        }}
        onSave={() => void handleSave()}
        onCancel={() => {
          setEditing(false);
          setIsNew(false);
        }}
        onFirst={() => setIdx(0)}
        onPrev={() => setIdx((p) => Math.max(0, p - 1))}
        onNext={() => setIdx((p) => Math.min(list.length - 1, p + 1))}
        onLast={() => setIdx(Math.max(0, list.length - 1))}
        onDelete={async () => {
          if (!current || list.length <= 1) return;
          await mutateStore((prev) => ({
            ...prev,
            checkingAccounts: prev.checkingAccounts.filter((a) => a.id !== current.id),
          }));
          setIdx((p) => Math.max(0, p - 1));
        }}
        onClose={onCloseTab}
        onSearchTab={() => setSubTab("localizar")}
      />

      <div className="px-4 pt-2 border-b border-slate-300 flex gap-1 bg-[#eef2f6] flex-wrap">
        {[
          { id: "cadastro", label: "Cadastro" },
          { id: "outras", label: "Outras informações" },
          { id: "app", label: "Configurações para APP" },
          { id: "localizar", label: `Localizar (${list.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`px-3 py-1.5 text-xs rounded-t border border-b-0 ${
              subTab === t.id ? "bg-[#f5f7fa] font-semibold text-slate-900" : "bg-slate-200/70 text-slate-600"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === "cadastro" && form && (
        <div className="p-5 max-w-4xl space-y-5 text-xs">
          <div className="space-y-3">
            <div>
              <Label className="text-xs">Descrição da Conta <span className="text-rose-600">*</span></Label>
              <Input
                value={form.name}
                disabled={!editing}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ex.: CAIXA, BANCO DO BRASIL C/C, CONTA PIX..."
                className="h-8 text-xs mt-1 bg-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div>
                <Label className="text-xs">Tipo da Conta <span className="text-rose-600">*</span></Label>
                <Select
                  disabled={!editing}
                  value={form.accountType}
                  onValueChange={(v) => setForm({ ...form, accountType: v as CheckingAccountType })}
                >
                  <SelectTrigger className="h-8 text-xs bg-white mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CAIXA">CAIXA</SelectItem>
                    <SelectItem value="CONTA CORRENTE">CONTA CORRENTE</SelectItem>
                    <SelectItem value="POUPANÇA">POUPANÇA</SelectItem>
                    <SelectItem value="APLICAÇÃO">APLICAÇÃO</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Conta Contábil</Label>
                <Input
                  value={form.accountingCode ?? ""}
                  disabled={!editing}
                  onChange={(e) => setForm({ ...form, accountingCode: e.target.value })}
                  placeholder="Ex.: 1.1.01.001"
                  className="h-8 text-xs mt-1 bg-white"
                />
              </div>
              <label className="flex items-center gap-2 pb-2 cursor-pointer">
                <Checkbox
                  checked={form.active}
                  disabled={!editing}
                  onCheckedChange={(v) => setForm({ ...form, active: Boolean(v) })}
                />
                <span className="text-xs font-medium">Ativa</span>
              </label>
            </div>
          </div>

          <div className="border-t border-slate-300 pt-4 space-y-3">
            <div className="bg-slate-200/80 px-2.5 py-1 text-xs font-semibold text-slate-700 rounded-sm">
              Dados do Banco
            </div>

            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Label className="text-xs">Banco</Label>
                <Select
                  disabled={!editing || form.accountType === "CAIXA"}
                  value={form.bankId || "__none__"}
                  onValueChange={(v) => setForm({ ...form, bankId: v === "__none__" ? undefined : v })}
                >
                  <SelectTrigger className="h-8 text-xs bg-white mt-1"><SelectValue placeholder="Selecione o banco..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">— Nenhum (Caixa Interno) —</SelectItem>
                    {store.banks.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.code} - {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {onOpenBanksModal && (
                <Button type="button" size="sm" variant="outline" className="h-8 text-xs" onClick={onOpenBanksModal}>
                  Cad. Bancos
                </Button>
              )}
            </div>

            <div className="flex flex-wrap gap-6 py-1">
              <label className="flex items-center gap-2">
                <Checkbox
                  checked={form.emitsBoleto}
                  disabled={!editing}
                  onCheckedChange={(v) => setForm({ ...form, emitsBoleto: Boolean(v) })}
                />
                <span>Emite Boleto / Carnê PIX</span>
              </label>
              <label className="flex items-center gap-2">
                <Checkbox
                  checked={form.generatesRemessa}
                  disabled={!editing}
                  onCheckedChange={(v) => setForm({ ...form, generatesRemessa: Boolean(v) })}
                />
                <span>Gera Remessa</span>
              </label>
              <div className="flex items-center gap-2">
                <Label className="text-xs">Integradora:</Label>
                <Input
                  value={form.integrator ?? ""}
                  disabled={!editing}
                  onChange={(e) => setForm({ ...form, integrator: e.target.value })}
                  placeholder="PIX Direto / Asaas / Cora"
                  className="h-7 text-xs bg-white w-48"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <Label className="text-xs">Agência</Label>
                <Input
                  value={form.agency ?? ""}
                  disabled={!editing}
                  onChange={(e) => setForm({ ...form, agency: e.target.value })}
                  className="h-8 text-xs mt-1 bg-white"
                />
              </div>
              <div>
                <Label className="text-xs">Dígito</Label>
                <Input
                  value={form.agencyDigit ?? ""}
                  disabled={!editing}
                  onChange={(e) => setForm({ ...form, agencyDigit: e.target.value })}
                  className="h-8 text-xs mt-1 bg-white w-24"
                />
              </div>
              <div>
                <Label className="text-xs">Nº da Conta</Label>
                <Input
                  value={form.accountNumber ?? ""}
                  disabled={!editing}
                  onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
                  className="h-8 text-xs mt-1 bg-white"
                />
              </div>
              <div>
                <Label className="text-xs">Dígito</Label>
                <Input
                  value={form.accountDigit ?? ""}
                  disabled={!editing}
                  onChange={(e) => setForm({ ...form, accountDigit: e.target.value })}
                  className="h-8 text-xs mt-1 bg-white w-24"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200">
            <div>
              <Label className="text-[11px] text-slate-500">Usuário de Cadastro *</Label>
              <Input value={form.createdBy || "SISTEMA"} disabled className="h-7 text-xs mt-0.5 bg-slate-100" />
            </div>
            <div>
              <Label className="text-[11px] text-slate-500">Data de Cadastro *</Label>
              <Input value={fmtDateBr(form.createdAt)} disabled className="h-7 text-xs mt-0.5 bg-slate-100" />
            </div>
          </div>
        </div>
      )}

      {subTab === "outras" && form && (
        <div className="p-5 max-w-3xl space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <Label className="text-xs">Saldo Inicial de Implantação (R$)</Label>
              <Input
                type="number"
                step="0.01"
                value={form.initialBalance}
                disabled={!editing}
                onChange={(e) => setForm({ ...form, initialBalance: parseFloat(e.target.value) || 0 })}
                className="h-8 text-xs mt-1 bg-white"
              />
            </div>
            <div>
              <Label className="text-xs">Data de Abertura</Label>
              <Input
                type="date"
                value={form.openingDate ?? ""}
                disabled={!editing}
                onChange={(e) => setForm({ ...form, openingDate: e.target.value })}
                className="h-8 text-xs mt-1 bg-white"
              />
            </div>
            <div>
              <Label className="text-xs">Congregação Vinculada (opcional)</Label>
              <Select
                disabled={!editing}
                value={form.congregationScope || "__all__"}
                onValueChange={(v) => setForm({ ...form, congregationScope: v === "__all__" ? undefined : v })}
              >
                <SelectTrigger className="h-8 text-xs bg-white mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Todas as Congregações (Geral)</SelectItem>
                  {congregationsList.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label className="text-xs">Observações Internas</Label>
            <Input
              value={form.notes ?? ""}
              disabled={!editing}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="h-8 text-xs mt-1 bg-white"
            />
          </div>
        </div>
      )}

      {subTab === "app" && form && (
        <div className="p-5 max-w-3xl space-y-4 text-xs">
          <div className="rounded border bg-white p-4 space-y-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <Checkbox
                checked={form.appVisible}
                disabled={!editing}
                onCheckedChange={(v) => setForm({ ...form, appVisible: Boolean(v) })}
              />
              <span className="font-semibold">Disponibilizar esta conta/PIX no Portal do Membro & Carnês Digitais</span>
            </label>
            <div>
              <Label className="text-xs">Chave PIX Oficial da Conta (CNPJ, E-mail, Celular ou Aleatória)</Label>
              <Input
                value={form.pixKey ?? ""}
                disabled={!editing}
                onChange={(e) => setForm({ ...form, pixKey: e.target.value })}
                placeholder="Ex.: 12.345.678/0001-90 ou tesouraria@igreja.org.br"
                className="h-8 text-xs mt-1 bg-white"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Usada automaticamente para gerar o QR Code PIX Copia e Cola em Carnês e validar comprovantes no Portal do Membro.
              </p>
            </div>
          </div>
        </div>
      )}

      {subTab === "localizar" && (
        <div className="p-5 max-w-4xl">
          <Table className="bg-white border">
            <TableHeader>
              <TableRow>
                <TableHead className="text-xs">Descrição da Conta</TableHead>
                <TableHead className="text-xs">Tipo</TableHead>
                <TableHead className="text-xs">Banco</TableHead>
                <TableHead className="text-xs text-right">Saldo Inicial</TableHead>
                <TableHead className="text-xs">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((acc, i) => (
                <TableRow
                  key={acc.id}
                  className="cursor-pointer hover:bg-sky-50"
                  onClick={() => {
                    setIdx(i);
                    setSubTab("cadastro");
                  }}
                >
                  <TableCell className="py-1.5 text-xs font-semibold">{acc.name}</TableCell>
                  <TableCell className="py-1.5 text-xs">{acc.accountType}</TableCell>
                  <TableCell className="py-1.5 text-xs">{acc.bankName || "—"}</TableCell>
                  <TableCell className="py-1.5 text-xs text-right">{fmtCurrency(acc.initialBalance)}</TableCell>
                  <TableCell className="py-1.5 text-xs">
                    <Badge variant={acc.active ? "secondary" : "outline"} className="text-[10px]">
                      {acc.active ? "Ativa" : "Inativa"}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 5. ABA MDI: PLANO DE CONTAS (Hierárquico Sintética/Analítica + Imprimir)
 * ==========================================================================*/
export const ChartOfAccountsTab = ({ onCloseTab }: { onCloseTab?: () => void }) => {
  const { store, clientName, canWrite, operatorInfo, mutateStore } = useChurchTreasury();
  const list = useMemo(
    () => [...store.chartOfAccounts].sort((a, b) => a.code.localeCompare(b.code)),
    [store.chartOfAccounts]
  );
  const [idx, setIdx] = useState(0);
  const [subTab, setSubTab] = useState<"cadastro" | "localizar">("cadastro");
  const [editing, setEditing] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [search, setSearch] = useState("");

  const current = list[idx] ?? list[0];
  const [form, setForm] = useState<TreasuryChartNode>(() => current);

  useEffect(() => {
    if (!editing && current) {
      setForm(current);
    }
  }, [current, editing]);

  const syntheticParents = useMemo(
    () => list.filter((c) => c.level === "sintetica"),
    [list]
  );

  const handleSave = async () => {
    if (!form.code.trim() || !form.description.trim()) return;
    const now = new Date().toISOString();
    const nextNode: TreasuryChartNode = {
      ...form,
      id: isNew ? `coa-${crypto.randomUUID().slice(0, 8)}` : current.id,
      code: form.code.trim(),
      description: form.description.trim().toUpperCase(),
      createdBy: isNew ? operatorInfo.name : current?.createdBy || operatorInfo.name,
      createdAt: isNew ? now : current?.createdAt || now,
    };

    const ok = await mutateStore((prev) => ({
      ...prev,
      chartOfAccounts: isNew
        ? [...prev.chartOfAccounts, nextNode]
        : prev.chartOfAccounts.map((c) => (c.id === nextNode.id ? nextNode : c)),
    }));
    if (ok) {
      setEditing(false);
      setIsNew(false);
    }
  };

  const handlePrintChart = () => {
    const html = buildStandardPrintableReportHtml({
      churchName: clientName,
      reportTitle: "Plano de Contas Eclesiástico",
      subtitleFilters: `${list.length} contas cadastradas`,
      headers: ["Código", "Descrição", "Nível", "Tipo", "Fixa/Variável", "Conta Superior", "% Repasse Sede", "Ativa"],
      rows: list.map((c) => [
        c.code,
        c.description,
        c.level === "sintetica" ? "Sintética" : "Analítica",
        c.kind === "credito" ? "Crédito (+)" : "Débito (-)",
        c.variability === "fixa" ? "Fixa" : "Variável",
        c.parentCode || "—",
        `${c.remittancePct}%`,
        c.active ? "Sim" : "Não",
      ]),
    });
    openPrintableHtmlDocument(html);
  };

  return (
    <div className="bg-[#f5f7fa] min-h-full text-slate-800">
      <LegacyRecordToolbar
        editing={editing}
        canEdit={canWrite}
        showPrint
        onPrint={handlePrintChart}
        onNew={() => {
          setIsNew(true);
          setEditing(true);
          setSubTab("cadastro");
          setForm({
            id: "",
            code: "01.099",
            description: "",
            kind: "credito",
            variability: "variavel",
            level: "analitica",
            parentCode: "01.",
            accountingCode: "",
            active: true,
            allowsBoleto: false,
            remittancePct: 100,
            createdBy: operatorInfo.name,
            createdAt: new Date().toISOString(),
          });
        }}
        onEdit={() => {
          setIsNew(false);
          setEditing(true);
        }}
        onSave={() => void handleSave()}
        onCancel={() => {
          setEditing(false);
          setIsNew(false);
        }}
        onFirst={() => setIdx(0)}
        onPrev={() => setIdx((p) => Math.max(0, p - 1))}
        onNext={() => setIdx((p) => Math.min(list.length - 1, p + 1))}
        onLast={() => setIdx(Math.max(0, list.length - 1))}
        onDelete={async () => {
          if (!current || list.length <= 2) return;
          await mutateStore((prev) => ({
            ...prev,
            chartOfAccounts: prev.chartOfAccounts.filter((c) => c.id !== current.id),
          }));
          setIdx((p) => Math.max(0, p - 1));
        }}
        onClose={onCloseTab}
        onSearchTab={() => setSubTab("localizar")}
      />

      <div className="px-4 pt-2 border-b border-slate-300 flex gap-1 bg-[#eef2f6]">
        <button
          type="button"
          onClick={() => setSubTab("cadastro")}
          className={`px-3 py-1.5 text-xs rounded-t border border-b-0 ${
            subTab === "cadastro" ? "bg-[#f5f7fa] font-semibold" : "bg-slate-200/70 text-slate-600"
          }`}
        >
          Cadastro
        </button>
        <button
          type="button"
          onClick={() => setSubTab("localizar")}
          className={`px-3 py-1.5 text-xs rounded-t border border-b-0 ${
            subTab === "localizar" ? "bg-[#f5f7fa] font-semibold" : "bg-slate-200/70 text-slate-600"
          }`}
        >
          Localizar ({list.length})
        </button>
      </div>

      {subTab === "cadastro" && form && (
        <div className="p-5 max-w-4xl space-y-4 text-xs">
          <div className="flex flex-wrap items-end gap-6">
            <div className="w-48">
              <Label className="text-xs">Código <span className="text-rose-600">*</span></Label>
              <Input
                value={form.code}
                disabled={!editing}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="Ex.: 01.015"
                className="h-8 text-xs mt-1 bg-white font-mono"
              />
            </div>
            <label className="flex items-center gap-2 pb-2">
              <Checkbox
                checked={form.active}
                disabled={!editing}
                onCheckedChange={(v) => setForm({ ...form, active: Boolean(v) })}
              />
              <span>Ativa</span>
            </label>
            <label className="flex items-center gap-2 pb-2">
              <Checkbox
                checked={form.allowsBoleto}
                disabled={!editing}
                onCheckedChange={(v) => setForm({ ...form, allowsBoleto: Boolean(v) })}
              />
              <span>Boleto / Carnê</span>
            </label>
          </div>

          <div>
            <Label className="text-xs">Descrição <span className="text-rose-600">*</span></Label>
            <Input
              value={form.description}
              disabled={!editing}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Ex.: DÍZIMO DE OBREIROS"
              className="h-8 text-xs mt-1 bg-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <Label className="text-xs">Tipo <span className="text-rose-600">*</span></Label>
              <Select
                disabled={!editing}
                value={form.kind}
                onValueChange={(v) => setForm({ ...form, kind: v as ChartNodeKind })}
              >
                <SelectTrigger className="h-8 text-xs bg-white mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="credito">Crédito (Receita)</SelectItem>
                  <SelectItem value="debito">Débito (Despesa)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Fixa / Variável <span className="text-rose-600">*</span></Label>
              <Select
                disabled={!editing}
                value={form.variability}
                onValueChange={(v) => setForm({ ...form, variability: v as ChartNodeVariability })}
              >
                <SelectTrigger className="h-8 text-xs bg-white mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="variavel">Variável</SelectItem>
                  <SelectItem value="fixa">Fixa</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Nível <span className="text-rose-600">*</span></Label>
              <Select
                disabled={!editing}
                value={form.level}
                onValueChange={(v) => setForm({ ...form, level: v as ChartNodeLevel })}
              >
                <SelectTrigger className="h-8 text-xs bg-white mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="sintetica">Sintética (Grupo Totalizador)</SelectItem>
                  <SelectItem value="analitica">Analítica (Recebe Lançamentos)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <Label className="text-xs">Conta Superior</Label>
              <Select
                disabled={!editing || form.level === "sintetica"}
                value={form.parentCode || "__none__"}
                onValueChange={(v) => setForm({ ...form, parentCode: v === "__none__" ? undefined : v })}
              >
                <SelectTrigger className="h-8 text-xs bg-white mt-1"><SelectValue placeholder="Selecione grupo sintético..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">— Raiz / Sem Conta Superior —</SelectItem>
                  {syntheticParents.map((sp) => (
                    <SelectItem key={sp.id} value={sp.code}>
                      {sp.code} - {sp.description}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">% Padrão de Repasse à Sede</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={form.remittancePct}
                disabled={!editing}
                onChange={(e) => setForm({ ...form, remittancePct: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })}
                className="h-8 text-xs mt-1 bg-white"
              />
            </div>
          </div>

          <div className="w-64">
            <Label className="text-xs">Conta Contábil</Label>
            <Input
              value={form.accountingCode ?? ""}
              disabled={!editing}
              onChange={(e) => setForm({ ...form, accountingCode: e.target.value })}
              className="h-8 text-xs mt-1 bg-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200">
            <div>
              <Label className="text-[11px] text-slate-500">Usuário de Cadastro *</Label>
              <Input value={form.createdBy || "SISTEMA"} disabled className="h-7 text-xs mt-0.5 bg-slate-100" />
            </div>
            <div>
              <Label className="text-[11px] text-slate-500">Data de Cadastro *</Label>
              <Input value={fmtDateBr(form.createdAt)} disabled className="h-7 text-xs mt-0.5 bg-slate-100" />
            </div>
          </div>
        </div>
      )}

      {subTab === "localizar" && (
        <div className="p-5 max-w-5xl space-y-3">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar por código ou descrição do Plano de Contas..."
            className="h-8 text-xs bg-white max-w-md"
          />
          <Table className="bg-white border">
            <TableHeader>
              <TableRow>
                <TableHead className="text-xs">Código</TableHead>
                <TableHead className="text-xs">Descrição</TableHead>
                <TableHead className="text-xs">Nível</TableHead>
                <TableHead className="text-xs">Tipo</TableHead>
                <TableHead className="text-xs text-right">% Repasse</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list
                .filter((c) => `${c.code} ${c.description}`.toLowerCase().includes(search.toLowerCase()))
                .map((c) => (
                  <TableRow
                    key={c.id}
                    className={`cursor-pointer hover:bg-sky-50 ${
                      c.level === "sintetica" ? "bg-slate-100/90 font-semibold" : ""
                    }`}
                    onClick={() => {
                      setIdx(list.findIndex((x) => x.id === c.id));
                      setSubTab("cadastro");
                    }}
                  >
                    <TableCell className="py-1.5 text-xs font-mono">{c.code}</TableCell>
                    <TableCell className="py-1.5 text-xs">
                      {c.level === "analitica" ? <span className="pl-3">{c.description}</span> : c.description}
                    </TableCell>
                    <TableCell className="py-1.5 text-xs capitalize">{c.level}</TableCell>
                    <TableCell className="py-1.5 text-xs">
                      <span className={c.kind === "credito" ? "text-emerald-700" : "text-rose-700"}>
                        {c.kind === "credito" ? "Crédito" : "Débito"}
                      </span>
                    </TableCell>
                    <TableCell className="py-1.5 text-xs text-right">{c.remittancePct}%</TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
};
