import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ageInBrasilia, canOpenKids, canResubmitProposal, canReviewProposals, validateChild } from "./secretariatIntakeRules";

describe("acesso da primeira etapa da Secretaria", () => {
  it("congregação não homologa fichas nem acessa a Área Kids", () => {
    const a = { scope: "congregacao" as const, canWrite: true, congregation: "GALILEIA" };
    assert.equal(canReviewProposals(a), false);
    assert.equal(canOpenKids(a), false);
  });
  it("Sede homologa e acessa Kids; consulta não homologa", () => {
    assert.equal(canReviewProposals({ scope: "sede", canWrite: true }), true);
    assert.equal(canOpenKids({ scope: "sede", canWrite: true }), true);
    assert.equal(canReviewProposals({ scope: "sede", canWrite: false }), false);
  });
  it("somente o remetente reenvia uma proposta devolvida para correção", () => {
    assert.equal(canResubmitProposal("correcao", true), true);
    assert.equal(canResubmitProposal("pendente", true), false);
    assert.equal(canResubmitProposal("aprovado", true), false);
    assert.equal(canResubmitProposal("correcao", false), false);
  });
  it("cadastro Kids exige vínculo com responsável", () => {
    assert.ok(validateChild({ name: "Ana", birthDate: "2020-01-01", congregation: "GALILEIA", guardianId: "", relationship: "Mãe" }, new Date("2026-12-11T23:46:00Z")));
    assert.equal(validateChild({ name: "Ana", birthDate: "2020-01-01", congregation: "GALILEIA", guardianId: "m1", relationship: "Mãe" }, new Date("2026-12-11T23:46:00Z")), null);
  });
  it("menor de 18 e virada do aniversário usam Brasília", () => {
    assert.equal(ageInBrasilia("2008-12-12", new Date("2026-12-12T02:30:00Z")), 17);
    assert.equal(ageInBrasilia("2008-12-12", new Date("2026-12-12T03:00:00Z")), 18);
    assert.ok(validateChild({ name: "Ana", birthDate: "2008-12-12", congregation: "GALILEIA", guardianId: "m1", relationship: "Mãe" }, new Date("2026-12-12T03:00:00Z")));
  });
  it("datas inválidas ou futuras não são aceitas", () => {
    assert.equal(ageInBrasilia("2020-02-31", new Date("2026-12-11T23:46:00Z")), null);
    assert.equal(ageInBrasilia("2027-01-01", new Date("2026-12-11T23:46:00Z")), null);
  });
});