import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findMembers, memberMatchesQuery, parseMatriculaQuery, sortMembers } from "./memberSearch";

const people = [
  { id: "1", matricula: 1032, name: "RONILDA DOS SANTOS CARVALHO", role: "DCA", congregation: "GALILEIA", status: "Ativo", cpf: "123.456.789-00", phone: "(22) 99993-1301" },
  { id: "2", matricula: 10321, name: "José Antônio", role: "PB", congregation: "IGREJA/SEDE", status: "Inativo" },
  { id: "3", matricula: 997, name: "MÁRCIA VALÉRIA", role: "MB", congregation: "GALILEIA", status: "Ativo" },
];

describe("busca de pessoas", () => {
  it("acha a matrícula digitada pura, com # ou com espaços, e só ela", () => {
    assert.equal(parseMatriculaQuery("#1032"), 1032);
    assert.equal(parseMatriculaQuery(" 1032 "), 1032);
    assert.equal(parseMatriculaQuery("maria"), null);
    assert.deepEqual(findMembers(people, "1032").map((p) => p.id), ["1"]);
    assert.deepEqual(findMembers(people, "#997").map((p) => p.id), ["3"]);
  });

  it("acha por nome sem acento, por CPF e por telefone", () => {
    assert.deepEqual(findMembers(people, "marcia valeria").map((p) => p.id), ["3"]);
    assert.deepEqual(findMembers(people, "jose antonio").map((p) => p.id), ["2"]);
    assert.ok(memberMatchesQuery(people[0], "12345678900"));
    assert.ok(memberMatchesQuery(people[0], "999931301"));
    assert.deepEqual(findMembers(people, "galileia").map((p) => p.id), ["1", "3"]);
    assert.deepEqual(findMembers(people, "zzz"), []);
  });

  it("ordena por matrícula, nome, igreja e situação nos dois sentidos", () => {
    assert.deepEqual(sortMembers(people, "matricula", "asc").map((p) => p.matricula), [997, 1032, 10321]);
    assert.deepEqual(sortMembers(people, "matricula", "desc").map((p) => p.matricula), [10321, 1032, 997]);
    assert.deepEqual(sortMembers(people, "name", "asc").map((p) => p.id), ["2", "3", "1"]);
    assert.deepEqual(sortMembers(people, "congregation", "asc").map((p) => p.id), ["3", "1", "2"]);
    assert.deepEqual(sortMembers(people, "status", "desc").map((p) => p.id), ["2", "3", "1"]);
  });
});
