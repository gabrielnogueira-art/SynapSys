import { useMemo, useState } from "react";
import { FileText, Plus, Printer, RotateCcw, Trash2 } from "lucide-react";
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
import { useChurchSecretariat } from "../useChurchSecretariatStore";
import { buildPrintableSecretariatDocumentHtml, formatIsoDateBr } from "../secretariatEngine";
import { FullSecretariatMember, IssuedDocumentRecord, PastoralCareAppointment, PrayerRequestItem } from "../secretariatTypes";
import { EditableAuxSelect } from "./AuxCadastrosScreens";
import { findMemberByMatricula, findMembers } from "../memberSearch";
import { MemberPhoto, resolveMemberPhotoUrl } from "../MemberPhoto";

export type SecretariatDocumentKind =
  | "credencial"
  | "credencial_digital"
  | "cartas"
  | "certificado_batismo"
  | "apresentacao_crianca"
  | "solicitacao_credencial";

function openHtml(html: string) {
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(html);
  w.document.close();
}

function MemberPicker({
  value,
  onChange,
  label = "Pessoa *",
}: {
  value: string;
  onChange: (id: string) => void;
  label?: string;
}) {
  const { store } = useChurchSecretariat();
  const [q, setQ] = useState("");
  const selected = store.members.find((m) => m.id === value);
  const options = useMemo(
    () => (q.trim() ? findMembers(store.members, q).slice(0, 30) : []),
    [store.members, q]
  );

  // Matrícula é única: digitou a matrícula exata, a pessoa já está
  // identificada — nada de confirmar o nome numa segunda etapa.
  const handleQuery = (next: string) => {
    setQ(next);
    const exact = findMemberByMatricula(store.members, next);
    if (exact) onChange(exact.id);
    else if (value) onChange("");
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label className="text-xs">Matrícula (ou nome / CPF para localizar)</Label>
          <Input
            value={q}
            onChange={(e) => handleQuery(e.target.value)}
            placeholder="Digite a matrícula..."
          />
        </div>
        {!selected && (
          <div className="space-y-1">
            <Label className="text-xs">{label}</Label>
            <Select value={value} onValueChange={onChange}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione..." />
              </SelectTrigger>
              <SelectContent>
                {options.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    #{m.matricula ?? "-"} {m.name} ({m.congregation})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
      {selected && (
        <div className="flex items-center gap-3 border border-border rounded-md p-2">
          <MemberPhoto path={selected.photoPath} name={selected.name} className="h-14 w-11" />
          <div className="text-xs min-w-0">
            <div className="text-sm font-medium truncate">
              {selected.matricula ? `#${selected.matricula} · ` : ""}
              {selected.name}
            </div>
            <div className="text-muted-foreground">
              {selected.congregation}
              {selected.role ? ` • ${selected.role}` : ""} • {selected.status}
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="ml-auto"
            onClick={() => {
              setQ("");
              onChange("");
            }}
          >
            Trocar pessoa
          </Button>
        </div>
      )}
    </div>
  );
}

const KIND_TITLES: Record<SecretariatDocumentKind, string> = {
  credencial: "Credenciais",
  credencial_digital: "Credencial Digital",
  cartas: "Emissão de Cartas",
  certificado_batismo: "Certificado de Batismo",
  apresentacao_crianca: "Apresentação de Crianças",
  solicitacao_credencial: "Solicitar Credencial",
};

/**
 * Emissão de Documentos — 6 telas do Membros Web numa só implementação parametrizada.
 * Zero File Storage: apenas metadados do documento emitido são gravados; o HTML/PDF é gerado sob demanda.
 */
export function DocumentIssuanceTab({ kind }: { kind: SecretariatDocumentKind }) {
  const { store, clientName, congregationOptions, canWrite, recordIssuedDocument, operatorInfo } =
    useChurchSecretariat();
  const [memberId, setMemberId] = useState("");
  const [letterKind, setLetterKind] = useState<"carta_mudanca" | "carta_recomendacao" | "carta_transferencia">(
    "carta_recomendacao"
  );
  const [destinationChurch, setDestinationChurch] = useState("");
  const [validDays, setValidDays] = useState("30");
  const [includeFamily, setIncludeFamily] = useState(false);
  const [selectedFamily, setSelectedFamily] = useState<string[]>([]);
  const [pastorName, setPastorName] = useState("");
  const [secretaryName, setSecretaryName] = useState(operatorInfo.name);
  const [validUntil, setValidUntil] = useState(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 2);
    return d.toISOString().slice(0, 10);
  });
  const [notes, setNotes] = useState("");
  // Apresentação de crianças
  const [childMode, setChildMode] = useState<"com" | "sem">("sem");
  const [childName, setChildName] = useState("");
  const [childBirth, setChildBirth] = useState("");
  const [fatherName, setFatherName] = useState("");
  const [motherName, setMotherName] = useState("");
  const [childCongregation, setChildCongregation] = useState(congregationOptions[0] || "Igreja Sede");

  const [formKey, setFormKey] = useState(0);
  const member: FullSecretariatMember | undefined = store.members.find((m) => m.id === memberId);

  /** Começar do zero: limpa a emissão atual sem recarregar a página. */
  const resetForm = () => {
    setMemberId("");
    setDestinationChurch("");
    setValidDays("30");
    setIncludeFamily(false);
    setSelectedFamily([]);
    setPastorName("");
    setNotes("");
    setChildName("");
    setChildBirth("");
    setFatherName("");
    setMotherName("");
    setFormKey((k) => k + 1);
  };

  const docKindValue: IssuedDocumentRecord["kind"] =
    kind === "cartas" ? letterKind : (kind as IssuedDocumentRecord["kind"]);

  const history = store.issuedDocuments.filter((d) =>
    kind === "cartas" ? d.kind.startsWith("carta_") : d.kind === docKindValue
  );

  const canIssue =
    kind === "apresentacao_crianca"
      ? childMode === "sem"
        ? Boolean(childName.trim())
        : Boolean(member)
      : Boolean(member);

  const handleIssue = async () => {
    const isChildNoRecord = kind === "apresentacao_crianca" && childMode === "sem";
    const created = await recordIssuedDocument({
      kind: docKindValue,
      memberId: isChildNoRecord ? undefined : member?.id,
      matricula: isChildNoRecord ? undefined : member?.matricula,
      memberName: isChildNoRecord ? childName.trim() : member?.name || "",
      congregation: isChildNoRecord ? childCongregation : member?.congregation || "",
      pastorName: pastorName || undefined,
      secretaryName: secretaryName || undefined,
      validUntil: kind === "credencial" || kind === "credencial_digital" ? validUntil : undefined,
      includedFamilyNames: kind === "cartas" && includeFamily ? selectedFamily : undefined,
      notes: [notes, destinationChurch ? `Destino: ${destinationChurch}` : ""].filter(Boolean).join(" | ") || undefined,
      status: kind === "solicitacao_credencial" ? "pendente" : "emitido",
    });
    if (!created || kind === "solicitacao_credencial") return;
    const photoUrl =
      (kind === "credencial" || kind === "credencial_digital") && member?.photoPath
        ? await resolveMemberPhotoUrl(member.photoPath).catch(() => null)
        : null;
    openHtml(
      buildPrintableSecretariatDocumentHtml({
        churchName: clientName,
        doc: created,
        member,
        photoUrl,
        childName: kind === "apresentacao_crianca" ? (childMode === "sem" ? childName : member?.name) : undefined,
        childBirthDate: kind === "apresentacao_crianca" ? (childMode === "sem" ? childBirth : member?.birthDate) : undefined,
        fatherName: kind === "apresentacao_crianca" ? (childMode === "sem" ? fatherName : member?.fatherName) : undefined,
        motherName: kind === "apresentacao_crianca" ? (childMode === "sem" ? motherName : member?.motherName) : undefined,
        destinationChurch,
        validDays: Number(validDays) || 30,
      })
    );
  };

  const reprint = async (doc: IssuedDocumentRecord) => {
    const m = store.members.find((x) => x.id === doc.memberId);
    const photoUrl =
      (doc.kind === "credencial" || doc.kind === "credencial_digital") && m?.photoPath
        ? await resolveMemberPhotoUrl(m.photoPath).catch(() => null)
        : null;
    openHtml(buildPrintableSecretariatDocumentHtml({ churchName: clientName, doc, member: m, photoUrl }));
  };

  return (
    <div className="space-y-4">
      <div className="bg-card border border-border rounded-lg p-4 space-y-3">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary" /> {KIND_TITLES[kind]}
        </h3>

        {kind === "apresentacao_crianca" && (
          <div className="flex gap-1">
            <Button size="sm" variant={childMode === "com" ? "default" : "outline"} onClick={() => setChildMode("com")}>
              Criança com cadastro
            </Button>
            <Button size="sm" variant={childMode === "sem" ? "default" : "outline"} onClick={() => setChildMode("sem")}>
              Criança sem cadastro
            </Button>
          </div>
        )}

        {!(kind === "apresentacao_crianca" && childMode === "sem") && (
          <MemberPicker key={formKey} value={memberId} onChange={setMemberId} />
        )}

        {kind === "apresentacao_crianca" && childMode === "sem" && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
            <div className="md:col-span-5 space-y-1">
              <Label className="text-xs">Nome da Criança *</Label>
              <Input value={childName} onChange={(e) => setChildName(e.target.value)} />
            </div>
            <div className="md:col-span-2 space-y-1">
              <Label className="text-xs">Nascimento</Label>
              <Input type="date" value={childBirth} onChange={(e) => setChildBirth(e.target.value)} />
            </div>
            <div className="md:col-span-5 space-y-1">
              <Label className="text-xs">Congregação</Label>
              <Select value={childCongregation} onValueChange={setChildCongregation}>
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
            <div className="md:col-span-6 space-y-1">
              <Label className="text-xs">Nome do Pai</Label>
              <Input value={fatherName} onChange={(e) => setFatherName(e.target.value)} />
            </div>
            <div className="md:col-span-6 space-y-1">
              <Label className="text-xs">Nome da Mãe</Label>
              <Input value={motherName} onChange={(e) => setMotherName(e.target.value)} />
            </div>
          </div>
        )}

        {kind === "cartas" && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
            <div className="md:col-span-3 space-y-1">
              <Label className="text-xs">Tipo de Carta</Label>
              <Select value={letterKind} onValueChange={(v) => setLetterKind(v as typeof letterKind)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="carta_mudanca">Mudança</SelectItem>
                  <SelectItem value="carta_recomendacao">Recomendação</SelectItem>
                  <SelectItem value="carta_transferencia">Transferência</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="md:col-span-6 space-y-1">
              <Label className="text-xs">Igreja de Destino</Label>
              <Input value={destinationChurch} onChange={(e) => setDestinationChurch(e.target.value)} />
            </div>
            <div className="md:col-span-3 space-y-1">
              <Label className="text-xs">Validade (dias)</Label>
              <Input type="number" min={1} value={validDays} onChange={(e) => setValidDays(e.target.value)} />
            </div>
            <div className="md:col-span-12 space-y-2">
              <label className="flex items-center gap-2 text-xs">
                <Checkbox checked={includeFamily} onCheckedChange={(v) => setIncludeFamily(Boolean(v))} />
                Incluir Familiares
              </label>
              {includeFamily && member && (
                <div className="flex flex-wrap gap-3 text-xs border rounded-md p-2">
                  {[
                    ...(member.spouseName ? [member.spouseName] : []),
                    ...(member.familyLinks ?? []).map((f) => f.name),
                  ].map((n) => (
                    <label key={n} className="flex items-center gap-1.5">
                      <Checkbox
                        checked={selectedFamily.includes(n)}
                        onCheckedChange={(v) =>
                          setSelectedFamily((prev) => (v ? [...prev, n] : prev.filter((x) => x !== n)))
                        }
                      />
                      {n}
                    </label>
                  ))}
                  {!member.spouseName && (member.familyLinks ?? []).length === 0 && (
                    <span className="text-muted-foreground">Nenhum familiar cadastrado na ficha.</span>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {(kind === "credencial" || kind === "credencial_digital") && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Validade da Credencial</Label>
              <Input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
          <div className="md:col-span-4 space-y-1">
            <Label className="text-xs">Pastor (assinatura)</Label>
            <Input value={pastorName} onChange={(e) => setPastorName(e.target.value)} placeholder="Pastor Presidente" />
          </div>
          <div className="md:col-span-4 space-y-1">
            <Label className="text-xs">Secretário(a)</Label>
            <Input value={secretaryName} onChange={(e) => setSecretaryName(e.target.value)} />
          </div>
          <div className="md:col-span-4 space-y-1">
            <Label className="text-xs">Observações</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={!canWrite || !canIssue} onClick={() => void handleIssue()}>
            <Printer className="h-4 w-4 mr-1" />
            {kind === "solicitacao_credencial" ? "Registrar Solicitação" : "Emitir e Imprimir"}
          </Button>
          <Button size="sm" variant="outline" onClick={resetForm}>
            <RotateCcw className="h-4 w-4 mr-1" /> Nova emissão
          </Button>
        </div>
      </div>

      <div className="bg-card border border-border rounded-lg p-4">
        <div className="text-xs font-semibold mb-2">Histórico de emissões ({history.length})</div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Pessoa</TableHead>
              <TableHead>Igreja</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {history.slice(0, 100).map((d) => (
              <TableRow key={d.id}>
                <TableCell className="text-xs">{formatIsoDateBr(d.issuedAt)}</TableCell>
                <TableCell className="text-xs">{d.kind}</TableCell>
                <TableCell className="text-xs font-medium">
                  {d.matricula ? `#${d.matricula} ` : ""}
                  {d.memberName}
                </TableCell>
                <TableCell className="text-xs">{d.congregation}</TableCell>
                <TableCell className="text-xs">
                  <Badge variant={d.status === "emitido" ? "default" : "outline"}>{d.status}</Badge>
                </TableCell>
                <TableCell>
                  {d.kind !== "solicitacao_credencial" && (
                    <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => reprint(d)}>
                      Reimprimir
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {history.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-xs text-muted-foreground py-6">
                  Nenhum documento emitido.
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
 * Atendimento Pastoral — Pedidos de Oração
 */
export function PrayerRequestsTab() {
  const { store, congregationOptions, canWrite, savePrayerRequest, deletePrayerRequest } = useChurchSecretariat();
  const blank: Omit<PrayerRequestItem, "id"> = {
    date: new Date().toISOString().slice(0, 10),
    requesterName: "",
    phone: "",
    congregation: congregationOptions[0] || "Igreja Sede",
    category: store.auxCatalogs.motivosAtendimento[0]?.name || "Aconselhamento Espiritual",
    requestText: "",
    status: "aberto",
  };
  const [form, setForm] = useState<Omit<PrayerRequestItem, "id"> & { id?: string }>(blank);

  return (
    <div className="space-y-4">
      <div className="bg-card border border-border rounded-lg p-4 grid grid-cols-1 md:grid-cols-12 gap-2">
        <div className="md:col-span-12 text-sm font-semibold">Pedidos de Oração</div>
        <div className="md:col-span-2 space-y-1">
          <Label className="text-xs">Data</Label>
          <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        </div>
        <div className="md:col-span-4 space-y-1">
          <Label className="text-xs">Solicitante *</Label>
          <Input value={form.requesterName} onChange={(e) => setForm({ ...form, requesterName: e.target.value })} />
        </div>
        <div className="md:col-span-2 space-y-1">
          <Label className="text-xs">Telefone</Label>
          <Input value={form.phone || ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </div>
        <div className="md:col-span-4 space-y-1">
          <Label className="text-xs">Motivo</Label>
          <EditableAuxSelect
            catalogKey="motivosAtendimento"
            value={form.category}
            onChange={(v) => setForm({ ...form, category: v })}
          />
        </div>
        <div className="md:col-span-9 space-y-1">
          <Label className="text-xs">Pedido *</Label>
          <Textarea rows={2} value={form.requestText} onChange={(e) => setForm({ ...form, requestText: e.target.value })} />
        </div>
        <div className="md:col-span-3 space-y-1">
          <Label className="text-xs">Status</Label>
          <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as PrayerRequestItem["status"] })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="aberto">Aberto</SelectItem>
              <SelectItem value="em_oracao">Em oração</SelectItem>
              <SelectItem value="respondido">Respondido</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="md:col-span-12 flex justify-end gap-2">
          {form.id && (
            <Button size="sm" variant="outline" onClick={() => setForm(blank)}>
              Cancelar edição
            </Button>
          )}
          <Button
            size="sm"
            disabled={!canWrite || !form.requesterName.trim() || !form.requestText.trim()}
            onClick={async () => {
              if (await savePrayerRequest(form)) setForm(blank);
            }}
          >
            <Plus className="h-4 w-4 mr-1" /> {form.id ? "Atualizar" : "Registrar"}
          </Button>
        </div>
      </div>
      <div className="bg-card border border-border rounded-lg p-4">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Solicitante</TableHead>
              <TableHead>Motivo</TableHead>
              <TableHead>Pedido</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-20" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {store.prayerRequests.map((r) => (
              <TableRow key={r.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setForm(r)}>
                <TableCell className="text-xs">{formatIsoDateBr(r.date)}</TableCell>
                <TableCell className="text-xs font-medium">{r.requesterName}</TableCell>
                <TableCell className="text-xs">{r.category}</TableCell>
                <TableCell className="text-xs max-w-xs truncate">{r.requestText}</TableCell>
                <TableCell className="text-xs">
                  <Badge variant="outline">{r.status}</Badge>
                </TableCell>
                <TableCell>
                  {canWrite && (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-destructive"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (window.confirm("Excluir este pedido de oração?")) void deletePrayerRequest(r.id);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {store.prayerRequests.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-xs text-muted-foreground py-6">
                  Nenhum pedido registrado.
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
 * Atendimento Pastoral — Agenda de Atendimento
 */
export function PastoralAttendanceTab() {
  const { store, congregationOptions, canWrite, savePastoralAppointment, deletePastoralAppointment } =
    useChurchSecretariat();
  const blank: Omit<PastoralCareAppointment, "id"> = {
    date: new Date().toISOString().slice(0, 10),
    time: "19:00",
    personName: "",
    phone: "",
    congregation: congregationOptions[0] || "Igreja Sede",
    attendantName: store.auxCatalogs.atendentes[0]?.name || "",
    attendanceType: store.auxCatalogs.tiposAtendimento[0]?.name || "",
    reason: store.auxCatalogs.motivosAtendimento[0]?.name || "",
    notes: "",
    status: "agendado",
  };
  const [form, setForm] = useState<Omit<PastoralCareAppointment, "id"> & { id?: string }>(blank);
  const sorted = [...store.pastoralAppointments].sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));

  return (
    <div className="space-y-4">
      <div className="bg-card border border-border rounded-lg p-4 grid grid-cols-1 md:grid-cols-12 gap-2">
        <div className="md:col-span-12 text-sm font-semibold">Agenda de Atendimento Pastoral</div>
        <div className="md:col-span-2 space-y-1">
          <Label className="text-xs">Data</Label>
          <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        </div>
        <div className="md:col-span-1 space-y-1">
          <Label className="text-xs">Hora</Label>
          <Input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
        </div>
        <div className="md:col-span-4 space-y-1">
          <Label className="text-xs">Pessoa *</Label>
          <Input value={form.personName} onChange={(e) => setForm({ ...form, personName: e.target.value })} />
        </div>
        <div className="md:col-span-2 space-y-1">
          <Label className="text-xs">Telefone</Label>
          <Input value={form.phone || ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </div>
        <div className="md:col-span-3 space-y-1">
          <Label className="text-xs">Atendente</Label>
          <EditableAuxSelect
            catalogKey="atendentes"
            value={form.attendantName}
            onChange={(v) => setForm({ ...form, attendantName: v })}
          />
        </div>
        <div className="md:col-span-4 space-y-1">
          <Label className="text-xs">Tipo de Atendimento</Label>
          <EditableAuxSelect
            catalogKey="tiposAtendimento"
            value={form.attendanceType}
            onChange={(v) => setForm({ ...form, attendanceType: v })}
          />
        </div>
        <div className="md:col-span-4 space-y-1">
          <Label className="text-xs">Motivo</Label>
          <EditableAuxSelect
            catalogKey="motivosAtendimento"
            value={form.reason}
            onChange={(v) => setForm({ ...form, reason: v })}
          />
        </div>
        <div className="md:col-span-4 space-y-1">
          <Label className="text-xs">Status</Label>
          <Select
            value={form.status}
            onValueChange={(v) => setForm({ ...form, status: v as PastoralCareAppointment["status"] })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="agendado">Agendado</SelectItem>
              <SelectItem value="realizado">Realizado</SelectItem>
              <SelectItem value="cancelado">Cancelado</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="md:col-span-12 space-y-1">
          <Label className="text-xs">Observações (confidencial)</Label>
          <Textarea rows={2} value={form.notes || ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>
        <div className="md:col-span-12 flex justify-end gap-2">
          {form.id && (
            <Button size="sm" variant="outline" onClick={() => setForm(blank)}>
              Cancelar edição
            </Button>
          )}
          <Button
            size="sm"
            disabled={!canWrite || !form.personName.trim()}
            onClick={async () => {
              if (await savePastoralAppointment(form)) setForm(blank);
            }}
          >
            <Plus className="h-4 w-4 mr-1" /> {form.id ? "Atualizar" : "Agendar"}
          </Button>
        </div>
      </div>
      <div className="bg-card border border-border rounded-lg p-4">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data/Hora</TableHead>
              <TableHead>Pessoa</TableHead>
              <TableHead>Atendente</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Motivo</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map((a) => (
              <TableRow key={a.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setForm(a)}>
                <TableCell className="text-xs">
                  {formatIsoDateBr(a.date)} {a.time}
                </TableCell>
                <TableCell className="text-xs font-medium">{a.personName}</TableCell>
                <TableCell className="text-xs">{a.attendantName}</TableCell>
                <TableCell className="text-xs">{a.attendanceType}</TableCell>
                <TableCell className="text-xs">{a.reason}</TableCell>
                <TableCell className="text-xs">
                  <Badge variant="outline">{a.status}</Badge>
                </TableCell>
                <TableCell>
                  {canWrite && (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-destructive"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (window.confirm("Excluir este atendimento pastoral?")) void deletePastoralAppointment(a.id);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {sorted.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-xs text-muted-foreground py-6">
                  Nenhum atendimento agendado.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
