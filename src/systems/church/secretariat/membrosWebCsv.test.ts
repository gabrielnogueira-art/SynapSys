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

  it("mapeia as 12 colunas do relatório principal sem ignorar nenhuma", () => {
    const result = parseMembrosWebMembersCsv([
      HEADER,
      "10;MARIA DA SILVA;(22) 99999-9999;1970-01-01;IGREJA/SEDE;MB;RUA 1;111.111.111-11;123;maria@example.com;Casado(a);2001-01-01",
    ].join("\n"));
    assert.deepEqual(result.blockingProblems, []);
    assert.equal(result.columnAudits.length, 12);
    assert.equal(result.columnAudits.filter((column) => column.field).length, 12);
    assert.equal(result.columnAudits.every((column) => column.nonEmptyRows === 1), true);
    assert.deepEqual(result.columnAudits.slice(0, 6).map((column) => column.field), [
      "matricula", "name", "phone", "birthDate", "congregation", "role",
    ]);
  });

  it("mostra coluna desconhecida como não importada sem trocar os demais campos", () => {
    const result = parseMembrosWebMembersCsv(`${HEADER};profissao;campo_novo\n10;MARIA;;1970-01-01;IGREJA/SEDE;MB;RUA 1;;;;Casado(a);2001-01-01;ENFERMEIRA;VALOR`);
    assert.equal(result.rows[0].profession, "ENFERMEIRA");
    assert.equal(result.columnAudits.at(-1)?.field, null);
    assert.match(result.warnings.join(" "), /campo_novo/);
    assert.deepEqual(result.blockingProblems, []);
  });

  it("bloqueia datas de calendário inexistentes em vez de calcular idade errada", () => {
    const result = parseMembrosWebMembersCsv(`${HEADER}\n10;MARIA;;2020-02-31;IGREJA/SEDE;MB;RUA 1;;;;Casado(a);2001-01-01`);
    assert.equal(result.rows[0].birthDate, undefined);
    assert.match(result.blockingProblems.join(" "), /nascimento inválida/);
  });

  it("bloqueia matrícula duplicada ou coluna ambígua", () => {
    const duplicate = parseMembrosWebMembersCsv(`${HEADER}\n10;MARIA;;;;MB;;;;;;\n10;JOANA;;;;MB;;;;;;`);
    assert.match(duplicate.blockingProblems.join(" "), /Matrícula duplicada/);
    const ambiguous = parseMembrosWebMembersCsv(`Id;matricula;nome\n10;10;MARIA`);
    assert.match(ambiguous.blockingProblems.join(" "), /Mais de uma coluna aponta para Matrícula/);
  });

  it("não marca novos cadastros como ativos quando a planilha não tem situação", () => {
    const result = parseMembrosWebMembersCsv(`${HEADER}\n10;MARIA;;;;MB;;;;;;`);
    const merged = mergeImportedMembersBatch([], result.rows);
    assert.equal(merged.members[0].status, "Não informado");
    const active = mergeImportedMembersBatch([], result.rows, { defaultStatus: "Ativo" });
    assert.equal(active.members[0].status, "Ativo");
  });

  it("mantém a situação de quem já está cadastrado mesmo com outra opção padrão", () => {
    const result = parseMembrosWebMembersCsv(`${HEADER}\n10;MARIA;;;;MB;;;;;;`);
    const existing = mergeImportedMembersBatch([], result.rows, { defaultStatus: "Inativo" }).members;
    const merged = mergeImportedMembersBatch(existing, result.rows, { defaultStatus: "Ativo", overwriteExistingFields: true });
    assert.equal(merged.members[0].status, "Inativo");
  });

  it("uma aspa quebrada não desfaz as aspas válidas das outras linhas", () => {
    const csv = [
      "Id;nome;endereco",
      `1;PESSOA COM ASPA QUEBRADA;"${"x".repeat(4001)}`,
      '2;PESSOA COM ENDERECO;"RUA A; NUMERO 10"',
    ].join("\n");
    const result = parseCsvMatrix(csv);
    assert.equal(result.rows[1][2], "RUA A; NUMERO 10");
  });

  it("bloqueia qualquer registro com colunas extras e risco de deslocamento", () => {
    const result = parseMembrosWebMembersCsv("Id;nome\n10;MARIA;VALOR EXTRA");
    assert.match(result.blockingProblems.join(" "), /Colunas extras/);
  });
});
