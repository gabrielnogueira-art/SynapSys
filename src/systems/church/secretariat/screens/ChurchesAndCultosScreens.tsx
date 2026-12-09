import { useEffect, useMemo, useState } from "react";
import { ExternalLink, MapPin, Plus, Search, Trash2, X } from "lucide-react";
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
import { ChurchContactItem, ChurchServiceScheduleItem, FullChurchUnit } from "../secretariatTypes";
import { EditableAuxSelect } from "./AuxCadastrosScreens";

const WEEK_DAYS = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];

function emptyUnit(nextCode: string): FullChurchUnit {
  return {
    id: "",
    code: nextCode,
    name: "",
    hierarchy: "CONGREGACAO",
    sectorRegional: "NÃO DECLARADO",
    city: "",
    state: "RJ",
    country: "Brasil",
    status: "Ativa",
    serviceSchedules: [],
    contacts: [],
  };
}

/**
 * Cadastro de Igrejas (6 sub-abas idênticas ao Membros Web):
 * Dados Principais | Dados Complementares | Horário dos Cultos | Contatos | Pessoas da Igreja | Localizar
 */
export function ChurchUnitsTab() {
  const { units, store, canWrite, saveUnit, deleteUnit } = useChurchSecretariat();
  const [cursor, setCursor] = useState(0);
  const [editing, setEditing] = useState(false);
  const [subTab, setSubTab] = useState<
    "principais" | "complementares" | "cultos" | "contatos" | "pessoas" | "localizar"
  >("principais");
  const [draft, setDraft] = useState<FullChurchUnit>(() => units[0] ?? emptyUnit("1"));
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("TODAS");

  // Sub-forms
  const [newSchedule, setNewSchedule] = useState({ dayOfWeek: "Domingo", time: "19:00", description: "Culto da Família" });
  const [newContact, setNewContact] = useState({
    startDate: new Date().toISOString().slice(0, 10),
    personName: "",
    roleFunction: "DIRIGENTE LOCAL",
    status: "Ativo" as "Ativo" | "Inativo",
  });

  useEffect(() => {
    if (!editing) {
      const idx = Math.min(cursor, Math.max(0, units.length - 1));
      setDraft(units[idx] ?? emptyUnit(String(units.length + 1)));
    }
  }, [units, cursor, editing]);

  const churchPeople = useMemo(() => {
    if (!draft.name) return [];
    const target = draft.name.trim().toLowerCase();
    return store.members.filter((m) => m.congregation.trim().toLowerCase() === target);
  }, [store.members, draft.name]);

  const filteredUnits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return units.filter((u) => {
      if (statusFilter !== "TODAS" && u.status !== statusFilter) return false;
      if (!q) return true;
      return `${u.code} ${u.name} ${u.sectorRegional ?? ""} ${u.hierarchy} ${u.city}`.toLowerCase().includes(q);
    });
  }, [units, search, statusFilter]);

  const handleSave = async () => {
    if (!draft.name.trim()) return;
    const saved = await saveUnit({
      ...draft,
      id: draft.id || undefined,
      name: draft.name.trim(),
    });
    if (saved) {
      setEditing(false);
      setDraft(saved);
    }
  };

  const handleDelete = async () => {
    if (!draft.id) return;
    if (!window.confirm(`Remover a igreja "${draft.name}"?`)) return;
    const ok = await deleteUnit(draft.id);
    if (ok) {
      setCursor((c) => Math.max(0, c - 1));
      setEditing(false);
    }
  };

  const addUnitSchedule = () => {
    if (!newSchedule.description.trim()) return;
    const item: ChurchServiceScheduleItem = {
      id: `us-${Date.now()}`,
      dayOfWeek: newSchedule.dayOfWeek,
      time: newSchedule.time,
      description: newSchedule.description.trim(),
      churchName: draft.name,
    };
    setDraft({ ...draft, serviceSchedules: [...(draft.serviceSchedules ?? []), item] });
    setNewSchedule({ ...newSchedule, description: "" });
  };

  const addUnitContact = () => {
    if (!newContact.personName.trim()) return;
    const item: ChurchContactItem = {
      id: `uc-${Date.now()}`,
      startDate: newContact.startDate,
      personName: newContact.personName.trim(),
      roleFunction: newContact.roleFunction,
      status: newContact.status,
    };
    setDraft({ ...draft, contacts: [...(draft.contacts ?? []), item] });
    setNewContact({ ...newContact, personName: "" });
  };

  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
      <LegacyRecordToolbar
        editing={editing}
        canEdit={canWrite}
        canDelete={canWrite && Boolean(draft.id)}
        onNew={() => {
          setSubTab("principais");
          setDraft(emptyUnit(String(units.length + 1)));
          setEditing(true);
        }}
        onEdit={() => setEditing(true)}
        onSave={() => void handleSave()}
        onCancel={() => {
          setEditing(false);
          setDraft(units[cursor] ?? emptyUnit("1"));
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
          setCursor((c) => Math.min(Math.max(0, units.length - 1), c + 1));
        }}
        onLast={() => {
          setEditing(false);
          setCursor(Math.max(0, units.length - 1));
        }}
        onDelete={() => void handleDelete()}
        onSearchTab={() => setSubTab("localizar")}
      />

      <div className="flex flex-wrap items-center gap-1 px-3 pt-2 border-b border-border bg-muted/40">
        {(
          [
            ["principais", "Dados Principais"],
            ["complementares", "Dados Complementares"],
            ["cultos", `Horário dos Cultos (${draft.serviceSchedules?.length ?? 0})`],
            ["contatos", `Contatos (${draft.contacts?.length ?? 0})`],
            ["pessoas", `Pessoas da Igreja (${churchPeople.length})`],
            ["localizar", `Localizar (${units.length})`],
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
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">Código</Label>
                <Input
                  disabled={!editing}
                  value={draft.code}
                  onChange={(e) => setDraft({ ...draft, code: e.target.value })}
                />
              </div>
              <div className="md:col-span-5 space-y-1">
                <Label className="text-xs">Nome da Igreja / Congregação *</Label>
                <Input
                  disabled={!editing}
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  placeholder="Ex: IGREJA/SEDE ou Congregação..."
                />
              </div>
              <div className="md:col-span-3 space-y-1">
                <Label className="text-xs">Hierarquia</Label>
                <EditableAuxSelect
                  catalogKey="hierarquias"
                  disabled={!editing}
                  value={draft.hierarchy}
                  onChange={(v) => setDraft({ ...draft, hierarchy: v })}
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">Situação</Label>
                <Select
                  disabled={!editing}
                  value={draft.status}
                  onValueChange={(v) => setDraft({ ...draft, status: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Ativa">Ativa</SelectItem>
                    <SelectItem value="Inativa">Inativa</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="md:col-span-4 space-y-1">
                <Label className="text-xs">Setor / Regional</Label>
                <EditableAuxSelect
                  catalogKey="setoresRegionais"
                  disabled={!editing}
                  value={draft.sectorRegional || ""}
                  onChange={(v) => setDraft({ ...draft, sectorRegional: v })}
                />
              </div>
              <div className="md:col-span-4 space-y-1">
                <Label className="text-xs">Sede / Campo Vinculado</Label>
                <Input
                  disabled={!editing}
                  value={draft.headquartersName || ""}
                  onChange={(e) => setDraft({ ...draft, headquartersName: e.target.value })}
                  placeholder="Igreja Sede"
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">Data Fundação</Label>
                <Input
                  type="date"
                  disabled={!editing}
                  value={draft.foundationDate || ""}
                  onChange={(e) => setDraft({ ...draft, foundationDate: e.target.value })}
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">CNPJ</Label>
                <Input
                  disabled={!editing}
                  value={draft.cnpj || ""}
                  onChange={(e) => setDraft({ ...draft, cnpj: e.target.value })}
                  placeholder="00.000.000/0001-00"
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
                  placeholder="28000-000"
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

              <div className="md:col-span-3 space-y-1">
                <Label className="text-xs">Bairro</Label>
                <EditableAuxSelect
                  catalogKey="bairros"
                  disabled={!editing}
                  value={draft.neighborhood || ""}
                  onChange={(v) => setDraft({ ...draft, neighborhood: v })}
                />
              </div>
              <div className="md:col-span-3 space-y-1">
                <Label className="text-xs">Cidade</Label>
                <EditableAuxSelect
                  catalogKey="cidades"
                  disabled={!editing}
                  value={draft.city || ""}
                  onChange={(v) => setDraft({ ...draft, city: v })}
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">Estado</Label>
                <EditableAuxSelect
                  catalogKey="estados"
                  disabled={!editing}
                  value={draft.state || ""}
                  onChange={(v) => setDraft({ ...draft, state: v })}
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">Latitude</Label>
                <Input
                  disabled={!editing}
                  value={draft.latitude || ""}
                  onChange={(e) => setDraft({ ...draft, latitude: e.target.value })}
                  placeholder="-21.7545"
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">Longitude</Label>
                <Input
                  disabled={!editing}
                  value={draft.longitude || ""}
                  onChange={(e) => setDraft({ ...draft, longitude: e.target.value })}
                  placeholder="-41.3244"
                />
              </div>
            </div>

            <div className="border-t pt-3 grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">Tipo Tel. 1</Label>
                <EditableAuxSelect
                  catalogKey="tiposTelefone"
                  disabled={!editing}
                  value={draft.phone1Type || "Igreja"}
                  onChange={(v) => setDraft({ ...draft, phone1Type: v })}
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">Telefone 1</Label>
                <Input
                  disabled={!editing}
                  value={draft.phone1Number || ""}
                  onChange={(e) => setDraft({ ...draft, phone1Number: e.target.value })}
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">Tipo Tel. 2</Label>
                <EditableAuxSelect
                  catalogKey="tiposTelefone"
                  disabled={!editing}
                  value={draft.phone2Type || "Pastor"}
                  onChange={(v) => setDraft({ ...draft, phone2Type: v })}
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">Telefone 2</Label>
                <Input
                  disabled={!editing}
                  value={draft.phone2Number || ""}
                  onChange={(e) => setDraft({ ...draft, phone2Number: e.target.value })}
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
            </div>
          </div>
        )}

        {subTab === "complementares" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Situação do Imóvel</Label>
              <Select
                disabled={!editing}
                value={draft.propertyStatus || "Próprio"}
                onValueChange={(v) => setDraft({ ...draft, propertyStatus: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Próprio">Próprio</SelectItem>
                  <SelectItem value="Alugado">Alugado</SelectItem>
                  <SelectItem value="Cedido">Cedido / Comodato</SelectItem>
                  <SelectItem value="Em Construção">Em Construção</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Website / Rede Social</Label>
              <Input
                disabled={!editing}
                value={draft.website || ""}
                onChange={(e) => setDraft({ ...draft, website: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Data de Encerramento (se inativa)</Label>
              <Input
                type="date"
                disabled={!editing}
                value={draft.closingDate || ""}
                onChange={(e) => setDraft({ ...draft, closingDate: e.target.value })}
              />
            </div>
            <div className="md:col-span-3 space-y-1">
              <Label className="text-xs">Observações Administrativas</Label>
              <Textarea
                rows={4}
                disabled={!editing}
                value={draft.notes || ""}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              />
            </div>
          </div>
        )}

        {subTab === "cultos" && (
          <div className="space-y-3">
            {editing && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end bg-muted/30 p-3 rounded-md border">
                <div className="md:col-span-3 space-y-1">
                  <Label className="text-xs">Dia da Semana</Label>
                  <Select
                    value={newSchedule.dayOfWeek}
                    onValueChange={(v) => setNewSchedule({ ...newSchedule, dayOfWeek: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {WEEK_DAYS.map((d) => (
                        <SelectItem key={d} value={d}>
                          {d}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="md:col-span-2 space-y-1">
                  <Label className="text-xs">Horário</Label>
                  <Input
                    type="time"
                    value={newSchedule.time}
                    onChange={(e) => setNewSchedule({ ...newSchedule, time: e.target.value })}
                  />
                </div>
                <div className="md:col-span-5 space-y-1">
                  <Label className="text-xs">Descrição do Culto</Label>
                  <Input
                    value={newSchedule.description}
                    onChange={(e) => setNewSchedule({ ...newSchedule, description: e.target.value })}
                    placeholder="Ex: Culto de Doutrina"
                  />
                </div>
                <div className="md:col-span-2">
                  <Button size="sm" className="w-full" onClick={addUnitSchedule}>
                    <Plus className="h-4 w-4 mr-1" /> Adicionar
                  </Button>
                </div>
              </div>
            )}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dia</TableHead>
                  <TableHead>Horário</TableHead>
                  <TableHead>Descrição</TableHead>
                  {editing && <TableHead className="w-16" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {(draft.serviceSchedules ?? []).map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="text-xs font-medium">{s.dayOfWeek}</TableCell>
                    <TableCell className="text-xs font-mono">{s.time}</TableCell>
                    <TableCell className="text-xs">{s.description}</TableCell>
                    {editing && (
                      <TableCell>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-destructive"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              serviceSchedules: (draft.serviceSchedules ?? []).filter((x) => x.id !== s.id),
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
                {(draft.serviceSchedules ?? []).length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-xs text-muted-foreground py-6">
                      Nenhum horário cadastrado nesta igreja. Clique em Editar para incluir.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        )}

        {subTab === "contatos" && (
          <div className="space-y-3">
            {editing && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end bg-muted/30 p-3 rounded-md border">
                <div className="md:col-span-2 space-y-1">
                  <Label className="text-xs">Data Início</Label>
                  <Input
                    type="date"
                    value={newContact.startDate}
                    onChange={(e) => setNewContact({ ...newContact, startDate: e.target.value })}
                  />
                </div>
                <div className="md:col-span-4 space-y-1">
                  <Label className="text-xs">Pessoa / Dirigente</Label>
                  <Input
                    value={newContact.personName}
                    onChange={(e) => setNewContact({ ...newContact, personName: e.target.value })}
                    placeholder="Nome do responsável"
                  />
                </div>
                <div className="md:col-span-4 space-y-1">
                  <Label className="text-xs">Função</Label>
                  <EditableAuxSelect
                    catalogKey="funcoesAdministrativas"
                    value={newContact.roleFunction}
                    onChange={(v) => setNewContact({ ...newContact, roleFunction: v })}
                  />
                </div>
                <div className="md:col-span-2">
                  <Button size="sm" className="w-full" onClick={addUnitContact}>
                    <Plus className="h-4 w-4 mr-1" /> Incluir
                  </Button>
                </div>
              </div>
            )}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Início</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Função</TableHead>
                  <TableHead>Status</TableHead>
                  {editing && <TableHead className="w-16" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {(draft.contacts ?? []).map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="text-xs">{c.startDate}</TableCell>
                    <TableCell className="text-xs font-medium">{c.personName}</TableCell>
                    <TableCell className="text-xs">{c.roleFunction}</TableCell>
                    <TableCell className="text-xs">
                      <Badge variant={c.status === "Ativo" ? "default" : "secondary"}>{c.status}</Badge>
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
                              contacts: (draft.contacts ?? []).filter((x) => x.id !== c.id),
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
                {(draft.contacts ?? []).length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-6">
                      Nenhum dirigente/contato registrado.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        )}

        {subTab === "pessoas" && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              Total vinculado a <strong>{draft.name || "esta igreja"}</strong>: {churchPeople.length} pessoa(s)
              (exibindo até 100 primeiras).
            </p>
            <div className="max-h-80 overflow-y-auto border rounded-md">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-24">Matrícula</TableHead>
                    <TableHead>Nome</TableHead>
                    <TableHead>Cargo</TableHead>
                    <TableHead>Telefone</TableHead>
                    <TableHead>Situação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {churchPeople.slice(0, 100).map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="text-xs font-mono">#{m.matricula ?? "-"}</TableCell>
                      <TableCell className="text-xs font-medium">{m.name}</TableCell>
                      <TableCell className="text-xs">{m.role}</TableCell>
                      <TableCell className="text-xs">{m.phone || "-"}</TableCell>
                      <TableCell className="text-xs">
                        <Badge variant={m.status === "Ativo" ? "default" : "secondary"}>{m.status}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                  {churchPeople.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-6">
                        Nenhum membro vinculado a esta congregação.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {subTab === "localizar" && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="h-4 w-4 text-muted-foreground absolute left-2.5 top-2.5" />
                <Input
                  className="pl-8"
                  placeholder="Filtrar por código, nome, setor ou cidade..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODAS">Todas ({units.length})</SelectItem>
                  <SelectItem value="Ativa">Ativas</SelectItem>
                  <SelectItem value="Inativa">Inativas</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="max-h-96 overflow-y-auto border rounded-md">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Código</TableHead>
                    <TableHead>Igreja / Congregação</TableHead>
                    <TableHead>Setor / Regional</TableHead>
                    <TableHead>Hierarquia</TableHead>
                    <TableHead>Situação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUnits.map((u) => {
                    const realIdx = units.findIndex((x) => x.id === u.id);
                    return (
                      <TableRow
                        key={u.id}
                        className="cursor-pointer hover:bg-muted/60"
                        onClick={() => {
                          setCursor(realIdx >= 0 ? realIdx : 0);
                          setDraft(u);
                          setEditing(false);
                          setSubTab("principais");
                        }}
                      >
                        <TableCell className="font-mono text-xs">{u.code}</TableCell>
                        <TableCell className="text-xs font-medium">{u.name}</TableCell>
                        <TableCell className="text-xs">{u.sectorRegional || "NÃO DECLARADO"}</TableCell>
                        <TableCell className="text-xs">{u.hierarchy}</TableCell>
                        <TableCell className="text-xs">
                          <Badge variant={u.status === "Ativa" ? "default" : "secondary"}>{u.status}</Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {filteredUnits.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-8">
                        Nenhuma igreja encontrada.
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
}

/**
 * Cadastro de Cultos (Janela/Aba)
 */
export function CultosScreen({ asModal = false, onClose }: { asModal?: boolean; onClose?: () => void }) {
  const { store, congregationOptions, canWrite, saveCulto, deleteCulto } = useChurchSecretariat();
  const [dayOfWeek, setDayOfWeek] = useState("Domingo");
  const [time, setTime] = useState("19:00");
  const [churchName, setChurchName] = useState(congregationOptions[0] || "Igreja Sede");
  const [description, setDescription] = useState("");
  const [notifyApp, setNotifyApp] = useState(true);

  const handleAdd = async () => {
    if (!description.trim()) return;
    const ok = await saveCulto({ dayOfWeek, time, churchName, description: description.trim(), notifyApp });
    if (ok) setDescription("");
  };

  const inner = (
    <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
      <div className="flex items-center justify-between px-4 py-2.5 bg-[#1e2d3d] text-white">
        <span className="font-semibold text-sm">Cadastro de Cultos</span>
        {onClose && (
          <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-200" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
      <div className="p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-3 space-y-1">
            <Label className="text-xs">Igreja / Congregação</Label>
            <Select value={churchName} onValueChange={setChurchName}>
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
          <div className="md:col-span-2 space-y-1">
            <Label className="text-xs">Dia da Semana</Label>
            <Select value={dayOfWeek} onValueChange={setDayOfWeek}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WEEK_DAYS.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="md:col-span-2 space-y-1">
            <Label className="text-xs">Horário</Label>
            <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
          <div className="md:col-span-3 space-y-1">
            <Label className="text-xs">Descrição do Culto *</Label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: Culto de Ensino / Santa Ceia"
            />
          </div>
          <div className="md:col-span-2">
            <Button size="sm" className="w-full" disabled={!canWrite} onClick={() => void handleAdd()}>
              <Plus className="h-4 w-4 mr-1" /> Salvar
            </Button>
          </div>
          <div className="md:col-span-12 flex items-center gap-2">
            <Checkbox id="notify-app" checked={notifyApp} onCheckedChange={(v) => setNotifyApp(Boolean(v))} />
            <Label htmlFor="notify-app" className="text-xs">
              Exibir no Portal do Membro / App da Igreja
            </Label>
          </div>
        </div>

        <div className="border rounded-md max-h-80 overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Igreja</TableHead>
                <TableHead>Dia</TableHead>
                <TableHead>Horário</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead className="w-16" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {store.cultos.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="text-xs font-medium">{c.churchName}</TableCell>
                  <TableCell className="text-xs">{c.dayOfWeek}</TableCell>
                  <TableCell className="text-xs font-mono">{c.time}</TableCell>
                  <TableCell className="text-xs">{c.description}</TableCell>
                  <TableCell>
                    {canWrite && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-destructive"
                        onClick={() => {
                          if (window.confirm("Excluir este culto? Esta ação não pode ser desfeita.")) void deleteCulto(c.id);
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {store.cultos.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-6">
                    Nenhum culto geral cadastrado.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );

  if (asModal) {
    return (
      <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
        <div className="w-full max-w-4xl">{inner}</div>
      </div>
    );
  }
  return inner;
}

/**
 * Igrejas no Mapa — visualização geográfica por igreja com OpenStreetMap + Google Maps
 */
export function ChurchesMapTab() {
  const { units } = useChurchSecretariat();
  const [selectedId, setSelectedId] = useState(units[0]?.id || "");
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return units.filter((u) => !t || `${u.code} ${u.name} ${u.city}`.toLowerCase().includes(t));
  }, [units, q]);

  const selected = units.find((u) => u.id === selectedId) ?? filtered[0] ?? null;
  const lat = Number(selected?.latitude) || -21.7545;
  const lon = Number(selected?.longitude) || -41.3244;
  const delta = 0.015;
  const osmUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${lon - delta}%2C${lat - delta}%2C${lon + delta}%2C${lat + delta}&layer=mapnik&marker=${lat}%2C${lon}`;
  const gmapsQuery = encodeURIComponent(
    selected
      ? `${selected.name} ${selected.address || ""} ${selected.city || ""} ${selected.state || ""}`.trim()
      : "Campos dos Goytacazes RJ"
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-4 bg-card border border-border rounded-lg p-3 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <MapPin className="h-4 w-4 text-primary" /> Igrejas no Mapa ({filtered.length})
        </div>
        <Input
          placeholder="Buscar igreja ou cidade..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="max-h-[460px] overflow-y-auto space-y-1">
          {filtered.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => setSelectedId(u.id)}
              className={`w-full text-left px-3 py-2 rounded-md border text-xs transition-colors ${
                selected?.id === u.id
                  ? "bg-primary/10 border-primary text-foreground"
                  : "bg-background border-border hover:bg-muted/50"
              }`}
            >
              <div className="font-medium truncate">{u.name}</div>
              <div className="text-[11px] text-muted-foreground flex justify-between">
                <span>
                  {u.code} • {u.city}
                </span>
                <span>{u.latitude && u.longitude ? "GPS OK" : "Sem GPS"}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="lg:col-span-8 bg-card border border-border rounded-lg p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold">{selected?.name || "Selecione uma igreja"}</h3>
            <p className="text-xs text-muted-foreground">
              {selected
                ? `${selected.address || "Endereço não informado"} • ${selected.neighborhood || ""} ${selected.city || ""}`
                : "Cadastre latitude e longitude em Cadastro de Igrejas para pin exato."}
            </p>
          </div>
          <Button size="sm" variant="outline" asChild>
            <a href={`https://www.google.com/maps/search/?api=1&query=${gmapsQuery}`} target="_blank" rel="noreferrer">
              <ExternalLink className="h-3.5 w-3.5 mr-1.5" /> Abrir no Google Maps
            </a>
          </Button>
        </div>
        <div className="w-full h-[460px] rounded-md overflow-hidden border">
          <iframe title="Mapa de Igrejas" src={osmUrl} className="w-full h-full border-0" />
        </div>
      </div>
    </div>
  );
}
