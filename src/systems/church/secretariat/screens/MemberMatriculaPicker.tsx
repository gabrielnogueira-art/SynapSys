import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useChurchSecretariat } from "../useChurchSecretariatStore";
import { findMemberByMatricula, findMembers } from "../memberSearch";
import { MemberPhoto } from "../MemberPhoto";

/**
 * Seletor de pessoa pelo padrão da Secretaria: matrícula é única, então
 * digitou a matrícula, a pessoa aparece e já está selecionada — sem etapa
 * de "selecione a pessoa" e sem "trocar pessoa". Para outra pessoa, basta
 * editar a matrícula digitada. Busca por nome/CPF mostra sugestões
 * clicáveis só quando há mais de uma possibilidade.
 */
export function MemberMatriculaPicker({
  value,
  onChange,
  label = "Matrícula (ou nome / CPF para localizar)",
  inputId,
}: {
  value: string;
  onChange: (id: string) => void;
  label?: string;
  inputId?: string;
}) {
  const { store } = useChurchSecretariat();
  const [q, setQ] = useState("");
  const selected = store.members.find((m) => m.id === value);
  const options = useMemo(
    () => (q.trim() && !selected ? findMembers(store.members, q).slice(0, 8) : []),
    [store.members, q, selected]
  );

  const handleQuery = (next: string) => {
    setQ(next);
    const exact = findMemberByMatricula(store.members, next);
    if (exact) onChange(exact.id);
    else if (value) onChange("");
  };

  return (
    <div className="space-y-2">
      <div className="space-y-1">
        <Label className="text-xs" htmlFor={inputId}>{label}</Label>
        <Input
          id={inputId}
          value={q}
          onChange={(e) => handleQuery(e.target.value)}
          placeholder="Digite a matrícula..."
          autoComplete="off"
        />
      </div>
      {!selected && options.length > 0 && (
        <div className="border border-border rounded-md divide-y">
          {options.map((m) => (
            <button
              key={m.id}
              type="button"
              className="flex w-full items-center gap-3 p-2 text-left hover:bg-muted/60"
              onClick={() => {
                setQ(m.matricula ? String(m.matricula) : m.name);
                onChange(m.id);
              }}
            >
              <MemberPhoto path={m.photoPath} name={m.name} className="h-10 w-8" />
              <span className="text-xs min-w-0">
                <span className="block text-sm font-medium truncate">
                  {m.matricula ? `#${m.matricula} · ` : ""}
                  {m.name}
                </span>
                <span className="text-muted-foreground">
                  {m.congregation}
                  {m.role ? ` • ${m.role}` : ""} • {m.status}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
      {selected && (
        <div className="flex items-center gap-3 border border-border rounded-md p-2">
          <MemberPhoto path={selected.photoPath} name={selected.name} className="h-14 w-11" />
          <div className="text-xs min-w-0">
            <div className="text-sm font-medium truncate">
              {selected.matricula ? `#${selected.matricula} · ` : ""}
              {selected.name}
            </div>
            <div className="text-muted-foreground">
              {selected.congregation}
              {selected.role ? ` • ${selected.role}` : ""} • {selected.status}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
