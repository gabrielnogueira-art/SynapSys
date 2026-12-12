export interface SecretariatAccess {
  scope: "none" | "sede" | "congregacao";
  canWrite: boolean;
  congregation?: string;
}

export function canReviewProposals(access: SecretariatAccess) {
  return access.scope === "sede" && access.canWrite;
}

export function canOpenKids(access: SecretariatAccess) {
  return access.scope === "sede";
}

export function canResubmitProposal(status: string, isOwner: boolean) {
  return status === "correcao" && isOwner;
}

export function ageInBrasilia(birthDate: string, now = new Date()) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const [y, m, d] = today.split("-").map(Number);
  const [by, bm, bd] = birthDate.split("-").map(Number);
  if (!by || !bm || !bd || birthDate > today) return null;
  if (bm < 1 || bm > 12 || bd < 1 || bd > new Date(Date.UTC(by, bm, 0)).getUTCDate()) return null;
  const age = y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
  return Number.isFinite(age) ? age : null;
}

export function validateChild(input: { name: string; birthDate: string; congregation: string; guardianId: string; relationship: string }, now = new Date()) {
  if (!input.name.trim() || !input.congregation.trim() || !input.guardianId || !input.relationship.trim()) return "Informe nome, congregação, responsável e parentesco.";
  const age = ageInBrasilia(input.birthDate, now);
  if (age === null || age < 0 || age >= 18) return "Informe o nascimento de uma pessoa menor de 18 anos.";
  return null;
}