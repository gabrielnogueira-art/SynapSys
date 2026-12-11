import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { SecretariatAccess } from "./secretariatIntakeRules";
const EMPTY: SecretariatAccess = { scope: "none", canWrite: false };

export function useSecretariatAccess(contractId: string) {
  const [state, setState] = useState<{ access: SecretariatAccess; loading: boolean; error: string | null }>({ access: EMPTY, loading: true, error: null });
  const reload = useCallback(async () => {
    setState({ access: EMPTY, loading: true, error: null });
    const { data: session } = await supabase.auth.getSession();
    if (!session.session) { setState({ access: EMPTY, loading: false, error: null }); return; }
    const { data, error } = await supabase.rpc("secretariat_access", { _contract_id: contractId });
    const value = data as unknown as SecretariatAccess | null;
    setState({ access: !error && value ? value : EMPTY, loading: false, error: error?.message ?? null });
  }, [contractId]);
  useEffect(() => {
    void reload();
    const { data } = supabase.auth.onAuthStateChange(() => { setTimeout(() => void reload(), 0); });
    return () => data.subscription.unsubscribe();
  }, [reload]);
  return { ...state, reload };
}