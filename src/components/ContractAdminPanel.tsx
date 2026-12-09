import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HierarchyTab } from "@/components/HierarchyTab";
import { BrandingTab } from "@/components/BrandingTab";
import { MasterApprovalsTab } from "@/components/MasterApprovalsTab";
import { useUserRole } from "@/hooks/useUserRole";

const STRUCTURE_ROLES = ["master", "igreja_mae", "igreja_sede", "admin_regional", "secretario_ebd"];
const BRANDING_ROLES = ["master", "igreja_mae"];

/** Quem pode abrir a Administração do contrato (estrutura, identidade e aprovações). */
export function canOpenContractAdmin(role: string | null | undefined): boolean {
  return !!role && STRUCTURE_ROLES.includes(role);
}

/**
 * Administração geral do contrato: vale para todos os módulos (EBD, Secretaria,
 * Tesouraria...), por isso fica fora da área da EBD.
 */
export const ContractAdminPanel = () => {
  const { role, loading } = useUserRole();
  const [tab, setTab] = useState("hierarchy");

  if (loading) return <p className="p-6 text-sm text-muted-foreground">Carregando...</p>;
  if (!canOpenContractAdmin(role)) {
    return (
      <p className="p-6 text-sm text-muted-foreground">
        Seu acesso não inclui a administração do contrato.
      </p>
    );
  }
  const canBrand = BRANDING_ROLES.includes(role as string);
  const isMaster = role === "master";

  return (
    <div className="space-y-4 p-4 md:p-6">
      <div>
        <h2 className="text-lg font-semibold">Administração do contrato</h2>
        <p className="text-xs text-muted-foreground">
          Estrutura de igrejas, identidade visual e aprovações — válidas para todos os módulos.
        </p>
      </div>
      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="hierarchy">Estrutura</TabsTrigger>
          {canBrand && <TabsTrigger value="branding">Identidade</TabsTrigger>}
          {isMaster && <TabsTrigger value="approvals">Aprovações</TabsTrigger>}
        </TabsList>
        <TabsContent value={tab} forceMount>
          {tab === "hierarchy" && <HierarchyTab />}
          {tab === "branding" && canBrand && <BrandingTab />}
          {tab === "approvals" && isMaster && <MasterApprovalsTab />}
        </TabsContent>
      </Tabs>
    </div>
  );
};
