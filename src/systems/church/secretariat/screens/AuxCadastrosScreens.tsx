import { useEffect, useMemo, useState } from "react";
import { GitMerge, Search, X } from "lucide-react";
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
import { EditableSelect } from "@/components/EditableSelect";
import { LegacyRecordToolbar } from "@/systems/church/treasury/screens/CadastrosModalsAndTabs";
import { useChurchSecretariat } from "../useChurchSecretariatStore";
import { AUX_CATALOG_LABELS, AuxCatalogItem, AuxCatalogKey } from "../secretariatTypes";

/**
 * Seletor suspenso conectado diretamente a qualquer um dos 22 catálogos auxiliares.
 * Permite adicionar, editar e excluir opções inline sem sair da tela atual.
 */
export function EditableAuxSelect({
  catalogKey,
  label,
  value,
  onChange,
  disabled = false,
  allowEmpty = true,
  placeholder = "Selecione...",
}: {
  catalogKey: AuxCatalogKey;
  label?: string;
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
  allowEmpty?: boolean;
  placeholder?: string;
}) {
  const { store, canWrite, replaceAuxOptionsByNames } = useChurchSecretariat();
  const options = useMemo(
    () => (store.auxCatalogs[catalogKey] ?? []).filter((x) => x.active !== false).map((x) => x.name),
    [store.auxCatalogs, catalogKey]
  );

  return (
    <EditableSelect
      label={label}
      dialogTitle={`Gerenciar ${AUX_CATALOG_LABELS[catalogKey]}`}
      value={value}
      onChange={onChange}
      options={options}
      onChangeOptions={(next) => void replaceAuxOptionsByNames(catalogKey, next)}
      disabled={disabled}
      canManageOptions={canWrite}
      allowEmpty={allowEmpty}
      placeholder={placeholder}
    />
  );
}

interface AuxFormDraft {
  id?: string;
  code: string;
  name: string;
  sigla: string;
  isWorker: boolean;
  occurrenceType: "Entrada" | "Normal" | "Saída";
  showInReports: boolean;
  allowScheduling: boolean;
  allowOthers: boolean;
  allowTransfer: boolean;
  promoteToRole: string;
  minAge: string;
  maxAge: string;
  active: boolean;
}

function toDraft(item?: AuxCatalogItem): AuxFormDraft {
  return {
    id: item?.id,
    code: item?.code ?? "",
    name: item?.name ?? "",
    sigla: item?.sigla ?? "",
    isWorker: Boolean(item?.isWorker),
    occurrenceType: item?.occurrenceType ?? "Normal",
    showInReports: item?.showInReports !== false,
    allowScheduling: Boolean(item?.allowScheduling),
    allowOthers: Boolean(item?.allowOthers),
    allowTransfer: Boolean(item?.allowTransfer),
    promoteToRole: item?.promoteToRole ?? "",
    minAge: item?.minAge !== undefined ? String(item.minAge) : "",
    maxAge: item?.maxAge !== undefined ? String(item.maxAge) : "",
    active: item?.active !== false,
  };
}

/**
 * Tela unificada de Cadastro Auxiliar no padrão Membros Web:
 * Barra de ferramentas (Novo / Editar / Salvar / Cancelar / Navegação / Excluir)
 * + abas Cadastro | Ajustar (unificar duplicados) | Localizar.
 */
export function AuxCatalogManager({
  catalogKey,
  asModal = false,
  onClose,
}: {
  catalogKey: AuxCatalogKey;
  asModal?: boolean;
  onClose?: () => void;
}) {
  const { store, canWrite, upsertAuxItem, deleteAuxItem, mergeAuxItems } = useChurchSecretariat();
  const items = store.auxCatalogs[catalogKey] ?? [];
  const title = AUX_CATALOG_LABELS[catalogKey];

  const [subTab, setSubTab] = useState<"cadastro" | "ajustar" | "localizar">("cadastro");
  const [cursor, setCursor] = useState(0);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<AuxFormDraft>(() => toDraft(items[0]));
  const [search, setSearch] = useState("");
  const [mergeKeepId, setMergeKeepId] = useState("");
  const [mergeRemoveId, setMergeRemoveId] = useState("");

  useEffect(() => {
    setCursor(0);
    setEditing(false);
    setDraft(toDraft(items[0]));
    setSubTab("cadastro");
    setSearch("");
  }, [catalogKey]);

  useEffect(() => {
    if (!editing) {
      const safeIdx = Math.min(cursor, Math.max(0, items.length - 1));
      setDraft(toDraft(items[safeIdx]));
    }
  }, [items, cursor, editing]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.code.toLowerCase().includes(q) ||
        (i.sigla || "").toLowerCase().includes(q)
    );
  }, [items, search]);

  const hasSigla =
    catalogKey === "estados" ||
    catalogKey === "paises" ||
    catalogKey === "hierarquias" ||
    catalogKey === "cargosEclesiasticos";
  const isCargo = catalogKey === "cargosEclesiasticos";
  const isFaixa = catalogKey === "faixasEtarias";
  const isOcorrencia = catalogKey === "ocorrencias";
  const roleNames = useMemo(
    () => (store.auxCatalogs.cargosEclesiasticos ?? []).map((r) => r.name),
    [store.auxCatalogs.cargosEclesiasticos]
  );

  const handleSave = async () => {
    if (!draft.name.trim()) return;
    const ok = await upsertAuxItem(catalogKey, {
      id: draft.id,
      code: draft.code.trim() || String(items.length + 1),
      name: draft.name.trim(),
      sigla: hasSigla ? draft.sigla.trim() || undefined : undefined,
      isWorker: isCargo ? draft.isWorker : undefined,
      occurrenceType: isOcorrencia ? draft.occurrenceType : undefined,
      showInReports: isOcorrencia ? draft.showInReports : undefined,
      allowScheduling: isOcorrencia ? draft.allowScheduling : undefined,
      allowOthers: isOcorrencia ? draft.allowOthers : undefined,
      allowTransfer: isOcorrencia ? draft.allowTransfer : undefined,
      promoteToRole: isOcorrencia && draft.promoteToRole ? draft.promoteToRole : undefined,
      minAge: isFaixa && draft.minAge !== "" ? Number(draft.minAge) : undefined,
      maxAge: isFaixa && draft.maxAge !== "" ? Number(draft.maxAge) : undefined,
      active: draft.active,
    });
    if (ok) setEditing(false);
  };

  const handleDelete = async () => {
    if (!draft.id) return;
    if (!window.confirm(`Excluir "${draft.name}" de ${title}?`)) return;
    const ok = await deleteAuxItem(catalogKey, draft.id);
    if (ok) {
      setCursor((c) => Math.max(0, c - 1));
      setEditing(false);
    }
  };

  const content = (
    <div className="flex flex-col bg-card border border-border rounded-lg shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 bg-[#1e2d3d] text-white">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-sm">Cadastro de {title}</span>
          <Badge variant="secondary" className="text-[10px]">
            {items.length} registro(s)
          </Badge>
        </div>
        {onClose && (
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7 text-slate-200 hover:text-white hover:bg-white/10"
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      <LegacyRecordToolbar
        editing={editing}
        canEdit={canWrite}
        canDelete={canWrite && Boolean(draft.id)}
        onNew={() => {
          setSubTab("cadastro");
          setDraft(toDraft(undefined));
          setEditing(true);
        }}
        onEdit={() => {
          setSubTab("cadastro");
          setEditing(true);
        }}
        onSave={() => void handleSave()}
        onCancel={() => {
          setEditing(false);
          setDraft(toDraft(items[cursor]));
        }}
        onFirst={() => {
          setEditing(false);
          setCursor(0);
        }}
        onPrev={() => {
          setEditing(false);
          setCursor((c) => Math.max(0, c - 1));
        }}
        onNext={() => {
          setEditing(false);
          setCursor((c) => Math.min(Math.max(0, items.length - 1), c + 1));
        }}
        onLast={() => {
          setEditing(false);
          setCursor(Math.max(0, items.length - 1));
        }}
        onDelete={() => void handleDelete()}
        onSearchTab={() => setSubTab("localizar")}
        onClose={onClose}
      />

      <div className="flex items-center gap-1 px-3 pt-2 border-b border-border bg-muted/40">
        {(
          [
            ["cadastro", "Cadastro"],
            ["ajustar", "Ajustar (Unificar)"],
            ["localizar", `Localizar (${items.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-t-md border border-b-0 transition-colors ${
              subTab === id
                ? "bg-card text-foreground border-border -mb-px"
                : "bg-transparent text-muted-foreground border-transparent hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="p-4">
        {subTab === "cadastro" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">Código</Label>
                <Input
                  value={draft.code}
                  disabled={!editing}
                  onChange={(e) => setDraft({ ...draft, code: e.target.value })}
                  placeholder="Auto"
                />
              </div>
              <div className={hasSigla ? "md:col-span-7 space-y-1" : "md:col-span-10 space-y-1"}>
                <Label className="text-xs">Descrição / Nome *</Label>
                <Input
                  value={draft.name}
                  disabled={!editing}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  placeholder={`Nome em ${title}`}
                />
              </div>
              {hasSigla && (
                <div className="md:col-span-3 space-y-1">
                  <Label className="text-xs">Sigla</Label>
                  <Input
                    value={draft.sigla}
                    disabled={!editing}
                    onChange={(e) => setDraft({ ...draft, sigla: e.target.value })}
                    placeholder="Ex: RJ, PB, SC"
                  />
                </div>
              )}
            </div>

            {isCargo && (
              <div className="flex items-center gap-2 pt-1">
                <Checkbox
                  id="aux-is-worker"
                  checked={draft.isWorker}
                  disabled={!editing}
                  onCheckedChange={(v) => setDraft({ ...draft, isWorker: Boolean(v) })}
                />
                <Label htmlFor="aux-is-worker" className="text-xs">
                  Este cargo caracteriza Obreiro (exibe em relatórios de obreiros e dízimo de obreiros)
                </Label>
              </div>
            )}

            {isFaixa && (
              <div className="grid grid-cols-2 gap-3 max-w-sm">
                <div className="space-y-1">
                  <Label className="text-xs">Idade Inicial</Label>
                  <Input
                    type="number"
                    min={0}
                    max={150}
                    disabled={!editing}
                    value={draft.minAge}
                    onChange={(e) => setDraft({ ...draft, minAge: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Idade Final</Label>
                  <Input
                    type="number"
                    min={0}
                    max={150}
                    disabled={!editing}
                    value={draft.maxAge}
                    onChange={(e) => setDraft({ ...draft, maxAge: e.target.value })}
                  />
                </div>
              </div>
            )}

            {isOcorrencia && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border rounded-md p-3 bg-muted/20">
                <div className="space-y-1">
                  <Label className="text-xs">Tipo da Ocorrência</Label>
                  <Select
                    disabled={!editing}
                    value={draft.occurrenceType}
                    onValueChange={(v) =>
                      setDraft({ ...draft, occurrenceType: v as "Entrada" | "Normal" | "Saída" })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Entrada">Entrada (Ativa o Membro)</SelectItem>
                      <SelectItem value="Normal">Normal (Mantém Situação)</SelectItem>
                      <SelectItem value="Saída">Saída (Inativa o Membro)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Promover Cargo Automaticamente (opcional)</Label>
                  <Select
                    disabled={!editing}
                    value={draft.promoteToRole || "__none__"}
                    onValueChange={(v) => setDraft({ ...draft, promoteToRole: v === "__none__" ? "" : v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Não alterar cargo</SelectItem>
                      {roleNames.map((r) => (
                        <SelectItem key={r} value={r}>
                          {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="md:col-span-2 flex flex-wrap gap-4 text-xs">
                  <label className="flex items-center gap-1.5">
                    <Checkbox
                      disabled={!editing}
                      checked={draft.showInReports}
                      onCheckedChange={(v) => setDraft({ ...draft, showInReports: Boolean(v) })}
                    />
                    Exibir em Relatórios
                  </label>
                  <label className="flex items-center gap-1.5">
                    <Checkbox
                      disabled={!editing}
                      checked={draft.allowScheduling}
                      onCheckedChange={(v) => setDraft({ ...draft, allowScheduling: Boolean(v) })}
                    />
                    Permitir Agendamento
                  </label>
                  <label className="flex items-center gap-1.5">
                    <Checkbox
                      disabled={!editing}
                      checked={draft.allowOthers}
                      onCheckedChange={(v) => setDraft({ ...draft, allowOthers: Boolean(v) })}
                    />
                    Permitir para Outros/Congregados
                  </label>
                  <label className="flex items-center gap-1.5">
                    <Checkbox
                      disabled={!editing}
                      checked={draft.allowTransfer}
                      onCheckedChange={(v) => setDraft({ ...draft, allowTransfer: Boolean(v) })}
                    />
                    Usar em Transferências
                  </label>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between text-xs text-muted-foreground pt-2 border-t">
              <span>
                Registro {items.length > 0 ? cursor + 1 : 0} de {items.length}
              </span>
              <label className="flex items-center gap-1.5">
                <Checkbox
                  disabled={!editing}
                  checked={draft.active}
                  onCheckedChange={(v) => setDraft({ ...draft, active: Boolean(v) })}
                />
                Ativo nas listas suspensas
              </label>
            </div>
          </div>
        )}

        {subTab === "ajustar" && (
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground">
              Unifica dois registros duplicados em <strong>{title}</strong>. Todos os membros vinculados ao item removido passam automaticamente a apontar para o item mantido.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Item que será MANTIDO</Label>
                <Select value={mergeKeepId} onValueChange={setMergeKeepId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o principal..." />
                  </SelectTrigger>
                  <SelectContent>
                    {items.map((i) => (
                      <SelectItem key={i.id} value={i.id}>
                        [{i.code}] {i.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Item duplicado que será REMOVIDO</Label>
                <Select value={mergeRemoveId} onValueChange={setMergeRemoveId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o duplicado..." />
                  </SelectTrigger>
                  <SelectContent>
                    {items.map((i) => (
                      <SelectItem key={i.id} value={i.id}>
                        [{i.code}] {i.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button
              size="sm"
              disabled={!canWrite || !mergeKeepId || !mergeRemoveId || mergeKeepId === mergeRemoveId}
              onClick={async () => {
                const ok = await mergeAuxItems(catalogKey, mergeKeepId, mergeRemoveId);
                if (ok) {
                  setMergeKeepId("");
                  setMergeRemoveId("");
                }
              }}
            >
              <GitMerge className="h-4 w-4 mr-1.5" />
              Executar Ajuste / Unificação
            </Button>
          </div>
        )}

        {subTab === "localizar" && (
          <div className="space-y-3">
            <div className="relative">
              <Search className="h-4 w-4 text-muted-foreground absolute left-2.5 top-2.5" />
              <Input
                className="pl-8"
                placeholder={`Pesquisar em ${title}...`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="max-h-72 overflow-y-auto border rounded-md">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-20">Código</TableHead>
                    <TableHead>Descrição</TableHead>
                    {hasSigla && <TableHead className="w-24">Sigla</TableHead>}
                    {isOcorrencia && <TableHead className="w-28">Tipo</TableHead>}
                    {isCargo && <TableHead className="w-24">Obreiro</TableHead>}
                    <TableHead className="w-24">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((item) => {
                    const realIdx = items.findIndex((x) => x.id === item.id);
                    return (
                      <TableRow
                        key={item.id}
                        className="cursor-pointer hover:bg-muted/60"
                        onClick={() => {
                          setCursor(realIdx >= 0 ? realIdx : 0);
                          setDraft(toDraft(item));
                          setEditing(false);
                          setSubTab("cadastro");
                        }}
                      >
                        <TableCell className="font-mono text-xs">{item.code}</TableCell>
                        <TableCell className="text-xs font-medium">{item.name}</TableCell>
                        {hasSigla && <TableCell className="text-xs">{item.sigla || "-"}</TableCell>}
                        {isOcorrencia && (
                          <TableCell className="text-xs">
                            <Badge variant="outline">{item.occurrenceType || "Normal"}</Badge>
                          </TableCell>
                        )}
                        {isCargo && <TableCell className="text-xs">{item.isWorker ? "Sim" : "Não"}</TableCell>}
                        <TableCell className="text-xs">
                          <Badge variant={item.active !== false ? "default" : "secondary"}>
                            {item.active !== false ? "Ativo" : "Inativo"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {filtered.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-xs text-muted-foreground py-6">
                        Nenhum item encontrado.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  if (asModal) {
    return (
      <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
        <div className="w-full max-w-3xl">{content}</div>
      </div>
    );
  }

  return content;
}
