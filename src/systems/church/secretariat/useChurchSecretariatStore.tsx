import { ChurchSecretariatContext } from "./secretariatContext";
import {
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { supabase } from "@/integrations/supabase/client";
import { useContractAccess } from "@/platform/useContractAccess";
import { useViewerSession } from "@/platform/session";
import { useToast } from "@/hooks/use-toast";
import {
  AD_CAMPOS_CONGREGATIONS_PRESET,
  deriveLegacySecretariatCatalogs,
  makeDefaultFullSecretariatData,
  normalizeFullSecretariatData,
  normalizeFullUnits,
} from "./secretariatDefaults";
import {
  applyOccurrenceConfirmation,
  applyReceiveTransfers,
  mergeDuplicateMembers,
} from "./secretariatEngine";
import {
  enrichAuxCatalogsFromImport,
  mergeImportedMembersBatch,
  mergeImportedUnitsBatch,
  ParsedChurchesRow,
  ParsedMembrosWebRow,
} from "./membrosWebImporter";
import {
  deleteSecretariatMembers,
  diffMembers,
  fetchAllSecretariatMembers,
  SaveProgress,
  upsertSecretariatMembers,
} from "./secretariatMembersRepo";
import {
  AuxCatalogItem,
  AuxCatalogKey,
  ChurchServiceScheduleItem,
  ExtendedPastoralEvent,
  ExternalFormConfig,
  ExternalPersonSubmission,
  FullChurchUnit,
  FullSecretariatMember,
  IssuedDocumentRecord,
  PastoralCareAppointment,
  PersonTransferItem,
  PrayerRequestItem,
  ScheduledOccurrenceItem,
  SecretariatFullStoreData,
} from "./secretariatTypes";

export interface ChurchSecretariatContextValue {
  contractId: string;
  clientName: string;
  moduleLevel: string;
  canWrite: boolean;
  isAdmin: boolean;
  loading: boolean;
  /** true depois da primeira carga com sucesso; recargas em segundo plano nao voltam para loading. */
  hasLoaded: boolean;
  saving: boolean;
  /** Progresso de gravações grandes em lotes (importações); null quando ocioso. */
  saveProgress: SaveProgress | null;
  error: string | null;
  store: SecretariatFullStoreData;
  units: FullChurchUnit[];
  congregationOptions: string[];
  operatorInfo: { name: string; email: string };
  reload: () => Promise<void>;
  mutateStore: (
    updater: (prev: SecretariatFullStoreData) => SecretariatFullStoreData,
    toastTitle?: string
  ) => Promise<boolean>;
  mutateUnits: (
    updater: (prev: FullChurchUnit[]) => FullChurchUnit[],
    toastTitle?: string
  ) => Promise<boolean>;
  // Aux catalogs (all 22 dropdowns editable)
  upsertAuxItem: (key: AuxCatalogKey, item: Omit<AuxCatalogItem, "id"> & { id?: string }) => Promise<boolean>;
  deleteAuxItem: (key: AuxCatalogKey, itemId: string) => Promise<boolean>;
  replaceAuxOptionsByNames: (key: AuxCatalogKey, names: string[]) => Promise<boolean>;
  mergeAuxItems: (key: AuxCatalogKey, keepId: string, removeId: string) => Promise<boolean>;
  // Members / Others
  saveMember: (member: Omit<FullSecretariatMember, "id"> & { id?: string }) => Promise<FullSecretariatMember | null>;
  deleteMember: (memberId: string) => Promise<boolean>;
  mergeMembers: (keepId: string, removeId: string) => Promise<boolean>;
  // Units / Churches & Cultos
  saveUnit: (unit: Omit<FullChurchUnit, "id"> & { id?: string }) => Promise<FullChurchUnit | null>;
  deleteUnit: (unitId: string) => Promise<boolean>;
  saveCulto: (culto: Omit<ChurchServiceScheduleItem, "id"> & { id?: string }) => Promise<boolean>;
  deleteCulto: (cultoId: string) => Promise<boolean>;
  // Occurrences & Transfers
  scheduleOccurrence: (item: Omit<ScheduledOccurrenceItem, "id" | "status">) => Promise<boolean>;
  cancelScheduledOccurrence: (scheduleId: string) => Promise<boolean>;
  confirmScheduledOccurrence: (scheduleId: string) => Promise<boolean>;
  createTransfer: (item: Omit<PersonTransferItem, "id" | "status">) => Promise<boolean>;
  receiveTransfers: (transferIds: string[], receivedDate: string, receivedOccurrence: string) => Promise<boolean>;
  // External registration
  saveExternalConfig: (cfg: ExternalFormConfig) => Promise<boolean>;
  submitExternalPerson: (sub: Omit<ExternalPersonSubmission, "id" | "submittedAt" | "status">) => Promise<boolean>;
  approveExternalSubmission: (subId: string, asCategory: "membro" | "outro") => Promise<boolean>;
  rejectExternalSubmission: (subId: string) => Promise<boolean>;
  // Agenda, Documents & Pastoral Care
  savePastoralEvent: (ev: Omit<ExtendedPastoralEvent, "id"> & { id?: string }) => Promise<boolean>;
  deletePastoralEvent: (eventId: string) => Promise<boolean>;
  recordIssuedDocument: (doc: Omit<IssuedDocumentRecord, "id" | "issuedAt">) => Promise<IssuedDocumentRecord | null>;
  savePrayerRequest: (req: Omit<PrayerRequestItem, "id"> & { id?: string }) => Promise<boolean>;
  deletePrayerRequest: (id: string) => Promise<boolean>;
  savePastoralAppointment: (apt: Omit<PastoralCareAppointment, "id"> & { id?: string }) => Promise<boolean>;
  deletePastoralAppointment: (id: string) => Promise<boolean>;
  // Importer & Isolated AD Campos Preset
  importMembrosWebMembers: (
    rows: ParsedMembrosWebRow[],
    options?: { overwriteExistingFields?: boolean; autoCreateMissingUnits?: boolean; defaultStatus?: string }
  ) => Promise<{ createdCount: number; updatedCount: number; newUnitsCount: number } | null>;
  importMembrosWebUnits: (
    rows: ParsedChurchesRow[]
  ) => Promise<{ createdCount: number; updatedCount: number } | null>;
  loadAdCamposUnitsPreset: () => Promise<{ createdCount: number; updatedCount: number } | null>;
}


export const ChurchSecretariatProvider = ({
  contractId,
  clientName,
  moduleLevel = "admin",
  children,
}: {
  contractId: string;
  clientName: string;
  moduleLevel?: string | null;
  children: ReactNode;
}) => {
  const { toast } = useToast();
  const session = useViewerSession();
  const access = useContractAccess(contractId);

  const level = moduleLevel || "admin";
  const canWrite = level !== "consulta";
  const isAdmin = level === "admin";

  const [store, setStore] = useState<SecretariatFullStoreData>(() => makeDefaultFullSecretariatData());
  const [units, setUnits] = useState<FullChurchUnit[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const storeRef = useRef<SecretariatFullStoreData>(store);
  const unitsRef = useRef<FullChurchUnit[]>(units);
  const storeRevRef = useRef<string | null>(null);
  const unitsRevRef = useRef<string | null>(null);
  const lockRef = useRef(false);
  // Pessoas gravadas na camada relacional (uma linha por pessoa), por identidade de referência.
  const persistedMembersRef = useRef<Map<string, FullSecretariatMember>>(new Map());
  const relationalRef = useRef(true);
  const legacyBlobMembersRef = useRef(false);
  const loadedRef = useRef(false);
  const [saveProgress, setSaveProgress] = useState<SaveProgress | null>(null);

  const operatorInfo = useMemo(
    () => ({
      name:
        session.mode === "client"
          ? session.userName || session.userEmail || "Secretaria"
          : access.userName || access.userEmail || "Secretaria",
      email: (session.mode === "client" ? session.userEmail : access.userEmail) || "",
    }),
    [session, access]
  );

  const fetchState = useCallback(async () => {
    const [blobRes, relRes] = await Promise.all([
      supabase
        .from("platform_module_data")
        .select("module_key, data, updated_at")
        .eq("contract_id", contractId)
        .in("module_key", ["church_members", "church_units"]),
      fetchAllSecretariatMembers(contractId),
    ]);
    if (blobRes.error) return { error: blobRes.error.message } as const;
    // Falha ao ler as pessoas nunca vira "base vazia": a tela mostra o erro e permite tentar de novo.
    if (relRes.error) return { error: `Não foi possível carregar as pessoas: ${relRes.error}` } as const;

    const rows = blobRes.data ?? [];
    const unitsRow = rows.find((r) => r.module_key === "church_units");
    const membersRow = rows.find((r) => r.module_key === "church_members");
    const loadedUnits = normalizeFullUnits(unitsRow?.data);
    let loadedStore = normalizeFullSecretariatData(membersRow?.data, loadedUnits);

    const persisted = new Map<string, FullSecretariatMember>();
    const relationalOk = !relRes.error;
    let legacyBlobMembers = false;
    if (relationalOk && relRes.members.length > 0) {
      const members = relRes.members
        .map((m) => ({ ...m, personCategory: m.personCategory ?? ("membro" as const) }))
        .sort((a, b) => (b.matricula ?? -1) - (a.matricula ?? -1));
      const maxM = members.reduce((mx, m) => Math.max(mx, m.matricula ?? 0), 0);
      loadedStore = {
        ...loadedStore,
        members,
        nextMatricula: Math.max(loadedStore.nextMatricula, maxM + 1),
      };
      members.forEach((m) => persisted.set(m.id, m));
    } else if (loadedStore.members.length > 0) {
      // Dados antigos ainda no registro único do módulo: migram para linhas na próxima gravação.
      legacyBlobMembers = true;
    }

    return {
      error: null,
      store: loadedStore,
      units: loadedUnits,
      storeRev: membersRow?.updated_at ?? null,
      unitsRev: unitsRow?.updated_at ?? null,
      persisted,
      relationalOk,
      legacyBlobMembers,
    } as const;
  }, [contractId]);

  const loadAll = useCallback(async () => {
    // Recargas depois da primeira carga (ex.: aprovar proposta na entrada)
    // sao silenciosas: voltar para "loading" desmontaria a tela aberta e
    // perderia o que estava preenchido nela.
    if (!loadedRef.current) setLoading(true);
    const st = await fetchState();
    if (st.error !== null) {
      setError(st.error);
      setLoading(false);
      return;
    }
    loadedRef.current = true;
    setError(null);
    unitsRevRef.current = st.unitsRev;
    unitsRef.current = st.units;
    setUnits(st.units);
    storeRevRef.current = st.storeRev;
    storeRef.current = st.store;
    persistedMembersRef.current = st.persisted;
    relationalRef.current = st.relationalOk;
    legacyBlobMembersRef.current = st.legacyBlobMembers;
    setStore(st.store);
    setLoading(false);
  }, [fetchState]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const persistModuleKey = useCallback(
    async <T,>(
      moduleKey: "church_members" | "church_units",
      payload: T,
      expectedRev: string | null
    ): Promise<{ ok: boolean; newRev: string | null; conflict?: boolean; error?: string }> => {
      if (expectedRev) {
        const { data, error: updErr } = await supabase
          .from("platform_module_data")
          .update({ data: payload as never })
          .eq("contract_id", contractId)
          .eq("module_key", moduleKey)
          .eq("updated_at", expectedRev)
          .select("updated_at");
        if (updErr) return { ok: false, newRev: expectedRev, error: updErr.message };
        if (data && data.length > 0) {
          return { ok: true, newRev: data[0].updated_at ?? null };
        }
        return { ok: false, newRev: expectedRev, conflict: true };
      }

      const { data, error: insErr } = await supabase
        .from("platform_module_data")
        .upsert(
          { contract_id: contractId, module_key: moduleKey, data: payload as never },
          { onConflict: "contract_id,module_key" }
        )
        .select("updated_at")
        .single();

      if (insErr) return { ok: false, newRev: null, error: insErr.message };
      return { ok: true, newRev: data?.updated_at ?? null };
    },
    [contractId]
  );

  const mutateStore = useCallback(
    async (
      updater: (prev: SecretariatFullStoreData) => SecretariatFullStoreData,
      toastTitle?: string
    ): Promise<boolean> => {
      if (!canWrite) {
        toast({ variant: "destructive", title: "Perfil somente leitura (Consulta)." });
        return false;
      }
      if (lockRef.current) {
        toast({ title: "Aguarde a gravação anterior finalizar." });
        return false;
      }
      lockRef.current = true;
      setSaving(true);

      const resync = async () => {
        const st = await fetchState();
        if (st.error !== null) return false;
        unitsRevRef.current = st.unitsRev;
        unitsRef.current = st.units;
        setUnits(st.units);
        storeRevRef.current = st.storeRev;
        storeRef.current = st.store;
        persistedMembersRef.current = st.persisted;
        relationalRef.current = st.relationalOk;
        legacyBlobMembersRef.current = st.legacyBlobMembers;
        setStore(st.store);
        return true;
      };

      try {
        for (let attempt = 0; attempt < 2; attempt++) {
          const base = storeRef.current;
          const rawNext = updater(base);
          const next: SecretariatFullStoreData = {
            ...rawNext,
            catalogs: deriveLegacySecretariatCatalogs(rawNext.auxCatalogs, rawNext.catalogs, unitsRef.current),
          };
          const useRelational = relationalRef.current;

          // 1) Pessoas: grava apenas as linhas alteradas, em lotes.
          if (useRelational) {
            const { upserts, deletes } = diffMembers(persistedMembersRef.current, next.members);
            if (upserts.length > 0) {
              const big = upserts.length > 400;
              if (big) setSaveProgress({ done: 0, total: upserts.length });
              const upErr = await upsertSecretariatMembers(
                contractId,
                upserts,
                big ? setSaveProgress : undefined
              );
              if (upErr) {
                toast({ variant: "destructive", title: "Erro ao salvar pessoas", description: upErr });
                await resync();
                return false;
              }
            }
            if (deletes.length > 0) {
              const delErr = await deleteSecretariatMembers(contractId, deletes);
              if (delErr) {
                toast({ variant: "destructive", title: "Erro ao excluir pessoas", description: delErr });
                await resync();
                return false;
              }
            }
            persistedMembersRef.current = new Map(next.members.map((m) => [m.id, m]));
          }

          // 2) Demais dados da Secretaria (catálogos, agenda, documentos etc.) com checagem de revisão.
          const otherChanged =
            !useRelational ||
            legacyBlobMembersRef.current ||
            storeRevRef.current === null ||
            (Object.keys(next) as Array<keyof SecretariatFullStoreData>).some((k) => {
              if (k === "members") return false;
              if (k === "catalogs") return JSON.stringify(next.catalogs) !== JSON.stringify(base.catalogs);
              return next[k] !== base[k];
            });

          const res = otherChanged
            ? await persistModuleKey(
                "church_members",
                useRelational ? { ...next, members: [], membersStorage: "relational" } : next,
                storeRevRef.current
              )
            : { ok: true as const, newRev: storeRevRef.current, conflict: false, error: undefined };

          if (res.ok) {
            storeRevRef.current = res.newRev;
            storeRef.current = next;
            legacyBlobMembersRef.current = false;
            setStore(next);
            if (toastTitle) toast({ title: toastTitle });
            return true;
          }
          if (res.conflict && attempt === 0) {
            if (await resync()) continue;
          }
          toast({ variant: "destructive", title: "Erro ao salvar Secretaria", description: res.error || "Conflito de concorrência." });
          await resync();
          return false;
        }
        return false;
      } finally {
        setSaveProgress(null);
        setSaving(false);
        lockRef.current = false;
      }
    },
    [canWrite, contractId, fetchState, persistModuleKey, toast]
  );

  const mutateUnits = useCallback(
    async (
      updater: (prev: FullChurchUnit[]) => FullChurchUnit[],
      toastTitle?: string
    ): Promise<boolean> => {
      if (!canWrite) {
        toast({ variant: "destructive", title: "Perfil somente leitura (Consulta)." });
        return false;
      }
      setSaving(true);
      try {
        for (let attempt = 0; attempt < 2; attempt++) {
          const next = updater(unitsRef.current);
          const res = await persistModuleKey("church_units", next, unitsRevRef.current);
          if (res.ok) {
            unitsRevRef.current = res.newRev;
            unitsRef.current = next;
            setUnits(next);
            // Atualiza lista de congregações derivada no store em memória
            setStore((prev) => ({
              ...prev,
              catalogs: deriveLegacySecretariatCatalogs(prev.auxCatalogs, prev.catalogs, next),
            }));
            if (toastTitle) toast({ title: toastTitle });
            return true;
          }
          if (res.conflict && attempt === 0) {
            const { data } = await supabase
              .from("platform_module_data")
              .select("data, updated_at")
              .eq("contract_id", contractId)
              .eq("module_key", "church_units")
              .maybeSingle();
            unitsRef.current = normalizeFullUnits(data?.data);
            unitsRevRef.current = data?.updated_at ?? null;
            continue;
          }
          toast({ variant: "destructive", title: "Erro ao salvar Igrejas", description: res.error || "Conflito." });
          return false;
        }
        return false;
      } finally {
        setSaving(false);
      }
    },
    [canWrite, contractId, persistModuleKey, toast]
  );

  // ---- Aux Catalogs CRUD ----
  const upsertAuxItem = useCallback(
    async (key: AuxCatalogKey, item: Omit<AuxCatalogItem, "id"> & { id?: string }) => {
      return mutateStore((prev) => {
        const list = prev.auxCatalogs[key] ?? [];
        const exists = item.id ? list.some((x) => x.id === item.id) : false;
        const cleanName = item.name.trim();
        if (!cleanName) return prev;
        const nextList = exists
          ? list.map((x) => (x.id === item.id ? { ...x, ...item, name: cleanName } : x))
          : [
              ...list,
              {
                ...item,
                id: `${key}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                code: item.code?.trim() || String(list.length + 1),
                name: cleanName,
                active: item.active !== false,
                createdBy: operatorInfo.name,
                createdAt: new Date().toISOString(),
              },
            ];
        return { ...prev, auxCatalogs: { ...prev.auxCatalogs, [key]: nextList } };
      }, "Cadastro auxiliar salvo");
    },
    [mutateStore, operatorInfo.name]
  );

  const deleteAuxItem = useCallback(
    async (key: AuxCatalogKey, itemId: string) => {
      return mutateStore((prev) => {
        const nextList = (prev.auxCatalogs[key] ?? []).filter((x) => x.id !== itemId);
        return { ...prev, auxCatalogs: { ...prev.auxCatalogs, [key]: nextList } };
      }, "Item removido");
    },
    [mutateStore]
  );

  const replaceAuxOptionsByNames = useCallback(
    async (key: AuxCatalogKey, names: string[]) => {
      return mutateStore((prev) => {
        const oldByName = new Map((prev.auxCatalogs[key] ?? []).map((x) => [x.name.toLowerCase(), x]));
        const nextList: AuxCatalogItem[] = names
          .map((n) => n.trim())
          .filter(Boolean)
          .map((name, idx) => {
            const existing = oldByName.get(name.toLowerCase());
            if (existing) return existing;
            return {
              id: `${key}-${Date.now()}-${idx}`,
              code: String(idx + 1),
              name,
              active: true,
              createdBy: operatorInfo.name,
              createdAt: new Date().toISOString(),
            };
          });
        return { ...prev, auxCatalogs: { ...prev.auxCatalogs, [key]: nextList } };
      });
    },
    [mutateStore, operatorInfo.name]
  );

  const mergeAuxItems = useCallback(
    async (key: AuxCatalogKey, keepId: string, removeId: string) => {
      if (keepId === removeId) return false;
      return mutateStore((prev) => {
        const list = prev.auxCatalogs[key] ?? [];
        const keep = list.find((x) => x.id === keepId);
        const rem = list.find((x) => x.id === removeId);
        if (!keep || !rem) return prev;
        const nextList = list.filter((x) => x.id !== removeId);
        const nextMembers = prev.members.map((m) => {
          if (key === "cargosEclesiasticos" && m.role === rem.name) return { ...m, role: keep.name };
          if (key === "profissoes" && m.profession === rem.name) return { ...m, profession: keep.name };
          if (key === "bairros" && m.neighborhood === rem.name) return { ...m, neighborhood: keep.name };
          if (key === "cidades" && m.city === rem.name) return { ...m, city: keep.name };
          if (key === "estados" && m.state === rem.name) return { ...m, state: keep.name };
          if (key === "grausInstrucao" && m.educationLevel === rem.name) return { ...m, educationLevel: keep.name };
          if (key === "estadosCivis" && m.maritalStatus === rem.name) return { ...m, maritalStatus: keep.name };
          return m;
        });
        return { ...prev, members: nextMembers, auxCatalogs: { ...prev.auxCatalogs, [key]: nextList } };
      }, "Cadastros unificados (Ajustar)");
    },
    [mutateStore]
  );

  // ---- Members CRUD ----
  const saveMember = useCallback(
    async (member: Omit<FullSecretariatMember, "id"> & { id?: string }): Promise<FullSecretariatMember | null> => {
      let saved: FullSecretariatMember | null = null;
      const ok = await mutateStore((prev) => {
        const nowIso = new Date().toISOString();
        const exists = member.id ? prev.members.some((m) => m.id === member.id) : false;
        if (exists && member.id) {
          const updated: FullSecretariatMember = {
            ...(prev.members.find((m) => m.id === member.id)!),
            ...member,
            id: member.id,
            updatedAt: nowIso,
          };
          saved = updated;
          return {
            ...prev,
            nextMatricula: Math.max(prev.nextMatricula, (updated.matricula ?? 0) + 1),
            members: prev.members.map((m) => (m.id === member.id ? updated : m)),
          };
        }
        const isOutro = member.personCategory === "outro";
        const matricula = isOutro ? undefined : member.matricula || prev.nextMatricula;
        const created: FullSecretariatMember = {
          ...member,
          id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          matricula,
          personCategory: member.personCategory ?? "membro",
          status: member.status || "Ativo",
          role: member.role || (isOutro ? "CONGREGADO" : "MEMBRO"),
          createdAt: member.createdAt || nowIso,
          updatedAt: nowIso,
          createdBy: operatorInfo.name,
        };
        saved = created;
        return {
          ...prev,
          nextMatricula: matricula ? Math.max(prev.nextMatricula, matricula + 1) : prev.nextMatricula,
          members: [created, ...prev.members],
        };
      }, "Cadastro salvo com sucesso");
      return ok ? saved : null;
    },
    [mutateStore, operatorInfo.name]
  );

  const deleteMember = useCallback(
    async (memberId: string) =>
      mutateStore((prev) => ({ ...prev, members: prev.members.filter((m) => m.id !== memberId) }), "Pessoa excluída"),
    [mutateStore]
  );

  const mergeMembers = useCallback(
    async (keepId: string, removeId: string) =>
      mutateStore((prev) => {
        const res = mergeDuplicateMembers(prev.members, keepId, removeId);
        return { ...prev, members: res.members };
      }, "Cadastros mesclados com sucesso"),
    [mutateStore]
  );

  // ---- Units & Cultos ----
  const saveUnit = useCallback(
    async (unit: Omit<FullChurchUnit, "id"> & { id?: string }): Promise<FullChurchUnit | null> => {
      let saved: FullChurchUnit | null = null;
      const ok = await mutateUnits((prev) => {
        const exists = unit.id ? prev.some((u) => u.id === unit.id) : false;
        if (exists && unit.id) {
          saved = { ...(prev.find((u) => u.id === unit.id)!), ...unit, id: unit.id };
          return prev.map((u) => (u.id === unit.id ? saved! : u));
        }
        saved = {
          ...unit,
          id: `un-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          code: unit.code?.trim() || String(prev.length + 1),
          createdBy: operatorInfo.name,
          createdAt: new Date().toISOString(),
        };
        return [...prev, saved];
      }, "Igreja / Congregação salva");
      return ok ? saved : null;
    },
    [mutateUnits, operatorInfo.name]
  );

  const deleteUnit = useCallback(
    async (unitId: string) =>
      mutateUnits((prev) => prev.filter((u) => u.id !== unitId), "Igreja removida"),
    [mutateUnits]
  );

  const saveCulto = useCallback(
    async (culto: Omit<ChurchServiceScheduleItem, "id"> & { id?: string }) =>
      mutateStore((prev) => {
        const exists = culto.id ? prev.cultos.some((c) => c.id === culto.id) : false;
        const nextList =
          exists && culto.id
            ? prev.cultos.map((c) => (c.id === culto.id ? { ...c, ...culto, id: culto.id } : c))
            : [{ ...culto, id: `cul-${Date.now()}` }, ...prev.cultos];
        return { ...prev, cultos: nextList };
      }, "Horário de culto salvo"),
    [mutateStore]
  );

  const deleteCulto = useCallback(
    async (cultoId: string) =>
      mutateStore((prev) => ({ ...prev, cultos: prev.cultos.filter((c) => c.id !== cultoId) }), "Culto excluído"),
    [mutateStore]
  );

  // ---- Occurrences & Transfers ----
  const scheduleOccurrence = useCallback(
    async (item: Omit<ScheduledOccurrenceItem, "id" | "status">) =>
      mutateStore(
        (prev) => ({
          ...prev,
          scheduledOccurrences: [
            { ...item, id: `sch-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, status: "pendente" },
            ...prev.scheduledOccurrences,
          ],
        }),
        "Ocorrência agendada"
      ),
    [mutateStore]
  );

  const cancelScheduledOccurrence = useCallback(
    async (scheduleId: string) =>
      mutateStore(
        (prev) => ({
          ...prev,
          scheduledOccurrences: prev.scheduledOccurrences.map((s) =>
            s.id === scheduleId ? { ...s, status: "cancelado" as const } : s
          ),
        }),
        "Agendamento cancelado"
      ),
    [mutateStore]
  );

  const confirmScheduledOccurrence = useCallback(
    async (scheduleId: string) =>
      mutateStore((prev) => {
        const res = applyOccurrenceConfirmation(
          prev.members,
          prev.scheduledOccurrences,
          scheduleId,
          prev.auxCatalogs.ocorrencias,
          operatorInfo.name
        );
        return { ...prev, members: res.members, scheduledOccurrences: res.scheduledOccurrences };
      }, "Ocorrência confirmada e ficha atualizada"),
    [mutateStore, operatorInfo.name]
  );

  const createTransfer = useCallback(
    async (item: Omit<PersonTransferItem, "id" | "status">) =>
      mutateStore(
        (prev) => ({
          ...prev,
          transfers: [
            {
              ...item,
              id: `trf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              status: "pendente_recebimento",
              createdBy: operatorInfo.name,
            },
            ...prev.transfers,
          ],
        }),
        "Transferência registrada (aguardando recebimento)"
      ),
    [mutateStore, operatorInfo.name]
  );

  const receiveTransfers = useCallback(
    async (transferIds: string[], receivedDate: string, receivedOccurrence: string) =>
      mutateStore((prev) => {
        const res = applyReceiveTransfers(prev.members, prev.transfers, transferIds, {
          receivedDate,
          receivedOccurrence,
          receivedBy: operatorInfo.name,
        });
        return { ...prev, members: res.members, transfers: res.transfers };
      }, `${transferIds.length} recebimento(s) confirmado(s)`),
    [mutateStore, operatorInfo.name]
  );

  // ---- External ----
  const saveExternalConfig = useCallback(
    async (cfg: ExternalFormConfig) =>
      mutateStore((prev) => ({ ...prev, externalConfig: cfg }), "Configuração de Pessoas Externa salva"),
    [mutateStore]
  );

  const submitExternalPerson = useCallback(
    async (sub: Omit<ExternalPersonSubmission, "id" | "submittedAt" | "status">) =>
      mutateStore(
        (prev) => ({
          ...prev,
          externalSubmissions: [
            {
              ...sub,
              id: `ext-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              submittedAt: new Date().toISOString(),
              status: "pendente",
            },
            ...prev.externalSubmissions,
          ],
        }),
        "Pré-cadastro externo enviado para análise"
      ),
    [mutateStore]
  );

  const approveExternalSubmission = useCallback(
    async (subId: string, asCategory: "membro" | "outro") =>
      mutateStore((prev) => {
        const sub = prev.externalSubmissions.find((s) => s.id === subId);
        if (!sub) return prev;
        const nowIso = new Date().toISOString();
        let nextMembers = [...prev.members];
        let nextMat = prev.nextMatricula;

        if (sub.submissionType === "alteracao" && sub.matricula) {
          nextMembers = nextMembers.map((m) =>
            m.matricula === sub.matricula
              ? {
                  ...m,
                  name: sub.name || m.name,
                  phone: sub.phone || m.phone,
                  email: sub.email || m.email,
                  cpf: sub.cpf || m.cpf,
                  birthDate: sub.birthDate || m.birthDate,
                  address: sub.address || m.address,
                  neighborhood: sub.neighborhood || m.neighborhood,
                  city: sub.city || m.city,
                  updatedAt: nowIso,
                }
              : m
          );
        } else {
          const mat = asCategory === "membro" ? nextMat++ : undefined;
          nextMembers = [
            {
              id: `mem-ext-${Date.now()}`,
              matricula: mat,
              personCategory: asCategory,
              name: sub.name,
              congregation: sub.congregation || prev.externalConfig.defaultCongregation || "Igreja Sede",
              role: sub.role || (asCategory === "membro" ? "MEMBRO" : "CONGREGADO"),
              status: "Ativo",
              phone: sub.phone,
              email: sub.email,
              cpf: sub.cpf,
              birthDate: sub.birthDate,
              gender: sub.gender,
              address: sub.address,
              neighborhood: sub.neighborhood,
              city: sub.city,
              notes: sub.notes,
              createdAt: nowIso,
              updatedAt: nowIso,
              createdBy: operatorInfo.name,
            },
            ...nextMembers,
          ];
        }

        return {
          ...prev,
          nextMatricula: nextMat,
          members: nextMembers,
          externalSubmissions: prev.externalSubmissions.map((s) =>
            s.id === subId
              ? { ...s, status: asCategory === "membro" ? "aprovado_membro" : "aprovado_outro" }
              : s
          ),
        };
      }, asCategory === "membro" ? "Confirmado como Membro" : "Confirmado como Outros"),
    [mutateStore, operatorInfo.name]
  );

  const rejectExternalSubmission = useCallback(
    async (subId: string) =>
      mutateStore(
        (prev) => ({
          ...prev,
          externalSubmissions: prev.externalSubmissions.map((s) =>
            s.id === subId ? { ...s, status: "rejeitado" as const } : s
          ),
        }),
        "Pré-cadastro rejeitado"
      ),
    [mutateStore]
  );

  // ---- Agenda, Documents & Pastoral ----
  const savePastoralEvent = useCallback(
    async (ev: Omit<ExtendedPastoralEvent, "id"> & { id?: string }) =>
      mutateStore((prev) => {
        const exists = ev.id ? prev.events.some((e) => e.id === ev.id) : false;
        const nextEvents =
          exists && ev.id
            ? prev.events.map((e) => (e.id === ev.id ? { ...e, ...ev, id: ev.id } : e))
            : [{ ...ev, id: `evt-${Date.now()}` }, ...prev.events];
        return { ...prev, events: nextEvents };
      }, "Evento salvo na Agenda"),
    [mutateStore]
  );

  const deletePastoralEvent = useCallback(
    async (eventId: string) =>
      mutateStore((prev) => ({ ...prev, events: prev.events.filter((e) => e.id !== eventId) }), "Evento excluído"),
    [mutateStore]
  );

  const recordIssuedDocument = useCallback(
    async (doc: Omit<IssuedDocumentRecord, "id" | "issuedAt">): Promise<IssuedDocumentRecord | null> => {
      const created: IssuedDocumentRecord = {
        ...doc,
        id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        issuedAt: new Date().toISOString(),
        issuedBy: doc.issuedBy || operatorInfo.name,
      };
      const ok = await mutateStore(
        (prev) => ({ ...prev, issuedDocuments: [created, ...prev.issuedDocuments] }),
        "Documento registrado (Zero File Storage)"
      );
      return ok ? created : null;
    },
    [mutateStore, operatorInfo.name]
  );

  const savePrayerRequest = useCallback(
    async (req: Omit<PrayerRequestItem, "id"> & { id?: string }) =>
      mutateStore((prev) => {
        const exists = req.id ? prev.prayerRequests.some((r) => r.id === req.id) : false;
        const nextList =
          exists && req.id
            ? prev.prayerRequests.map((r) => (r.id === req.id ? { ...r, ...req, id: req.id } : r))
            : [{ ...req, id: `ora-${Date.now()}` }, ...prev.prayerRequests];
        return { ...prev, prayerRequests: nextList };
      }, "Pedido de oração salvo"),
    [mutateStore]
  );

  const deletePrayerRequest = useCallback(
    async (id: string) =>
      mutateStore(
        (prev) => ({ ...prev, prayerRequests: prev.prayerRequests.filter((r) => r.id !== id) }),
        "Pedido removido"
      ),
    [mutateStore]
  );

  const savePastoralAppointment = useCallback(
    async (apt: Omit<PastoralCareAppointment, "id"> & { id?: string }) =>
      mutateStore((prev) => {
        const exists = apt.id ? prev.pastoralAppointments.some((a) => a.id === apt.id) : false;
        const nextList =
          exists && apt.id
            ? prev.pastoralAppointments.map((a) => (a.id === apt.id ? { ...a, ...apt, id: apt.id } : a))
            : [{ ...apt, id: `atp-${Date.now()}` }, ...prev.pastoralAppointments];
        return { ...prev, pastoralAppointments: nextList };
      }, "Atendimento pastoral salvo"),
    [mutateStore]
  );

  const deletePastoralAppointment = useCallback(
    async (id: string) =>
      mutateStore(
        (prev) => ({ ...prev, pastoralAppointments: prev.pastoralAppointments.filter((a) => a.id !== id) }),
        "Atendimento excluído"
      ),
    [mutateStore]
  );

  // ---- Importers ----
  const importMembrosWebUnits = useCallback(
    async (rows: ParsedChurchesRow[]) => {
      let summary = { createdCount: 0, updatedCount: 0 };
      const ok = await mutateUnits((prev) => {
        const res = mergeImportedUnitsBatch(prev, rows);
        summary = { createdCount: res.createdCount, updatedCount: res.updatedCount };
        return res.units;
      }, "Igrejas importadas com sucesso");
      return ok ? summary : null;
    },
    [mutateUnits]
  );

  const loadAdCamposUnitsPreset = useCallback(async () => {
    return importMembrosWebUnits(
      AD_CAMPOS_CONGREGATIONS_PRESET.map((c) => ({
        code: c.code,
        name: c.name,
        sectorRegional: c.sectorRegional,
        hierarchy: c.hierarchy,
        status: c.status,
        city: c.name.endsWith("- PE") ? "Carpina" : "Campos dos Goytacazes",
        state: c.name.endsWith("- PE") ? "PE" : "RJ",
      }))
    );
  }, [importMembrosWebUnits]);

  const importMembrosWebMembers = useCallback(
    async (
      rows: ParsedMembrosWebRow[],
      options?: { overwriteExistingFields?: boolean; autoCreateMissingUnits?: boolean; defaultStatus?: string }
    ) => {
      let resSummary = { createdCount: 0, updatedCount: 0, newUnitsCount: 0 };
      let detectedCongregations: string[] = [];

      const ok = await mutateStore((prev) => {
        const merged = mergeImportedMembersBatch(prev.members, rows, {
          defaultCongregation: unitsRef.current[0]?.name || "Igreja Sede",
          overwriteExistingFields: options?.overwriteExistingFields,
          defaultStatus: options?.defaultStatus,
        });
        resSummary.createdCount = merged.createdCount;
        resSummary.updatedCount = merged.updatedCount;
        detectedCongregations = merged.detectedCongregations;

        const nextAux = enrichAuxCatalogsFromImport(prev.auxCatalogs, {
          roles: merged.detectedRoles,
          professions: merged.detectedProfessions,
          neighborhoods: merged.detectedNeighborhoods,
          cities: merged.detectedCities,
        });

        return {
          ...prev,
          nextMatricula: merged.nextMatricula,
          members: merged.members,
          auxCatalogs: nextAux,
        };
      }, "Importação Membros Web concluída");

      if (!ok) return null;

      if (options?.autoCreateMissingUnits !== false && detectedCongregations.length > 0) {
        const existingNames = new Set(unitsRef.current.map((u) => u.name.trim().toLowerCase()));
        const missing = detectedCongregations
          .filter((name) => !existingNames.has(name.trim().toLowerCase()))
          .map((name, idx) => ({
            code: `IMP-${unitsRef.current.length + idx + 1}`,
            name,
            hierarchy: name.toUpperCase().includes("SEDE") ? "SEDE DE CAMPO" : "CONGREGACAO",
            status: "Ativa",
          }));
        if (missing.length > 0) {
          const unitRes = await importMembrosWebUnits(missing);
          resSummary.newUnitsCount = unitRes?.createdCount ?? 0;
        }
      }

      return resSummary;
    },
    [importMembrosWebUnits, mutateStore]
  );

  const congregationOptions = useMemo(() => {
    const set = new Set<string>();
    units.forEach((u) => {
      if (u.name?.trim()) set.add(u.name.trim());
    });
    store.catalogs.congregations.forEach((c) => {
      if (c?.trim()) set.add(c.trim());
    });
    if (set.size === 0) set.add("Igreja Sede");
    return [...set];
  }, [units, store.catalogs.congregations]);

  const value = useMemo<ChurchSecretariatContextValue>(
    () => ({
      contractId,
      clientName,
      moduleLevel: level,
      canWrite,
      isAdmin,
      loading,
      hasLoaded: loadedRef.current,
      saving,
      saveProgress,
      error,
      store,
      units,
      congregationOptions,
      operatorInfo,
      reload: loadAll,
      mutateStore,
      mutateUnits,
      upsertAuxItem,
      deleteAuxItem,
      replaceAuxOptionsByNames,
      mergeAuxItems,
      saveMember,
      deleteMember,
      mergeMembers,
      saveUnit,
      deleteUnit,
      saveCulto,
      deleteCulto,
      scheduleOccurrence,
      cancelScheduledOccurrence,
      confirmScheduledOccurrence,
      createTransfer,
      receiveTransfers,
      saveExternalConfig,
      submitExternalPerson,
      approveExternalSubmission,
      rejectExternalSubmission,
      savePastoralEvent,
      deletePastoralEvent,
      recordIssuedDocument,
      savePrayerRequest,
      deletePrayerRequest,
      savePastoralAppointment,
      deletePastoralAppointment,
      importMembrosWebMembers,
      importMembrosWebUnits,
      loadAdCamposUnitsPreset,
    }),
    [
      contractId,
      clientName,
      level,
      canWrite,
      isAdmin,
      loading,
      saving,
      saveProgress,
      error,
      store,
      units,
      congregationOptions,
      operatorInfo,
      loadAll,
      mutateStore,
      mutateUnits,
      upsertAuxItem,
      deleteAuxItem,
      replaceAuxOptionsByNames,
      mergeAuxItems,
      saveMember,
      deleteMember,
      mergeMembers,
      saveUnit,
      deleteUnit,
      saveCulto,
      deleteCulto,
      scheduleOccurrence,
      cancelScheduledOccurrence,
      confirmScheduledOccurrence,
      createTransfer,
      receiveTransfers,
      saveExternalConfig,
      submitExternalPerson,
      approveExternalSubmission,
      rejectExternalSubmission,
      savePastoralEvent,
      deletePastoralEvent,
      recordIssuedDocument,
      savePrayerRequest,
      deletePrayerRequest,
      savePastoralAppointment,
      deletePastoralAppointment,
      importMembrosWebMembers,
      importMembrosWebUnits,
      loadAdCamposUnitsPreset,
    ]
  );

  return <ChurchSecretariatContext.Provider value={value}>{children}</ChurchSecretariatContext.Provider>;
};

export function useChurchSecretariat(): ChurchSecretariatContextValue {
  const ctx = useContext(ChurchSecretariatContext);
  if (!ctx) {
    throw new Error("useChurchSecretariat deve ser usado dentro de ChurchSecretariatProvider");
  }
  return ctx;
}
