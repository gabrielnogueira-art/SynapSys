// Prova de identidade da inscrição pública: matrícula localiza o cadastro; nascimento e CPF precisam bater com ele.
// Sem CPF válido no cadastro não há como provar quem está inscrevendo, então a inscrição só é feita pela Secretaria.
export const onlyDigits = (value: unknown) => String(value ?? "").replace(/\D/g, "");

export function identityMatches(member: { birth_date?: string | null; cpf?: string | null } | null | undefined, input: { birthDate: string; cpf: string }) {
  if (!member?.birth_date || member.birth_date !== input.birthDate) return false;
  const onFile = onlyDigits(member.cpf);
  const given = onlyDigits(input.cpf);
  if (onFile.length !== 11 || given.length !== 11) return false;
  let diff = 0;
  for (let i = 0; i < 11; i++) diff |= onFile.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}
