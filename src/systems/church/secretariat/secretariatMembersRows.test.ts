import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { diffMembers, memberToRow, toSqlDateOrNull } from "./secretariatMemberRows";
import { makeDefaultFullSecretariatData, normalizeFullUnits } from "./secretariatDefaults";
import type { FullSecretariatMember } from "./secretariatTypes";

const mk = (id: string, extra: Partial<FullSecretariatMember> = {}): FullSecretariatMember => ({
  id,
  name: `Pessoa ${id}`,
  role: "MEMBRO",
  congregation: "IGREJA/SEDE",
  status: "Ativo",
  phone: "",
  ...extra,
});

describe("isolamento multi-tenant da Secretaria", () => {
  it("um contrato novo nasce sem pessoas e sem as congregações da AD Campos", () => {
    assert.deepEqual(makeDefaultFullSecretariatData().members, []);
    assert.deepEqual(normalizeFullUnits(undefined), []);
  });

  it("toda linha gravada carrega o contract_id do contrato ativo", () => {
    assert.equal(memberToRow("contrato-a", mk("1")).contract_id, "contrato-a");
  });
});

describe("gravação em lotes de pessoas", () => {
  it("grava só quem mudou e exclui quem saiu da lista", () => {
    const a = mk("a");
    const b = mk("b");
    const c = mk("c");
    const persisted = new Map([a, b, c].map((m) => [m.id, m]));
    const bEdited = { ...b, name: "Novo nome" };
    const d = mk("d");
    const { upserts, deletes } = diffMembers(persisted, [a, bEdited, d]);
    assert.deepEqual(upserts.map((m) => m.id), ["b", "d"]);
    assert.deepEqual(deletes, ["c"]);
  });

  it("datas inválidas do arquivo importado não quebram a gravação", () => {
    assert.equal(toSqlDateOrNull("1980-02-30"), null);
    assert.equal(toSqlDateOrNull("31/12/1980"), null);
    assert.equal(toSqlDateOrNull("1980-12-31"), "1980-12-31");
    assert.equal(memberToRow("c", mk("1", { personCategory: undefined, name: "  " })).name, "(sem nome)");
  });
});
