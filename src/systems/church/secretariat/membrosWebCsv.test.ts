import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mergeImportedMembersBatch, parseCsvMatrix, parseMembrosWebMembersCsv } from "./membrosWebImporter";

const HEADER = "Id;nome;fone;dtnascimento;igreja;cargo;endereco;cpf;identidade;email;estadocivil;dtcadastro";

describe("leitura do CSV do Membros Web", () => {
  it("trata aspas soltas no meio do campo como texto, sem engolir as linhas seguintes", () => {
    const csv = [
      HEADER,
      '7363;MARCOS SANTOS;;1969-06-22;IGREJA/SEDE;MB;RUA "A", Nº 21 - CODIM;;;;Casado(a);2004-07-07',
      '16456;ISAC SANT" ANNA DA SILVA;;2006-04-20;IGREJA/SEDE;MB;Rua Lions Club;;;;Solteiro(a);2019-03-29',
      "5070;DARLEM PORTO;;1988-04-26;IGREJA/SEDE;CP;RUA R, 272;;;;Casado(a);2001-06-29",
    ].join("\n");
    const { rows } = parseMembrosWebMembersCsv(csv);
    assert.equal(rows.length, 3);
    assert.equal(rows[0].address, 'RUA "A", Nº 21 - CODIM');
    assert.equal(rows[1].name, 'ISAC SANT" ANNA DA SILVA');
    assert.equal(rows[2].matricula, 5070);
  });

  it("mantém o separador dentro de um campo entre aspas", () => {
    const csv = [
      HEADER,
      '8282;LIDIANE ALMEIDA;;1992-06-29;IGREJA/SEDE;MB;"R, PROF; MESQUITA N:04";;;;Casado(a);2005-12-19',
    ].join("\r\n");
    const { rows } = parseCsvMatrix(csv);
    assert.equal(rows[0].length, 12);
    assert.equal(rows[0][6], "R, PROF; MESQUITA N:04");
  });

  it("não funde pessoas de matrículas diferentes que compartilham o mesmo CPF", () => {
    const csv = [
      HEADER,
      "10;MARIA DA SILVA;;1970-01-01;IGREJA/SEDE;MB;RUA 1;111.111.111-11;;;Casado(a);2001-01-01",
      "11;JOAO DA SILVA FILHO;;2010-01-01;IGREJA/SEDE;MB;RUA 1;111.111.111-11;;;Solteiro(a);2015-01-01",
    ].join("\n");
    const { rows } = parseMembrosWebMembersCsv(csv);
    const merged = mergeImportedMembersBatch([], rows);
    assert.equal(merged.members.length, 2);
    assert.equal(merged.createdCount, 2);
  });
});
