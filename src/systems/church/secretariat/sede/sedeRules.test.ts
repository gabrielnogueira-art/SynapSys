import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ataLockProblem, consignmentSummary, isMinorOnTrip, ledgerBalance, missingTags, needsRestock, renderTemplate, seatsLeft, templateTags } from "./sedeRules";

describe("áreas da Igreja Sede", () => {
  it("certificado troca nome, cargo e motivo no texto padrão e aponta o que faltou", () => {
    const text = "Certificamos que {{nome}}, {{ cargo }}, {{motivo}}. {{nome}}";
    assert.deepEqual(templateTags(text), ["nome", "cargo", "motivo"]);
    assert.equal(renderTemplate(text, { nome: "Ana", cargo: "Diaconisa", motivo: "concluiu o curso" }), "Certificamos que Ana, Diaconisa, concluiu o curso. Ana");
    assert.deepEqual(missingTags(text, { nome: "Ana", cargo: " " }), ["cargo", "motivo"]);
  });
  it("jornais e revistas: valor total = quantidade x valor de cada um, com retirada e pagamento", () => {
    assert.deepEqual(consignmentSummary({ quantity: 20, unitPrice: 3.5, pickedUp: 0, paid: 0 }), { quantity: 20, pickedUp: 0, paid: 0, total: 70, balance: 70, payment: "Pendente", pickup: "Não retirado" });
    const partial = consignmentSummary({ quantity: 20, unitPrice: "3,5", pickedUp: 12, paid: 30 });
    assert.equal(partial.payment, "Parcial"); assert.equal(partial.pickup, "Parcial"); assert.equal(partial.balance, 40);
    const done = consignmentSummary({ quantity: 20, unitPrice: 3.5, pickedUp: 20, paid: 70 });
    assert.equal(done.payment, "Quitado"); assert.equal(done.pickup, "Retirado"); assert.equal(done.balance, 0);
  });
  it("estoque avisa reposição ao atingir o mínimo", () => {
    assert.equal(needsRestock({ quantity: 5, minimum: 5 }), true);
    assert.equal(needsRestock({ quantity: 6, minimum: 5 }), false);
    assert.equal(needsRestock({ quantity: 0, minimum: 0 }), false);
  });
  it("tesouraria do departamento soma entradas e saídas", () => {
    assert.deepEqual(ledgerBalance([{ type: "Entrada", amount: 100 }, { type: "Saída", amount: 30.5 }, { type: "Entrada", amount: "10" }]), { income: 110, expense: 30.5, balance: 79.5 });
  });
  it("caravana: recusadas e canceladas não ocupam vaga; sem limite quando vagas = 0", () => {
    assert.equal(seatsLeft(3, ["pendente", "confirmada", "recusada", "cancelada"]), 2);
    assert.equal(seatsLeft(1, ["pendente", "confirmada"]), 0);
    assert.equal(seatsLeft(1, ["pendente", "pendente"]), 1);
    assert.equal(seatsLeft(0, ["pendente"]), null);
  });
  it("menor de 18 no dia da viagem exige autorização", () => {
    assert.equal(isMinorOnTrip("2009-03-10", "2027-03-09"), true);
    assert.equal(isMinorOnTrip("2009-03-10", "2027-03-10"), false);
  });
  it("ata só é lavrada com os campos formais", () => {
    assert.match(ataLockProblem({ date: "2027-01-01", president: "Pr. A" }) ?? "", /secretário, quórum, deliberações, redação/);
    assert.equal(ataLockProblem({ date: "2027-01-01", president: "A", secretary: "B", quorum: "12", decisions: "x", text: "y" }), null);
  });
});
