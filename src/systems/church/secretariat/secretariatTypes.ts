import type {
  ChurchMember,
  ChurchUnit,
  PastoralEvent,
  SecretariatAppMetrics,
  SecretariatCatalogs,
} from "../ChurchSecretariatPreview";

export type AuxCatalogKey =
  | "bairros"
  | "cidades"
  | "estados"
  | "paises"
  | "nacionalidades"
  | "grausInstrucao"
  | "profissoes"
  | "religioes"
  | "tiposPessoa"
  | "tiposTelefone"
  | "tiposAnexo"
  | "tiposAgenda"
  | "faixasEtarias"
  | "setoresRegionais"
  | "hierarquias"
  | "cargosEclesiasticos"
  | "ocorrencias"
  | "funcoesAdministrativas"
  | "estadosCivis"
  | "tiposAtendimento"
  | "motivosAtendimento"
  | "atendentes";

export interface AuxCatalogItem {
  id: string;
  code: string;
  name: string;
  sigla?: string;
  isWorker?: boolean;
  occurrenceType?: "Entrada" | "Normal" | "Saída";
  showInReports?: boolean;
  allowScheduling?: boolean;
  allowOthers?: boolean;
  allowTransfer?: boolean;
  promoteToRole?: string;
  minAge?: number;
  maxAge?: number;
  active?: boolean;
  createdBy?: string;
  createdAt?: string;
}

export interface MemberPhoneItem {
  id: string;
  type: string;
  ddd: string;
  number: string;
  whatsapp?: boolean;
}

export interface MemberFamilyLink {
  id: string;
  relatedMemberId?: string;
  relatedMatricula?: number;
  name: string;
  role?: string;
  relationship: string;
}

export interface MemberOccurrenceRecord {
  id: string;
  date: string;
  occurrenceCode?: string;
  occurrenceName: string;
  occurrenceType: "Entrada" | "Normal" | "Saída";
  locality?: string;
  notes?: string;
  createdBy?: string;
}

export interface MemberMeetingEventRecord {
  id: string;
  kind: "reuniao" | "evento";
  date: string;
  endDate?: string;
  title: string;
  present?: boolean;
  justified?: boolean;
  frequency?: string;
  notes?: string;
}

export interface MemberAttachmentMeta {
  id: string;
  type: string;
  fileName: string;
  sha256?: string;
  externalUrl?: string;
  addedAt: string;
}

export interface FullSecretariatMember extends ChurchMember {
  personCategory?: "membro" | "outro";
  nickname?: string;
  personType?: string;
  cep?: string;
  addressNumber?: string;
  complement?: string;
  state?: string;
  country?: string;
  phones?: MemberPhoneItem[];
  docType?: "CPF" | "Outros";
  educationLevel?: string;
  academicFormation?: string;
  rg?: string;
  rgIssuer?: string;
  rgIssueDate?: string;
  voterTitle?: string;
  voterZone?: string;
  voterSection?: string;
  conventionalMatricula?: string;
  birthOrMarriageCert?: string;
  reservist?: string;
  driverLicense?: string;
  bloodType?: string;
  birthplace?: string;
  birthState?: string;
  nationality?: string;
  originCountry?: string;
  religiousOrigin?: string;
  isFamilyHead?: boolean;
  adopterName?: string;
  fatherName?: string;
  motherName?: string;
  functions?: string[];
  groups?: string[];
  familyLinks?: MemberFamilyLink[];
  occurrences?: MemberOccurrenceRecord[];
  meetingsEvents?: MemberMeetingEventRecord[];
  attachments?: MemberAttachmentMeta[];
  photoUrl?: string;
  /** Caminho da foto na área privada de fotos (contrato/matrícula.jpg). */
  photoPath?: string;
  /** Sexo preenchido por estimativa (cargo e primeiro nome), ainda não conferido. */
  genderInferred?: boolean;
  statusReason?: string;
  createdBy?: string;
}

export interface ChurchServiceScheduleItem {
  id: string;
  dayOfWeek: string;
  time: string;
  description: string;
  churchName: string;
  bannerUrl?: string;
  notifyApp?: boolean;
}

export interface ChurchContactItem {
  id: string;
  startDate: string;
  endDate?: string;
  personName: string;
  roleFunction: string;
  status: "Ativo" | "Inativo";
}

export interface FullChurchUnit extends ChurchUnit {
  sectorRegional?: string;
  headquartersName?: string;
  foundationDate?: string;
  cnpj?: string;
  cep?: string;
  address?: string;
  addressNumber?: string;
  complement?: string;
  neighborhood?: string;
  state?: string;
  country?: string;
  latitude?: string;
  longitude?: string;
  phone1Type?: string;
  phone1Ddd?: string;
  phone1Number?: string;
  phone2Type?: string;
  phone2Ddd?: string;
  phone2Number?: string;
  email?: string;
  website?: string;
  closingDate?: string;
  propertyStatus?: string;
  notes?: string;
  /** Totais informados pelo sistema de origem (ficha da igreja), usados só como referência. */
  referenceActiveCount?: number;
  referenceInactiveCount?: number;
  serviceSchedules?: ChurchServiceScheduleItem[];
  contacts?: ChurchContactItem[];
  createdBy?: string;
  createdAt?: string;
}

export interface ScheduledOccurrenceItem {
  id: string;
  date: string;
  occurrenceCode?: string;
  occurrenceName: string;
  occurrenceType: "Entrada" | "Normal" | "Saída";
  memberId?: string;
  matricula?: number;
  memberName: string;
  memberRole?: string;
  congregation: string;
  locality: string;
  sameChurch: boolean;
  notes?: string;
  status: "pendente" | "confirmado" | "cancelado";
  confirmedAt?: string;
  confirmedBy?: string;
}

export interface PersonTransferItem {
  id: string;
  date: string;
  memberId: string;
  matricula?: number;
  memberName: string;
  memberRole?: string;
  originCongregation: string;
  destinationCongregation: string;
  occurrenceName: string;
  locality?: string;
  notes?: string;
  status: "pendente_recebimento" | "recebido" | "cancelado";
  receivedDate?: string;
  receivedOccurrence?: string;
  receivedBy?: string;
  createdBy?: string;
}

export interface ExternalPersonSubmission {
  id: string;
  submissionType: "inclusao" | "alteracao";
  submittedAt: string;
  matricula?: number;
  name: string;
  congregation: string;
  phone: string;
  email?: string;
  cpf?: string;
  birthDate?: string;
  gender?: "M" | "F";
  role?: string;
  address?: string;
  neighborhood?: string;
  city?: string;
  notes?: string;
  status: "pendente" | "aprovado_membro" | "aprovado_outro" | "rejeitado";
}

export interface ExternalFormConfig {
  enabled: boolean;
  defaultCongregation: string;
  welcomeTitle: string;
  welcomeInstructions: string;
  requireCpf: boolean;
  allowPhotoLink: boolean;
}

export interface IssuedDocumentRecord {
  id: string;
  kind:
    | "carta_mudanca"
    | "carta_recomendacao"
    | "carta_transferencia"
    | "credencial"
    | "credencial_digital"
    | "certificado_batismo"
    | "apresentacao_crianca"
    | "solicitacao_credencial";
  issuedAt: string;
  validUntil?: string;
  memberId?: string;
  matricula?: number;
  memberName: string;
  congregation: string;
  pastorName?: string;
  secretaryName?: string;
  includedFamilyNames?: string[];
  notes?: string;
  status: "emitido" | "pendente" | "aprovado";
  issuedBy?: string;
}

export interface PrayerRequestItem {
  id: string;
  date: string;
  requesterName: string;
  phone?: string;
  congregation: string;
  category: string;
  requestText: string;
  status: "aberto" | "em_oracao" | "respondido";
  assignedTo?: string;
}

export interface PastoralCareAppointment {
  id: string;
  date: string;
  time: string;
  personName: string;
  memberId?: string;
  phone?: string;
  congregation: string;
  attendantName: string;
  attendanceType: string;
  reason: string;
  notes?: string;
  status: "agendado" | "realizado" | "cancelado";
}

export interface ExtendedPastoralEvent extends PastoralEvent {
  endDate?: string;
  time?: string;
  agendaType?: string;
  congregation?: string;
}

export interface SecretariatFullStoreData {
  nextMatricula: number;
  members: FullSecretariatMember[];
  events: ExtendedPastoralEvent[];
  catalogs: SecretariatCatalogs;
  appMetrics: SecretariatAppMetrics;
  auxCatalogs: Record<AuxCatalogKey, AuxCatalogItem[]>;
  cultos: ChurchServiceScheduleItem[];
  scheduledOccurrences: ScheduledOccurrenceItem[];
  transfers: PersonTransferItem[];
  externalConfig: ExternalFormConfig;
  externalSubmissions: ExternalPersonSubmission[];
  issuedDocuments: IssuedDocumentRecord[];
  prayerRequests: PrayerRequestItem[];
  pastoralAppointments: PastoralCareAppointment[];
}

export type SecretariatReportNumber =
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16
  | 17
  | 18
  | 19
  | 20
  | 21
  | 22
  | 23
  | 24
  | 25;

export const SECRETARIAT_REPORT_TITLES: Record<
  SecretariatReportNumber,
  { menuLabel: string; tabTitle: string }
> = {
  1: { menuLabel: "1 - Igrejas", tabTitle: "Rel. Igrejas" },
  2: { menuLabel: "2 - Agendamentos do Culto", tabTitle: "Agendamentos do Culto" },
  3: { menuLabel: "3 - Agenda Pastoral", tabTitle: "Rel. Agenda Pastoral" },
  4: { menuLabel: "4 - Aniversariantes", tabTitle: "Aniversariantes" },
  5: { menuLabel: "5 - Aniversariantes do Dia", tabTitle: "Aniversariantes do Dia" },
  6: { menuLabel: "6 - Aniversariantes de Casamento", tabTitle: "Aniversariantes de Casamento" },
  7: { menuLabel: "7 - Pessoas", tabTitle: "Rel. Pessoas" },
  8: { menuLabel: "8 - Familiares", tabTitle: "Rel. Familiares" },
  9: { menuLabel: "9 - Mala Direta - Etiquetas", tabTitle: "Mala Direta - Etiquetas" },
  10: { menuLabel: "10 - Histórico de Ocorrência", tabTitle: "Histórico de Ocorrência" },
  11: { menuLabel: "11 - Agendamento de Ocorrência", tabTitle: "Rel. Agend. de Ocorrência" },
  12: { menuLabel: "12 - Anual de Ocorrências", tabTitle: "Anual de Ocorrências" },
  13: { menuLabel: "13 - Funções Ocupacionais", tabTitle: "Funções Ocupacionais" },
  14: { menuLabel: "14 - Faixa Etária", tabTitle: "Rel. Faixa Etária" },
  15: { menuLabel: "15 - Consulta Emissão de Documentos", tabTitle: "Emissão de Documentos" },
  16: { menuLabel: "16 - Estatística de Cargos", tabTitle: "Estatística de Cargos" },
  17: { menuLabel: "17 - Qtde Cadastros por Mês", tabTitle: "Qtde Cadastros por Mês" },
  18: { menuLabel: "18 - Transferências Pendentes", tabTitle: "Transferências Pendentes" },
  19: { menuLabel: "19 - Recebimentos Pendentes", tabTitle: "Recebimentos Pendentes" },
  20: { menuLabel: "20 - Usuários do Sistema", tabTitle: "Usuários do Sistema" },
  21: { menuLabel: "21 - Pessoas por Estado", tabTitle: "Pessoas por Estado" },
  22: { menuLabel: "22 - Igrejas por Estado", tabTitle: "Igrejas por Estado" },
  23: { menuLabel: "23 - Gráfico - Estatística de Cargos", tabTitle: "Gráfico Estat. Cargos" },
  24: { menuLabel: "24 - Ranking de Ocorrência", tabTitle: "Ranking de Ocorrência" },
  25: { menuLabel: "25 - Histórico de Crescimento", tabTitle: "Histórico de Crescimento" },
};

export const AUX_CATALOG_LABELS: Record<AuxCatalogKey, string> = {
  bairros: "Bairros",
  cidades: "Cidades",
  estados: "Estados",
  paises: "Países",
  nacionalidades: "Nacionalidades",
  grausInstrucao: "Grau de Instrução",
  profissoes: "Profissões",
  religioes: "Religiões",
  tiposPessoa: "Tipos de Pessoa",
  tiposTelefone: "Tipos de Telefone",
  tiposAnexo: "Tipos de Anexo",
  tiposAgenda: "Tipos de Agenda",
  faixasEtarias: "Faixa Etária",
  setoresRegionais: "Setor/Regional",
  hierarquias: "Hierarquia",
  cargosEclesiasticos: "Cargos Eclesiásticos",
  ocorrencias: "Ocorrências",
  funcoesAdministrativas: "Funções na Igreja",
  estadosCivis: "Estado Civil",
  tiposAtendimento: "Tipos de Atendimento",
  motivosAtendimento: "Motivos de Atendimento",
  atendentes: "Atendentes Pastorais",
};
