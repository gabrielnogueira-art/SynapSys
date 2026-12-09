import {
  createContext,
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
import { resolveEffectiveCongregation } from "@/systems/church/churchMetrics";
import {
  deriveCatalogsFromStructured,
  makeDefaultFullTreasuryData,
  normalizeFullTreasuryData,
} from "./treasuryDefaults";
import { isDateLockedByClosing } from "./treasuryEngine";
import {
  TreasuryClosingLock,
  TreasuryEntry,
  TreasuryFullStoreData,
  TreasuryScheduleItem,
} from "./treasuryTypes";

export interface TreasuryMemberRecord {
  id: string;
  matricula?: number;
  name: string;
  role: string;
  congregation: string;
  status: string;
  phone: string;
  email?: string;
  birthDate?: string;
  cpf?: string;
  address?: string;
  gender?: "M" | "F";
  profession?: string;
  createdAt?: string;
}

export interface TreasuryUnitRecord {
  id: string;
  code?: string;
  name: string;
  hierarchy?: string;
  city?: string;
  status?: string;
}

export interface WorkstationLaunchPrefs {
  congregation?: string;
  bankAccount?: string;
  department?: string;
  accountPlan?: string;
  documentType?: string;
  paymentMethod?: string;
  fixedDate?: string;
  fixedRef?: string;
  skipReceipt?: boolean;
  autoPrintWithoutConfirm?: boolean;
}

interface ChurchTreasuryContextValue {
  contractId: string;
  clientName: string;
  moduleLevel: string;
  canWrite: boolean;
  isAdmin: boolean;
  loading: boolean;
  saving: boolean;
  error: string | null;
  store: TreasuryFullStoreData;
  members: TreasuryMemberRecord[];
  units: TreasuryUnitRecord[];
  congregationsList: string[];
  effectiveCongregation: {
    congregation: string;
    source: "usuario" | "predefinicao" | "padrao";
    lockedByUser: boolean;
  };
  operatorInfo: { name: string; email: string };
  workstationPrefs: WorkstationLaunchPrefs;
  saveWorkstationPrefs: (prefs: WorkstationLaunchPrefs) => void;
  mutateStore: (
    updater: (prev: TreasuryFullStoreData) => TreasuryFullStoreData,
    toastTitle?: string
  ) => Promise<boolean>;
  validateUnlockedDate: (congregation: string, isoDate: string) => boolean;
  addEntries: (
    newEntries: Omit<TreasuryEntry, "id" | "launchNumber" | "createdAtIso" | "createdByName" | "createdByEmail">[],
    options?: { generateReceiptNumbers?: boolean; toastTitle?: string }
  ) => Promise<TreasuryEntry[] | null>;
  updateEntry: (updated: TreasuryEntry) => Promise<boolean>;
  deleteEntry: (entryId: string) => Promise<boolean>;
  addSchedules: (
    items: Omit<TreasuryScheduleItem, "id" | "launchNumber" | "createdAtIso" | "createdByName">[],
    toastTitle?: string
  ) => Promise<TreasuryScheduleItem[] | null>;
  settleScheduleItem: (
    scheduleId: string,
    params: { paidDate: string; paidAmount: number; bankAccount?: string; paymentMethod?: string }
  ) => Promise<TreasuryEntry | null>;
  closeExercise: (congregation: string, closedUntilDate: string) => Promise<boolean>;
  reverseExercise: (congregation: string, newClosedUntilDate?: string) => Promise<boolean>;
}

const ChurchTreasuryContext = createContext<ChurchTreasuryContextValue | null>(null);

const COOKIE_STORAGE_PREFIX = "synapsys_treasury_cookie_v1_";

export const ChurchTreasuryProvider = ({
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

  const [store, setStore] = useState<TreasuryFullStoreData>(() =>
    makeDefaultFullTreasuryData(clientName)
  );
  const [members, setMembers] = useState<TreasuryMemberRecord[]>([]);
  const [units, setUnits] = useState<TreasuryUnitRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const storeRef = useRef<TreasuryFullStoreData>(store);
  const revisionRef = useRef<string | null>(null);
  const readyRef = useRef(false);
  const savingLockRef = useRef(false);

  const cookieKey = `${COOKIE_STORAGE_PREFIX}${contractId}`;
  const [workstationPrefs, setWorkstationPrefs] = useState<WorkstationLaunchPrefs>(() => {
    try {
      const raw = localStorage.getItem(cookieKey);
      return raw ? (JSON.parse(raw) as WorkstationLaunchPrefs) : {};
    } catch {
      return {};
    }
  });

  const saveWorkstationPrefs = useCallback(
    (prefs: WorkstationLaunchPrefs) => {
      setWorkstationPrefs(prefs);
      try {
        localStorage.setItem(cookieKey, JSON.stringify(prefs));
      } catch {
        // ignore storage quota errors
      }
    },
    [cookieKey]
  );

  const operatorInfo = useMemo(() => {
    if (session.mode === "client") {
      return { name: session.userName || "Operador", email: session.userEmail || "" };
    }
    if (access.signedIn) {
      return {
        name: access.userName || access.userEmail || "Tesoureiro",
        email: access.userEmail || "",
      };
    }
    return { name: "Administrador", email: "" };
  }, [session, access]);

  const loadAll = useCallback(async () => {
    const [trRes, memRes, unitRes] = await Promise.all([
      supabase
        .from("platform_module_data")
        .select("data,updated_at")
        .eq("contract_id", contractId)
        .eq("module_key", "church_treasury")
        .maybeSingle(),
      supabase
        .from("platform_module_data")
        .select("data")
        .eq("contract_id", contractId)
        .eq("module_key", "church_members")
        .maybeSingle(),
      supabase
        .from("platform_module_data")
        .select("data")
        .eq("contract_id", contractId)
        .eq("module_key", "church_units")
        .maybeSingle(),
    ]);

    if (trRes.error) {
      setError("Não foi possível carregar os dados financeiros deste contrato.");
      setLoading(false);
      return;
    }

    const normalized = normalizeFullTreasuryData(trRes.data?.data ?? null, clientName);
    revisionRef.current = trRes.data?.updated_at ?? null;
    storeRef.current = normalized;
    setStore(normalized);

    // Parse members
    const rawMem = memRes.data?.data;
    const memArr: TreasuryMemberRecord[] = Array.isArray(rawMem)
      ? (rawMem as unknown as TreasuryMemberRecord[])
      : rawMem && typeof rawMem === "object" && Array.isArray((rawMem as { members?: unknown[] }).members)
      ? ((rawMem as unknown as { members: TreasuryMemberRecord[] }).members)
      : [];
    setMembers(memArr);

    // Parse units
    const rawUnits = unitRes.data?.data;
    const unitArr: TreasuryUnitRecord[] = Array.isArray(rawUnits)
      ? (rawUnits as unknown as TreasuryUnitRecord[])
      : [];
    setUnits(unitArr);

    readyRef.current = true;
    setError(null);
    setLoading(false);
  }, [contractId, clientName]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void loadAll();

    const channel = supabase
      .channel(`treasury-suite-${contractId}-${crypto.randomUUID().slice(0, 8)}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "platform_module_data",
          filter: `contract_id=eq.${contractId}`,
        },
        () => {
          if (active && !savingLockRef.current) {
            void loadAll();
          }
        }
      )
      .subscribe();

    const onLocalSync = (ev: Event) => {
      const detail = (ev as CustomEvent<{ contractId?: string }>).detail;
      if (detail?.contractId === contractId && !savingLockRef.current) {
        void loadAll();
      }
    };
    window.addEventListener("platform-module-updated", onLocalSync);

    return () => {
      active = false;
      window.removeEventListener("platform-module-updated", onLocalSync);
      void supabase.removeChannel(channel);
    };
  }, [contractId, loadAll]);

  const congregationsList = useMemo(() => {
    const set = new Set<string>(["Igreja Sede"]);
    for (const c of store.catalogs.congregations) if (c.trim()) set.add(c.trim());
    for (const u of units) if (u.name?.trim()) set.add(u.name.trim());
    for (const m of members) if (m.congregation?.trim()) set.add(m.congregation.trim());
    for (const e of store.entries) if (e.congregation?.trim()) set.add(e.congregation.trim());
    return [...set];
  }, [store.catalogs.congregations, store.entries, units, members]);

  const effectiveCongregation = useMemo(() => {
    const resolved = resolveEffectiveCongregation({
      sessionCongregation: session.mode === "client" ? session.assignedCongregation : null,
      accessCongregation: access.assignedCongregation,
      configuredDefault: workstationPrefs.congregation || store.defaults.defaultCongregation,
      fallback: congregationsList[0] || "Igreja Sede",
    });
    return {
      ...resolved,
      lockedByUser: resolved.source === "usuario" && !isAdmin,
    };
  }, [session, access.assignedCongregation, workstationPrefs.congregation, store.defaults.defaultCongregation, congregationsList, isAdmin]);

  /**
   * Salva em platform_module_data ('church_treasury') com retry automático em caso
   * de concorrência otimista (2 operadores lançando simultaneamente).
   */
  const mutateStore = useCallback(
    async (
      updater: (prev: TreasuryFullStoreData) => TreasuryFullStoreData,
      toastTitle = "Dados salvos"
    ): Promise<boolean> => {
      if (!readyRef.current) {
        toast({ variant: "destructive", title: "Aguarde o carregamento inicial da tesouraria." });
        return false;
      }
      if (savingLockRef.current) {
        toast({ variant: "destructive", title: "Salvamento em andamento, aguarde um instante." });
        return false;
      }

      savingLockRef.current = true;
      setSaving(true);
      try {
        for (let attempt = 0; attempt < 2; attempt++) {
          const baseState = storeRef.current;
          const rawNext = updater(baseState);
          const nextState: TreasuryFullStoreData = {
            ...rawNext,
            catalogs: deriveCatalogsFromStructured({
              checkingAccounts: rawNext.checkingAccounts,
              departmentItems: rawNext.departmentItems,
              documentTypeItems: rawNext.documentTypeItems,
              chartOfAccounts: rawNext.chartOfAccounts,
              existingCatalogs: {
                ...rawNext.catalogs,
                congregations: congregationsList,
              },
            }),
          };

          const payload = {
            contract_id: contractId,
            module_key: "church_treasury",
            data: nextState as never,
          };

          const res = revisionRef.current
            ? await supabase
                .from("platform_module_data")
                .update({ data: payload.data })
                .eq("contract_id", contractId)
                .eq("module_key", "church_treasury")
                .eq("updated_at", revisionRef.current)
                .select("updated_at")
                .maybeSingle()
            : await supabase
                .from("platform_module_data")
                .insert(payload)
                .select("updated_at")
                .single();

          if (!res.error && res.data) {
            revisionRef.current = res.data.updated_at;
            storeRef.current = nextState;
            setStore(nextState);
            window.dispatchEvent(
              new CustomEvent("platform-module-updated", {
                detail: { contractId, moduleKey: "church_treasury" },
              })
            );
            if (toastTitle) toast({ title: toastTitle });
            return true;
          }

          // Em caso de conflito de updated_at, recarrega o estado mais recente do banco e reaplica o updater!
          const fresh = await supabase
            .from("platform_module_data")
            .select("data,updated_at")
            .eq("contract_id", contractId)
            .eq("module_key", "church_treasury")
            .maybeSingle();
          if (fresh.data) {
            revisionRef.current = fresh.data.updated_at;
            storeRef.current = normalizeFullTreasuryData(fresh.data.data, clientName);
          } else {
            break;
          }
        }

        throw new Error("Não foi possível persistir os dados no banco. Verifique sua conexão e permissão.");
      } catch (err) {
        toast({
          variant: "destructive",
          title: "Alteração não salva",
          description: err instanceof Error ? err.message : "Tente novamente.",
        });
        return false;
      } finally {
        savingLockRef.current = false;
        setSaving(false);
      }
    },
    [contractId, clientName, congregationsList, toast]
  );

  const validateUnlockedDate = useCallback(
    (congregation: string, isoDate: string): boolean => {
      const check = isDateLockedByClosing(storeRef.current.closings, congregation, isoDate);
      if (check.locked) {
        toast({
          variant: "destructive",
          title: "Período Contábil Encerrado",
          description: `O caixa de "${congregation}" está encerrado até ${check.closedUntil
            ?.split("-")
            .reverse()
            .join("/")}. Não são permitidas inclusões, edições ou exclusões com data igual ou anterior.`,
        });
        return false;
      }
      return true;
    },
    [toast]
  );

  const addEntries = useCallback(
    async (
      newEntries: Omit<
        TreasuryEntry,
        "id" | "launchNumber" | "createdAtIso" | "createdByName" | "createdByEmail"
      >[],
      options?: { generateReceiptNumbers?: boolean; toastTitle?: string }
    ): Promise<TreasuryEntry[] | null> => {
      if (!canWrite || newEntries.length === 0) return null;
      for (const item of newEntries) {
        if (!validateUnlockedDate(item.congregation, item.date)) return null;
      }

      let createdBatch: TreasuryEntry[] = [];
      const ok = await mutateStore((prev) => {
        let seq = prev.nextReceiptSeq;
        let launchNum = prev.nextLaunchNumber;
        const nowIso = new Date().toISOString();

        createdBatch = newEntries.map((raw) => {
          const ln = launchNum++;
          const wantReceipt =
            options?.generateReceiptNumbers !== false && raw.type === "entrada";
          const recNum =
            raw.receiptNumber ||
            (wantReceipt ? String(seq++).padStart(6, "0") : undefined);

          return {
            ...raw,
            id: `lcto-${crypto.randomUUID()}`,
            launchNumber: ln,
            receiptNumber: recNum,
            documentNumber: raw.documentNumber || recNum || String(ln),
            createdAtIso: nowIso,
            createdByName: operatorInfo.name,
            createdByEmail: operatorInfo.email,
          };
        });

        return {
          ...prev,
          nextReceiptSeq: seq,
          nextLaunchNumber: launchNum,
          entries: [...createdBatch, ...prev.entries],
        };
      }, options?.toastTitle ?? "Lançamento(s) gravado(s) com sucesso");

      return ok ? createdBatch : null;
    },
    [canWrite, validateUnlockedDate, mutateStore, operatorInfo]
  );

  const updateEntry = useCallback(
    async (updated: TreasuryEntry): Promise<boolean> => {
      if (!canWrite) return false;
      const existing = storeRef.current.entries.find((e) => e.id === updated.id);
      if (existing && !validateUnlockedDate(existing.congregation, existing.date)) {
        return false;
      }
      if (!validateUnlockedDate(updated.congregation, updated.date)) {
        return false;
      }
      return mutateStore(
        (prev) => ({
          ...prev,
          entries: prev.entries.map((e) => (e.id === updated.id ? updated : e)),
        }),
        "Lançamento atualizado"
      );
    },
    [canWrite, validateUnlockedDate, mutateStore]
  );

  const deleteEntry = useCallback(
    async (entryId: string): Promise<boolean> => {
      if (!canWrite) return false;
      const existing = storeRef.current.entries.find((e) => e.id === entryId);
      if (!existing) return false;
      if (!validateUnlockedDate(existing.congregation, existing.date)) {
        return false;
      }
      return mutateStore(
        (prev) => ({
          ...prev,
          entries: prev.entries.filter(
            (e) =>
              e.id !== entryId &&
              (!existing.transferPairId || e.transferPairId !== existing.transferPairId)
          ),
        }),
        "Lançamento excluído"
      );
    },
    [canWrite, validateUnlockedDate, mutateStore]
  );

  const addSchedules = useCallback(
    async (
      items: Omit<
        TreasuryScheduleItem,
        "id" | "launchNumber" | "createdAtIso" | "createdByName"
      >[],
      toastTitle = "Programação financeira salva"
    ): Promise<TreasuryScheduleItem[] | null> => {
      if (!canWrite || items.length === 0) return null;
      let created: TreasuryScheduleItem[] = [];
      const ok = await mutateStore((prev) => {
        let ln = prev.nextLaunchNumber;
        const nowIso = new Date().toISOString();
        created = items.map((raw) => ({
          ...raw,
          id: `prg-${crypto.randomUUID()}`,
          launchNumber: ln++,
          createdAtIso: nowIso,
          createdByName: operatorInfo.name,
        }));
        return {
          ...prev,
          nextLaunchNumber: ln,
          schedules: [...created, ...prev.schedules],
        };
      }, toastTitle);
      return ok ? created : null;
    },
    [canWrite, mutateStore, operatorInfo.name]
  );

  const settleScheduleItem = useCallback(
    async (
      scheduleId: string,
      params: {
        paidDate: string;
        paidAmount: number;
        bankAccount?: string;
        paymentMethod?: string;
      }
    ): Promise<TreasuryEntry | null> => {
      if (!canWrite) return null;
      const target = storeRef.current.schedules.find((s) => s.id === scheduleId);
      if (!target || target.status === "baixado") return null;
      if (!validateUnlockedDate(target.congregation, params.paidDate)) return null;

      let settledEntry: TreasuryEntry | null = null;
      const ok = await mutateStore((prev) => {
        let seq = prev.nextReceiptSeq;
        const ln = prev.nextLaunchNumber;
        const isReceipt = target.type === "receber";
        const recNum = isReceipt ? String(seq++).padStart(6, "0") : undefined;
        settledEntry = {
          id: `lcto-${crypto.randomUUID()}`,
          launchNumber: ln,
          receiptNumber: recNum,
          documentNumber: target.documentNumber || recNum || String(ln),
          date: params.paidDate,
          referenceMonth: target.referenceMonth || params.paidDate.slice(0, 7),
          type: isReceipt ? "entrada" : "saida",
          accountPlanCode: target.accountPlanCode,
          category: target.category,
          department: target.department,
          documentType: target.documentType,
          bankAccount: params.bankAccount || target.bankAccount,
          paymentMethod: params.paymentMethod || target.paymentMethod || "PIX",
          contributorMemberId: target.memberId,
          contributorMatricula: target.memberMatricula,
          contributorName: target.personType === "Pessoa" ? target.personName : undefined,
          contributorRole: target.personRole,
          supplierName: target.personType === "Fornecedor" ? target.personName : undefined,
          description: `${target.description} (Baixa Doc ${target.documentNumber})`,
          congregation: target.congregation,
          amount: params.paidAmount,
          origin: "programacao",
          createdAtIso: new Date().toISOString(),
          createdByName: operatorInfo.name,
          createdByEmail: operatorInfo.email,
        };

        return {
          ...prev,
          nextReceiptSeq: seq,
          nextLaunchNumber: ln + 1,
          entries: [settledEntry, ...prev.entries],
          schedules: prev.schedules.map((s) =>
            s.id === scheduleId
              ? {
                  ...s,
                  status: "baixado",
                  paidDate: params.paidDate,
                  paidAmount: params.paidAmount,
                  settledEntryId: settledEntry!.id,
                }
              : s
          ),
        };
      }, "Título baixado e efetivado no livro-caixa!");

      return ok ? settledEntry : null;
    },
    [canWrite, validateUnlockedDate, mutateStore, operatorInfo]
  );

  const closeExercise = useCallback(
    async (congregation: string, closedUntilDate: string): Promise<boolean> => {
      if (!canWrite) return false;
      const scope = congregation || "TODAS";
      return mutateStore((prev) => {
        const prevLock = prev.closings.find(
          (c) => c.congregation.toLowerCase() === scope.toLowerCase()
        );
        const nowIso = new Date().toISOString();
        const nextLock: TreasuryClosingLock = {
          congregation: scope,
          closedUntilDate,
          updatedBy: operatorInfo.name,
          updatedAt: nowIso,
        };
        const others = prev.closings.filter(
          (c) => c.congregation.toLowerCase() !== scope.toLowerCase()
        );
        return {
          ...prev,
          closings: [...others, nextLock],
          closingLogs: [
            {
              id: `clog-${crypto.randomUUID().slice(0, 8)}`,
              action: "encerramento",
              congregation: scope,
              previousClosedUntil: prevLock?.closedUntilDate,
              newClosedUntil: closedUntilDate,
              performedBy: operatorInfo.name,
              performedAt: nowIso,
            },
            ...prev.closingLogs,
          ],
        };
      }, `Exercício encerrado até ${closedUntilDate.split("-").reverse().join("/")}`);
    },
    [canWrite, mutateStore, operatorInfo.name]
  );

  const reverseExercise = useCallback(
    async (congregation: string, newClosedUntilDate?: string): Promise<boolean> => {
      if (!isAdmin) {
        toast({
          variant: "destructive",
          title: "Permissão restrita",
          description: "Apenas administradores da Tesouraria podem estornar um fechamento contábil.",
        });
        return false;
      }
      const scope = congregation || "TODAS";
      return mutateStore((prev) => {
        const prevLock = prev.closings.find(
          (c) => c.congregation.toLowerCase() === scope.toLowerCase()
        );
        const nowIso = new Date().toISOString();
        const others = prev.closings.filter(
          (c) => c.congregation.toLowerCase() !== scope.toLowerCase()
        );
        const nextClosings = newClosedUntilDate
          ? [
              ...others,
              {
                congregation: scope,
                closedUntilDate: newClosedUntilDate,
                updatedBy: operatorInfo.name,
                updatedAt: nowIso,
              },
            ]
          : others;

        return {
          ...prev,
          closings: nextClosings,
          closingLogs: [
            {
              id: `clog-${crypto.randomUUID().slice(0, 8)}`,
              action: "estorno",
              congregation: scope,
              previousClosedUntil: prevLock?.closedUntilDate,
              newClosedUntil: newClosedUntilDate || undefined,
              performedBy: operatorInfo.name,
              performedAt: nowIso,
            },
            ...prev.closingLogs,
          ],
        };
      }, "Estorno de fechamento efetuado com sucesso!");
    },
    [isAdmin, mutateStore, operatorInfo.name, toast]
  );

  const value = useMemo<ChurchTreasuryContextValue>(
    () => ({
      contractId,
      clientName,
      moduleLevel: level,
      canWrite,
      isAdmin,
      loading,
      saving,
      error,
      store,
      members,
      units,
      congregationsList,
      effectiveCongregation,
      operatorInfo,
      workstationPrefs,
      saveWorkstationPrefs,
      mutateStore,
      validateUnlockedDate,
      addEntries,
      updateEntry,
      deleteEntry,
      addSchedules,
      settleScheduleItem,
      closeExercise,
      reverseExercise,
    }),
    [
      contractId,
      clientName,
      level,
      canWrite,
      isAdmin,
      loading,
      saving,
      error,
      store,
      members,
      units,
      congregationsList,
      effectiveCongregation,
      operatorInfo,
      workstationPrefs,
      saveWorkstationPrefs,
      mutateStore,
      validateUnlockedDate,
      addEntries,
      updateEntry,
      deleteEntry,
      addSchedules,
      settleScheduleItem,
      closeExercise,
      reverseExercise,
    ]
  );

  return (
    <ChurchTreasuryContext.Provider value={value}>
      {children}
    </ChurchTreasuryContext.Provider>
  );
};

export function useChurchTreasury(): ChurchTreasuryContextValue {
  const ctx = useContext(ChurchTreasuryContext);
  if (!ctx) {
    throw new Error("useChurchTreasury must be used inside ChurchTreasuryProvider");
  }
  return ctx;
}
