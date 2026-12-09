import type { SecretariatCatalogs } from "../ChurchSecretariatPreview";
import {
  AuxCatalogItem,
  AuxCatalogKey,
  FullChurchUnit,
  FullSecretariatMember,
  SecretariatFullStoreData,
} from "./secretariatTypes";

const SEED_ISO = "2026-01-01T08:00:00.000Z";

function mkSimple(prefix: string, items: string[]): AuxCatalogItem[] {
  return items.map((name, idx) => ({
    id: `${prefix}-${idx + 1}`,
    code: String(idx + 1),
    name,
    active: true,
    createdBy: "SISTEMA",
    createdAt: SEED_ISO,
  }));
}

export const DEFAULT_AUX_CATALOGS: Record<AuxCatalogKey, AuxCatalogItem[]> = {
  bairros: mkSimple("bai", ["Centro", "Parque Alvorada", "Parque Aurora", "Parque Califórnia", "Parque Guarus", "Jardim Carioca"]),
  cidades: mkSimple("cid", ["Campos dos Goytacazes", "Rio de Janeiro", "Niterói", "Macaé", "São João da Barra", "Itaperuna"]),
  estados: [
    { id: "est-rj", code: "RJ", sigla: "RJ", name: "Rio de Janeiro", active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "est-sp", code: "SP", sigla: "SP", name: "São Paulo", active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "est-mg", code: "MG", sigla: "MG", name: "Minas Gerais", active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "est-es", code: "ES", sigla: "ES", name: "Espírito Santo", active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "est-pe", code: "PE", sigla: "PE", name: "Pernambuco", active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "est-ba", code: "BA", sigla: "BA", name: "Bahia", active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
  ],
  paises: [{ id: "pai-1", code: "55", sigla: "BR", name: "Brasil", active: true, createdBy: "SISTEMA", createdAt: SEED_ISO }],
  nacionalidades: mkSimple("nac", ["Brasileira", "Estrangeira", "Naturalizada"]),
  grausInstrucao: mkSimple("gra", [
    "Não Consta",
    "Não Alfabetizado",
    "Ensino Fundamental Incompleto",
    "Ensino Fundamental Completo",
    "Ensino Médio Incompleto",
    "Nível Médio",
    "Estudante",
    "Superior Incompleto",
    "Superior",
    "Pós-Graduação / Mestrado",
  ]),
  profissoes: mkSimple("pro", [
    "ESTUDANTE",
    "DO LAR",
    "AUTÔNOMO(A)",
    "PINTOR PREDIAL",
    "MOTORISTA",
    "PEDREIRO",
    "DOMÉSTICA",
    "APOSENTADO(A)",
    "PROFESSOR(A)",
    "COMERCIANTE",
    "EMPRESÁRIO(A)",
    "SERVIDOR(A) PÚBLICO(A)",
    "SERVENTE",
  ]),
  religioes: mkSimple("rel", [
    "Evangélica — Assembleia de Deus",
    "Evangélica — Outras Denominações",
    "Católica",
    "Sem Religião Anterior",
    "Outras",
  ]),
  tiposPessoa: mkSimple("tpe", [
    "MEMBRO",
    "CONGREGADO",
    "AUXILIAR",
    "COOPERADOR",
    "DIÁCONO",
    "DIACONISA",
    "PRESBÍTERO",
    "EVANGELISTA",
    "MISSIONÁRIO",
    "MISSIONÁRIA",
    "PASTOR",
    "PASTORA",
    "PASTOR PRESIDENTE",
  ]),
  tiposTelefone: mkSimple("ttf", [
    "Celular",
    "Residência",
    "Comercial",
    "Igreja",
    "Pastor",
    "Recado",
    "Fax",
    "Outros",
  ]),
  tiposAnexo: mkSimple("tan", [
    "RG / CPF",
    "Certidão de Casamento",
    "Certidão de Batismo",
    "Carta de Mudança",
    "Comprovante de Residência",
    "Credencial",
  ]),
  tiposAgenda: mkSimple("tag", [
    "Culto Oficial",
    "Santa Ceia",
    "Reunião Ministerial",
    "Batismo nas Águas",
    "Congresso / Festividade",
    "Casamento",
    "Atendimento Pastoral",
  ]),
  faixasEtarias: [
    { id: "fx-1", code: "1", name: "Criança: 1 a 11 anos", minAge: 0, maxAge: 11, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "fx-2", code: "2", name: "Adolescente: 12 a 18 anos", minAge: 12, maxAge: 18, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "fx-3", code: "3", name: "Jovens: 18 a 35 anos", minAge: 18, maxAge: 35, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "fx-4", code: "4", name: "Adultos: 19 a 59 anos", minAge: 19, maxAge: 59, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "fx-5", code: "5", name: "Idosos: 60 a 150 anos", minAge: 60, maxAge: 150, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
  ],
  setoresRegionais: mkSimple("set", [
    "NÃO DECLARADO",
    "REGIONAL 01",
    "REGIONAL 02",
    "REGIONAL 08",
    "REGIONAL 09",
  ]),
  hierarquias: [
    { id: "hie-1", code: "1", sigla: "SC", name: "SEDE DE CAMPO", active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "hie-2", code: "2", sigla: "CG", name: "CONGREGACAO", active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "hie-3", code: "3", sigla: "SB", name: "SUB CONGREGACAO", active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
  ],
  cargosEclesiasticos: [
    { id: "crg-2", code: "2", sigla: "EV.", name: "EVANGELISTA", isWorker: true, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "crg-3", code: "3", sigla: "MSO", name: "MISSIONÁRIO", isWorker: true, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "crg-4", code: "4", sigla: "MSA", name: "MISSIONÁRIA", isWorker: true, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "crg-5", code: "5", sigla: "PB", name: "PRESBÍTERO", isWorker: true, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "crg-6", code: "6", sigla: "DC", name: "DIÁCONO", isWorker: true, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "crg-7", code: "7", sigla: "DCA", name: "DIACONISA", isWorker: true, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "crg-8", code: "8", sigla: "AUX.", name: "AUXILIAR", isWorker: true, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "crg-9", code: "9", sigla: "MB", name: "MEMBRO", isWorker: false, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "crg-10", code: "10", sigla: "CG", name: "CONGREGADO", isWorker: false, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "crg-11", code: "11", sigla: "PRª", name: "PASTORA", isWorker: true, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "crg-12", code: "12", sigla: "CP", name: "COOPERADORA", isWorker: true, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "crg-13", code: "13", sigla: "PR.", name: "PASTOR PRESIDENTE", isWorker: true, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "crg-14", code: "14", sigla: "PR", name: "PASTOR", isWorker: true, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
  ],
  ocorrencias: [
    { id: "oc-1", code: "1", name: "Conversão a Jesus Cristo", occurrenceType: "Normal", showInReports: true, allowScheduling: true, allowOthers: true, allowTransfer: false, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-2", code: "2", name: "Batismo nas águas", occurrenceType: "Entrada", showInReports: true, allowScheduling: true, allowOthers: true, allowTransfer: false, promoteToRole: "MEMBRO", active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-3", code: "3", name: "Batismo E. Santo", occurrenceType: "Normal", showInReports: true, allowScheduling: false, allowOthers: true, allowTransfer: false, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-4", code: "4", name: "Consagração Diácono", occurrenceType: "Normal", showInReports: true, allowScheduling: true, allowOthers: false, allowTransfer: false, promoteToRole: "DIÁCONO", active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-5", code: "5", name: "Consagração Presbítero", occurrenceType: "Normal", showInReports: true, allowScheduling: true, allowOthers: false, allowTransfer: false, promoteToRole: "PRESBÍTERO", active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-6", code: "6", name: "Consagração Evangelista", occurrenceType: "Normal", showInReports: true, allowScheduling: true, allowOthers: false, allowTransfer: false, promoteToRole: "EVANGELISTA", active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-7", code: "7", name: "Consagração Pastor", occurrenceType: "Normal", showInReports: true, allowScheduling: true, allowOthers: false, allowTransfer: false, promoteToRole: "PASTOR", active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-8", code: "8", name: "Consagração Missionário", occurrenceType: "Normal", showInReports: true, allowScheduling: true, allowOthers: false, allowTransfer: false, promoteToRole: "MISSIONÁRIO", active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-9", code: "9", name: "Exclusão", occurrenceType: "Saída", showInReports: true, allowScheduling: false, allowOthers: false, allowTransfer: false, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-10", code: "10", name: "Reconciliação", occurrenceType: "Entrada", showInReports: true, allowScheduling: true, allowOthers: true, allowTransfer: false, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-14", code: "14", name: "Falecimento (Óbito)", occurrenceType: "Saída", showInReports: true, allowScheduling: false, allowOthers: true, allowTransfer: false, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-16", code: "16", name: "Mudança", occurrenceType: "Saída", showInReports: true, allowScheduling: false, allowOthers: false, allowTransfer: true, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-17", code: "17", name: "União / Recepção por Carta", occurrenceType: "Entrada", showInReports: true, allowScheduling: true, allowOthers: false, allowTransfer: true, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-18", code: "18", name: "Consagração Diaconisa", occurrenceType: "Normal", showInReports: true, allowScheduling: true, allowOthers: false, allowTransfer: false, promoteToRole: "DIACONISA", active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-20", code: "20", name: "Consagração a Auxiliar", occurrenceType: "Normal", showInReports: true, allowScheduling: true, allowOthers: false, allowTransfer: false, promoteToRole: "AUXILIAR", active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-22", code: "22", name: "Desligamento", occurrenceType: "Saída", showInReports: true, allowScheduling: false, allowOthers: false, allowTransfer: false, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-23", code: "23", name: "Disciplinado", occurrenceType: "Saída", showInReports: true, allowScheduling: false, allowOthers: false, allowTransfer: false, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-25", code: "25", name: "Consagração Missionária", occurrenceType: "Normal", showInReports: true, allowScheduling: true, allowOthers: false, allowTransfer: false, promoteToRole: "MISSIONÁRIA", active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-117", code: "117", name: "SAÍDA SEM CARTA", occurrenceType: "Saída", showInReports: true, allowScheduling: false, allowOthers: false, allowTransfer: false, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-118", code: "118", name: "Visto Anual", occurrenceType: "Normal", showInReports: true, allowScheduling: true, allowOthers: false, allowTransfer: false, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-126", code: "126", name: "Transferência Interna - Saída", occurrenceType: "Saída", showInReports: true, allowScheduling: false, allowOthers: false, allowTransfer: true, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-205", code: "205", name: "Transferência Interna - Entrada", occurrenceType: "Entrada", showInReports: true, allowScheduling: false, allowOthers: false, allowTransfer: true, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
    { id: "oc-206", code: "206", name: "SAÍDA COM CARTA", occurrenceType: "Saída", showInReports: true, allowScheduling: false, allowOthers: false, allowTransfer: true, active: true, createdBy: "SISTEMA", createdAt: SEED_ISO },
  ],
  funcoesAdministrativas: mkSimple("fun", [
    "PASTOR PRESIDENTE",
    "DIRIGENTE LOCAL",
    "2º DIRIGENTE LOCAL",
    "DIRIGENTE DO CÍRCULO DE ORAÇÃO",
    "COORDENADOR DE REGIONAL",
    "SUPERINTENDENTE EBD",
    "LÍDER DOS DIÁCONOS E DIACONISAS",
    "LÍDER DOS ADOLESCENTES",
    "SECRETÁRIO GERAL",
    "SECRETÁRIO(A) LOCAL",
    "TESOUREIRO(A) GERAL",
    "TESOUREIRO(A) LOCAL",
    "REGENTE CONJ. MOCIDADE",
    "REGENTE CONJ. DAS IRMÃS",
    "LÍDER DE JOVENS LOCAL",
    "LÍDER DO DEPARTAMENTO INFANTIL",
  ]),
  estadosCivis: mkSimple("ecv", [
    "Não Consta",
    "Solteiro(a)",
    "Casado(a)",
    "Viúvo(a)",
    "Divorciado(a)",
    "Desquitado(a)",
    "Separado(a)",
    "União Estável",
    "Outros",
  ]),
  tiposAtendimento: mkSimple("tat", [
    "Aconselhamento Pastoral",
    "Visita Domiciliar",
    "Visita Hospitalar",
    "Oração / Intercessão",
    "Orientação Familiar / Casais",
    "Atendimento na Secretaria",
  ]),
  motivosAtendimento: mkSimple("mat", [
    "Família / Matrimônio",
    "Saúde / Enfermidade",
    "Aconselhamento Espiritual",
    "Situação Profissional / Financeira",
    "Acolhimento de Novo Convertido",
    "Reconciliação / Disciplina",
  ]),
  atendentes: mkSimple("ate", [
    "Pastor Presidente",
    "Pastor Auxiliar / Plantão",
    "Secretaria Pastoral",
    "Equipe de Intercessão",
  ]),
};

/**
 * Preset específico das 115 congregações da AD Campos (Min. de Madureira).
 * Isolado: NUNCA aplicado automaticamente a outros contratos; só carregado
 * quando solicitado explicitamente via Assistente de Migração no contrato da AD Campos.
 */
export const AD_CAMPOS_CONGREGATIONS_PRESET: Array<{
  code: string;
  name: string;
  sectorRegional: string;
  status: "Ativa" | "Inativa";
  hierarchy: string;
}> = [
  { code: "19-012-001", name: "IGREJA/SEDE", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "SEDE DE CAMPO" },
  { code: "00-000-035", name: "GALILEIA", sectorRegional: "REGIONAL 09", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19----", name: "DONANA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-0", name: "NOVA CANAÃ", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-002", name: "CONGREGAÇÃO BERSEBA", sectorRegional: "REGIONAL 09", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-003", name: "LÍRIO DOS VALES", sectorRegional: "NÃO DECLARADO", status: "Inativa", hierarchy: "SUB CONGREGACAO" },
  { code: "19-012-004", name: "BONSUCESSO", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-005", name: "BETESDA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-006", name: "CONSELHEIRO JOSINO", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-007", name: "CUSTODÓPOLIS", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-008", name: "CANAÃ", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-010", name: "FAROL", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-011", name: "FAZENDA OPINIÃO", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-012", name: "BEREIA (Ant. Fazendinha)", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-013", name: "PARQUE VIENA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-014", name: "GOYTACAZES", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-015", name: "GUANDÚ", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-016", name: "MONTE MORIÁ", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-017", name: "ITERERÉ", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-018", name: "GETSÊMANI", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-019", name: "CAJUEIRO - LAGOA DE CIMA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-020", name: "JACARANDA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-021", name: "MURUNDÚ", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-023", name: "NOVO JOCKEY", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-024", name: "PARQUE ALDEIA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-025", name: "PARQUE ALVORADA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-026", name: "PARQUE AURORA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-027", name: "PARQUE CALIFÓRNIA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-028", name: "PARQUE ELDORADO", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-029", name: "PARQUE GUARUS", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-030", name: "JARDIM CEASA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-031", name: "PARQUE NOVA BRASÍLIA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-032", name: "PARQUE PRAZERES", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-033", name: "PARQUE PRESIDENTE VARGAS", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-034", name: "SIDOM", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-035", name: "PARQUE CIDADE LUZ", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-036", name: "PENHA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-037", name: "PERNAMBUCA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-038", name: "FILADELFIA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-039", name: "VENDA NOVA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-040", name: "JARDIM AEROPORTO", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-041", name: "PARQUE SANTOS DUMONT", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-042", name: "BELEM", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-043", name: "RIBEIRO DO AMARO", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-044", name: "RIO DO NORTE", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-045", name: "RIO PRETO", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-046", name: "JORDÃO", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-047", name: "MONTE CARMELO", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-048", name: "BETEL", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-049", name: "MORRO DO CÔCO", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-050", name: "CARPINA - PE", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-051", name: "NOVA JERUSALEM", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-052", name: "SAPUCAIA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-053", name: "SATURNINO BRAGA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-054", name: "PENIEL", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-055", name: "TAPERA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-056", name: "ROSA DE SARON", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-057", name: "TRAVESSÃO DE CAMPOS", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-058", name: "TRÊS VENDAS", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-059", name: "URURAÍ", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-060", name: "VILA DA PRATA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-061", name: "IBITIOCA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-062", name: "PARQUE LEOPOLDINA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-063", name: "CODIM", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-064", name: "VILA NOVA DE CAMPOS", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-065", name: "PEDRA NEGRA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-066", name: "HORTO BELO", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-067", name: "MONTE TABOR", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-068", name: "MONTE SIÃO", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-069", name: "SÔSSEGO DO IMBÉ", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-070", name: "TERRA PROMETIDA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-071", name: "MONTE HERMOM", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-072", name: "JARDIM MACIEL", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-073", name: "USINA SANTA MARIA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-074", name: "MUTUM", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-075", name: "POMARES", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-076", name: "PONTA GROSSA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-077", name: "GILEADE", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-078", name: "NUMERO VAGO 2", sectorRegional: "NÃO DECLARADO", status: "Inativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-079", name: "NUMERO VAGO 1", sectorRegional: "NÃO DECLARADO", status: "Inativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-080", name: "AMARO VIANA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-081", name: "SALDANHA MARINHO", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-082", name: "ESTRADA NOVA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-083", name: "VALÃO DO BARRO", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-084", name: "NUMERO VAGO 3", sectorRegional: "NÃO DECLARADO", status: "Inativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-085", name: "MANOEL DE MORAES", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-086", name: "SANTA MARIA MADALENA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-087", name: "MONTE DAS OLIVEIRAS", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-088", name: "BARRA DO IMBÉ", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-089", name: "VISCONDE DO IMBÉ", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-090", name: "SÃO JOSÉ DA COROA GRANDE - PE", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-091", name: "LAGAMAR", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-092", name: "MUNDÉUS", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-093", name: "MONTE HOREBE", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-094", name: "TURF CLUBE", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-095", name: "CIDADE ALTA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-096", name: "BOA VISTA ITALIANA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-097", name: "LAGOA DAS PEDRAS", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-098", name: "QUILOMBO", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-099", name: "BOA VISTA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-100", name: "CAXETA", sectorRegional: "NÃO DECLARADO", status: "Inativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-101", name: "CAMPO LIMPO", sectorRegional: "NÃO DECLARADO", status: "Inativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-102", name: "JARDIM CARIOCA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-103", name: "JARDIM NEOPOLIS", sectorRegional: "NÃO DECLARADO", status: "Inativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-104", name: "PARQUE VEIGA", sectorRegional: "NÃO DECLARADO", status: "Inativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-105", name: "JOCKEY 2", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-106", name: "PARQUE IMPERIAL", sectorRegional: "NÃO DECLARADO", status: "Inativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-107", name: "VILA AMENDOEIRA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-108", name: "CHAVE DO PARAISO", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-109", name: "SILOÉ", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-110", name: "TOCOS", sectorRegional: "NÃO DECLARADO", status: "Inativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-111", name: "BARRA DA LAGOA DE CIMA", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-112", name: "CARABUÇÚ", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "CONGREGACAO" },
  { code: "19-012-200", name: "EFRAIM", sectorRegional: "NÃO DECLARADO", status: "Ativa", hierarchy: "SUB CONGREGACAO" },
  { code: "19-012-201", name: "PLANÍCIE", sectorRegional: "NÃO DECLARADO", status: "Inativa", hierarchy: "CONGREGACAO" },
];

export function deriveLegacySecretariatCatalogs(
  aux: Record<AuxCatalogKey, AuxCatalogItem[]>,
  existing?: Partial<SecretariatCatalogs>,
  units?: FullChurchUnit[]
): SecretariatCatalogs {
  const namesOf = (k: AuxCatalogKey, fallback: string[]) => {
    const arr = (aux[k] ?? []).filter((x) => x.active !== false).map((x) => x.name);
    return arr.length > 0 ? arr : fallback;
  };
  const unitNames = new Set<string>(existing?.congregations ?? ["Igreja Sede"]);
  (units ?? []).forEach((u) => {
    if (u.name?.trim()) unitNames.add(u.name.trim());
  });
  return {
    roles: namesOf("cargosEclesiasticos", ["MEMBRO", "AUXILIAR", "DIÁCONO", "PRESBÍTERO", "EVANGELISTA", "PASTOR"]),
    statuses: existing?.statuses?.length
      ? existing.statuses
      : ["Ativo", "Inativo", "Congregado", "Carta Emitida", "Transferido", "Afastado", "Falecido"],
    maritalStatuses: namesOf("estadosCivis", ["Solteiro(a)", "Casado(a)", "Viúvo(a)", "Divorciado(a)"]),
    congregations: [...unitNames],
    professions: namesOf("profissoes", ["ESTUDANTE", "DO LAR", "AUTÔNOMO(A)"]),
    unitHierarchies: namesOf("hierarquias", ["SEDE DE CAMPO", "CONGREGACAO", "SUB CONGREGACAO"]),
    unitStatuses: existing?.unitStatuses?.length ? existing.unitStatuses : ["Ativa", "Inativa"],
    documentTypes: existing?.documentTypes?.length
      ? existing.documentTypes
      : ["Carta de Mudança", "Carta de Recomendação", "Carta de Transferência", "Certificado de Batismo", "Apresentação de Criança", "Credencial"],
  };
}

export function makeDefaultFullSecretariatData(): SecretariatFullStoreData {
  return {
    nextMatricula: 1,
    members: [],
    events: [],
    catalogs: deriveLegacySecretariatCatalogs(DEFAULT_AUX_CATALOGS),
    appMetrics: { androidDownloads: 0, iosDownloads: 0 },
    auxCatalogs: DEFAULT_AUX_CATALOGS,
    cultos: [],
    scheduledOccurrences: [],
    transfers: [],
    externalConfig: {
      enabled: true,
      defaultCongregation: "Igreja Sede",
      welcomeTitle: "Cadastro Externo de Membros",
      welcomeInstructions: "Preencha seus dados abaixo para análise e validação pela Secretaria da Igreja.",
      requireCpf: false,
      allowPhotoLink: false,
    },
    externalSubmissions: [],
    issuedDocuments: [],
    prayerRequests: [],
    pastoralAppointments: [],
  };
}

export function normalizeFullSecretariatData(
  raw: unknown,
  units?: FullChurchUnit[]
): SecretariatFullStoreData {
  const base = makeDefaultFullSecretariatData();
  if (Array.isArray(raw)) {
    const members = (raw as FullSecretariatMember[]).map((m, i) => ({
      ...m,
      personCategory: m.personCategory ?? ("membro" as const),
      matricula: m.matricula ?? raw.length - i,
    }));
    const maxM = members.reduce((mx, m) => Math.max(mx, m.matricula ?? 0), 0);
    return {
      ...base,
      nextMatricula: maxM + 1,
      members,
      catalogs: deriveLegacySecretariatCatalogs(base.auxCatalogs, undefined, units),
    };
  }

  if (!raw || typeof raw !== "object") {
    return {
      ...base,
      catalogs: deriveLegacySecretariatCatalogs(base.auxCatalogs, undefined, units),
    };
  }

  const obj = raw as Partial<SecretariatFullStoreData>;
  const members: FullSecretariatMember[] = Array.isArray(obj.members)
    ? obj.members.map((m) => ({ ...m, personCategory: m.personCategory ?? "membro" }))
    : [];
  const maxM = members.reduce((mx, m) => Math.max(mx, m.matricula ?? 0), 0);

  const auxCatalogs: Record<AuxCatalogKey, AuxCatalogItem[]> = { ...DEFAULT_AUX_CATALOGS };
  if (obj.auxCatalogs && typeof obj.auxCatalogs === "object") {
    (Object.keys(DEFAULT_AUX_CATALOGS) as AuxCatalogKey[]).forEach((k) => {
      if (Array.isArray(obj.auxCatalogs?.[k]) && obj.auxCatalogs[k]!.length > 0) {
        auxCatalogs[k] = obj.auxCatalogs[k]!;
      }
    });
  }

  return {
    nextMatricula: Math.max(
      typeof obj.nextMatricula === "number" && obj.nextMatricula >= 1 ? obj.nextMatricula : 1,
      maxM + 1
    ),
    members,
    events: Array.isArray(obj.events) ? obj.events : [],
    appMetrics: {
      androidDownloads: Math.max(0, Number(obj.appMetrics?.androidDownloads) || 0),
      iosDownloads: Math.max(0, Number(obj.appMetrics?.iosDownloads) || 0),
      updatedAt: obj.appMetrics?.updatedAt,
    },
    auxCatalogs,
    catalogs: deriveLegacySecretariatCatalogs(auxCatalogs, obj.catalogs, units),
    cultos: Array.isArray(obj.cultos) ? obj.cultos : [],
    scheduledOccurrences: Array.isArray(obj.scheduledOccurrences) ? obj.scheduledOccurrences : [],
    transfers: Array.isArray(obj.transfers) ? obj.transfers : [],
    externalConfig: {
      ...base.externalConfig,
      ...(obj.externalConfig ?? {}),
    },
    externalSubmissions: Array.isArray(obj.externalSubmissions) ? obj.externalSubmissions : [],
    issuedDocuments: Array.isArray(obj.issuedDocuments) ? obj.issuedDocuments : [],
    prayerRequests: Array.isArray(obj.prayerRequests) ? obj.prayerRequests : [],
    pastoralAppointments: Array.isArray(obj.pastoralAppointments) ? obj.pastoralAppointments : [],
  };
}

export function normalizeFullUnits(raw: unknown): FullChurchUnit[] {
  if (!Array.isArray(raw)) return [];
  return (raw as FullChurchUnit[]).map((u, idx) => ({
    ...u,
    id: u.id || `un-${idx + 1}`,
    code: u.code || String(idx + 1),
    name: u.name || "Congregação",
    hierarchy: u.hierarchy || "CONGREGACAO",
    city: u.city || "-",
    status: u.status || "Ativa",
    sectorRegional: u.sectorRegional || "NÃO DECLARADO",
    serviceSchedules: Array.isArray(u.serviceSchedules) ? u.serviceSchedules : [],
    contacts: Array.isArray(u.contacts) ? u.contacts : [],
  }));
}
