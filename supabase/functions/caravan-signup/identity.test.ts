import { describe, expect, test } from "bun:test";
import { identityMatches } from "./identity";

const member = { birth_date: "1990-05-10", cpf: "123.456.789-09" };

describe("inscrição pública da caravana: prova de identidade", () => {
  test("aceita só quando nascimento e CPF conferem com o cadastro", () => {
    expect(identityMatches(member, { birthDate: "1990-05-10", cpf: "12345678909" })).toBe(true);
    expect(identityMatches(member, { birthDate: "1990-05-10", cpf: "123.456.789-09" })).toBe(true);
  });
  test("matrícula e nascimento sem o CPF certo não inscrevem outra pessoa", () => {
    expect(identityMatches(member, { birthDate: "1990-05-10", cpf: "11111111111" })).toBe(false);
    expect(identityMatches(member, { birthDate: "1990-05-10", cpf: "" })).toBe(false);
    expect(identityMatches(member, { birthDate: "1990-05-11", cpf: "12345678909" })).toBe(false);
  });
  test("cadastro sem CPF ou sem nascimento nunca é inscrito pelo link público", () => {
    expect(identityMatches({ birth_date: "1990-05-10", cpf: null }, { birthDate: "1990-05-10", cpf: "12345678909" })).toBe(false);
    expect(identityMatches({ birth_date: "1990-05-10", cpf: "RUA A, 10" }, { birthDate: "1990-05-10", cpf: "12345678909" })).toBe(false);
    expect(identityMatches({ birth_date: null, cpf: "12345678909" }, { birthDate: "1990-05-10", cpf: "12345678909" })).toBe(false);
    expect(identityMatches(null, { birthDate: "1990-05-10", cpf: "12345678909" })).toBe(false);
  });
});
