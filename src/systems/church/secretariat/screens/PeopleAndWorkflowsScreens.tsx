import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  ArrowUpDown,
  Building2,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  GitMerge,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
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
import { LegacyRecordToolbar } from "@/systems/church/treasury/screens/CadastrosModalsAndTabs";
import { useChurchSecretariat } from "../useChurchSecretariatStore";
import {
  FullSecretariatMember,
  MemberFamilyLink,
  MemberMeetingEventRecord,
  MemberOccurrenceRecord,
} from "../secretariatTypes";
import { buildPrintableMemberRecordHtml, formatIsoDateBr } from "../secretariatEngine";
import {
  decodeFileBufferSmart,
  ParsedChurchesRow,
  ParsedMembrosWebRow,
  ParseMembrosWebMembersResult,
  parseMembrosWebChurchesCsv,
  parseMembrosWebMembersCsv,
} from "../membrosWebImporter";
import { EditableAuxSelect } from "./AuxCadastrosScreens";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import {
  forgetMemberPhoto,
  MEMBER_PHOTO_BUCKET,
  MemberPhoto,
  resolveMemberPhotoUrl,
} from "../MemberPhoto";
import { findMembers, MemberSortKey, SortDirection, sortMembers } from "../memberSearch";
import { MemberMatriculaPicker } from "./MemberMatriculaPicker";

function emptyMember(category: "membro" | "outro", defaultCongregation: string): FullSecretariatMember {
  return {
    id: "",
    personCategory: category,
    name: "",
    role: category === "membro" ? "MEMBRO" : "CONGREGADO",
    personType: category === "membro" ? "MEMBRO" : "CONGREGADO",
    congregation: defaultCongregation || "Igreja Sede",
    status: "Ativo",
    phone: "",
    docType: "CPF",
    country: "Brasil",
    nationality: "Brasileira",
    familyLinks: [],
    occurrences: [],
    meetingsEvents: [],
    attachments: [],
    functions: [],
    groups: [],
  };
}

/**
 * Cadastro de Pessoas — Membros (6 sub-abas) e Pessoas - Outros (5 sub-abas, Matrícula desabilitada)
 */
const PENDING_PERSON_KEY = "synapsys-pending-person";

export function PeopleRegistryTab({
  category = "membro",
  onOpenScreen,
}: {
  category?: "membro" | "outro";
  onOpenScreen?: (screenId: string) => void;
}) {
  const { store, congregationOptions, canWrite, saveMember, deleteMember, contractId } = useChurchSecretariat();
  const { toast } = useToast();
  const isOutro = category === "outro";

  const scopedMembers = useMemo(
    () =>
      store.members.filter((m) =>
        isOutro ? m.personCategory === "outro" : m.personCategory !== "outro"
      ),
    [store.members, isOutro]
  );

  const [cursor, setCursor] = useState(0);
  const [editing, setEditing] = useState(false);
  const [subTab, setSubTab] = useState<
    | "principais"
    | "complementares"
    | "eventos"
    | "familiares"
    | "historicos"
    | "localizar"
    | "download"
  >("principais");
  // Tela de consulta: abre em branco, sem nenhuma pessoa carregada.
  // Uma ficha só aparece depois de buscar/localizar (ou navegar pelos registros).
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<FullSecretariatMember>(() =>
    emptyMember(category, congregationOptions[0])
  );

  // Search & pagination (handles 19,000+ imported rows effortlessly)
  const [search, setSearch] = useState("");
  const [congFilter, setCongFilter] = useState("TODAS");
  const [statusFilter, setStatusFilter] = useState("TODOS");
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 50;
  const [sortKey, setSortKey] = useState<MemberSortKey>("matricula");
  const [sortDir, setSortDir] = useState<SortDirection>("asc");
  const [quickQuery, setQuickQuery] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const toggleSort = (key: MemberSortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
    setPage(0);
  };

  const openMember = (m: FullSecretariatMember) => {
    const idx = scopedMembers.findIndex((x) => x.id === m.id);
    setCursor(idx >= 0 ? idx : 0);
    setSelectedId(m.id);
    setDraft(m);
    setEditing(false);
    setSubTab("principais");
  };

  /** Navegação primeiro/anterior/próximo/último a partir da consulta em branco. */
  const goToMember = (idx: number) => {
    if (scopedMembers.length === 0) return;
    const clamped = Math.min(Math.max(0, idx), scopedMembers.length - 1);
    openMember(scopedMembers[clamped]);
  };

  // Matrícula exata de pessoa da outra categoria (Membros x Outros):
  // a busca avisa onde ela está em vez de responder "não encontrado".
  const otherCategoryMatch = useMemo(() => {
    const digits = (quickQuery || search).replace(/\D/g, "");
    if (!digits) return null;
    const n = Number(digits);
    const m = store.members.find((x) => x.matricula === n);
    if (!m) return null;
    const isOther = isOutro ? m.personCategory !== "outro" : m.personCategory === "outro";
    return isOther ? m : null;
  }, [quickQuery, search, store.members, isOutro]);

  const openOtherCategoryFicha = () => {
    if (!otherCategoryMatch) return;
    try {
      sessionStorage.setItem(
        PENDING_PERSON_KEY,
        JSON.stringify({ matricula: otherCategoryMatch.matricula, category: isOutro ? "membro" : "outro" })
      );
    } catch {
      // sem sessionStorage, a aba abre e a pessoa busca de novo
    }
    onOpenScreen?.(isOutro ? "sec-pessoas" : "sec-pessoas-outros");
  };

  // Chegou de um salto entre categorias: abre a ficha da pessoa direto.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(PENDING_PERSON_KEY);
      if (!raw) return;
      const pending = JSON.parse(raw) as { matricula?: number; category?: string };
      if (pending.category !== category || pending.matricula == null) return;
      const m = scopedMembers.find((x) => x.matricula === pending.matricula);
      if (m) {
        sessionStorage.removeItem(PENDING_PERSON_KEY);
        openMember(m);
      }
    } catch {
      // ignora marcador inválido
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopedMembers, category]);

  const clearSelection = () => {
    setSelectedId(null);
    setDraft(emptyMember(category, congregationOptions[0]));
    setEditing(false);
  };

  /** Download da ficha da pessoa aberta: janela de impressão pronta para salvar em PDF. */
  const downloadMemberRecord = async () => {
    if (!draft.id || !draft.name.trim()) {
      toast({
        title: "Nenhuma pessoa selecionada",
        description: "Busque ou localize uma pessoa antes de baixar a ficha.",
      });
      return;
    }
    const photoUrl = draft.photoPath
      ? await resolveMemberPhotoUrl(draft.photoPath).catch(() => null)
      : null;
    const html = buildPrintableMemberRecordHtml({ member: draft, photoUrl });
    const win = window.open("", "_blank");
    if (!win) {
      toast({
        title: "Janela bloqueada pelo navegador",
        description: "Permita janelas pop-up para gerar a ficha em PDF.",
        variant: "destructive",
      });
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  /** Busca direta: uma única pessoa abre a ficha; várias abrem a lista já filtrada. */
  const runQuickSearch = () => {
    const q = quickQuery.trim();
    if (!q) return;
    const found = findMembers(scopedMembers, q);
    if (found.length === 1) {
      openMember(found[0]);
      setQuickQuery("");
      return;
    }
    setSearch(q);
    setCongFilter("TODAS");
    setStatusFilter("TODOS");
    setPage(0);
    setEditing(false);
    setSubTab("localizar");
    if (found.length === 0) toast({ title: "Nenhuma pessoa encontrada", description: `Busca: ${q}` });
  };

  const handlePhotoFile = async (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 2 * 1024 * 1024) {
      toast({ title: "Foto não aceita", description: "Envie uma imagem de até 2 MB.", variant: "destructive" });
      return;
    }
    setUploadingPhoto(true);
    const key = draft.matricula ?? (draft.id || `novo-${Date.now()}`);
    const path = `${contractId}/${key}.jpg`;
    const { error } = await supabase.storage
      .from(MEMBER_PHOTO_BUCKET)
      .upload(path, file, { upsert: true, contentType: file.type });
    setUploadingPhoto(false);
    if (error) {
      toast({ title: "Não foi possível enviar a foto", description: error.message, variant: "destructive" });
      return;
    }
    forgetMemberPhoto(path);
    setDraft((d) => ({ ...d, photoPath: path }));
  };

  // Sub-tab quick inputs
  const [newFam, setNewFam] = useState({ name: "", relationship: "Filho(a)", relatedMatricula: "" });
  const [newOcc, setNewOcc] = useState({
    date: new Date().toISOString().slice(0, 10),
    occurrenceName: "Batismo nas águas",
    occurrenceType: "Entrada" as "Entrada" | "Normal" | "Saída",
    locality: "",
    notes: "",
  });
  const [newEvt, setNewEvt] = useState({
    kind: "reuniao" as "reuniao" | "evento",
    date: new Date().toISOString().slice(0, 10),
    title: "",
    present: true,
    notes: "",
  });

  // Mantém a ficha aberta atualizada com a base, sem nunca carregar
  // uma pessoa por conta própria na abertura da tela de consulta.
  useEffect(() => {
    if (editing || !selectedId) return;
    const fresh = scopedMembers.find((m) => m.id === selectedId);
    if (fresh) setDraft(fresh);
  }, [scopedMembers, editing, selectedId]);

  const filtered = useMemo(() => {
    const base = scopedMembers.filter((m) => {
      if (congFilter !== "TODAS" && m.congregation !== congFilter) return false;
      if (statusFilter !== "TODOS" && m.status !== statusFilter) return false;
      return true;
    });
    return sortMembers(findMembers(base, search), sortKey, sortDir);
  }, [scopedMembers, search, congFilter, statusFilter, sortKey, sortDir]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pagedRows = useMemo(
    () => filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE),
    [filtered, page]
  );

  const handleSave = async () => {
    if (!draft.name.trim()) return;
    const saved = await saveMember({
      ...draft,
      id: draft.id || undefined,
      personCategory: category,
      name: draft.name.trim(),
    });
    if (saved) {
      setEditing(false);
      setSelectedId(saved.id);
      setDraft(saved);
    }
  };

  const handleDelete = async () => {
    if (!draft.id) return;
    if (!window.confirm(`Excluir o cadastro de "${draft.name}"?`)) return;
    const ok = await deleteMember(draft.id);
    if (ok) {
      setCursor((c) => Math.max(0, c - 1));
      clearSelection();
      setSubTab("principais");
    }
  };

  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
      <LegacyRecordToolbar
        editing={editing}
        canEdit={canWrite}
        canDelete={canWrite && Boolean(draft.id)}
        onNew={() => {
          setSubTab("principais");
          setSelectedId(null);
          setDraft(emptyMember(category, congregationOptions[0]));
          setEditing(true);
        }}
        onEdit={() => {
          if (draft.id) setEditing(true);
        }}
        onSave={() => void handleSave()}
        onCancel={() => {
          setEditing(false);
          const current = selectedId
            ? scopedMembers.find((m) => m.id === selectedId)
            : undefined;
          setDraft(current ?? emptyMember(category, congregationOptions[0]));
          if (!current) setSelectedId(null);
        }}
        onFirst={() => goToMember(0)}
        onPrev={() => goToMember(selectedId ? cursor - 1 : 0)}
        onNext={() => goToMember(selectedId ? cursor + 1 : 0)}
        onLast={() => goToMember(scopedMembers.length - 1)}
        onDelete={() => void handleDelete()}
        showPrint={Boolean(draft.id)}
        onPrint={() => void downloadMemberRecord()}
        onSearchTab={() => setSubTab("localizar")}
      />

      {!editing && (
        <form
          className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-border bg-card"
          onSubmit={(e) => {
            e.preventDefault();
            runQuickSearch();
          }}
        >
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="h-4 w-4 text-muted-foreground absolute left-2.5 top-2.5" />
            <Input
              className="pl-8"
              aria-label="Buscar pessoa"
              placeholder="Buscar por matrícula, nome, CPF ou telefone e pressionar Enter"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
            />
          </div>
          <Button type="submit" size="sm" variant="outline">
            Buscar
          </Button>
        </form>
      )}

      {otherCategoryMatch && (
        <div className="mx-3 mt-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs flex flex-wrap items-center gap-2">
          <span>
            A matrícula <strong>#{otherCategoryMatch.matricula}</strong> é de{" "}
            <strong>{otherCategoryMatch.name}</strong>, cadastrado(a) no{" "}
            {isOutro ? "Cadastro de Membros" : "Cadastro de Outros"}.
          </span>
          <Button type="button" size="sm" variant="outline" onClick={openOtherCategoryFicha}>
            Abrir a ficha
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1 px-3 pt-2 border-b border-border bg-muted/40">
        {(
          [
            ["principais", "Dados Principais"],
            ["complementares", "Dados Complementares"],
            ...(!isOutro ? ([["eventos", `Reuniões e Eventos (${draft.meetingsEvents?.length ?? 0})`]] as const) : []),
            ["familiares", `Familiares (${draft.familyLinks?.length ?? 0})`],
            ["historicos", `Históricos (${draft.occurrences?.length ?? 0})`],
            ["localizar", `Localizar (${scopedMembers.length.toLocaleString("pt-BR")})`],
            ["download", "Download da Ficha"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-t-md border border-b-0 ${
              subTab === id
                ? "bg-card text-foreground border-border -mb-px"
                : "text-muted-foreground border-transparent hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="p-4">
        {subTab === "principais" && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <MemberPhoto path={draft.photoPath} name={draft.name || "pessoa"} className="h-24 w-[72px]" />
              <div className="text-xs text-muted-foreground space-y-1">
                <div className="text-sm font-medium text-foreground">
                  {draft.matricula ? `#${draft.matricula} · ` : ""}
                  {draft.name ||
                    (editing
                      ? "Novo cadastro"
                      : "Nenhuma pessoa selecionada — busque por matrícula, nome, CPF ou telefone")}
                </div>
                {draft.statusReason && <div>Situação: {draft.status} — {draft.statusReason}</div>}
                {editing && (
                  <label className="inline-flex items-center gap-2 cursor-pointer text-primary">
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={uploadingPhoto}
                      onChange={(e) => void handlePhotoFile(e.target.files?.[0])}
                    />
                    {uploadingPhoto ? "Enviando foto..." : draft.photoPath ? "Trocar foto" : "Adicionar foto"}
                  </label>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">Matrícula</Label>
                <Input
                  type="number"
                  disabled={isOutro || !editing}
                  value={isOutro ? "" : draft.matricula ?? ""}
                  placeholder={isOutro ? "N/A (Outros)" : "Auto"}
                  onChange={(e) =>
                    setDraft({ ...draft, matricula: e.target.value ? Number(e.target.value) : undefined })
                  }
                />
              </div>
              <div className="md:col-span-5 space-y-1">
                <Label className="text-xs">Nome Completo *</Label>
                <Input
                  disabled={!editing}
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                />
              </div>
              <div className="md:col-span-3 space-y-1">
                <Label className="text-xs">Apelido</Label>
                <Input
                  disabled={!editing}
                  value={draft.nickname || ""}
                  onChange={(e) => setDraft({ ...draft, nickname: e.target.value })}
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">Situação</Label>
                <Select
                  disabled={!editing}
                  value={draft.status || "Ativo"}
                  onValueChange={(v) => setDraft({ ...draft, status: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {store.catalogs.statuses.map((st) => (
                      <SelectItem key={st} value={st}>
                        {st}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="md:col-span-4 space-y-1">
                <Label className="text-xs">Igreja / Congregação *</Label>
                <Select
                  disabled={!editing}
                  value={draft.congregation}
                  onValueChange={(v) => setDraft({ ...draft, congregation: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {congregationOptions.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="md:col-span-3 space-y-1">
                <Label className="text-xs">Cargo Eclesiástico</Label>
                <EditableAuxSelect
                  catalogKey="cargosEclesiasticos"
                  disabled={!editing}
                  value={draft.role}
                  onChange={(v) => setDraft({ ...draft, role: v })}
                />
              </div>
              <div className="md:col-span-3 space-y-1">
                <Label className="text-xs">Tipo de Pessoa</Label>
                <EditableAuxSelect
                  catalogKey="tiposPessoa"
                  disabled={!editing}
                  value={draft.personType || ""}
                  onChange={(v) => setDraft({ ...draft, personType: v })}
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">Sexo</Label>
                <Select
                  disabled={!editing}
                  value={draft.gender || "__none__"}
                  onValueChange={(v) =>
                    setDraft({ ...draft, gender: v === "__none__" ? undefined : (v as "M" | "F"), genderInferred: false })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Não informado</SelectItem>
                    <SelectItem value="M">Masculino</SelectItem>
                    <SelectItem value="F">Feminino</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">Nascimento</Label>
                <Input
                  type="date"
                  disabled={!editing}
                  value={draft.birthDate || ""}
                  onChange={(e) => setDraft({ ...draft, birthDate: e.target.value })}
                />
              </div>
              <div className="md:col-span-3 space-y-1">
                <Label className="text-xs">Telefone / WhatsApp</Label>
                <Input
                  disabled={!editing}
                  value={draft.phone}
                  onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                  placeholder="(22) 99999-0000"
                />
              </div>
              <div className="md:col-span-4 space-y-1">
                <Label className="text-xs">E-mail</Label>
                <Input
                  disabled={!editing}
                  value={draft.email || ""}
                  onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                />
              </div>
              <div className="md:col-span-3 space-y-1">
                <Label className="text-xs">Estado Civil</Label>
                <EditableAuxSelect
                  catalogKey="estadosCivis"
                  disabled={!editing}
                  value={draft.maritalStatus || ""}
                  onChange={(v) => setDraft({ ...draft, maritalStatus: v })}
                />
              </div>
            </div>

            <div className="border-t pt-3 grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">CEP</Label>
                <Input
                  disabled={!editing}
                  value={draft.cep || ""}
                  onChange={(e) => setDraft({ ...draft, cep: e.target.value })}
                />
              </div>
              <div className="md:col-span-6 space-y-1">
                <Label className="text-xs">Endereço</Label>
                <Input
                  disabled={!editing}
                  value={draft.address || ""}
                  onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">Número</Label>
                <Input
                  disabled={!editing}
                  value={draft.addressNumber || ""}
                  onChange={(e) => setDraft({ ...draft, addressNumber: e.target.value })}
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">Complemento</Label>
                <Input
                  disabled={!editing}
                  value={draft.complement || ""}
                  onChange={(e) => setDraft({ ...draft, complement: e.target.value })}
                />
              </div>
              <div className="md:col-span-4 space-y-1">
                <Label className="text-xs">Bairro</Label>
                <EditableAuxSelect
                  catalogKey="bairros"
                  disabled={!editing}
                  value={draft.neighborhood || ""}
                  onChange={(v) => setDraft({ ...draft, neighborhood: v })}
                />
              </div>
              <div className="md:col-span-4 space-y-1">
                <Label className="text-xs">Cidade</Label>
                <EditableAuxSelect
                  catalogKey="cidades"
                  disabled={!editing}
                  value={draft.city || ""}
                  onChange={(v) => setDraft({ ...draft, city: v })}
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">UF</Label>
                <EditableAuxSelect
                  catalogKey="estados"
                  disabled={!editing}
                  value={draft.state || ""}
                  onChange={(v) => setDraft({ ...draft, state: v })}
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">País</Label>
                <EditableAuxSelect
                  catalogKey="paises"
                  disabled={!editing}
                  value={draft.country || "Brasil"}
                  onChange={(v) => setDraft({ ...draft, country: v })}
                />
              </div>
            </div>
          </div>
        )}

        {subTab === "complementares" && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-3 space-y-1">
              <Label className="text-xs">CPF</Label>
              <Input disabled={!editing} value={draft.cpf || ""} onChange={(e) => setDraft({ ...draft, cpf: e.target.value })} />
            </div>
            <div className="md:col-span-3 space-y-1">
              <Label className="text-xs">Identidade (RG)</Label>
              <Input disabled={!editing} value={draft.rg || ""} onChange={(e) => setDraft({ ...draft, rg: e.target.value })} />
            </div>
            <div className="md:col-span-3 space-y-1">
              <Label className="text-xs">Órgão Emissor</Label>
              <Input
                disabled={!editing}
                value={draft.rgIssuer || ""}
                onChange={(e) => setDraft({ ...draft, rgIssuer: e.target.value })}
              />
            </div>
            <div className="md:col-span-3 space-y-1">
              <Label className="text-xs">Matrícula Convencional</Label>
              <Input
                disabled={!editing}
                value={draft.conventionalMatricula || ""}
                onChange={(e) => setDraft({ ...draft, conventionalMatricula: e.target.value })}
              />
            </div>

            <div className="md:col-span-4 space-y-1">
              <Label className="text-xs">Profissão</Label>
              <EditableAuxSelect
                catalogKey="profissoes"
                disabled={!editing}
                value={draft.profession || ""}
                onChange={(v) => setDraft({ ...draft, profession: v })}
              />
            </div>
            <div className="md:col-span-4 space-y-1">
              <Label className="text-xs">Grau de Instrução</Label>
              <EditableAuxSelect
                catalogKey="grausInstrucao"
                disabled={!editing}
                value={draft.educationLevel || ""}
                onChange={(v) => setDraft({ ...draft, educationLevel: v })}
              />
            </div>
            <div className="md:col-span-4 space-y-1">
              <Label className="text-xs">Religião Anterior / Origem</Label>
              <EditableAuxSelect
                catalogKey="religioes"
                disabled={!editing}
                value={draft.religiousOrigin || ""}
                onChange={(v) => setDraft({ ...draft, religiousOrigin: v })}
              />
            </div>

            <div className="md:col-span-3 space-y-1">
              <Label className="text-xs">Data de Batismo</Label>
              <Input
                type="date"
                disabled={!editing}
                value={draft.baptismDate || ""}
                onChange={(e) => setDraft({ ...draft, baptismDate: e.target.value })}
              />
            </div>
            <div className="md:col-span-3 space-y-1">
              <Label className="text-xs">Data de Admissão / Cadastro</Label>
              <Input
                type="date"
                disabled={!editing}
                value={draft.memberSince || ""}
                onChange={(e) => setDraft({ ...draft, memberSince: e.target.value })}
              />
            </div>
            <div className="md:col-span-3 space-y-1">
              <Label className="text-xs">Data de Casamento</Label>
              <Input
                type="date"
                disabled={!editing}
                value={draft.marriageDate || ""}
                onChange={(e) => setDraft({ ...draft, marriageDate: e.target.value })}
              />
            </div>
            <div className="md:col-span-3 space-y-1">
              <Label className="text-xs">Cônjuge</Label>
              <Input
                disabled={!editing}
                value={draft.spouseName || ""}
                onChange={(e) => setDraft({ ...draft, spouseName: e.target.value })}
              />
            </div>

            <div className="md:col-span-4 space-y-1">
              <Label className="text-xs">Nome do Pai</Label>
              <Input
                disabled={!editing}
                value={draft.fatherName || ""}
                onChange={(e) => setDraft({ ...draft, fatherName: e.target.value })}
              />
            </div>
            <div className="md:col-span-4 space-y-1">
              <Label className="text-xs">Nome da Mãe</Label>
              <Input
                disabled={!editing}
                value={draft.motherName || ""}
                onChange={(e) => setDraft({ ...draft, motherName: e.target.value })}
              />
            </div>
            <div className="md:col-span-2 space-y-1">
              <Label className="text-xs">Tipo Sanguíneo</Label>
              <Input
                disabled={!editing}
                value={draft.bloodType || ""}
                onChange={(e) => setDraft({ ...draft, bloodType: e.target.value })}
                placeholder="Ex: O+"
              />
            </div>
            <div className="md:col-span-2 space-y-1">
              <Label className="text-xs">Nacionalidade</Label>
              <EditableAuxSelect
                catalogKey="nacionalidades"
                disabled={!editing}
                value={draft.nationality || "Brasileira"}
                onChange={(v) => setDraft({ ...draft, nationality: v })}
              />
            </div>

            <div className="md:col-span-12 space-y-1">
              <Label className="text-xs">Observações / Histórico Geral</Label>
              <Textarea
                rows={3}
                disabled={!editing}
                value={draft.notes || ""}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              />
            </div>
          </div>
        )}

        {subTab === "eventos" && !isOutro && (
          <div className="space-y-3">
            {editing && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end bg-muted/30 p-3 rounded-md border">
                <div className="md:col-span-2 space-y-1">
                  <Label className="text-xs">Tipo</Label>
                  <Select
                    value={newEvt.kind}
                    onValueChange={(v) => setNewEvt({ ...newEvt, kind: v as "reuniao" | "evento" })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="reuniao">Reunião</SelectItem>
                      <SelectItem value="evento">Evento</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="md:col-span-2 space-y-1">
                  <Label className="text-xs">Data</Label>
                  <Input
                    type="date"
                    value={newEvt.date}
                    onChange={(e) => setNewEvt({ ...newEvt, date: e.target.value })}
                  />
                </div>
                <div className="md:col-span-6 space-y-1">
                  <Label className="text-xs">Descrição da Reunião / Evento</Label>
                  <Input
                    value={newEvt.title}
                    onChange={(e) => setNewEvt({ ...newEvt, title: e.target.value })}
                    placeholder="Ex: Reunião Ministerial / AGO"
                  />
                </div>
                <div className="md:col-span-2">
                  <Button
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      if (!newEvt.title.trim()) return;
                      const rec: MemberMeetingEventRecord = {
                        id: `me-${Date.now()}`,
                        kind: newEvt.kind,
                        date: newEvt.date,
                        title: newEvt.title.trim(),
                        present: newEvt.present,
                        notes: newEvt.notes,
                      };
                      setDraft({ ...draft, meetingsEvents: [rec, ...(draft.meetingsEvents ?? [])] });
                      setNewEvt({ ...newEvt, title: "" });
                    }}
                  >
                    <Plus className="h-4 w-4 mr-1" /> Incluir
                  </Button>
                </div>
              </div>
            )}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Presença</TableHead>
                  {editing && <TableHead className="w-12" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {(draft.meetingsEvents ?? []).map((ev) => (
                  <TableRow key={ev.id}>
                    <TableCell className="text-xs">{formatIsoDateBr(ev.date)}</TableCell>
                    <TableCell className="text-xs capitalize">{ev.kind}</TableCell>
                    <TableCell className="text-xs font-medium">{ev.title}</TableCell>
                    <TableCell className="text-xs">{ev.present ? "Presente" : "Ausente"}</TableCell>
                    {editing && (
                      <TableCell>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-destructive"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              meetingsEvents: (draft.meetingsEvents ?? []).filter((x) => x.id !== ev.id),
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
                {(draft.meetingsEvents ?? []).length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-6">
                      Nenhuma reunião ou evento registrado nesta ficha.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        )}

        {subTab === "familiares" && (
          <div className="space-y-3">
            {editing && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end bg-muted/30 p-3 rounded-md border">
                <div className="md:col-span-5 space-y-1">
                  <Label className="text-xs">Nome do Familiar</Label>
                  <Input
                    value={newFam.name}
                    onChange={(e) => setNewFam({ ...newFam, name: e.target.value })}
                  />
                </div>
                <div className="md:col-span-3 space-y-1">
                  <Label className="text-xs">Parentesco</Label>
                  <Select
                    value={newFam.relationship}
                    onValueChange={(v) => setNewFam({ ...newFam, relationship: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["Cônjuge", "Filho(a)", "Pai", "Mãe", "Irmão(ã)", "Neto(a)", "Outro"].map((p) => (
                        <SelectItem key={p} value={p}>
                          {p}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="md:col-span-2 space-y-1">
                  <Label className="text-xs">Matrícula (opc.)</Label>
                  <Input
                    type="number"
                    value={newFam.relatedMatricula}
                    onChange={(e) => setNewFam({ ...newFam, relatedMatricula: e.target.value })}
                  />
                </div>
                <div className="md:col-span-2">
                  <Button
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      if (!newFam.name.trim()) return;
                      const rec: MemberFamilyLink = {
                        id: `fam-${Date.now()}`,
                        name: newFam.name.trim(),
                        relationship: newFam.relationship,
                        relatedMatricula: newFam.relatedMatricula ? Number(newFam.relatedMatricula) : undefined,
                      };
                      setDraft({ ...draft, familyLinks: [...(draft.familyLinks ?? []), rec] });
                      setNewFam({ name: "", relationship: "Filho(a)", relatedMatricula: "" });
                    }}
                  >
                    <Plus className="h-4 w-4 mr-1" /> Vincular
                  </Button>
                </div>
              </div>
            )}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Parentesco</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Matrícula</TableHead>
                  {editing && <TableHead className="w-12" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {(draft.familyLinks ?? []).map((f) => (
                  <TableRow key={f.id}>
                    <TableCell className="text-xs">{f.relationship}</TableCell>
                    <TableCell className="text-xs font-medium">{f.name}</TableCell>
                    <TableCell className="text-xs font-mono">
                      {f.relatedMatricula ? `#${f.relatedMatricula}` : "-"}
                    </TableCell>
                    {editing && (
                      <TableCell>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-destructive"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              familyLinks: (draft.familyLinks ?? []).filter((x) => x.id !== f.id),
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
                {(draft.familyLinks ?? []).length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-xs text-muted-foreground py-6">
                      Nenhum familiar vinculado.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        )}

        {subTab === "historicos" && (
          <div className="space-y-3">
            {editing && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end bg-muted/30 p-3 rounded-md border">
                <div className="md:col-span-2 space-y-1">
                  <Label className="text-xs">Data</Label>
                  <Input
                    type="date"
                    value={newOcc.date}
                    onChange={(e) => setNewOcc({ ...newOcc, date: e.target.value })}
                  />
                </div>
                <div className="md:col-span-4 space-y-1">
                  <Label className="text-xs">Ocorrência</Label>
                  <EditableAuxSelect
                    catalogKey="ocorrencias"
                    value={newOcc.occurrenceName}
                    onChange={(v) => {
                      const found = store.auxCatalogs.ocorrencias.find((o) => o.name === v);
                      setNewOcc({
                        ...newOcc,
                        occurrenceName: v,
                        occurrenceType: found?.occurrenceType ?? "Normal",
                      });
                    }}
                  />
                </div>
                <div className="md:col-span-4 space-y-1">
                  <Label className="text-xs">Localidade / Observação</Label>
                  <Input
                    value={newOcc.locality}
                    onChange={(e) => setNewOcc({ ...newOcc, locality: e.target.value })}
                    placeholder={draft.congregation}
                  />
                </div>
                <div className="md:col-span-2">
                  <Button
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      const rec: MemberOccurrenceRecord = {
                        id: `occ-${Date.now()}`,
                        date: newOcc.date,
                        occurrenceName: newOcc.occurrenceName,
                        occurrenceType: newOcc.occurrenceType,
                        locality: newOcc.locality || draft.congregation,
                        notes: newOcc.notes,
                      };
                      setDraft({ ...draft, occurrences: [rec, ...(draft.occurrences ?? [])] });
                      setNewOcc({ ...newOcc, locality: "", notes: "" });
                    }}
                  >
                    <Plus className="h-4 w-4 mr-1" /> Registrar
                  </Button>
                </div>
              </div>
            )}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Ocorrência</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Localidade</TableHead>
                  {editing && <TableHead className="w-12" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {(draft.occurrences ?? []).map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="text-xs">{formatIsoDateBr(o.date)}</TableCell>
                    <TableCell className="text-xs font-medium">{o.occurrenceName}</TableCell>
                    <TableCell className="text-xs">
                      <Badge variant="outline">{o.occurrenceType}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">{o.locality || "-"}</TableCell>
                    {editing && (
                      <TableCell>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-destructive"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              occurrences: (draft.occurrences ?? []).filter((x) => x.id !== o.id),
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
                {(draft.occurrences ?? []).length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-6">
                      Nenhuma ocorrência registrada no histórico.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        )}

        {subTab === "download" && (
          <div className="space-y-3">
            {draft.id && draft.name.trim() ? (
              <>
                <div className="flex items-center gap-3">
                  <MemberPhoto path={draft.photoPath} name={draft.name} className="h-24 w-[72px]" />
                  <div className="text-xs text-muted-foreground space-y-1">
                    <div className="text-sm font-medium text-foreground">
                      {draft.matricula ? `#${draft.matricula} · ` : ""}
                      {draft.name}
                    </div>
                    <div>
                      {draft.congregation}
                      {draft.role ? ` • ${draft.role}` : ""} • Situação: {draft.status}
                    </div>
                    <div>
                      A ficha reúne dados principais, dados complementares, familiares,
                      históricos e reuniões/eventos desta pessoa.
                    </div>
                  </div>
                </div>
                <Button type="button" onClick={() => void downloadMemberRecord()}>
                  <Download className="h-4 w-4 mr-2" />
                  Baixar ficha em PDF
                </Button>
                <p className="text-xs text-muted-foreground">
                  Abre a ficha pronta para impressão: na janela que abrir, escolha
                  “Salvar como PDF” para baixar o arquivo, ou imprima direto.
                </p>
              </>
            ) : (
              <div className="text-sm text-muted-foreground space-y-2">
                <p>Nenhuma pessoa selecionada.</p>
                <p>
                  Busque por matrícula, nome, CPF ou telefone na barra acima, ou use a aba
                  Localizar, e abra a ficha de quem você quer baixar.
                </p>
                <Button type="button" variant="outline" onClick={() => setSubTab("localizar")}>
                  <Search className="h-4 w-4 mr-2" />
                  Localizar pessoa
                </Button>
              </div>
            )}
          </div>
        )}

        {subTab === "localizar" && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="h-4 w-4 text-muted-foreground absolute left-2.5 top-2.5" />
                <Input
                  className="pl-8"
                  placeholder="Buscar por matrícula, nome, CPF, telefone ou cargo..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(0);
                  }}
                />
              </div>
              <Select
                value={congFilter}
                onValueChange={(v) => {
                  setCongFilter(v);
                  setPage(0);
                }}
              >
                <SelectTrigger className="w-52">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODAS">Todas Congregações</SelectItem>
                  {congregationOptions.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={statusFilter}
                onValueChange={(v) => {
                  setStatusFilter(v);
                  setPage(0);
                }}
              >
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODOS">Todos Status</SelectItem>
                  {store.catalogs.statuses.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="border rounded-md max-h-[420px] overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {(
                      [
                        ["matricula", "Matrícula", "w-28"],
                        ["name", "Nome", ""],
                        ["role", "Cargo", ""],
                        ["congregation", "Igreja", ""],
                      ] as const
                    ).map(([key, label, width]) => (
                      <TableHead key={key} className={width} aria-sort={sortKey === key ? (sortDir === "asc" ? "ascending" : "descending") : "none"}>
                        <button type="button" className="inline-flex items-center gap-1 hover:text-foreground" onClick={() => toggleSort(key)}>
                          {label}
                          {sortKey !== key ? <ArrowUpDown className="h-3 w-3 opacity-50" /> : sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
                        </button>
                      </TableHead>
                    ))}
                    <TableHead>Telefone</TableHead>
                    <TableHead aria-sort={sortKey === "status" ? (sortDir === "asc" ? "ascending" : "descending") : "none"}>
                      <button type="button" className="inline-flex items-center gap-1 hover:text-foreground" onClick={() => toggleSort("status")}>
                        Situação
                        {sortKey !== "status" ? <ArrowUpDown className="h-3 w-3 opacity-50" /> : sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
                      </button>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedRows.map((m) => (
                    <TableRow
                      key={m.id}
                      className="cursor-pointer hover:bg-muted/60"
                      onClick={() => openMember(m)}
                    >
                      <TableCell className="text-xs font-mono">#{m.matricula ?? "-"}</TableCell>
                      <TableCell className="text-xs font-medium">{m.name}</TableCell>
                      <TableCell className="text-xs">{m.role}</TableCell>
                      <TableCell className="text-xs">{m.congregation}</TableCell>
                      <TableCell className="text-xs">{m.phone || "-"}</TableCell>
                      <TableCell className="text-xs">
                        <Badge variant={m.status === "Ativo" ? "default" : "secondary"}>{m.status}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                  {pagedRows.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-xs text-muted-foreground py-8">
                        Nenhum registro encontrado.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Exibindo {pagedRows.length} de {filtered.length.toLocaleString("pt-BR")} registro(s) — Página {page + 1} de {pageCount}
              </span>
              <div className="flex gap-1.5">
                <Button size="sm" variant="outline" disabled={page <= 0} onClick={() => setPage((p) => p - 1)}>
                  Anterior
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page + 1 >= pageCount}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Próxima
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Agendamento de Ocorrências (Batismos, Consagrações, etc.)
 */
export function OccurrenceSchedulingTab() {
  const { store, congregationOptions, canWrite, scheduleOccurrence, cancelScheduledOccurrence } =
    useChurchSecretariat();
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [occurrenceName, setOccurrenceName] = useState(
    store.auxCatalogs.ocorrencias.find((o) => o.allowScheduling)?.name || "Batismo nas águas"
  );
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [pickerKey, setPickerKey] = useState(0);
  const [locality, setLocality] = useState(congregationOptions[0] || "Igreja Sede");
  const [notes, setNotes] = useState("");

  const handleSchedule = async () => {
    const m = store.members.find((x) => x.id === selectedMemberId);
    if (!m) return;
    const occObj = store.auxCatalogs.ocorrencias.find((o) => o.name === occurrenceName);
    const ok = await scheduleOccurrence({
      date,
      occurrenceCode: occObj?.code,
      occurrenceName,
      occurrenceType: occObj?.occurrenceType ?? "Normal",
      memberId: m.id,
      matricula: m.matricula,
      memberName: m.name,
      memberRole: m.role,
      congregation: m.congregation,
      locality: locality || m.congregation,
      sameChurch: locality === m.congregation,
      notes,
    });
    if (ok) {
      setSelectedMemberId("");
      setPickerKey((k) => k + 1);
      setNotes("");
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-card border border-border rounded-lg p-4 space-y-3">
        <h3 className="text-sm font-semibold">Agendar Ocorrência (Batismo, Consagração, Recepção)</h3>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-2 space-y-1">
            <Label className="text-xs">Data</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="md:col-span-4 space-y-1">
            <Label className="text-xs">Ocorrência</Label>
            <EditableAuxSelect catalogKey="ocorrencias" value={occurrenceName} onChange={setOccurrenceName} />
          </div>
          <div className="md:col-span-6">
            <MemberMatriculaPicker
              key={pickerKey}
              value={selectedMemberId}
              onChange={setSelectedMemberId}
              label="Pessoa * — matrícula (ou nome / CPF para localizar)"
            />
          </div>
          <div className="md:col-span-4 space-y-1">
            <Label className="text-xs">Localidade</Label>
            <Input value={locality} onChange={(e) => setLocality(e.target.value)} />
          </div>
          <div className="md:col-span-6 space-y-1">
            <Label className="text-xs">Observação</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opcional" />
          </div>
          <div className="md:col-span-2">
            <Button size="sm" className="w-full" disabled={!canWrite || !selectedMemberId} onClick={() => void handleSchedule()}>
              <Plus className="h-4 w-4 mr-1" /> Agendar
            </Button>
          </div>
        </div>
      </div>

      <div className="bg-card border border-border rounded-lg p-4">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Ocorrência</TableHead>
              <TableHead>Pessoa</TableHead>
              <TableHead>Igreja</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-24">Ação</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {store.scheduledOccurrences.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="text-xs">{formatIsoDateBr(s.date)}</TableCell>
                <TableCell className="text-xs font-medium">{s.occurrenceName}</TableCell>
                <TableCell className="text-xs">
                  #{s.matricula ?? "-"} {s.memberName}
                </TableCell>
                <TableCell className="text-xs">{s.congregation}</TableCell>
                <TableCell className="text-xs">
                  <Badge variant={s.status === "confirmado" ? "default" : s.status === "pendente" ? "outline" : "secondary"}>
                    {s.status}
                  </Badge>
                </TableCell>
                <TableCell>
                  {s.status === "pendente" && canWrite && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 text-xs text-destructive"
                      onClick={() => {
                        if (window.confirm("Cancelar este agendamento de ocorrência?")) void cancelScheduledOccurrence(s.id);
                      }}
                    >
                      Cancelar
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {store.scheduledOccurrences.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-xs text-muted-foreground py-6">
                  Nenhum agendamento lançado.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

/**
 * Agendamento de Ocorrências - Confirmação (atualiza histórico, situação e promove cargo automaticamente)
 */
export function OccurrenceConfirmationTab() {
  const { store, canWrite, confirmScheduledOccurrence } = useChurchSecretariat();
  const pending = store.scheduledOccurrences.filter((s) => s.status === "pendente");

  return (
    <div className="bg-card border border-border rounded-lg p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Confirmação de Ocorrências Agendadas</h3>
          <p className="text-xs text-muted-foreground">
            Ao confirmar, o sistema grava automaticamente no Histórico da pessoa, ajusta Ativo/Inativo e atualiza o Cargo (ex.: Consagração a Diácono/Presbítero).
          </p>
        </div>
        <Badge variant="outline">{pending.length} pendente(s)</Badge>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Data</TableHead>
            <TableHead>Ocorrência</TableHead>
            <TableHead>Tipo</TableHead>
            <TableHead>Pessoa</TableHead>
            <TableHead>Igreja</TableHead>
            <TableHead className="w-36">Confirmar</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {pending.map((s) => (
            <TableRow key={s.id}>
              <TableCell className="text-xs">{formatIsoDateBr(s.date)}</TableCell>
              <TableCell className="text-xs font-medium">{s.occurrenceName}</TableCell>
              <TableCell className="text-xs">{s.occurrenceType}</TableCell>
              <TableCell className="text-xs">
                #{s.matricula ?? "-"} {s.memberName}
              </TableCell>
              <TableCell className="text-xs">{s.congregation}</TableCell>
              <TableCell>
                <Button
                  size="sm"
                  disabled={!canWrite}
                  onClick={() => void confirmScheduledOccurrence(s.id)}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Confirmar
                </Button>
              </TableCell>
            </TableRow>
          ))}
          {pending.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} className="text-center text-xs text-muted-foreground py-8">
                Nenhuma ocorrência pendente de confirmação.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}

/**
 * Transferência de Pessoas (entre congregações do campo)
 */
export function PersonTransferTab() {
  const { store, congregationOptions, canWrite, createTransfer } = useChurchSecretariat();
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [memberId, setMemberId] = useState("");
  const [pickerKey, setPickerKey] = useState(0);
  const [destination, setDestination] = useState(congregationOptions[1] || congregationOptions[0] || "Igreja Sede");
  const [occurrenceName, setOccurrenceName] = useState("Transferência Interna - Saída");
  const [notes, setNotes] = useState("");

  const handleSubmit = async () => {
    const m = store.members.find((x) => x.id === memberId);
    if (!m || !destination) return;
    const ok = await createTransfer({
      date,
      memberId: m.id,
      matricula: m.matricula,
      memberName: m.name,
      memberRole: m.role,
      originCongregation: m.congregation,
      destinationCongregation: destination,
      occurrenceName,
      notes,
    });
    if (ok) {
      setMemberId("");
      setPickerKey((k) => k + 1);
      setNotes("");
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-card border border-border rounded-lg p-4 space-y-3">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <ArrowRightLeft className="h-4 w-4 text-primary" /> Transferência de Pessoas entre Congregações
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-2 space-y-1">
            <Label className="text-xs">Data</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="md:col-span-7">
            <MemberMatriculaPicker
              key={pickerKey}
              value={memberId}
              onChange={setMemberId}
              label="Pessoa * — matrícula (ou nome / CPF para localizar)"
            />
          </div>
          <div className="md:col-span-3 space-y-1">
            <Label className="text-xs">Igreja de Destino *</Label>
            <Select value={destination} onValueChange={setDestination}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {congregationOptions.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="md:col-span-4 space-y-1">
            <Label className="text-xs">Ocorrência de Saída</Label>
            <EditableAuxSelect catalogKey="ocorrencias" value={occurrenceName} onChange={setOccurrenceName} />
          </div>
          <div className="md:col-span-6 space-y-1">
            <Label className="text-xs">Observação</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="md:col-span-2">
            <Button size="sm" className="w-full" disabled={!canWrite || !memberId} onClick={() => void handleSubmit()}>
              Transferir
            </Button>
          </div>
        </div>
      </div>

      <div className="bg-card border border-border rounded-lg p-4">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Pessoa</TableHead>
              <TableHead>Origem</TableHead>
              <TableHead>Destino</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {store.transfers.map((t) => (
              <TableRow key={t.id}>
                <TableCell className="text-xs">{formatIsoDateBr(t.date)}</TableCell>
                <TableCell className="text-xs font-medium">
                  #{t.matricula ?? "-"} {t.memberName}
                </TableCell>
                <TableCell className="text-xs">{t.originCongregation}</TableCell>
                <TableCell className="text-xs">{t.destinationCongregation}</TableCell>
                <TableCell className="text-xs">
                  <Badge variant={t.status === "recebido" ? "default" : "outline"}>
                    {t.status === "recebido" ? "Recebido" : "Pendente Recebimento"}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
            {store.transfers.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-6">
                  Nenhuma transferência registrada.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

/**
 * Recebimento de Pessoas (Individual e em Lote)
 */
export function PersonReceiveTab({ batchMode = false }: { batchMode?: boolean }) {
  const { store, canWrite, receiveTransfers } = useChurchSecretariat();
  const pending = store.transfers.filter((t) => t.status === "pendente_recebimento");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [receivedDate, setReceivedDate] = useState(new Date().toISOString().slice(0, 10));
  const [receivedOccurrence, setReceivedOccurrence] = useState("Transferência Interna - Entrada");

  const toggle = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <div className="bg-card border border-border rounded-lg p-4 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">
            {batchMode ? "Recebimento de Pessoas em Lote" : "Recebimento de Pessoas"}
          </h3>
          <p className="text-xs text-muted-foreground">
            Confirme a entrada na igreja de destino; a congregação da pessoa e o histórico serão atualizados automaticamente.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Data Recebimento</Label>
            <Input type="date" value={receivedDate} onChange={(e) => setReceivedDate(e.target.value)} className="w-36" />
          </div>
          <div className="space-y-1 w-60">
            <Label className="text-xs">Ocorrência de Entrada</Label>
            <EditableAuxSelect
              catalogKey="ocorrencias"
              value={receivedOccurrence}
              onChange={setReceivedOccurrence}
            />
          </div>
          {batchMode && (
            <Button
              size="sm"
              disabled={!canWrite || selectedIds.length === 0}
              onClick={async () => {
                const ok = await receiveTransfers(selectedIds, receivedDate, receivedOccurrence);
                if (ok) setSelectedIds([]);
              }}
            >
              Confirmar Lote ({selectedIds.length})
            </Button>
          )}
        </div>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            {batchMode && (
              <TableHead className="w-10">
                <Checkbox
                  checked={pending.length > 0 && selectedIds.length === pending.length}
                  onCheckedChange={(v) => setSelectedIds(v ? pending.map((p) => p.id) : [])}
                />
              </TableHead>
            )}
            <TableHead>Data</TableHead>
            <TableHead>Pessoa</TableHead>
            <TableHead>Origem</TableHead>
            <TableHead>Destino</TableHead>
            {!batchMode && <TableHead className="w-32">Ação</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {pending.map((t) => (
            <TableRow key={t.id}>
              {batchMode && (
                <TableCell>
                  <Checkbox checked={selectedIds.includes(t.id)} onCheckedChange={() => toggle(t.id)} />
                </TableCell>
              )}
              <TableCell className="text-xs">{formatIsoDateBr(t.date)}</TableCell>
              <TableCell className="text-xs font-medium">
                #{t.matricula ?? "-"} {t.memberName}
              </TableCell>
              <TableCell className="text-xs">{t.originCongregation}</TableCell>
              <TableCell className="text-xs">{t.destinationCongregation}</TableCell>
              {!batchMode && (
                <TableCell>
                  <Button
                    size="sm"
                    disabled={!canWrite}
                    onClick={() => void receiveTransfers([t.id], receivedDate, receivedOccurrence)}
                  >
                    Receber
                  </Button>
                </TableCell>
              )}
            </TableRow>
          ))}
          {pending.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} className="text-center text-xs text-muted-foreground py-8">
                Nenhuma pessoa aguardando recebimento.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}

/**
 * Cadastro de Pessoas - Manutenção (Unificação de cadastros duplicados)
 */
export function PeopleMaintenanceTab() {
  const { store, canWrite, mergeMembers } = useChurchSecretariat();
  const [qKeep, setQKeep] = useState("");
  const [qRem, setQRem] = useState("");
  const [keepId, setKeepId] = useState("");
  const [removeId, setRemoveId] = useState("");

  const listKeep = useMemo(() => {
    const q = qKeep.trim().toLowerCase();
    return store.members
      .filter((m) => !q || `${m.matricula ?? ""} ${m.name} ${m.cpf ?? ""}`.toLowerCase().includes(q))
      .slice(0, 30);
  }, [store.members, qKeep]);

  const listRem = useMemo(() => {
    const q = qRem.trim().toLowerCase();
    return store.members
      .filter((m) => !q || `${m.matricula ?? ""} ${m.name} ${m.cpf ?? ""}`.toLowerCase().includes(q))
      .slice(0, 30);
  }, [store.members, qRem]);

  return (
    <div className="bg-card border border-border rounded-lg p-4 space-y-4">
      <div>
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <GitMerge className="h-4 w-4 text-primary" /> Manutenção de Cadastro de Pessoas (Mesclar Duplicados)
        </h3>
        <p className="text-xs text-muted-foreground">
          Combina os dados, familiares e históricos de um cadastro duplicado para dentro do cadastro principal, preservando a matrícula principal e excluindo a duplicidade.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2 border rounded-md p-3">
          <Label className="text-xs font-semibold text-emerald-600">1. Cadastro PRINCIPAL (será mantido)</Label>
          <Input placeholder="Filtrar nome ou matrícula..." value={qKeep} onChange={(e) => setQKeep(e.target.value)} />
          <Select value={keepId} onValueChange={setKeepId}>
            <SelectTrigger>
              <SelectValue placeholder="Selecione o principal..." />
            </SelectTrigger>
            <SelectContent>
              {listKeep.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  #{m.matricula ?? "-"} {m.name} ({m.congregation})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2 border rounded-md p-3">
          <Label className="text-xs font-semibold text-destructive">2. Cadastro DUPLICADO (será absorvido e excluído)</Label>
          <Input placeholder="Filtrar nome ou matrícula..." value={qRem} onChange={(e) => setQRem(e.target.value)} />
          <Select value={removeId} onValueChange={setRemoveId}>
            <SelectTrigger>
              <SelectValue placeholder="Selecione o duplicado..." />
            </SelectTrigger>
            <SelectContent>
              {listRem.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  #{m.matricula ?? "-"} {m.name} ({m.congregation})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Button
        disabled={!canWrite || !keepId || !removeId || keepId === removeId}
        onClick={async () => {
          if (!window.confirm("Confirmar unificação definitiva destes dois cadastros?")) return;
          const ok = await mergeMembers(keepId, removeId);
          if (ok) {
            setKeepId("");
            setRemoveId("");
          }
        }}
      >
        <GitMerge className="h-4 w-4 mr-1.5" /> Unificar Cadastros
      </Button>
    </div>
  );
}

/**
 * Importador Determinístico Membros Web (.csv de 7 - Pessoas > XLS - Arquivo + .csv de Igrejas + Preset AD Campos isolado)
 */
type MemberFileReport = {
  fileName: string;
  encoding: string;
  accepted: boolean;
  parsed: ParseMembrosWebMembersResult;
};

export function MembrosWebImporterTab() {
  const { toast } = useToast();
  const {
    clientName,
    canWrite,
    saving,
    store,
    units,
    importMembrosWebMembers,
    importMembrosWebUnits,
    loadAdCamposUnitsPreset,
  } = useChurchSecretariat();

  const [parsedMembers, setParsedMembers] = useState<ParsedMembrosWebRow[]>([]);
  const [parsedFiles, setParsedFiles] = useState<string[]>([]);
  const [memberReports, setMemberReports] = useState<MemberFileReport[]>([]);
  const [defaultStatus, setDefaultStatus] = useState("Não informado");
  const [congregationFilter, setCongregationFilter] = useState("TODAS");
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [autoCreateUnits, setAutoCreateUnits] = useState(true);
  const [binaryWarning, setBinaryWarning] = useState<string | null>(null);
  const [parsedChurches, setParsedChurches] = useState<ParsedChurchesRow[]>([]);
  const [lastResult, setLastResult] = useState<string | null>(null);

  const uniqueCongsInBatch = useMemo(() => {
    const s = new Set<string>();
    parsedMembers.forEach((r) => {
      if (r.congregation) s.add(r.congregation);
    });
    return [...s].sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [parsedMembers]);

  const rowsToCommit = useMemo(
    () =>
      congregationFilter === "TODAS"
        ? parsedMembers
        : parsedMembers.filter((r) => r.congregation === congregationFilter),
    [parsedMembers, congregationFilter]
  );

  const metricCoverage = useMemo(
    () => [
      { label: "Idades e aniversariantes", count: parsedMembers.filter((row) => row.birthDate).length },
      { label: "Sexo", count: parsedMembers.filter((row) => row.gender).length },
      { label: "Profissões", count: parsedMembers.filter((row) => row.profession).length },
      { label: "Estado civil", count: parsedMembers.filter((row) => row.maritalStatus).length },
      { label: "Telefone", count: parsedMembers.filter((row) => row.phone).length },
      { label: "E-mail", count: parsedMembers.filter((row) => row.email).length },
      { label: "Situação no arquivo", count: parsedMembers.filter((row) => row.status).length },
    ],
    [parsedMembers]
  );

  const handleMemberFilesUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBinaryWarning(null);
    setLastResult(null);
    const combined: ParsedMembrosWebRow[] = [...parsedMembers];
    const names: string[] = [...parsedFiles];
    const reports: MemberFileReport[] = [...memberReports];

    for (const file of Array.from(files)) {
      const buf = await file.arrayBuffer();
      const dec = decodeFileBufferSmart(buf);
      if (dec.isBinaryOle2 || dec.isZipXlsx) {
        setBinaryWarning(
          `O arquivo "${file.name}" está em formato Excel binário (.xls/.xlsx). No Membros Web, selecione Formato: "XLS - Arquivo" (que gera o .csv completo separado por ponto-e-vírgula) ou salve a planilha como CSV UTF-8 no Excel.`
        );
        continue;
      }
      const parsed = parseMembrosWebMembersCsv(dec.text);
      const accepted = parsed.blockingProblems.length === 0 && parsed.rows.length > 0;
      reports.push({ fileName: file.name, encoding: dec.encoding, accepted, parsed });
      if (!accepted) {
        toast({
          variant: "destructive",
          title: `Arquivo não carregado: ${file.name}`,
          description: parsed.blockingProblems[0] ?? "Nenhuma linha válida encontrada.",
        });
        continue;
      }
      combined.push(...parsed.rows);
      names.push(`${file.name} (${parsed.rows.length.toLocaleString("pt-BR")} linhas, ${dec.encoding})`);
    }

    setParsedMembers(combined);
    setParsedFiles(names);
    setMemberReports(reports);
  };

  const handleChurchesFileUpload = async (file: File | null) => {
    if (!file) return;
    setBinaryWarning(null);
    const buf = await file.arrayBuffer();
    const dec = decodeFileBufferSmart(buf);
    if (dec.isBinaryOle2 || dec.isZipXlsx) {
      setBinaryWarning(
        `O arquivo "${file.name}" é um Excel legado (.xls BIFF). Converta-o para CSV no Excel ou utilize o botão "Carregar 115 Congregações AD Campos" abaixo (exclusivo para o contrato AD Campos).`
      );
      return;
    }
    const parsed = parseMembrosWebChurchesCsv(dec.text);
    setParsedChurches(parsed.rows);
    toast({ title: `${parsed.rows.length} igreja(s) lidas de ${file.name}` });
  };

  const handleRunMembersImport = async () => {
    if (rowsToCommit.length === 0) return;
    const res = await importMembrosWebMembers(rowsToCommit, {
      overwriteExistingFields: overwriteExisting,
      autoCreateMissingUnits: autoCreateUnits,
      defaultStatus,
    });
    if (res) {
      setLastResult(
        `Importação concluída: ${res.createdCount.toLocaleString("pt-BR")} novos membros, ${res.updatedCount.toLocaleString("pt-BR")} atualizados e ${res.newUnitsCount} congregações criadas.`
      );
      setParsedMembers([]);
      setParsedFiles([]);
      setMemberReports([]);
    }
  };

  const estimatedKb = Math.round((rowsToCommit.length * 360) / 1024);

  return (
    <div className="space-y-4">
      <div className="bg-card border border-border rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-primary" />
              Importador Membros Web — Contrato: {clientName}
            </h3>
            <p className="text-xs text-muted-foreground mt-1">
              Importe diretamente o arquivo <code>.csv</code> gerado em{" "}
              <strong>Secretaria &gt; Relatórios &gt; 7 - Pessoas &gt; Formato: XLS - Arquivo</strong>.
              Você pode subir múltiplos arquivos CSV em sequência — o sistema faz <strong>mesclagem por Matrícula (Id)</strong> sem duplicar pessoas e sem apagar campos já preenchidos.
            </p>
          </div>
          <div className="text-right text-xs text-muted-foreground">
            <div>Base atual: <strong>{store.members.length.toLocaleString("pt-BR")}</strong> pessoas</div>
            <div>Igrejas cadastradas: <strong>{units.length}</strong></div>
          </div>
        </div>

        {binaryWarning && (
          <div className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{binaryWarning}</span>
          </div>
        )}

        {lastResult && (
          <div className="flex items-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{lastResult}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
          {/* Bloco 1: Pessoas CSV */}
          <div className="border rounded-lg p-4 space-y-3 bg-muted/20">
            <div className="font-semibold text-sm flex items-center gap-2">
              <Upload className="h-4 w-4 text-primary" /> 1. Importar Pessoas / Membros (.csv)
            </div>
            <Input
              type="file"
              accept=".csv,.txt"
              multiple
              disabled={!canWrite || saving}
              onChange={(e) => void handleMemberFilesUpload(e.target.files)}
            />
            {memberReports.length > 0 && (
              <div className="space-y-3 text-xs">
                {parsedFiles.length > 0 && (
                  <>
                    <div className="font-medium">Arquivos na fila ({parsedMembers.length.toLocaleString("pt-BR")} linhas):</div>
                    <ul className="list-disc pl-5 text-muted-foreground space-y-0.5">
                      {parsedFiles.map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ul>
                  </>
                )}

                <div className="rounded-md border bg-card p-3 space-y-2">
                  <div className="font-medium">Cobertura das métricas nos arquivos aptos</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {metricCoverage.map((metric) => (
                      <div key={metric.label} className="flex items-center justify-between gap-2 rounded bg-muted/40 px-2 py-1.5">
                        <span>{metric.label}</span>
                        <Badge variant={metric.count > 0 ? "secondary" : "outline"}>
                          {metric.count > 0 ? `${metric.count.toLocaleString("pt-BR")} registros` : "sem dados"}
                        </Badge>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    “Sem dados” significa que a planilha não trouxe esse campo; o sistema não inventa a informação.
                  </p>
                </div>

                {memberReports.map((report, reportIndex) => (
                  <div key={`${report.fileName}-${reportIndex}`} className="rounded-md border bg-card p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong>{report.fileName}</strong>
                      <Badge variant={report.accepted ? "secondary" : "destructive"}>
                        {report.accepted ? "Apto para importar" : "Importação bloqueada"}
                      </Badge>
                    </div>
                    <p className="text-muted-foreground">
                      {report.parsed.rows.length.toLocaleString("pt-BR")} registros lidos • {report.encoding}
                    </p>
                    {report.parsed.blockingProblems.map((problem) => (
                      <p key={problem} className="text-destructive">{problem}</p>
                    ))}
                    {report.parsed.warnings.map((warning) => (
                      <p key={warning} className="text-amber-700 dark:text-amber-300">{warning}</p>
                    ))}
                    <details className="rounded border p-2">
                      <summary className="cursor-pointer font-medium">Conferir o destino de cada coluna</summary>
                      <div className="overflow-x-auto mt-2">
                        <table className="w-full text-left text-[11px]">
                          <thead><tr className="border-b"><th className="py-1 pr-3">Coluna no arquivo</th><th className="py-1 pr-3">Campo no sistema</th><th className="py-1">Preenchidos</th></tr></thead>
                          <tbody>
                            {report.parsed.columnAudits.map((column, columnIndex) => (
                              <tr key={`${column.header}-${columnIndex}`} className="border-b last:border-0">
                                <td className="py-1 pr-3">{column.header}</td>
                                <td className={`py-1 pr-3 ${column.field ? "" : "text-amber-700 dark:text-amber-300"}`}>{column.fieldLabel}</td>
                                <td className="py-1">{column.nonEmptyRows.toLocaleString("pt-BR")}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </details>
                  </div>
                ))}

                {parsedMembers.length > 0 && (
                  <details className="rounded-md border bg-card p-3">
                    <summary className="cursor-pointer font-medium">Ver amostra dos primeiros 5 registros</summary>
                    <div className="overflow-x-auto mt-2">
                      <table className="w-full text-left text-[11px]">
                        <thead><tr className="border-b"><th className="py-1 pr-3">Matrícula</th><th className="py-1 pr-3">Nome</th><th className="py-1 pr-3">Nascimento</th><th className="py-1 pr-3">Igreja</th><th className="py-1 pr-3">Cargo</th><th className="py-1">Situação</th></tr></thead>
                        <tbody>
                          {parsedMembers.slice(0, 5).map((row, index) => (
                            <tr key={`${row.matricula ?? "sem-matricula"}-${index}`} className="border-b last:border-0">
                              <td className="py-1 pr-3">{row.matricula ?? "—"}</td><td className="py-1 pr-3">{row.name}</td><td className="py-1 pr-3">{row.birthDate ? formatIsoDateBr(row.birthDate) : "—"}</td><td className="py-1 pr-3">{row.congregation ?? "—"}</td><td className="py-1 pr-3">{row.role ?? "—"}</td><td className="py-1">{row.status ?? defaultStatus}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Filtrar por Congregação</Label>
                    <Select value={congregationFilter} onValueChange={setCongregationFilter}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="TODAS">
                          Todas ({parsedMembers.length.toLocaleString("pt-BR")})
                        </SelectItem>
                        {uniqueCongsInBatch.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Situação de novos cadastros sem esse dado</Label>
                    <Select value={defaultStatus} onValueChange={setDefaultStatus}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Não informado">Não informado</SelectItem>
                        <SelectItem value="Ativo">Ativo</SelectItem>
                        <SelectItem value="Inativo">Inativo</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-[10px] text-muted-foreground">Não altera quem já está cadastrado.</p>
                  </div>
                  <div className="flex flex-col justify-end gap-1.5">
                    <label className="flex items-center gap-1.5">
                      <Checkbox
                        checked={autoCreateUnits}
                        onCheckedChange={(v) => setAutoCreateUnits(Boolean(v))}
                      />
                      Criar congregações faltantes
                    </label>
                    <label className="flex items-center gap-1.5">
                      <Checkbox
                        checked={overwriteExisting}
                        onCheckedChange={(v) => setOverwriteExisting(Boolean(v))}
                      />
                      Sobrescrever campos já preenchidos
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t">
                  <span className="text-[11px] text-muted-foreground">
                    Pronto para importar <strong>{rowsToCommit.length.toLocaleString("pt-BR")}</strong> registros (~{estimatedKb.toLocaleString("pt-BR")} KB)
                  </span>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setParsedMembers([]);
                        setParsedFiles([]);
                        setMemberReports([]);
                      }}
                    >
                      Limpar Fila
                    </Button>
                    <Button
                      size="sm"
                      disabled={!canWrite || saving || rowsToCommit.length === 0}
                      onClick={() => void handleRunMembersImport()}
                    >
                      {saving ? "Importando..." : "Confirmar Importação"}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bloco 2: Igrejas & Preset isolado AD Campos */}
          <div className="border rounded-lg p-4 space-y-3 bg-muted/20">
            <div className="font-semibold text-sm flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" /> 2. Importar Igrejas / Congregações
            </div>
            <p className="text-xs text-muted-foreground">
              Envie um arquivo <code>.csv</code> com as igrejas deste contrato ou, caso este contrato seja o da <strong>AD Campos (Min. de Madureira)</strong>, carregue as 115 congregações oficiais verificadas sem afetar outros clientes.
            </p>
            <Input
              type="file"
              accept=".csv,.txt,.xls,.xlsx"
              disabled={!canWrite || saving}
              onChange={(e) => void handleChurchesFileUpload(e.target.files?.[0] ?? null)}
            />
            {parsedChurches.length > 0 && (
              <div className="flex items-center justify-between bg-card border rounded p-2 text-xs">
                <span>{parsedChurches.length} igreja(s) pronta(s) para importar</span>
                <Button
                  size="sm"
                  disabled={!canWrite || saving}
                  onClick={async () => {
                    const r = await importMembrosWebUnits(parsedChurches);
                    if (r) {
                      setLastResult(`Igrejas importadas: ${r.createdCount} novas, ${r.updatedCount} atualizadas.`);
                      setParsedChurches([]);
                    }
                  }}
                >
                  Importar Igrejas
                </Button>
              </div>
            )}

            <div className="border-t pt-3 space-y-2">
              <div className="text-xs font-medium">Migração Assistida — Contrato AD Campos</div>
              <Button
                size="sm"
                variant="secondary"
                className="h-auto whitespace-normal text-left py-2"
                disabled={!canWrite || saving}
                onClick={async () => {
                  if (
                    !window.confirm(
                      `Carregar as 115 congregações da AD Campos exclusivamente no contrato "${clientName}"?`
                    )
                  ) {
                    return;
                  }
                  const r = await loadAdCamposUnitsPreset();
                  if (r) {
                    setLastResult(
                      `Congregações AD Campos aplicadas neste contrato: ${r.createdCount} criadas, ${r.updatedCount} atualizadas.`
                    );
                  }
                }}
              >
                <Building2 className="h-4 w-4 mr-1.5" />
                Carregar 115 Congregações AD Campos (Somente este contrato)
              </Button>
            </div>
          </div>
        </div>
      </div>

      {rowsToCommit.length > 0 && (
        <div className="bg-card border border-border rounded-lg p-4 space-y-2">
          <div className="text-xs font-semibold">Prévia dos primeiros 10 registros a importar:</div>
          <div className="overflow-x-auto border rounded-md">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Id/Matrícula</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Igreja</TableHead>
                  <TableHead>Cargo</TableHead>
                  <TableHead>Telefone</TableHead>
                  <TableHead>Nascimento</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rowsToCommit.slice(0, 10).map((r, i) => (
                  <TableRow key={i}>
                    <TableCell className="text-xs font-mono">{r.matricula ?? "Auto"}</TableCell>
                    <TableCell className="text-xs font-medium">{r.name}</TableCell>
                    <TableCell className="text-xs">{r.congregation || "-"}</TableCell>
                    <TableCell className="text-xs">{r.role || "MEMBRO"}</TableCell>
                    <TableCell className="text-xs">{r.phone || "-"}</TableCell>
                    <TableCell className="text-xs">{formatIsoDateBr(r.birthDate)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );
}
